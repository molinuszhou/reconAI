#!/usr/bin/env python3
"""
Recon AI — Ultralytics YOLO11 Drainage Defect Fine-Tuning Script
================================================================
1. Export your human-reviewed YOLO11 training package (.zip) from Recon AI Datasets page.
2. Unzip it so `data.yaml` sits alongside `images/` and `labels/`.
3. Run:
   python3 train_yolo11.py --data ./reconai_yolo11_export/data.yaml --model yolo11s.pt --epochs 80
4. Copy `runs/detect/reconai_drainage/weights/best.pt` to:
   `cv-detector-service/weights/recon_drainage_yolo11.pt`
   and call `POST http://127.0.0.1:8100/reload-weights` to activate neural inference!
"""

import argparse
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune YOLO11 on Recon AI HK slope drainage dataset")
    parser.add_argument("--data", type=str, required=True, help="Path to exported data.yaml")
    parser.add_argument("--model", type=str, default="yolo11s.pt", help="Base YOLO11 checkpoint (yolo11n/s/m.pt)")
    parser.add_argument("--epochs", type=int, default=80)
    parser.add_argument("--imgsz", type=int, default=1024, help="High-res input for small weepholes & hairline cracks")
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--device", type=str, default="0", help="GPU id (e.g. '0') or 'cpu'")
    parser.add_argument("--export-onnx", action="store_true", help="Also export ONNX for DJI Edge / Jetson TensorRT")
    args = parser.parse_args()

    from ultralytics import YOLO  # type: ignore

    data_path = Path(args.data).resolve()
    if not data_path.exists():
        raise FileNotFoundError(f"data.yaml not found: {data_path}")

    model = YOLO(args.model)
    results = model.train(
        data=str(data_path),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        project="runs/detect",
        name="reconai_drainage",
        exist_ok=True,
        patience=20,
        mosaic=0.8,
        mixup=0.1,
        hsv_h=0.015,
        hsv_s=0.4,
        hsv_v=0.35,
    )

    best_pt = Path(results.save_dir) / "weights" / "best.pt"
    print(f"\n[ReconAI] Training complete! Best checkpoint: {best_pt}")

    if args.export_onnx and best_pt.exists():
        best_model = YOLO(str(best_pt))
        onnx_path = best_model.export(format="onnx", imgsz=args.imgsz, dynamic=True, simplify=True)
        print(f"[ReconAI] Exported ONNX for edge deployment: {onnx_path}")


if __name__ == "__main__":
    main()
