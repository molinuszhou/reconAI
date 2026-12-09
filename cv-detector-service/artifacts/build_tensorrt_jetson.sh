#!/usr/bin/env bash
# ==============================================================================
# Recon AI — NVIDIA Jetson Orin NX / DJI Manifold 3 TensorRT 10 Engine Builder
# ==============================================================================
# Target Hardware: Jetson Orin NX 16GB (JetPack 6.x / CUDA 12.x / TensorRT 10)
# Usage:
#   chmod +x build_tensorrt_jetson.sh
#   ./build_tensorrt_jetson.sh ./recon_drainage_yolo11n_v1_fp32.onnx fp16
#   ./build_tensorrt_jetson.sh ./recon_drainage_yolo11n_v1_fp32.onnx int8
# ==============================================================================
set -euo pipefail

ONNX_MODEL="${1:-recon_drainage_yolo11n_v1_fp32.onnx}"
PRECISION="${2:-fp16}"
ENGINE_OUT="${ONNX_MODEL%.onnx}_${PRECISION}_orin.engine"

if ! command -v trtexec >/dev/null 2>&1; then
  echo "[ERROR] trtexec not found. Ensure /usr/src/tensorrt/bin is in PATH on Jetson."
  exit 1
fi

echo "[ReconAI Edge] Building TensorRT engine (${PRECISION}) for ${ONNX_MODEL} -> ${ENGINE_OUT}"

if [[ "${PRECISION}" == "int8" ]]; then
  trtexec \
    --onnx="${ONNX_MODEL}" \
    --saveEngine="${ENGINE_OUT}" \
    --fp16 --int8 --best \
    --workspace=4096 \
    --minShapes=images:1x3x416x416 \
    --optShapes=images:1x3x416x416 \
    --maxShapes=images:4x3x416x416 \
    --avgRuns=100 --warmUp=2000
else
  trtexec \
    --onnx="${ONNX_MODEL}" \
    --saveEngine="${ENGINE_OUT}" \
    --fp16 \
    --workspace=4096 \
    --minShapes=images:1x3x416x416 \
    --optShapes=images:1x3x416x416 \
    --maxShapes=images:4x3x416x416 \
    --avgRuns=100 --warmUp=2000
fi

sha256sum "${ENGINE_OUT}" > "${ENGINE_OUT}.sha256"
echo "[ReconAI Edge] Built and signed TensorRT engine: ${ENGINE_OUT}"
