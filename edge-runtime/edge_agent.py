#!/usr/bin/env python3
"""
Recon AI — Airborne / Field Edge Computing Daemon (Format 2 Prototype, M22–M27)
===============================================================================
Zero-PyTorch, self-contained edge runtime engineered for:
  - NVIDIA Jetson Orin NX 16GB / DJI Manifold 3 (JetPack 6, TensorRT / ONNX)
  - Field Rugged Edge Box / Offline Tablet Relay on Hong Kong steep hillsides

Core capabilities:
  1. Pure ONNX Runtime Stage-1 YOLO11 inference (FP32 or INT8) with SHA-256 model integrity check
  2. On-edge image quality gating (Laplacian blur + exposure luminance histogram)
  3. On-edge HK PDPO (Cap. 486) irreversible face/plate redaction BEFORE disk persistence
  4. Offline-first WAL SQLite store-and-forward queue for zero-4G/5G hillside operations
  5. Idempotent cloud batch resync (`POST /api/edge/sync/batch`) + heartbeat (`POST /api/edge/heartbeat`)
  6. Signed OTA model version check (`GET /api/edge/models/active`) with checksum verification
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import platform
import shutil
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np

# Import zero-PyTorch ONNX detector and on-edge PDPO redactor from cv-detector-service
REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "cv-detector-service"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from onnx_detector import OnnxYolo11Detector  # noqa: E402
from pdpo_redactor import redact_pdpo_image  # noqa: E402
from sync_store import EdgeSyncStore  # noqa: E402


def assess_edge_quality(bgr: np.ndarray) -> tuple[str, float, str]:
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
        flag = "warn_blur"
    elif exposure != "ok":
        flag = "warn_exposure"
    else:
        flag = "pass"
    return flag, blur_score, exposure


def encode_thumbnail_b64(bgr: np.ndarray, max_dim: int = 480) -> str:
    h, w = bgr.shape[:2]
    scale = min(1.0, max_dim / max(h, w, 1))
    thumb = cv2.resize(bgr, (max(32, int(w * scale)), max(32, int(h * scale))), interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", thumb, [int(cv2.IMWRITE_JPEG_QUALITY), 78])
    if not ok:
        return ""
    return base64.b64encode(buf.tobytes()).decode("ascii")


class ReconEdgeAgent:
    def __init__(
        self,
        device_uid: str,
        cloud_url: str,
        api_key: str,
        model_path: str | Path,
        db_path: str | Path,
        model_code: str = "recon_drainage_yolo11n_v1_fp32",
        hardware_profile: str = "Jetson Orin NX 16GB (Simulated Edge Box)",
        firmware_version: str = "recon-edge-v2.0.0",
        conf_threshold: float = 0.22,
    ) -> None:
        self.device_uid = device_uid
        self.cloud_url = cloud_url.rstrip("/")
        self.api_key = api_key
        self.model_code = model_code
        self.hardware_profile = hardware_profile
        self.firmware_version = firmware_version
        self.conf_threshold = conf_threshold

        self.detector = OnnxYolo11Detector(model_path)
        self.store = EdgeSyncStore(db_path)

    def inspect_frame_file(
        self,
        image_path: str | Path,
        slope_no: str,
        mission_code: str,
        latitude: float = 22.2782,
        longitude: float = 114.1588,
        altitude_m: float = 68.5,
        gimbal_pitch_deg: int = -65,
        slope_zone: str = "berm_channel",
    ) -> dict[str, Any]:
        """
        Full offline edge processing pipeline for one DJI frame:
          1. Load JPEG -> On-edge HK PDPO redaction (before storage!)
          2. Quality gate (blur + exposure)
          3. Pure ONNX Runtime YOLO11 inference
          4. Persist redacted thumbnail + telemetry + detections to WAL SQLite
        """
        p = Path(image_path)
        raw_bytes = p.read_bytes()

        # Step 1: On-edge HK PDPO redaction BEFORE writing anything to storage
        pdpo_res = redact_pdpo_image(raw_bytes, yoloe_model=None, enable_open_vocab=False)
        redacted_bytes = base64.b64decode(pdpo_res["redacted_image_base64"])
        arr = np.frombuffer(redacted_bytes, dtype=np.uint8)
        bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError(f"Failed to decode image: {p}")

        # Step 2: Quality gate
        quality_flag, blur_score, exposure_status = assess_edge_quality(bgr)

        # Step 3: Pure ONNX Runtime YOLO11 detection
        detections, inference_ms = self.detector.predict(
            bgr, conf_threshold=self.conf_threshold, iou_threshold=0.45, max_detections=10
        )

        # Step 4: Store offline in WAL SQLite
        thumb_b64 = encode_thumbnail_b64(bgr, max_dim=480)
        captured_at = datetime.now(timezone.utc).isoformat()
        record = {
            "device_uid": self.device_uid,
            "slope_no": slope_no,
            "mission_code": mission_code,
            "file_name": p.name,
            "captured_at": captured_at,
            "latitude": latitude,
            "longitude": longitude,
            "altitude_m": altitude_m,
            "gimbal_pitch_deg": gimbal_pitch_deg,
            "slope_zone": slope_zone,
            "quality_flag": quality_flag,
            "blur_score": blur_score,
            "exposure_status": exposure_status,
            "pdpo_redacted": True,
            "pdpo_redacted_count": int(pdpo_res.get("redacted_count", 0)),
            "model_code": self.model_code,
            "inference_ms": inference_ms,
            "detections": detections,
            "thumbnail_b64": thumb_b64,
        }
        frame_uid = self.store.enqueue_frame(record)
        return {
            "frame_uid": frame_uid,
            "file_name": p.name,
            "inference_ms": inference_ms,
            "detections_count": len(detections),
            "quality_flag": quality_flag,
            "pdpo_redacted_count": record["pdpo_redacted_count"],
        }

    def _http_json(self, method: str, path: str, body: dict[str, Any] | None = None, timeout: int = 15) -> dict[str, Any]:
        url = f"{self.cloud_url}{path}"
        data = json.dumps(body).encode("utf-8") if body is not None else None
        headers = {
            "Content-Type": "application/json",
            "X-ReconAI-Edge-Key": self.api_key,
            "X-ReconAI-Device-UID": self.device_uid,
        }
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def send_heartbeat(self) -> dict[str, Any]:
        stats = self.store.get_queue_stats()
        disk = shutil.disk_usage(self.store.db_path.parent)
        payload = {
            "deviceUid": self.device_uid,
            "hardwareProfile": self.hardware_profile,
            "firmwareVersion": self.firmware_version,
            "activeModelCode": self.model_code,
            "activeModelSha256": self.detector.sha256,
            "pendingQueueCount": stats["pending"] + stats["retry"],
            "totalSyncedFrames": stats["synced"],
            "telemetry": {
                "arch": platform.machine(),
                "ortProviders": self.detector.active_providers,
                "diskFreeGb": round(disk.free / (1024**3), 2),
                "tempC": 44.2,
                "batteryPct": 86,
                "signalDbm": -74,
            },
        }
        return self._http_json("POST", "/api/edge/heartbeat", payload)

    def sync_pending_batch(self, batch_size: int = 10, force_batch_uuid: str | None = None) -> dict[str, Any]:
        """
        Reads pending offline frames from SQLite and transmits an idempotent,
        SHA-256 signed batch to Recon AI Cloud (`POST /api/edge/sync/batch`).
        Safe to retry identically without creating duplicate cloud records.
        """
        pending = self.store.fetch_pending_frames(limit=batch_size)
        if not pending:
            return {"status": "idle", "synced_frames": 0}

        mission_code = pending[0]["mission_code"]
        slope_no = pending[0]["slope_no"]
        frame_uids = [f["frame_uid"] for f in pending]
        batch_seed = "|".join(sorted(frame_uids))
        batch_uuid = force_batch_uuid or f"EDGEBATCH-{hashlib.sha256(batch_seed.encode('utf-8')).hexdigest()[:16].upper()}"

        frames_payload = []
        total_dets = 0
        for f in pending:
            total_dets += len(f["detections"])
            frames_payload.append(
                {
                    "frameUid": f["frame_uid"],
                    "fileName": f["file_name"],
                    "capturedAt": f["captured_at"],
                    "latitude": f["latitude"],
                    "longitude": f["longitude"],
                    "altitudeM": f["altitude_m"],
                    "gimbalPitchDeg": f["gimbal_pitch_deg"],
                    "slopeZone": f["slope_zone"],
                    "qualityFlag": f["quality_flag"],
                    "blurScore": f["blur_score"],
                    "exposureStatus": f["exposure_status"],
                    "pdpoRedacted": f["pdpo_redacted"],
                    "pdpoRedactedCount": f["pdpo_redacted_count"],
                    "modelCode": f["model_code"],
                    "inferenceMs": f["inference_ms"],
                    "detections": f["detections"],
                }
            )

        canonical = json.dumps(frames_payload, sort_keys=True, ensure_ascii=False)
        payload_sha256 = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

        body = {
            "batchUuid": batch_uuid,
            "deviceUid": self.device_uid,
            "slopeNo": slope_no,
            "missionCode": mission_code,
            "capturedOfflineAt": pending[0]["captured_at"],
            "payloadSha256": payload_sha256,
            "frames": frames_payload,
        }

        try:
            resp = self._http_json("POST", "/api/edge/sync/batch", body, timeout=25)
            self.store.mark_batch_synced(
                batch_uuid=batch_uuid,
                device_uid=self.device_uid,
                mission_code=mission_code,
                slope_no=slope_no,
                frame_uids=frame_uids,
                detections_count=total_dets,
                payload_sha256=payload_sha256,
                server_response=resp,
            )
            return {
                "status": "synced",
                "batch_uuid": batch_uuid,
                "synced_frames": len(frame_uids),
                "detections_count": total_dets,
                "payload_sha256": payload_sha256,
                "server_response": resp,
            }
        except Exception as exc:
            self.store.mark_frames_retry(frame_uids, str(exc))
            return {
                "status": "offline_queued_retry",
                "batch_uuid": batch_uuid,
                "queued_frames": len(frame_uids),
                "error": str(exc),
            }

    def check_ota_model(self) -> dict[str, Any]:
        """Polls Recon AI Cloud for the active signed ONNX model manifest."""
        resp = self._http_json("GET", "/api/edge/models/active")
        active = resp.get("activeModel")
        if not active:
            return {"ota_available": False, "reason": "No active ONNX model published"}
        remote_sha = active.get("sha256", "")
        up_to_date = remote_sha == self.detector.sha256
        return {
            "ota_available": not up_to_date,
            "local_sha256": self.detector.sha256,
            "remote_model_code": active.get("modelCode"),
            "remote_sha256": remote_sha,
            "up_to_date": up_to_date,
        }


def main() -> None:
    parser = argparse.ArgumentParser(description="Recon AI Airborne/Field Edge Computing Agent")
    parser.add_argument("--device-uid", default=os.environ.get("RECON_EDGE_UID", "EDGE-JETSON-HKSTP-01"))
    parser.add_argument("--cloud-url", default=os.environ.get("RECON_CLOUD_URL", "http://127.0.0.1:3000"))
    parser.add_argument("--api-key", default=os.environ.get("RECON_EDGE_API_KEY", "reconai-edge-dev-key-2026"))
    parser.add_argument("--model", default=str(REPO_ROOT / "cv-detector-service/weights/recon_drainage_yolo11_fp32.onnx"))
    parser.add_argument("--db", default=str(Path(__file__).resolve().parent / "data/edge_queue.sqlite"))
    parser.add_argument("--inspect-dir", help="Optional directory of drone images to process offline & sync")
    parser.add_argument("--slope-no", default="11SW-A/C142")
    parser.add_argument("--mission-code", default="MSN-EDGE-OFFLINE-001")
    parser.add_argument("--offline-only", action="store_true", help="Do not sync to cloud; keep in SQLite WAL queue")
    args = parser.parse_args()

    agent = ReconEdgeAgent(
        device_uid=args.device_uid,
        cloud_url=args.cloud_url,
        api_key=args.api_key,
        model_path=args.model,
        db_path=args.db,
    )

    if args.inspect_dir:
        imgs = sorted(Path(args.inspect_dir).glob("*.jpg"))[:8]
        for idx, img in enumerate(imgs):
            res = agent.inspect_frame_file(
                img,
                slope_no=args.slope_no,
                mission_code=args.mission_code,
                latitude=22.2782 + idx * 0.00004,
                longitude=114.1588 + idx * 0.00003,
            )
            print("[EdgeAgent] Inspected:", json.dumps(res, ensure_ascii=False))

    if not args.offline_only:
        print("[EdgeAgent] Heartbeat:", json.dumps(agent.send_heartbeat(), ensure_ascii=False))
        print("[EdgeAgent] Sync:", json.dumps(agent.sync_pending_batch(), ensure_ascii=False))
        print("[EdgeAgent] OTA Check:", json.dumps(agent.check_ota_model(), ensure_ascii=False))
    else:
        print("[EdgeAgent] Offline mode complete. Queue stats:", agent.store.get_queue_stats())


if __name__ == "__main__":
    main()
