# ==============================================================================
# Recon AI — Python Stage-1 CV Detector (YOLOE-11s / YOLO11) + Rapid 3D Modeler
# Build CPU (default): docker build -t reconai-cv ./cv-detector-service
# Build GPU (AWS G5/G6): docker build --build-arg TORCH_DEVICE=cu124 -t reconai-cv-gpu ./cv-detector-service
# ==============================================================================

FROM python:3.12-slim
WORKDIR /app

ARG TORCH_DEVICE=cpu
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV CV_DETECTOR_PORT=8100
ENV PUBLISHED_MODELS_DIR=/data/published_models

# OpenCV & Pillow runtime dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
      libgl1 libglib2.0-0 libsm6 libxext6 libxrender1 curl ca-certificates git \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Install PyTorch (CPU or CUDA 12.4) + Ultralytics YOLO11/YOLOE + CLIP
RUN if [ "$TORCH_DEVICE" = "cpu" ]; then \
      pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch torchvision; \
    else \
      pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cu124 torch torchvision; \
    fi \
    && pip install --no-cache-dir ultralytics \
    && pip install --no-cache-dir git+https://github.com/ultralytics/CLIP.git

COPY app.py photogrammetry.py pdpo_redactor.py onnx_detector.py ./
RUN mkdir -p /app/weights /app/artifacts /data/published_models
COPY weights/model_manifest.json /app/weights/model_manifest.json
COPY artifacts/benchmark_report.json /app/artifacts/benchmark_report.json

EXPOSE 8100

HEALTHCHECK --interval=25s --timeout=8s --start-period=45s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8100/health || exit 1

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8100", "--workers", "1"]
