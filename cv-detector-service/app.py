"""
Recon AI — Stage-1 Computer Vision Detection Microservice (FastAPI)
===================================================================
Three-tier automatic Stage-1 engine hierarchy:
1. Custom Fine-Tuned YOLO11 (`yolo11_ultralytics`):
   When `./weights/recon_drainage_yolo11.pt` (or `YOLO_WEIGHTS_PATH`) exists,
   runs your custom fine-tuned 5-class HK slope drainage YOLO11 neural weights.
2. Open-Vocabulary YOLO-World v2 (`yolo_world_v2`, ACTIVE DEFAULT when Ultralytics installed):
   Uses official Ultralytics `yolov8s-worldv2.pt` with pre-encoded HK slope drainage
   visual vocabulary prompts mapped directly to Recon AI's 5 observable defect classes.
   Zero-shot neural detection ready immediately before custom dataset fine-tuning!
3. Zero-GPU OpenCV Multi-Spectral Fallback (`opencv_multispectral_v1`):
   Deterministic computer vision fallback when PyTorch/Ultralytics is unavailable.

Endpoints:
- GET  /health
- POST /detect        (Full Stage-1 neural detection for Recon AI two-stage pipeline)
- POST /detect/frame  (Low-latency live video frame detector for WebRTC/HLS/FPV HUD)
- POST /reload-weights
"""

from __future__ import annotations

import base64
import io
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
from photogrammetry import (
    ReconstructRequest,
    ReconstructResponse,
    run_rapid_3d_reconstruction,
)
from pdpo_redactor import redact_pdpo_image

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

# Crisp visual noun-phrase prompts for Ultralytics YOLO-World v2 -> mapped to Recon AI 5 classes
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

WEIGHTS_DIR = Path(__file__).parent / "weights"
WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
DEFAULT_CUSTOM_WEIGHTS = Path(
    os.environ.get("YOLO_WEIGHTS_PATH", str(WEIGHTS_DIR / "recon_drainage_yolo11.pt"))
)
YOLO_WORLD_WEIGHTS = Path(
    os.environ.get("YOLO_WORLD_WEIGHTS_PATH", str(WEIGHTS_DIR / "yolov8s-worldv2.pt"))
)
YOLOE11_WEIGHTS = Path(
    os.environ.get("YOLOE11_WEIGHTS_PATH", str(WEIGHTS_DIR / "yoloe-11s-seg.pt"))
)

YOLO_WORLD_PROMPT_MAP_V2 = YOLO_WORLD_PROMPT_MAP

app = FastAPI(
    title="Recon AI Stage-1 YOLO / CV Detector",
    version="1.6.0",
    description="Real-time & batch Stage-1 drainage defect detector (YOLO11 custom / YOLO-World v2 neural / OpenCV fallback)",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    image_base64: Optional[str] = Field(default=None, description="Base64-encoded JPEG/PNG image")
    image_url: Optional[str] = Field(default=None, description="HTTP(S) image URL to fetch")
    conf_threshold: float = Field(default=0.15, ge=0.03, le=0.95)
    max_detections: int = Field(default=6, ge=1, le=20)
    slope_zone: Optional[str] = Field(default=None)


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
        self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Zero-GPU Fallback)"
        self.custom_yolo: Any = None
        self.yolo_world: Any = None
        self.infer_lock = threading.Lock()
        self.total_inferences = 0
        self.last_inference_ms = 0.0
        self.active_prompts: list[str] = []
        self._load_best_model()

    def _load_best_model(self) -> None:
        self.custom_yolo = None
        self.yolo_world = None
        self.active_prompts = []

        # Tier 1: Custom Fine-Tuned YOLO11 weights
        if DEFAULT_CUSTOM_WEIGHTS.exists():
            try:
                from ultralytics import YOLO  # type: ignore

                self.custom_yolo = YOLO(str(DEFAULT_CUSTOM_WEIGHTS))
                self.engine = "yolo11_ultralytics"
                self.model_name = f"YOLO11 Fine-Tuned ({DEFAULT_CUSTOM_WEIGHTS.name})"
                print(f"[ReconCV] Loaded custom YOLO11 weights: {DEFAULT_CUSTOM_WEIGHTS}")
                return
            except Exception as exc:
                print(f"[ReconCV] Custom YOLO11 load failed ({exc}); trying YOLO-World v2...")

        # Tier 2: Official Ultralytics YOLO-World v2 Open-Vocabulary Neural Detector
        try:
            from ultralytics import YOLOE  # type: ignore

            model_ref = str(YOLOE11_WEIGHTS) if YOLOE11_WEIGHTS.exists() else "yoloe-11s-seg.pt"
            model = YOLOE(model_ref)
            prompts = [p for p, _ in YOLO_WORLD_PROMPT_MAP]
            # Pre-encode MobileCLIP text embeddings once at startup so inference is pure YOLO11 speed!
            model.set_classes(prompts, model.get_text_pe(prompts))
            self.yolo_world = model
            self.active_prompts = prompts
            self.engine = "yoloe_11s_open_vocab"
            self.model_name = "Ultralytics YOLOE-11s (YOLO11 Open-Vocab 5-Class Drainage Detector)"
            print(f"[ReconCV] Loaded YOLOE-11s with {len(prompts)} HK drainage prompts!")
            return
        except Exception as exc:
            print(f"[ReconCV] YOLOE-11s unavailable ({exc}); using OpenCV multi-spectral fallback.")

        # Tier 3: OpenCV Multi-Spectral Fallback
        self.engine = "opencv_multispectral_v1"
        self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Zero-GPU Fallback)"

    def reload_weights(self) -> dict[str, Any]:
        with self.infer_lock:
            self._load_best_model()
        return {
            "engine": self.engine,
            "model_name": self.model_name,
            "weights_loaded": self.custom_yolo is not None or self.yolo_world is not None,
        }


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
            http_req = urllib.request.Request(
                req.image_url,
                headers={"User-Agent": "ReconAI-Stage1-YOLO/1.6"},
            )
            with urllib.request.urlopen(http_req, timeout=12) as resp:
                raw_bytes = resp.read()
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Failed to download image_url: {exc}")
    else:
        raise HTTPException(status_code=400, detail="Either image_base64 or image_url is required")

    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty image payload")

    try:
        pil_img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        arr = np.array(pil_img)
        return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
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


def detect_yolo_world(
    bgr: np.ndarray,
    conf_threshold: float,
    max_detections: int,
    fast_mode: bool = False,
) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    # Zero-shot open-vocabulary confidences are naturally lower than fine-tuned detectors (typical 0.08..0.60)
    eff_conf = min(conf_threshold, 0.12 if not fast_mode else 0.15)
    imgsz = 480 if fast_mode else 640

    with runtime.infer_lock:
        results = runtime.yolo_world.predict(
            bgr,
            conf=eff_conf,
            iou=0.50,
            imgsz=imgsz,
            verbose=False,
        )

    out: list[DetectionCandidate] = []
    for res in results:
        boxes = getattr(res, "boxes", None)
        if boxes is None:
            continue
        for box in boxes:
            cls_idx = int(box.cls[0].item())
            conf = round(float(box.conf[0].item()), 3)
            x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
            if 0 <= cls_idx < len(YOLO_WORLD_PROMPT_MAP):
                prompt_text, cat = YOLO_WORLD_PROMPT_MAP[cls_idx]
            else:
                prompt_text, cat = "unknown", "debris_accumulation"
            out.append(
                DetectionCandidate(
                    category=cat,  # type: ignore[arg-type]
                    confidence=conf,
                    bbox=_norm_box(int(x1), int(y1), int(x2 - x1), int(y2 - y1), orig_w, orig_h),
                    drainage_element=ELEMENT_BY_CLASS[cat],
                    pixel_signal=f'yoloe-11s prompt="{prompt_text}" raw_conf={conf:.3f}',
                )
            )
    return _nms(out, iou_thresh=0.48)[:max_detections]


def detect_custom_yolo(
    bgr: np.ndarray, conf_threshold: float, max_detections: int, fast_mode: bool = False
) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    imgsz = 512 if fast_mode else 1024
    with runtime.infer_lock:
        results = runtime.custom_yolo.predict(
            bgr, conf=conf_threshold, iou=0.50, imgsz=imgsz, verbose=False
        )
    out: list[DetectionCandidate] = []
    for res in results:
        boxes = getattr(res, "boxes", None)
        if boxes is None:
            continue
        for box in boxes:
            cls_idx = int(box.cls[0].item())
            conf = round(float(box.conf[0].item()), 3)
            x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
            cat = CLASSES[cls_idx] if 0 <= cls_idx < len(CLASSES) else "debris_accumulation"
            out.append(
                DetectionCandidate(
                    category=cat,  # type: ignore[arg-type]
                    confidence=conf,
                    bbox=_norm_box(int(x1), int(y1), int(x2 - x1), int(y2 - y1), orig_w, orig_h),
                    drainage_element=ELEMENT_BY_CLASS[cat],
                    pixel_signal=f"yolo11_custom cls={cls_idx} conf={conf:.3f}",
                )
            )
    return _nms(out, iou_thresh=0.48)[:max_detections]


def detect_opencv_fallback(
    bgr: np.ndarray, conf_threshold: float, max_detections: int, fast_mode: bool = False
) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    target_w = 480 if fast_mode else 640
    scale = min(1.0, target_w / max(orig_w, 1))
    w = max(64, int(orig_w * scale))
    h = max(64, int(orig_h * scale))
    img = cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA)
    total_area = float(w * h)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    b_ch, g_ch, r_ch = cv2.split(img.astype(np.float32))
    exg = 2.0 * g_ch - r_ch - b_ch
    veg_mask = ((exg > 24.0) & (hsv[:, :, 0] >= 28) & (hsv[:, :, 0] <= 95)).astype(np.uint8) * 255
    contours, _ = cv2.findContours(veg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out: list[DetectionCandidate] = []
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:2]:
        area_ratio = cv2.contourArea(cnt) / total_area
        if area_ratio < 0.015 or area_ratio > 0.72:
            continue
        x, y, bw, bh = cv2.boundingRect(cnt)
        conf = round(min(0.90, 0.55 + area_ratio * 1.2), 3)
        if conf >= conf_threshold:
            out.append(
                DetectionCandidate(
                    category="vegetation_intrusion",
                    confidence=conf,
                    bbox=_norm_box(x, y, bw, bh, w, h),
                    drainage_element="u_channel",
                    pixel_signal=f"opencv_fallback ExG area={area_ratio*100:.1f}%",
                )
            )
    return out[:max_detections]


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "engine": runtime.engine,
        "model_name": runtime.model_name,
        "weights_path": str(DEFAULT_CUSTOM_WEIGHTS),
        "yolo_world_path": str(YOLO_WORLD_WEIGHTS),
        "weights_loaded": runtime.custom_yolo is not None or runtime.yolo_world is not None,
        "classes": CLASSES,
        "prompts": runtime.active_prompts,
        "total_inferences": runtime.total_inferences,
        "last_inference_ms": runtime.last_inference_ms,
    }


@app.post("/reload-weights")
def reload_weights() -> dict[str, Any]:
    return runtime.reload_weights()


def _run_detection(req: DetectRequest, fast_mode: bool) -> DetectResponse:
    t0 = time.perf_counter()
    bgr = decode_image(req)
    orig_h, orig_w = bgr.shape[:2]
    quality_flag, blur_score, exposure_status = assess_image_quality(bgr)

    if runtime.custom_yolo is not None:
        dets = detect_custom_yolo(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)
    elif runtime.yolo_world is not None:
        dets = detect_yolo_world(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)
    else:
        dets = detect_opencv_fallback(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    runtime.total_inferences += 1
    runtime.last_inference_ms = elapsed_ms

    return DetectResponse(
        engine=runtime.engine,
        model_name=runtime.model_name,
        inference_ms=elapsed_ms,
        image_width=orig_w,
        image_height=orig_h,
        quality_flag=quality_flag,  # type: ignore[arg-type]
        blur_score=blur_score,
        exposure_status=exposure_status,  # type: ignore[arg-type]
        detections=dets,
    )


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
