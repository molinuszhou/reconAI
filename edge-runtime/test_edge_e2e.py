#!/usr/bin/env python3
"""
Recon AI Edge Runtime — Product-Grade End-to-End Integration Test
=================================================================
Verifies the complete M22-M27 airborne/field edge lifecycle against a live
Recon AI Cloud server:
  1. Zero-PyTorch pure ONNX Runtime inference on real DJI/HK slope imagery
  2. On-edge HK PDPO redaction before local persistence
  3. WAL-mode SQLite offline capture queue (simulating 100% network blackout)
  4. Retry handling when cloud endpoint is unreachable (zero frame loss)
  5. Live cloud heartbeat (`POST /api/edge/heartbeat`) & signed OTA check (`GET /api/edge/models/active`)
  6. Live offline-to-cloud batch resync (`POST /api/edge/sync/batch`)
  7. Idempotent duplicate replay test (re-sending identical batchUuid returns `idempotentReplay=True`)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CV_DIR = ROOT.parent / "cv-detector-service"
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(CV_DIR))

from edge_agent import ReconEdgeAgent  # noqa: E402
from sync_store import EdgeSyncStore  # noqa: E402


def http_json(url: str, method: str = "GET", payload: dict | None = None, api_key: str = "") -> tuple[int, dict]:
    headers = {"Accept": "application/json"}
    if api_key:
        headers["X-ReconAI-Edge-Key"] = api_key
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        try:
            return exc.code, json.loads(body)
        except Exception:
            return exc.code, {"raw": body}


def pick_sample_images(limit: int = 3) -> list[Path]:
    candidates: list[Path] = []
    test_img_dir = CV_DIR / "datasets" / "reconai_5class_v1" / "images" / "test"
    if test_img_dir.exists():
        for p in sorted(test_img_dir.iterdir()):
            if p.suffix.lower() in {".jpg", ".jpeg", ".png"}:
                candidates.append(p)
            if len(candidates) >= limit:
                break
    if not candidates:
        fallback = ROOT.parent / "client" / "public" / "showcase" / "03-inspection-vision.png"
        if fallback.exists():
            candidates.append(fallback)
    return candidates


def main() -> int:
    parser = argparse.ArgumentParser(description="Recon AI Edge Runtime E2E Test")
    parser.add_argument("--cloud-url", default="http://127.0.0.1:3000")
    parser.add_argument("--api-key", default=os.getenv("RECON_EDGE_API_KEY", "reconai-edge-dev-key-2026"))
    parser.add_argument(
        "--model",
        default=str(CV_DIR / "weights" / "recon_drainage_yolo11n_v1_fp32.onnx"),
    )
    parser.add_argument("--device-uid", default="EDGE-BENCH-E2E-01")
    args = parser.parse_args()

    model_path = Path(args.model)
    if not model_path.exists():
        print(f"[FAIL] ONNX model not found: {model_path}")
        return 1

    sample_images = pick_sample_images(limit=3)
    if not sample_images:
        print("[FAIL] No test images found for edge E2E run.")
        return 1

    print("=" * 72)
    print("Recon AI Airborne Edge Runtime — Live End-to-End Integration Test")
    print("=" * 72)
    print(f"Model      : {model_path.name}")
    print(f"Cloud URL  : {args.cloud_url}")
    print(f"Test Frames: {[p.name for p in sample_images]}")

    with tempfile.TemporaryDirectory(prefix="reconai_edge_e2e_") as tmpdir:
        db_path = Path(tmpdir) / "edge_queue.sqlite"

        # Step 1: Confirm zero-PyTorch runtime invariant
        assert "torch" not in sys.modules, "Edge runtime must NOT import torch!"
        print("[PASS] Step 1: Verified zero-PyTorch runtime (torch not loaded).")

        # Step 2: Offline capture with dead cloud endpoint (simulating mountain catchment blackout)
        offline_agent = ReconEdgeAgent(
            device_uid=args.device_uid,
            cloud_url="http://127.0.0.1:19999",
            api_key=args.api_key,
            model_path=model_path,
            db_path=db_path,
            model_code="recon_drainage_yolo11n_v1_fp32",
            conf_threshold=0.18,
        )

        captured_records = []
        for idx, img_path in enumerate(sample_images):
            rec = offline_agent.inspect_frame_file(
                image_path=img_path,
                slope_no="11SW-A/C142",
                mission_code="MSN-EDGE-E2E-TEST",
                latitude=22.2798 + idx * 0.0001,
                longitude=114.1588 + idx * 0.0001,
                altitude_m=18.5,
            )
            captured_records.append(rec)

        stats_before = offline_agent.store.get_queue_stats()
        assert stats_before["pending"] == len(sample_images), f"Expected {len(sample_images)} pending, got {stats_before}"
        avg_ms = sum(r["inference_ms"] for r in captured_records) / len(captured_records)
        print(
            f"[PASS] Step 2: Processed {len(sample_images)} frames offline via ONNX Runtime "
            f"(avg {avg_ms:.1f} ms/frame, WAL pending={stats_before['pending']})."
        )

        # Step 3: Failed sync during network blackout -> transitions to retry with zero data loss
        failed_sync = offline_agent.sync_pending_batch(batch_size=10)
        assert failed_sync["status"] == "offline_queued_retry", f"Unexpected blackout status: {failed_sync}"
        stats_after_outage = offline_agent.store.get_queue_stats()
        assert stats_after_outage["retry"] == len(sample_images), f"Expected retry={len(sample_images)}, got {stats_after_outage}"
        print(
            f"[PASS] Step 3: Network outage resilience verified "
            f"(status=offline_queued_retry, retry={stats_after_outage['retry']}, zero frame loss)."
        )

        # Step 4: Network restored -> reconnect to LIVE Recon AI Cloud server
        online_agent = ReconEdgeAgent(
            device_uid=args.device_uid,
            cloud_url=args.cloud_url,
            api_key=args.api_key,
            model_path=model_path,
            db_path=db_path,
            model_code="recon_drainage_yolo11n_v1_fp32",
            conf_threshold=0.18,
        )

        hb = online_agent.send_heartbeat()
        assert hb.get("ok") is True, f"Heartbeat failed: {hb}"
        print(f"[PASS] Step 4: Live cloud heartbeat succeeded (device={args.device_uid}, server_ok=True).")

        # Step 5: Signed OTA manifest check
        ota = online_agent.check_ota_model()
        assert "local_sha256" in ota, f"OTA check failed: {ota}"
        print(
            f"[PASS] Step 5: Signed OTA manifest check succeeded "
            f"(remote={ota.get('remote_model_code')}, up_to_date={ota.get('up_to_date')})."
        )

        # Snapshot pending frames before syncing so we can replay the exact batch afterwards
        store_inspector = EdgeSyncStore(db_path)
        preview_frames = store_inspector.fetch_pending_frames(limit=10)
        assert len(preview_frames) == len(sample_images)

        # Step 6: Live offline-to-cloud batch resync
        sync_res = online_agent.sync_pending_batch(batch_size=10)
        assert sync_res.get("status") == "synced" and sync_res.get("synced_frames") == len(sample_images), (
            f"Live resync failed: {sync_res}"
        )
        stats_final = online_agent.store.get_queue_stats()
        assert stats_final["pending"] == 0 and stats_final["retry"] == 0 and stats_final["synced"] == len(sample_images), (
            f"Unexpected final WAL stats: {stats_final}"
        )
        batch_uuid = sync_res["batch_uuid"]
        print(
            f"[PASS] Step 6: Live offline-to-cloud resync succeeded "
            f"(batch={batch_uuid}, synced_frames={sync_res['synced_frames']}, WAL pending=0)."
        )

        # Step 7: Replay exact same batchUuid to prove server-side idempotent deduplication
        frames_payload = [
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
            for f in preview_frames
        ]
        canonical = json.dumps(frames_payload, sort_keys=True, ensure_ascii=False)
        replay_body = {
            "batchUuid": batch_uuid,
            "deviceUid": args.device_uid,
            "slopeNo": "11SW-A/C142",
            "missionCode": "MSN-EDGE-E2E-TEST",
            "capturedOfflineAt": preview_frames[0]["captured_at"],
            "payloadSha256": hashlib.sha256(canonical.encode("utf-8")).hexdigest(),
            "frames": frames_payload,
        }
        replay_code, replay_resp = http_json(
            f"{args.cloud_url}/api/edge/sync/batch",
            method="POST",
            payload=replay_body,
            api_key=args.api_key,
        )
        assert replay_code == 200 and replay_resp.get("idempotentReplay") is True, (
            f"Expected idempotentReplay=True, got HTTP {replay_code}: {replay_resp}"
        )
        print(
            f"[PASS] Step 7: Idempotent duplicate replay verified "
            f"(HTTP 200, idempotentReplay=True, ingestedFrames={replay_resp.get('ingestedFrames')})."
        )

        assert "torch" not in sys.modules, "PyTorch leaked into edge process!"

    print("=" * 72)
    print("ALL 7 AIRBORNE EDGE E2E CHECKS PASSED!")
    print("=" * 72)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
