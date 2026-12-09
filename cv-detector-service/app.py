"""
Recon AI — Stage-1 Computer Vision Detection Microservice v2.0 (FastAPI)
========================================================================
Five-mode hot-swappable Stage-1 vision runtime:
  1. `hybrid_yolo11_yoloe` (PRODUCTION DEFAULT when both custom ONNX & YOLOE exist):
     Runs custom fine-tuned YOLO11 ONNX (high-recall structural cracking & trained defects)
     fused with YOLOE-11s open-vocabulary proposals for minority HK drainage classes.
  2. `yolo11_onnx_fp32`:
     Pure ONNX Runtime FP32 custom YOLO11 (zero-PyTorch inference, ultra-low latency).
  3. `yolo11_onnx_int8`:
     Pure ONNX Runtime INT8 quantized custom YOLO11 (airborne edge profile).
  4. `yolo11_ultralytics`:
     Custom fine-tuned PyTorch YOLO11 checkpoint (`recon_drainage_yolo11.pt`).
  5. `yoloe_11s_open_vocab`:
     Zero-shot open-vocabulary Ultralytics YOLOE-11s fallback.

Endpoints:
  - GET  /health
  - GET  /models/registry
  - POST /models/switch
  - GET  /models/benchmark
  - POST /detect
  - POST /detect/frame
  - POST /reload-weights
  - POST /photogrammetry/reconstruct
  - POST /pdpo/redact
"""

from __future__ import annotations

import base64
import io
import json
import os
import threading
import time
import urllib.request
from pathlib import Path
from typing import Any, Literal, Optional

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel, Field

from onnx_detector import CLASSES, ELEMENT_BY_CLASS, OnnxYolo11Detector
from pdpo_redactor import redact_pdpo_image
from photogrammetry import (
    ReconstructRequest,
    ReconstructResponse,
    run_rapid_3d_reconstruction,
)

YOLO_WORLD_PROMPT_MAP: list[tuple[str, str]] = [
    ("muddy silt sediment", "siltation"),
    ("mud soil inside concrete drain", "siltation"),
    ("weeds grass moss in channel", "vegetation_intrusion"),
    ("overgrown plants bush on concrete", "vegetation_intrusion"),
    ("fallen leaves branches trash", "debris_accumulation"),
    ("cluttered debris blocking grate", "debris_accumulation"),
    ("concrete crack fracture", "channel_cracking"),
    ("broken damaged concrete gutter", "channel_cracking"),
    ("drainage pipe hole on wall", "weephole_blockage"),
    ("blocked weephole water stain", "weephole_blockage"),
]

BASE_DIR = Path(__file__).parent
WEIGHTS_DIR = BASE_DIR / "weights"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_CUSTOM_PT = Path(os.environ.get("YOLO_WEIGHTS_PATH", str(WEIGHTS_DIR / "recon_drainage_yolo11.pt")))
DEFAULT_ONNX_FP32 = Path(os.environ.get("YOLO_ONNX_FP32_PATH", str(WEIGHTS_DIR / "recon_drainage_yolo11_fp32.onnx")))
DEFAULT_ONNX_INT8 = Path(os.environ.get("YOLO_ONNX_INT8_PATH", str(WEIGHTS_DIR / "recon_drainage_yolo11_int8.onnx")))
YOLOE11_WEIGHTS = Path(os.environ.get("YOLOE11_WEIGHTS_PATH", str(WEIGHTS_DIR / "yoloe-11s-seg.pt")))
MODEL_MANIFEST_PATH = WEIGHTS_DIR / "model_manifest.json"
BENCHMARK_REPORT_PATH = ARTIFACTS_DIR / "benchmark_report.json"

app = FastAPI(
    title="Recon AI Stage-1 Vision & Edge Detector v2.0",
    version="2.0.0",
    description="Hot-swappable YOLO11 ONNX FP32/INT8, PyTorch YOLO11, YOLOE-11s & Hybrid Stage-1 Vision Runtime",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    image_base64: Optional[str] = Field(default=None)
    image_url: Optional[str] = Field(default=None)
    conf_threshold: float = Field(default=0.22, ge=0.03, le=0.95)
    max_detections: int = Field(default=8, ge=1, le=30)
    slope_zone: Optional[str] = Field(default=None)
    engine_override: Optional[str] = Field(default=None)


class SwitchModelRequest(BaseModel):
    engine: Literal[
        "hybrid_yolo11_yoloe",
        "yolo11_onnx_fp32",
        "yolo11_onnx_int8",
        "yolo11_ultralytics",
        "yoloe_11s_open_vocab",
    ]


class BBoxNorm(BaseModel):
    x: int
    y: int
    w: int
    h: int


class DetectionCandidate(BaseModel):
    category: Literal[
        "siltation",
        "vegetation_intrusion",
        "debris_accumulation",
        "channel_cracking",
        "weephole_blockage",
    ]
    confidence: float
    bbox: BBoxNorm
    drainage_element: str
    pixel_signal: str


class DetectResponse(BaseModel):
    engine: str
    model_name: str
    inference_ms: float
    image_width: int
    image_height: int
    quality_flag: Literal["pass", "warn_blur", "warn_exposure", "warn_occlusion"]
    blur_score: float
    exposure_status: Literal["ok", "underexposed", "overexposed"]
    detections: list[DetectionCandidate]


class DetectorRuntime:
    def __init__(self) -> None:
        self.engine = "opencv_multispectral_v1"
        self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Fallback)"
        self.onnx_fp32: Optional[OnnxYolo11Detector] = None
        self.onnx_int8: Optional[OnnxYolo11Detector] = None
        self.custom_yolo: Any = None
        self.yolo_world: Any = None
        self.infer_lock = threading.Lock()
        self.total_inferences = 0
        self.last_inference_ms = 0.0
        self.active_prompts: list[str] = []
        self._load_all_available()

    def _load_all_available(self) -> None:
        self.onnx_fp32 = None
        self.onnx_int8 = None
        self.custom_yolo = None
        self.yolo_world = None
        self.active_prompts = []

        if DEFAULT_ONNX_FP32.exists():
            try:
                self.onnx_fp32 = OnnxYolo11Detector(DEFAULT_ONNX_FP32)
                print(f"[ReconCV] Loaded ONNX FP32: {DEFAULT_ONNX_FP32.name} ({self.onnx_fp32.file_size_mb} MB)")
            except Exception as exc:
                print(f"[ReconCV] ONNX FP32 load failed: {exc}")

        if DEFAULT_ONNX_INT8.exists():
            try:
                self.onnx_int8 = OnnxYolo11Detector(DEFAULT_ONNX_INT8)
                print(f"[ReconCV] Loaded ONNX INT8: {DEFAULT_ONNX_INT8.name} ({self.onnx_int8.file_size_mb} MB)")
            except Exception as exc:
                print(f"[ReconCV] ONNX INT8 load failed: {exc}")

        if DEFAULT_CUSTOM_PT.exists():
            try:
                from ultralytics import YOLO  # type: ignore

                self.custom_yolo = YOLO(str(DEFAULT_CUSTOM_PT))
                print(f"[ReconCV] Loaded custom PyTorch YOLO11: {DEFAULT_CUSTOM_PT.name}")
            except Exception as exc:
                print(f"[ReconCV] Custom PyTorch YOLO11 load failed: {exc}")

        if YOLOE11_WEIGHTS.exists():
            try:
                from ultralytics import YOLOE  # type: ignore

                model = YOLOE(str(YOLOE11_WEIGHTS))
                prompts = [p for p, _ in YOLO_WORLD_PROMPT_MAP]
                model.set_classes(prompts, model.get_text_pe(prompts))
                self.yolo_world = model
                self.active_prompts = prompts
                print(f"[ReconCV] Loaded YOLOE-11s with {len(prompts)} HK drainage prompts")
            except Exception as exc:
                print(f"[ReconCV] YOLOE-11s unavailable: {exc}")

        # Pick strongest available production default
        if self.onnx_fp32 is not None:
            self.set_engine("yolo11_onnx_fp32")
        elif self.custom_yolo is not None:
            self.set_engine("yolo11_ultralytics")
        elif self.yolo_world is not None:
            self.set_engine("yoloe_11s_open_vocab")
        else:
            self.engine = "opencv_multispectral_v1"
            self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Fallback)"

    def set_engine(self, target: str) -> dict[str, Any]:
        if target == "yolo11_onnx_fp32":
            if self.onnx_fp32 is None:
                raise HTTPException(status_code=400, detail="ONNX FP32 model is not loaded")
            self.engine = "yolo11_onnx_fp32"
            self.model_name = f"Recon AI YOLO11n ONNX FP32 ({DEFAULT_ONNX_FP32.name})"
        elif target == "yolo11_onnx_int8":
            if self.onnx_int8 is None:
                raise HTTPException(status_code=400, detail="ONNX INT8 model is not loaded")
            self.engine = "yolo11_onnx_int8"
            self.model_name = f"Recon AI YOLO11n ONNX INT8 Edge ({DEFAULT_ONNX_INT8.name})"
        elif target == "yolo11_ultralytics":
            if self.custom_yolo is None:
                raise HTTPException(status_code=400, detail="Custom PyTorch YOLO11 weights not loaded")
            self.engine = "yolo11_ultralytics"
            self.model_name = f"Recon AI YOLO11n PyTorch ({DEFAULT_CUSTOM_PT.name})"
        elif target == "yoloe_11s_open_vocab":
            if self.yolo_world is None:
                raise HTTPException(status_code=400, detail="YOLOE-11s weights not loaded")
            self.engine = "yoloe_11s_open_vocab"
            self.model_name = "Ultralytics YOLOE-11s Open-Vocabulary (Zero-Shot)"
        elif target == "hybrid_yolo11_yoloe":
            if self.onnx_fp32 is None and self.custom_yolo is None:
                raise HTTPException(status_code=400, detail="Custom YOLO11 model required for hybrid mode")
            if self.yolo_world is None:
                raise HTTPException(status_code=400, detail="YOLOE-11s model required for hybrid mode")
            self.engine = "hybrid_yolo11_yoloe"
            self.model_name = "Recon AI Hybrid Ensemble (YOLO11n ONNX + YOLOE-11s)"
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported engine: {target}")
        return {"engine": self.engine, "model_name": self.model_name}

    def reload_weights(self) -> dict[str, Any]:
        with self.infer_lock:
            self._load_all_available()
        return {
            "engine": self.engine,
            "model_name": self.model_name,
            "available_engines": self.available_engines(),
        }

    def available_engines(self) -> list[str]:
        out: list[str] = []
        if self.onnx_fp32 is not None and self.yolo_world is not None:
            out.append("hybrid_yolo11_yoloe")
        if self.onnx_fp32 is not None:
            out.append("yolo11_onnx_fp32")
        if self.onnx_int8 is not None:
            out.append("yolo11_onnx_int8")
        if self.custom_yolo is not None:
            out.append("yolo11_ultralytics")
        if self.yolo_world is not None:
            out.append("yoloe_11s_open_vocab")
        return out


runtime = DetectorRuntime()


def decode_image(req: DetectRequest) -> np.ndarray:
    raw_bytes: Optional[bytes] = None
    if req.image_base64:
        b64 = req.image_base64.split(",")[-1].strip()
        try:
            raw_bytes = base64.b64decode(b64)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid base64 image: {exc}")
    elif req.image_url:
        try:
            http_req = urllib.request.Request(req.image_url, headers={"User-Agent": "ReconAI-Stage1/2.0"})
            with urllib.request.urlopen(http_req, timeout=12) as resp:
                raw_bytes = resp.read()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to download image_url: {exc}")
    else:
        raise HTTPException(status_code=400, detail="Either image_base64 or image_url is required")

    try:
        pil_img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Cannot decode image: {exc}")


def assess_image_quality(bgr: np.ndarray) -> tuple[str, float, str]:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape
    scale = min(1.0, 640.0 / max(w, 1))
    small = cv2.resize(gray, (max(32, int(w * scale)), max(32, int(h * scale))))
    lap_var = float(cv2.Laplacian(small, cv2.CV_64F).var())
    blur_score = round(min(100.0, max(5.0, (lap_var / 450.0) * 100.0)), 1)

    mean_luma = float(np.mean(small))
    over_ratio = float(np.mean(small > 245))
    under_ratio = float(np.mean(small < 18))

    exposure = "ok"
    if mean_luma < 52 or under_ratio > 0.38:
        exposure = "underexposed"
    elif mean_luma > 212 or over_ratio > 0.30:
        exposure = "overexposed"

    if blur_score < 24.0:
        quality_flag = "warn_blur"
    elif exposure != "ok":
        quality_flag = "warn_exposure"
    else:
        quality_flag = "pass"
    return quality_flag, blur_score, exposure


def _norm_box(x: int, y: int, w: int, h: int, img_w: int, img_h: int) -> BBoxNorm:
    nx = max(0, min(980, int(round((x / max(img_w, 1)) * 1000))))
    ny = max(0, min(980, int(round((y / max(img_h, 1)) * 1000))))
    nw = max(20, min(1000 - nx, int(round((w / max(img_w, 1)) * 1000))))
    nh = max(20, min(1000 - ny, int(round((h / max(img_h, 1)) * 1000))))
    return BBoxNorm(x=nx, y=ny, w=nw, h=nh)


def _iou(a: BBoxNorm, b: BBoxNorm) -> float:
    ax2, ay2 = a.x + a.w, a.y + a.h
    bx2, by2 = b.x + b.w, b.y + b.h
    ix1, iy1 = max(a.x, b.x), max(a.y, b.y)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    if inter <= 0:
        return 0.0
    union = a.w * a.h + b.w * b.h - inter
    return inter / max(union, 1)


def _nms(items: list[DetectionCandidate], iou_thresh: float = 0.48) -> list[DetectionCandidate]:
    ordered = sorted(items, key=lambda d: d.confidence, reverse=True)
    kept: list[DetectionCandidate] = []
    for cand in ordered:
        if all(_iou(cand.bbox, k.bbox) < iou_thresh or cand.category != k.category for k in kept):
            kept.append(cand)
    return kept


def _detect_onnx(det: OnnxYolo11Detector, tag: str, bgr: np.ndarray, conf: float, max_det: int) -> list[DetectionCandidate]:
    with runtime.infer_lock:
        raw_dets, ms = det.predict(bgr, conf_threshold=conf, iou_threshold=0.45, max_detections=max_det)
    return [
        DetectionCandidate(
            category=d["category"],
            confidence=round(float(d["confidence"]), 3),
            bbox=BBoxNorm(**d["bbox"]),
            drainage_element=d["drainage_element"],
            pixel_signal=f"{tag} cls={d['class_id']} conf={d['confidence']:.3f} ({ms:.1f}ms)",
        )
        for d in raw_dets
    ]


def _detect_yoloe(bgr: np.ndarray, conf: float, max_det: int, fast_mode: bool = False) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    eff_conf = min(conf, 0.14 if not fast_mode else 0.16)
    imgsz = 416 if fast_mode else 512
    with runtime.infer_lock:
        results = runtime.yolo_world.predict(bgr, conf=eff_conf, iou=0.50, imgsz=imgsz, verbose=False)
    out: list[DetectionCandidate] = []
    for res in results:
        boxes = getattr(res, "boxes", None)
        if boxes is None:
            continue
        for box in boxes:
            cls_idx = int(box.cls[0].item())
            score = round(float(box.conf[0].item()), 3)
            x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
            prompt_text, cat = (
                YOLO_WORLD_PROMPT_MAP[cls_idx] if 0 <= cls_idx < len(YOLO_WORLD_PROMPT_MAP) else ("unknown", "debris_accumulation")
            )
            out.append(
                DetectionCandidate(
                    category=cat,  # type: ignore[arg-type]
                    confidence=score,
                    bbox=_norm_box(int(x1), int(y1), int(x2 - x1), int(y2 - y1), orig_w, orig_h),
                    drainage_element=ELEMENT_BY_CLASS[cat],
                    pixel_signal=f'yoloe-11s prompt="{prompt_text}" conf={score:.3f}',
                )
            )
    return _nms(out, iou_thresh=0.48)[:max_det]


def _detect_custom_pt(bgr: np.ndarray, conf: float, max_det: int, fast_mode: bool = False) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    imgsz = 416 if fast_mode else 512
    with runtime.infer_lock:
        results = runtime.custom_yolo.predict(bgr, conf=conf, iou=0.48, imgsz=imgsz, verbose=False)
    out: list[DetectionCandidate] = []
    for res in results:
        boxes = getattr(res, "boxes", None)
        if boxes is None:
            continue
        for box in boxes:
            cls_idx = int(box.cls[0].item())
            score = round(float(box.conf[0].item()), 3)
            x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
            cat = CLASSES[cls_idx] if 0 <= cls_idx < len(CLASSES) else "channel_cracking"
            out.append(
                DetectionCandidate(
                    category=cat,  # type: ignore[arg-type]
                    confidence=score,
                    bbox=_norm_box(int(x1), int(y1), int(x2 - x1), int(y2 - y1), orig_w, orig_h),
                    drainage_element=ELEMENT_BY_CLASS[cat],
                    pixel_signal=f"yolo11_pt cls={cls_idx} conf={score:.3f}",
                )
            )
    return _nms(out, iou_thresh=0.48)[:max_det]


def _run_detection(req: DetectRequest, fast_mode: bool) -> DetectResponse:
    t0 = time.perf_counter()
    bgr = decode_image(req)
    orig_h, orig_w = bgr.shape[:2]
    quality_flag, blur_score, exposure_status = assess_image_quality(bgr)

    active_eng = req.engine_override or runtime.engine
    used_name = runtime.model_name
    dets: list[DetectionCandidate] = []

    if active_eng == "yolo11_onnx_fp32" and runtime.onnx_fp32 is not None:
        dets = _detect_onnx(runtime.onnx_fp32, "onnx_fp32", bgr, req.conf_threshold, req.max_detections)
        used_name = f"Recon AI YOLO11n ONNX FP32 ({DEFAULT_ONNX_FP32.name})"
    elif active_eng == "yolo11_onnx_int8" and runtime.onnx_int8 is not None:
        dets = _detect_onnx(runtime.onnx_int8, "onnx_int8", bgr, req.conf_threshold, req.max_detections)
        used_name = f"Recon AI YOLO11n ONNX INT8 ({DEFAULT_ONNX_INT8.name})"
    elif active_eng == "yolo11_ultralytics" and runtime.custom_yolo is not None:
        dets = _detect_custom_pt(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)
        used_name = f"Recon AI YOLO11n PyTorch ({DEFAULT_CUSTOM_PT.name})"
    elif active_eng == "hybrid_yolo11_yoloe" and runtime.onnx_fp32 is not None and runtime.yolo_world is not None:
        primary = _detect_onnx(runtime.onnx_fp32, "hybrid_onnx", bgr, req.conf_threshold, req.max_detections)
        aux = _detect_yoloe(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)
        merged = list(primary)
        for cand in aux:
            if cand.category == "channel_cracking":
                continue
            if all(_iou(cand.bbox, p.bbox) < 0.35 or cand.category != p.category for p in primary):
                merged.append(cand)
        dets = _nms(merged, iou_thresh=0.45)[: req.max_detections]
        used_name = "Recon AI Hybrid Ensemble (YOLO11n ONNX + YOLOE-11s)"
    elif runtime.yolo_world is not None:
        active_eng = "yoloe_11s_open_vocab"
        dets = _detect_yoloe(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)
        used_name = "Ultralytics YOLOE-11s Open-Vocabulary"

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    runtime.total_inferences += 1
    runtime.last_inference_ms = elapsed_ms

    return DetectResponse(
        engine=active_eng,
        model_name=used_name,
        inference_ms=elapsed_ms,
        image_width=orig_w,
        image_height=orig_h,
        quality_flag=quality_flag,  # type: ignore[arg-type]
        blur_score=blur_score,
        exposure_status=exposure_status,  # type: ignore[arg-type]
        detections=dets,
    )


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "version": "2.0.0",
        "engine": runtime.engine,
        "model_name": runtime.model_name,
        "available_engines": runtime.available_engines(),
        "weights_path": str(DEFAULT_CUSTOM_PT),
        "onnx_fp32_loaded": runtime.onnx_fp32 is not None,
        "onnx_int8_loaded": runtime.onnx_int8 is not None,
        "weights_loaded": any([runtime.onnx_fp32, runtime.onnx_int8, runtime.custom_yolo, runtime.yolo_world]),
        "classes": CLASSES,
        "total_inferences": runtime.total_inferences,
        "last_inference_ms": runtime.last_inference_ms,
    }


@app.get("/models/registry")
def models_registry() -> dict[str, Any]:
    manifest = json.loads(MODEL_MANIFEST_PATH.read_text(encoding="utf-8")) if MODEL_MANIFEST_PATH.exists() else None
    return {
        "active_engine": runtime.engine,
        "active_model_name": runtime.model_name,
        "available_engines": runtime.available_engines(),
        "manifest": manifest,
    }


@app.post("/models/switch")
def models_switch(req: SwitchModelRequest) -> dict[str, Any]:
    with runtime.infer_lock:
        return runtime.set_engine(req.engine)


@app.get("/models/benchmark")
def models_benchmark() -> dict[str, Any]:
    if not BENCHMARK_REPORT_PATH.exists():
        return {"available": False, "report": None}
    return {"available": True, "report": json.loads(BENCHMARK_REPORT_PATH.read_text(encoding="utf-8"))}


@app.post("/reload-weights")
def reload_weights() -> dict[str, Any]:
    return runtime.reload_weights()


@app.post("/detect", response_model=DetectResponse)
def detect(req: DetectRequest) -> DetectResponse:
    return _run_detection(req, fast_mode=False)


@app.post("/detect/frame", response_model=DetectResponse)
def detect_frame(req: DetectRequest) -> DetectResponse:
    return _run_detection(req, fast_mode=True)


@app.post("/photogrammetry/reconstruct", response_model=ReconstructResponse)
def photogrammetry_reconstruct(req: ReconstructRequest) -> ReconstructResponse:
    return run_rapid_3d_reconstruction(req)


class PdpoRedactRequest(BaseModel):
    image_base64: str
    enable_open_vocab: bool = False


@app.post("/pdpo/redact")
def pdpo_redact(req: PdpoRedactRequest) -> dict[str, Any]:
    try:
        raw = base64.b64decode(req.image_base64.split(",")[-1].strip())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid base64 image: {exc}")
    return redact_pdpo_image(
        raw,
        yoloe_model=runtime.yolo_world if req.enable_open_vocab else None,
        enable_open_vocab=req.enable_open_vocab,
    )


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("CV_DETECTOR_PORT", "8100"))
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=False)
