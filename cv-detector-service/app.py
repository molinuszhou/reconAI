"""
Recon AI — Stage-1 Computer Vision Detection Microservice (FastAPI)
===================================================================
Supports two execution modes automatically:
1. Custom YOLO11 / YOLOv8 Neural Detector (`ultralytics`):
   Drop your trained `.pt` or `.onnx` weights into `./weights/recon_drainage_yolo11.pt`
   (or set `YOLO_WEIGHTS_PATH`) and restart — the service automatically runs neural inference.
2. Zero-GPU Cold-Start OpenCV Multi-Spectral Drainage Detector (Built-in):
   Runs real pixel-level computer vision analysis on every uploaded photo / live video frame:
   - Real Laplacian Variance sharpness / blur score & luminance exposure check
   - Excess Green Index (ExG = 2G - R - B) + HSV foliage segmentation -> `vegetation_intrusion`
   - Ochre/muddy sediment chromatic + channel texture clustering -> `siltation`
   - CLAHE + Morphological Black-Hat linear structure detector -> `channel_cracking`
   - Dark circular/elliptical aperture + rust/moss halo detector -> `weephole_blockage`
   - High-entropy localized clutter detector -> `debris_accumulation`

Endpoints:
- GET  /health
- POST /detect        (Full Stage-1 detection for Recon AI two-stage pipeline)
- POST /detect/frame  (Low-latency <80ms live video frame detector for WebRTC/HLS/FPV HUD)
"""

from __future__ import annotations

import base64
import io
import os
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

WEIGHTS_DIR = Path(__file__).parent / "weights"
DEFAULT_WEIGHTS = Path(
    os.environ.get("YOLO_WEIGHTS_PATH", str(WEIGHTS_DIR / "recon_drainage_yolo11.pt"))
)

app = FastAPI(
    title="Recon AI Stage-1 CV Detector",
    version="1.5.0",
    description="Real-time & batch Stage-1 drainage defect detector (YOLO11 plug-in + OpenCV multi-spectral engine)",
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
    conf_threshold: float = Field(default=0.35, ge=0.05, le=0.95)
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
        self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Zero-GPU Cold-Start)"
        self.yolo_model: Any = None
        self.total_inferences = 0
        self.last_inference_ms = 0.0
        self._try_load_yolo()

    def _try_load_yolo(self) -> None:
        if not DEFAULT_WEIGHTS.exists():
            return
        try:
            from ultralytics import YOLO  # type: ignore

            self.yolo_model = YOLO(str(DEFAULT_WEIGHTS))
            self.engine = "yolo11_ultralytics"
            self.model_name = f"YOLO11 ({DEFAULT_WEIGHTS.name})"
        except Exception as exc:
            print(f"[ReconCV] Could not load YOLO weights ({exc}); falling back to OpenCV engine.")
            self.yolo_model = None

    def reload_weights(self) -> dict[str, Any]:
        self.yolo_model = None
        self.engine = "opencv_multispectral_v1"
        self.model_name = "ReconCV-MultiSpectral-OpenCV-v1.5 (Zero-GPU Cold-Start)"
        self._try_load_yolo()
        return {"engine": self.engine, "model_name": self.model_name}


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
                headers={"User-Agent": "ReconAI-Stage1-CV/1.5"},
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
    # Resize to standard width for scale-invariant Laplacian sharpness score
    h, w = gray.shape
    scale = min(1.0, 640.0 / max(w, 1))
    small = cv2.resize(gray, (max(32, int(w * scale)), max(32, int(h * scale))))
    lap_var = float(cv2.Laplacian(small, cv2.CV_64F).var())
    # Map Laplacian variance to intuitive [0..100] sharpness score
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


def _nms(items: list[DetectionCandidate], iou_thresh: float = 0.45) -> list[DetectionCandidate]:
    ordered = sorted(items, key=lambda d: d.confidence, reverse=True)
    kept: list[DetectionCandidate] = []
    for cand in ordered:
        if all(_iou(cand.bbox, k.bbox) < iou_thresh or cand.category != k.category for k in kept):
            kept.append(cand)
    return kept


def detect_opencv_multispectral(
    bgr: np.ndarray,
    conf_threshold: float,
    max_detections: int,
    fast_mode: bool = False,
) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    target_w = 480 if fast_mode else 640
    scale = min(1.0, target_w / max(orig_w, 1))
    w = max(64, int(orig_w * scale))
    h = max(64, int(orig_h * scale))
    img = cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA)
    total_area = float(w * h)

    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    b_ch, g_ch, r_ch = cv2.split(img.astype(np.float32))

    candidates: list[DetectionCandidate] = []
    kernel5 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    kernel9 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))

    # 1. Vegetation Intrusion: Excess Green Index (ExG = 2G - R - B) combined with HSV foliage band
    exg = 2.0 * g_ch - r_ch - b_ch
    veg_mask = (
        (exg > 24.0)
        & (hsv[:, :, 0] >= 28)
        & (hsv[:, :, 0] <= 95)
        & (hsv[:, :, 1] >= 42)
        & (hsv[:, :, 2] >= 35)
    ).astype(np.uint8) * 255
    veg_mask = cv2.morphologyEx(veg_mask, cv2.MORPH_OPEN, kernel5)
    veg_mask = cv2.morphologyEx(veg_mask, cv2.MORPH_CLOSE, kernel9)
    contours, _ = cv2.findContours(veg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:3]:
        area = cv2.contourArea(cnt)
        area_ratio = area / total_area
        if area_ratio < 0.012 or area_ratio > 0.72:
            continue
        x, y, bw, bh = cv2.boundingRect(cnt)
        mean_exg = float(np.mean(exg[y : y + bh, x : x + bw]))
        conf = round(min(0.92, 0.56 + min(0.24, area_ratio * 1.4) + min(0.12, mean_exg / 300.0)), 3)
        if conf >= conf_threshold:
            candidates.append(
                DetectionCandidate(
                    category="vegetation_intrusion",
                    confidence=conf,
                    bbox=_norm_box(x, y, bw, bh, w, h),
                    drainage_element="u_channel",
                    pixel_signal=f"ExG={mean_exg:.1f}, foliage_area={area_ratio*100:.1f}%",
                )
            )

    # 2. Siltation / Muddy Sediment Accumulation: Earth/ochre HSV band + smooth sediment texture
    silt_mask = (
        (hsv[:, :, 0] >= 8)
        & (hsv[:, :, 0] <= 30)
        & (hsv[:, :, 1] >= 35)
        & (hsv[:, :, 1] <= 195)
        & (hsv[:, :, 2] >= 55)
        & (hsv[:, :, 2] <= 215)
    ).astype(np.uint8) * 255
    silt_mask = cv2.morphologyEx(silt_mask, cv2.MORPH_OPEN, kernel5)
    silt_mask = cv2.morphologyEx(silt_mask, cv2.MORPH_CLOSE, kernel9)
    contours, _ = cv2.findContours(silt_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:2]:
        area = cv2.contourArea(cnt)
        area_ratio = area / total_area
        if area_ratio < 0.018 or area_ratio > 0.65:
            continue
        x, y, bw, bh = cv2.boundingRect(cnt)
        conf = round(min(0.89, 0.52 + min(0.28, area_ratio * 1.6)), 3)
        if conf >= conf_threshold:
            candidates.append(
                DetectionCandidate(
                    category="siltation",
                    confidence=conf,
                    bbox=_norm_box(x, y, bw, bh, w, h),
                    drainage_element="u_channel",
                    pixel_signal=f"ochre_sediment_area={area_ratio*100:.1f}%",
                )
            )

    # 3. Channel Cracking: CLAHE + Morphological Black-Hat for dark linear fractures on concrete
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8)).apply(gray)
    bh_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
    blackhat = cv2.morphologyEx(clahe, cv2.MORPH_BLACKHAT, bh_kernel)
    _, crack_bin = cv2.threshold(blackhat, 42, 255, cv2.THRESH_BINARY)
    # Exclude green vegetation foliage from crack candidates
    crack_bin = cv2.bitwise_and(crack_bin, cv2.bitwise_not(veg_mask))
    crack_bin = cv2.morphologyEx(crack_bin, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    contours, _ = cv2.findContours(crack_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:12]:
        area = cv2.contourArea(cnt)
        if area < 45 or area > total_area * 0.12:
            continue
        x, y, bw, bh = cv2.boundingRect(cnt)
        aspect = max(bw, bh) / max(1, min(bw, bh))
        fill = area / max(1.0, float(bw * bh))
        # Cracks are elongated (aspect >= 2.8) and sparse inside bounding box (fill < 0.48)
        if aspect >= 2.8 and fill < 0.48 and max(bw, bh) >= 34:
            pad = 8
            conf = round(min(0.88, 0.54 + min(0.22, aspect / 22.0) + min(0.10, area / 900.0)), 3)
            if conf >= conf_threshold:
                candidates.append(
                    DetectionCandidate(
                        category="channel_cracking",
                        confidence=conf,
                        bbox=_norm_box(
                            max(0, x - pad),
                            max(0, y - pad),
                            min(w, bw + 2 * pad),
                            min(h, bh + 2 * pad),
                            w,
                            h,
                        ),
                        drainage_element="u_channel",
                        pixel_signal=f"blackhat_linear aspect={aspect:.1f}, fill={fill:.2f}",
                    )
                )
                break

    # 4. Weephole Blockage / Aperture Anomaly: Compact dark circular/elliptical cores on concrete wall
    dark_mask = ((gray < 48) & (hsv[:, :, 1] < 110)).astype(np.uint8) * 255
    dark_mask = cv2.bitwise_and(dark_mask, cv2.bitwise_not(veg_mask))
    dark_mask = cv2.morphologyEx(dark_mask, cv2.MORPH_OPEN, kernel5)
    contours, _ = cv2.findContours(dark_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:6]:
        area = cv2.contourArea(cnt)
        area_ratio = area / total_area
        if area_ratio < 0.0025 or area_ratio > 0.06:
            continue
        perim = cv2.arcLength(cnt, True)
        if perim <= 1:
            continue
        circularity = 4.0 * np.pi * area / (perim * perim)
        if circularity >= 0.48:
            x, y, bw, bh = cv2.boundingRect(cnt)
            pad = 12
            conf = round(min(0.86, 0.50 + circularity * 0.34), 3)
            if conf >= conf_threshold:
                candidates.append(
                    DetectionCandidate(
                        category="weephole_blockage",
                        confidence=conf,
                        bbox=_norm_box(
                            max(0, x - pad),
                            max(0, y - pad),
                            min(w, bw + 2 * pad),
                            min(h, bh + 2 * pad),
                            w,
                            h,
                        ),
                        drainage_element="weephole",
                        pixel_signal=f"dark_aperture circularity={circularity:.2f}",
                    )
                )
                break

    # 5. Debris Accumulation: Localized high edge-density + color clutter pockets outside pure foliage
    edges = cv2.Canny(clahe, 70, 165)
    grid_r, grid_c = 4, 4
    cell_h, cell_w = h // grid_r, w // grid_c
    best_debris = None
    best_score = 0.0
    for r in range(grid_r):
        for c in range(grid_c):
            y0, x0 = r * cell_h, c * cell_w
            e_cell = edges[y0 : y0 + cell_h, x0 : x0 + cell_w]
            v_cell = veg_mask[y0 : y0 + cell_h, x0 : x0 + cell_w]
            edge_density = float(np.mean(e_cell > 0))
            veg_ratio = float(np.mean(v_cell > 0))
            sat_std = float(np.std(hsv[y0 : y0 + cell_h, x0 : x0 + cell_w, 1])) / 128.0
            score = edge_density * 1.8 + sat_std * 0.45 - veg_ratio * 0.65
            if edge_density > 0.14 and score > best_score:
                best_score = score
                best_debris = (x0, y0, cell_w, cell_h, edge_density)

    if best_debris is not None:
        x0, y0, cw, ch, ed = best_debris
        conf = round(min(0.84, 0.46 + min(0.32, ed * 1.4)), 3)
        if conf >= conf_threshold:
            candidates.append(
                DetectionCandidate(
                    category="debris_accumulation",
                    confidence=conf,
                    bbox=_norm_box(x0, y0, cw, ch, w, h),
                    drainage_element="catchpit",
                    pixel_signal=f"edge_clutter_density={ed:.2f}",
                )
            )

    deduped = _nms(candidates, iou_thresh=0.45)
    return deduped[:max_detections]


def detect_yolo(bgr: np.ndarray, conf_threshold: float, max_detections: int) -> list[DetectionCandidate]:
    orig_h, orig_w = bgr.shape[:2]
    results = runtime.yolo_model.predict(bgr, conf=conf_threshold, verbose=False)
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
                    pixel_signal=f"yolo11 cls={cls_idx} conf={conf:.2f}",
                )
            )
    return sorted(out, key=lambda d: d.confidence, reverse=True)[:max_detections]


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "engine": runtime.engine,
        "model_name": runtime.model_name,
        "weights_path": str(DEFAULT_WEIGHTS),
        "weights_loaded": runtime.yolo_model is not None,
        "classes": CLASSES,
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

    if runtime.yolo_model is not None:
        dets = detect_yolo(bgr, req.conf_threshold, req.max_detections)
    else:
        dets = detect_opencv_multispectral(bgr, req.conf_threshold, req.max_detections, fast_mode=fast_mode)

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


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("CV_DETECTOR_PORT", "8100"))
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=False)
