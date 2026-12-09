"""
Recon AI — Pure ONNX Runtime YOLO11 Detector (Zero PyTorch Dependency)
======================================================================
Designed for both:
  1. Recon AI Cloud CV Microservice (`cv-detector-service/app.py`)
  2. Recon AI Airborne / Field Edge Runtime (`edge-runtime/edge_agent.py`)
     on NVIDIA Jetson Orin NX / DJI Manifold 3 / Rugged Field Edge Boxes.

Supports both FP32 and INT8 quantized YOLO11 ONNX models exported by Ultralytics
with exact letterbox geometry, [1, 4 + nc, num_anchors] decoding, and class-aware NMS.
"""

from __future__ import annotations

import hashlib
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import onnxruntime as ort

CLASSES = [
    "siltation",
    "vegetation_intrusion",
    "debris_accumulation",
    "channel_cracking",
    "weephole_blockage",
]

ELEMENT_BY_CLASS = {
    "siltation": "u_channel",
    "vegetation_intrusion": "u_channel",
    "debris_accumulation": "catchpit",
    "channel_cracking": "u_channel",
    "weephole_blockage": "weephole",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def letterbox(
    img: np.ndarray,
    new_shape: tuple[int, int] = (512, 512),
    color: tuple[int, int, int] = (114, 114, 114),
) -> tuple[np.ndarray, float, tuple[float, float]]:
    shape = img.shape[:2]  # (h, w)
    r = min(new_shape[0] / shape[0], new_shape[1] / shape[1])
    new_unpad = (int(round(shape[1] * r)), int(round(shape[0] * r)))
    dw = (new_shape[1] - new_unpad[0]) / 2.0
    dh = (new_shape[0] - new_unpad[1]) / 2.0

    if shape[::-1] != new_unpad:
        img = cv2.resize(img, new_unpad, interpolation=cv2.INTER_LINEAR)

    top, bottom = int(round(dh - 0.1)), int(round(dh + 0.1))
    left, right = int(round(dw - 0.1)), int(round(dw + 0.1))
    img = cv2.copyMakeBorder(img, top, bottom, left, right, cv2.BORDER_CONSTANT, value=color)
    return img, r, (dw, dh)


def _xywh_to_xyxy(xywh: np.ndarray) -> np.ndarray:
    xyxy = np.empty_like(xywh)
    xyxy[:, 0] = xywh[:, 0] - xywh[:, 2] / 2.0
    xyxy[:, 1] = xywh[:, 1] - xywh[:, 3] / 2.0
    xyxy[:, 2] = xywh[:, 0] + xywh[:, 2] / 2.0
    xyxy[:, 3] = xywh[:, 1] + xywh[:, 3] / 2.0
    return xyxy


def _nms_numpy(boxes: np.ndarray, scores: np.ndarray, iou_threshold: float = 0.45) -> list[int]:
    if len(boxes) == 0:
        return []
    x1 = boxes[:, 0]
    y1 = boxes[:, 1]
    x2 = boxes[:, 2]
    y2 = boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        union = areas[i] + areas[order[1:]] - inter + 1e-6
        iou = inter / union
        inds = np.where(iou <= iou_threshold)[0]
        order = order[inds + 1]
    return keep


class OnnxYolo11Detector:
    """Thread-safe pure ONNX Runtime YOLO11 detector (FP32 / INT8)."""

    def __init__(
        self,
        model_path: str | Path,
        classes: list[str] | None = None,
        providers: list[str] | None = None,
        intra_threads: int = 4,
    ) -> None:
        self.model_path = Path(model_path).resolve()
        if not self.model_path.exists():
            raise FileNotFoundError(f"ONNX model not found: {self.model_path}")
        self.classes = classes or CLASSES
        self.sha256 = sha256_file(self.model_path)
        self.file_size_mb = round(self.model_path.stat().st_size / (1024 * 1024), 2)

        sess_opts = ort.SessionOptions()
        sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess_opts.intra_op_num_threads = intra_threads
        sess_opts.inter_op_num_threads = 1

        avail = ort.get_available_providers()
        if providers:
            use_providers = [p for p in providers if p in avail] or ["CPUExecutionProvider"]
        else:
            preferred = ["TensorrtExecutionProvider", "CUDAExecutionProvider", "CPUExecutionProvider"]
            use_providers = [p for p in preferred if p in avail] or ["CPUExecutionProvider"]

        self.session = ort.InferenceSession(str(self.model_path), sess_options=sess_opts, providers=use_providers)
        self.active_providers = self.session.get_providers()
        inp = self.session.get_inputs()[0]
        self.input_name = inp.name
        shape = inp.shape
        # Resolve static or dynamic input H, W (fallback 512)
        h = shape[2] if isinstance(shape[2], int) and shape[2] > 0 else 512
        w = shape[3] if isinstance(shape[3], int) and shape[3] > 0 else 512
        self.imgsz = (int(h), int(w))
        self.output_names = [o.name for o in self.session.get_outputs()]

    def predict(
        self,
        bgr: np.ndarray,
        conf_threshold: float = 0.25,
        iou_threshold: float = 0.45,
        max_detections: int = 20,
    ) -> tuple[list[dict[str, Any]], float]:
        t0 = time.perf_counter()
        orig_h, orig_w = bgr.shape[:2]

        lb_img, ratio, (dw, dh) = letterbox(bgr, self.imgsz)
        rgb = cv2.cvtColor(lb_img, cv2.COLOR_BGR2RGB)
        blob = rgb.astype(np.float32) / 255.0
        blob = np.transpose(blob, (2, 0, 1))[None, ...]  # (1, 3, H, W)
        blob = np.ascontiguousarray(blob)

        raw_out = self.session.run(self.output_names, {self.input_name: blob})[0]
        # Ultralytics YOLO11 export shape: (1, 4 + nc, num_anchors) -> transpose to (num_anchors, 4 + nc)
        preds = np.squeeze(raw_out, axis=0)
        if preds.ndim == 2 and preds.shape[0] < preds.shape[1]:
            preds = preds.T

        nc = preds.shape[1] - 4
        if nc <= 0:
            return [], round((time.perf_counter() - t0) * 1000.0, 2)

        boxes_xywh = preds[:, :4]
        class_scores = preds[:, 4:]
        cls_ids = np.argmax(class_scores, axis=1)
        scores = class_scores[np.arange(len(class_scores)), cls_ids]

        mask = scores >= conf_threshold
        boxes_xywh = boxes_xywh[mask]
        scores = scores[mask]
        cls_ids = cls_ids[mask]

        if len(boxes_xywh) == 0:
            return [], round((time.perf_counter() - t0) * 1000.0, 2)

        boxes_xyxy = _xywh_to_xyxy(boxes_xywh)
        # Rescale back from letterbox coordinates to original image pixel coordinates
        boxes_xyxy[:, [0, 2]] -= dw
        boxes_xyxy[:, [1, 3]] -= dh
        boxes_xyxy /= max(ratio, 1e-6)
        boxes_xyxy[:, [0, 2]] = np.clip(boxes_xyxy[:, [0, 2]], 0, orig_w)
        boxes_xyxy[:, [1, 3]] = np.clip(boxes_xyxy[:, [1, 3]], 0, orig_h)

        # Class-aware NMS
        detections: list[dict[str, Any]] = []
        for c in np.unique(cls_ids):
            c_mask = cls_ids == c
            c_boxes = boxes_xyxy[c_mask]
            c_scores = scores[c_mask]
            keep = _nms_numpy(c_boxes, c_scores, iou_threshold=iou_threshold)
            cat = self.classes[int(c)] if 0 <= int(c) < len(self.classes) else "channel_cracking"
            for idx in keep:
                x1, y1, x2, y2 = [float(v) for v in c_boxes[idx]]
                if (x2 - x1) < 2.0 or (y2 - y1) < 2.0:
                    continue
                nx = max(0, min(980, int(round((x1 / max(orig_w, 1)) * 1000))))
                ny = max(0, min(980, int(round((y1 / max(orig_h, 1)) * 1000))))
                nw = max(20, min(1000 - nx, int(round(((x2 - x1) / max(orig_w, 1)) * 1000))))
                nh = max(20, min(1000 - ny, int(round(((y2 - y1) / max(orig_h, 1)) * 1000))))
                conf = round(float(c_scores[idx]), 4)
                detections.append(
                    {
                        "class_id": int(c),
                        "category": cat,
                        "confidence": conf,
                        "xyxy": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                        "bbox": {"x": nx, "y": ny, "w": nw, "h": nh},
                        "drainage_element": ELEMENT_BY_CLASS.get(cat, "u_channel"),
                    }
                )

        detections.sort(key=lambda d: d["confidence"], reverse=True)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return detections[:max_detections], elapsed_ms
