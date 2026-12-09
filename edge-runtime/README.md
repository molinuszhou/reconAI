# Recon AI Airborne & Field Edge Runtime (M22–M27)

Zero-PyTorch, offline-first visual inspection edge runtime for **NVIDIA Jetson Orin NX / Orin Nano**, **DJI Manifold 3**, and ruggedized field edge laptops (`linux/arm64` & `linux/amd64`).

## Architecture Highlights

1. **Zero-PyTorch Inference Core**: Runs custom-trained `recon_drainage_yolo11n_v1` ONNX FP32/INT8 models via `onnxruntime` (or NVIDIA TensorRT FP16/INT8 engines on Jetson) without bundling multi-gigabyte PyTorch dependencies.
2. **On-Edge HK PDPO Privacy Compliance**: Automatically blurs faces and Hong Kong vehicle licence plates via OpenCV Haar cascades (`pdpo_redactor.py`) **before** frames are persisted to local disk or synchronized to the cloud.
3. **Offline-First SQLite WAL Store-and-Forward (`sync_store.py`)**: Every captured drone frame, quality gate score, bounding box list, and SHA-256 frame digest is atomically committed into WAL-mode SQLite (`edge_frames`, `sync_batches`, `ota_history`). Survives sudden power loss or 4G/5G dropouts in remote hillside catchments.
4. **Deterministic Idempotent Cloud Resync**: Batch payloads carry a deterministic `batch_uuid` and `idempotency_key`. Network timeouts, partial retries, and duplicate replays are safely deduplicated by the Recon AI Cloud server (`/api/edge/sync/batch`), ensuring zero duplicate inspection findings in MySQL.
5. **Signed OTA Model Updates**: Heartbeats (`POST /api/edge/heartbeat`) and active manifest polls (`GET /api/edge/models/active`) verify SHA-256 digests before switching edge weights.

## Quickstart

### 1. Build NVIDIA TensorRT Engine on Jetson Orin NX (JetPack 6 / TensorRT 10)

```bash
chmod +x ../cv-detector-service/artifacts/build_tensorrt_jetson.sh
../cv-detector-service/artifacts/build_tensorrt_jetson.sh \
  ../cv-detector-service/weights/recon_drainage_yolo11n_v1_fp32.onnx fp16
```

### 2. Run via Docker Compose (Edge Box / Jetson)

```bash
export RECON_CLOUD_URL="https://reconai.joyelleasia.com"
export RECON_EDGE_API_KEY="your-production-edge-api-key"
export RECON_EDGE_DEVICE_UID="jetson-orin-nx-hk-01"

docker compose -f docker-compose.edge.yml up -d
```

### 3. Run Standalone CLI Bench Verification

```bash
# Process a folder of DJI M3E / HK slope images offline and queue into WAL SQLite
python3 edge_agent.py \
  --model ../cv-detector-service/weights/recon_drainage_yolo11n_v1_fp32.onnx \
  --input-dir /path/to/dji_frames \
  --slope-no "11SW-A/C142" \
  --mission-code "MSN-EDGE-BENCH-01" \
  --cloud-url "http://127.0.0.1:3000" \
  --api-key "reconai-edge-dev-key-2026"
```

### 4. End-to-End Automated Test (Offline Capture -> Outage Retry -> Cloud Resync -> Idempotency)

```bash
python3 test_edge_e2e.py --cloud-url http://127.0.0.1:3000
```
