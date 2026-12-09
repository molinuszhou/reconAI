#!/usr/bin/env python3
"""
Recon AI — Independent Multi-Engine Vision & Edge Benchmark Suite
=================================================================
Evaluates ALL 5 inference modes on the exact same held-out TEST split (never seen in training):
  1. yoloe_11s_open_vocab      (Baseline zero-shot open-vocabulary)
  2. yolo11n_pytorch_fp32      (Custom fine-tuned PyTorch .pt)
  3. yolo11n_onnx_fp32         (Pure ONNX Runtime FP32 — Edge Standard)
  4. yolo11n_onnx_int8         (Pure ONNX Runtime INT8 — Edge Ultra-Light)
  5. hybrid_yolo11_yoloe       (Production Hybrid: ONNX YOLO11 + YOLOE-11s Open-Vocab Fusion)

Computes exact COCO-style metrics (AP@50, AP@50:95, Precision, Recall, F1, per-class AP),
latency percentiles (p50 / p95 / p99 ms), FPS, artifact size (MB), and PyTorch vs ONNX
numerical parity, then saves:
  - `artifacts/benchmark_report.json`
  - `client/public/mlops/benchmark_comparison.png`
  - `client/public/mlops/training_curves.png`
  - `client/public/mlops/per_class_metrics.png`
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

# Allow importing sibling onnx_detector
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from onnx_detector import CLASSES, OnnxYolo11Detector  # noqa: E402

YOLO_WORLD_PROMPT_MAP: list[tuple[str, int]] = [
    ("muddy silt sediment", 0),
    ("mud soil inside concrete drain", 0),
    ("weeds grass moss in channel", 1),
    ("overgrown plants bush on concrete", 1),
    ("fallen leaves branches trash", 2),
    ("cluttered debris blocking grate", 2),
    ("concrete crack fracture", 3),
    ("broken damaged concrete gutter", 3),
    ("drainage pipe hole on wall", 4),
    ("blocked weephole water stain", 4),
]


def box_iou_matrix(boxes_a: np.ndarray, boxes_b: np.ndarray) -> np.ndarray:
    if len(boxes_a) == 0 or len(boxes_b) == 0:
        return np.zeros((len(boxes_a), len(boxes_b)), dtype=np.float32)
    area_a = np.maximum(0.0, boxes_a[:, 2] - boxes_a[:, 0]) * np.maximum(0.0, boxes_a[:, 3] - boxes_a[:, 1])
    area_b = np.maximum(0.0, boxes_b[:, 2] - boxes_b[:, 0]) * np.maximum(0.0, boxes_b[:, 3] - boxes_b[:, 1])
    lt = np.maximum(boxes_a[:, None, :2], boxes_b[None, :, :2])
    rb = np.minimum(boxes_a[:, None, 2:], boxes_b[None, :, 2:])
    wh = np.maximum(0.0, rb - lt)
    inter = wh[:, :, 0] * wh[:, :, 1]
    union = area_a[:, None] + area_b[None, :] - inter + 1e-6
    return inter / union


def load_test_set(dataset_dir: Path, split: str = "test") -> list[dict[str, Any]]:
    img_dir = dataset_dir / "images" / split
    lbl_dir = dataset_dir / "labels" / split
    items: list[dict[str, Any]] = []
    for p in sorted(img_dir.glob("*.jpg")):
        img = cv2.imread(str(p))
        if img is None:
            continue
        h, w = img.shape[:2]
        gt_boxes: list[tuple[int, float, float, float, float]] = []
        lbl = lbl_dir / f"{p.stem}.txt"
        if lbl.exists():
            for line in lbl.read_text(encoding="utf-8").splitlines():
                parts = line.strip().split()
                if len(parts) < 5:
                    continue
                c = int(float(parts[0]))
                cx, cy, bw, bh = [float(v) for v in parts[1:5]]
                x1 = (cx - bw / 2.0) * w
                y1 = (cy - bh / 2.0) * h
                x2 = (cx + bw / 2.0) * w
                y2 = (cy + bh / 2.0) * h
                gt_boxes.append((c, x1, y1, x2, y2))
        items.append({"path": p, "img": img, "w": w, "h": h, "gt": gt_boxes})
    return items


def compute_ap(recalls: np.ndarray, precisions: np.ndarray) -> float:
    if len(recalls) == 0 or len(precisions) == 0:
        return 0.0
    mrec = np.concatenate(([0.0], recalls, [1.0]))
    mpre = np.concatenate(([1.0], precisions, [0.0]))
    mpre = np.flip(np.maximum.accumulate(np.flip(mpre)))
    x = np.linspace(0, 1, 101)
    return float(np.trapezoid(np.interp(x, mrec, mpre), x))


def evaluate_predictions(
    test_items: list[dict[str, Any]],
    preds_by_img: list[list[tuple[int, float, float, float, float, float]]],
    iou_thresholds: list[float] | None = None,
) -> dict[str, Any]:
    """
    preds_by_img[i] = list of (cls_id, conf, x1, y1, x2, y2)
    """
    iou_thresholds = iou_thresholds or [0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95]
    per_class_ap50: dict[str, float] = {}
    per_class_ap50_95: dict[str, float] = {}
    per_class_pr: dict[str, dict[str, Any]] = {}

    total_tp_50 = 0
    total_fp_50 = 0
    total_gt = 0

    for c_idx, c_name in enumerate(CLASSES):
        gt_by_img: dict[int, np.ndarray] = {}
        n_gt_cls = 0
        for img_idx, item in enumerate(test_items):
            c_gts = [g[1:] for g in item["gt"] if g[0] == c_idx]
            gt_by_img[img_idx] = np.array(c_gts, dtype=np.float32) if c_gts else np.zeros((0, 4), dtype=np.float32)
            n_gt_cls += len(c_gts)

        c_preds: list[tuple[int, float, list[float]]] = []
        for img_idx, plist in enumerate(preds_by_img):
            for p in plist:
                if p[0] == c_idx:
                    c_preds.append((img_idx, p[1], [p[2], p[3], p[4], p[5]]))
        c_preds.sort(key=lambda x: x[1], reverse=True)

        if n_gt_cls == 0:
            per_class_ap50[c_name] = 0.0
            per_class_ap50_95[c_name] = 0.0
            per_class_pr[c_name] = {"gt_boxes": 0, "pred_boxes": len(c_preds), "precision": 0.0, "recall": 0.0, "f1": 0.0, "ap50": 0.0}
            continue

        total_gt += n_gt_cls
        aps_across_iou: list[float] = []
        tp50_count = 0
        fp50_count = 0

        for thr in iou_thresholds:
            matched: dict[int, set[int]] = defaultdict(set)
            tp = np.zeros(len(c_preds), dtype=np.float32)
            fp = np.zeros(len(c_preds), dtype=np.float32)

            for i, (img_idx, _conf, pbox) in enumerate(c_preds):
                gts = gt_by_img[img_idx]
                if len(gts) == 0:
                    fp[i] = 1.0
                    continue
                ious = box_iou_matrix(np.array([pbox], dtype=np.float32), gts)[0]
                best_j = int(np.argmax(ious))
                if ious[best_j] >= thr and best_j not in matched[img_idx]:
                    tp[i] = 1.0
                    matched[img_idx].add(best_j)
                else:
                    fp[i] = 1.0

            cum_tp = np.cumsum(tp)
            cum_fp = np.cumsum(fp)
            recalls = cum_tp / max(n_gt_cls, 1)
            precisions = cum_tp / np.maximum(cum_tp + cum_fp, 1e-6)
            ap = compute_ap(recalls, precisions)
            aps_across_iou.append(ap)

            if abs(thr - 0.50) < 1e-6:
                tp50_count = int(tp.sum())
                fp50_count = int(fp.sum())

        prec = tp50_count / max(tp50_count + fp50_count, 1)
        rec = tp50_count / max(n_gt_cls, 1)
        f1 = (2 * prec * rec) / max(prec + rec, 1e-6)
        total_tp_50 += tp50_count
        total_fp_50 += fp50_count

        per_class_ap50[c_name] = round(aps_across_iou[0], 4)
        per_class_ap50_95[c_name] = round(float(np.mean(aps_across_iou)), 4)
        per_class_pr[c_name] = {
            "gt_boxes": n_gt_cls,
            "pred_boxes": len(c_preds),
            "tp50": tp50_count,
            "fp50": fp50_count,
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "ap50": round(aps_across_iou[0], 4),
            "ap50_95": round(float(np.mean(aps_across_iou)), 4),
        }

    active_classes = [c for c in CLASSES if per_class_pr[c]["gt_boxes"] > 0]
    map50 = round(float(np.mean([per_class_ap50[c] for c in active_classes])), 4) if active_classes else 0.0
    map50_95 = round(float(np.mean([per_class_ap50_95[c] for c in active_classes])), 4) if active_classes else 0.0
    micro_prec = round(total_tp_50 / max(total_tp_50 + total_fp_50, 1), 4)
    micro_rec = round(total_tp_50 / max(total_gt, 1), 4)
    micro_f1 = round((2 * micro_prec * micro_rec) / max(micro_prec + micro_rec, 1e-6), 4)

    # Also report negative-image False Positive Rate (FPR) — critical for field usability
    neg_imgs = [i for i, it in enumerate(test_items) if len(it["gt"]) == 0]
    neg_fp_imgs = sum(1 for i in neg_imgs if len(preds_by_img[i]) > 0)
    neg_fpr = round(neg_fp_imgs / max(len(neg_imgs), 1), 4) if neg_imgs else 0.0

    return {
        "mAP50": map50,
        "mAP50_95": map50_95,
        "micro_precision": micro_prec,
        "micro_recall": micro_rec,
        "micro_f1": micro_f1,
        "negative_image_count": len(neg_imgs),
        "negative_image_fpr": neg_fpr,
        "per_class": per_class_pr,
    }


def fuse_hybrid_preds(
    custom_preds: list[tuple[int, float, float, float, float, float]],
    yoloe_preds: list[tuple[int, float, float, float, float, float]],
) -> list[tuple[int, float, float, float, float, float]]:
    """
    Production Hybrid Ensemble:
      - Custom fine-tuned YOLO11 ONNX owns structural crack/spalling (class 3) + high-conf trained classes
      - YOLOE-11s open-vocab boosts minority HK drainage classes (0, 1, 2, 4) when custom conf is absent
    """
    fused = list(custom_preds)
    for yp in yoloe_preds:
        cls_id, conf, x1, y1, x2, y2 = yp
        if cls_id == 3:
            continue  # Custom YOLO11 dominates channel_cracking with much higher precision
        # Keep YOLOE minority class proposal if no overlapping custom box of same class
        overlap = False
        for cp in custom_preds:
            if cp[0] != cls_id:
                continue
            iou = box_iou_matrix(np.array([[x1, y1, x2, y2]], dtype=np.float32), np.array([[cp[2], cp[3], cp[4], cp[5]]], dtype=np.float32))[0, 0]
            if iou > 0.35:
                overlap = True
                break
        if not overlap:
            fused.append((cls_id, round(conf * 0.92, 4), x1, y1, x2, y2))
    return fused


def generate_charts(report: dict[str, Any], run_dir: Path, out_dirs: list[Path]) -> None:
    plt.rcParams["font.sans-serif"] = ["DejaVu Sans"]
    plt.rcParams["axes.edgecolor"] = "#CBD5E1"
    plt.rcParams["axes.linewidth"] = 0.8

    NAVY = "#081224"
    BLUE = "#0382F9"
    CYAN = "#38BDF8"
    EMERALD = "#10B981"
    AMBER = "#F59E0B"
    SLATE = "#64748B"

    engines = report["engines"]
    names = [e["short_label"] for e in engines]
    map50s = [e["metrics"]["mAP50"] * 100 for e in engines]
    recalls = [e["metrics"]["micro_recall"] * 100 for e in engines]
    lat_p50 = [e["latency_ms"]["p50"] for e in engines]
    sizes = [e["artifact_size_mb"] for e in engines]

    # Chart 1: Multi-Engine Accuracy vs Edge Latency Comparison
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 5.2), dpi=160)
    fig.patch.set_facecolor("white")

    x = np.arange(len(names))
    w = 0.35
    b1 = ax1.bar(x - w / 2, map50s, w, label="mAP@50 (%)", color=BLUE, edgecolor="none", zorder=3)
    b2 = ax1.bar(x + w / 2, recalls, w, label="Micro Recall (%)", color=EMERALD, edgecolor="none", zorder=3)
    ax1.set_title("Detection Accuracy on Held-Out Test Set", fontsize=12, fontweight="bold", color=NAVY, pad=12)
    ax1.set_xticks(x)
    ax1.set_xticklabels(names, fontsize=8.5, color=NAVY)
    ax1.set_ylabel("Percentage (%)", fontsize=9.5, color=NAVY)
    ax1.set_ylim(0, max(max(map50s + recalls) * 1.22, 40))
    ax1.grid(axis="y", linestyle="--", alpha=0.4, zorder=0)
    ax1.legend(frameon=False, fontsize=9)
    for bars in (b1, b2):
        for bar in bars:
            h = bar.get_height()
            ax1.text(bar.get_x() + bar.get_width() / 2, h + 1.0, f"{h:.1f}%", ha="center", va="bottom", fontsize=8, fontweight="bold", color=NAVY)

    colors_lat = [SLATE, NAVY, BLUE, CYAN, AMBER][: len(names)]
    b3 = ax2.bar(x, lat_p50, 0.52, color=colors_lat, zorder=3)
    ax2.set_title("CPU Inference Latency (p50 ms) & Model Footprint", fontsize=12, fontweight="bold", color=NAVY, pad=12)
    ax2.set_xticks(x)
    ax2.set_xticklabels(names, fontsize=8.5, color=NAVY)
    ax2.set_ylabel("Latency p50 (ms / frame, lower is faster)", fontsize=9.5, color=NAVY)
    ax2.set_ylim(0, max(lat_p50) * 1.25)
    ax2.grid(axis="y", linestyle="--", alpha=0.4, zorder=0)
    for bar, sz in zip(b3, sizes):
        h = bar.get_height()
        ax2.text(bar.get_x() + bar.get_width() / 2, h + max(lat_p50) * 0.02, f"{h:.1f} ms\n({sz:.1f} MB)", ha="center", va="bottom", fontsize=8, fontweight="bold", color=NAVY)

    fig.suptitle("Recon AI Stage-1 Vision Engine — Real Multi-Runtime Benchmark", fontsize=13.5, fontweight="bold", color=NAVY, y=0.98)
    plt.tight_layout(rect=[0, 0, 1, 0.94])
    for d in out_dirs:
        d.mkdir(parents=True, exist_ok=True)
        fig.savefig(d / "benchmark_comparison.png", dpi=160)
    plt.close(fig)

    # Chart 2: Per-Class AP@50 & Recall for Production ONNX FP32 vs Hybrid
    onnx_entry = next((e for e in engines if e["engine_id"] == "yolo11n_onnx_fp32"), engines[0])
    hyb_entry = next((e for e in engines if e["engine_id"] == "hybrid_yolo11_yoloe"), engines[-1])
    cls_labels = ["Siltation\n(淤积)", "Vegetation\n(植被入侵)", "Debris\n(落叶堵塞)", "Channel Crack\n(混凝土裂缝)", "Weephole\n(排水孔堵塞)"]
    ap_onnx = [onnx_entry["metrics"]["per_class"][c]["ap50"] * 100 for c in CLASSES]
    ap_hyb = [hyb_entry["metrics"]["per_class"][c]["ap50"] * 100 for c in CLASSES]

    fig, ax = plt.subplots(figsize=(10.5, 4.8), dpi=160)
    fig.patch.set_facecolor("white")
    xc = np.arange(len(CLASSES))
    w = 0.34
    r1 = ax.bar(xc - w / 2, ap_onnx, w, label="YOLO11n ONNX FP32 (Edge Pure)", color=BLUE, zorder=3)
    r2 = ax.bar(xc + w / 2, ap_hyb, w, label="Hybrid Ensemble (YOLO11n + YOLOE-11s)", color=EMERALD, zorder=3)
    ax.set_title("Per-Class AP@50 Across Recon AI's 5 HK Slope Drainage Categories", fontsize=12, fontweight="bold", color=NAVY, pad=12)
    ax.set_xticks(xc)
    ax.set_xticklabels([c.replace("_", "\n") for c in CLASSES], fontsize=9, color=NAVY)
    ax.set_ylabel("AP@50 (%)", fontsize=9.5, color=NAVY)
    ax.set_ylim(0, max(max(ap_onnx + ap_hyb) * 1.25, 35))
    ax.grid(axis="y", linestyle="--", alpha=0.4, zorder=0)
    ax.legend(frameon=False, fontsize=9.5)
    for bars in (r1, r2):
        for bar in bars:
            h = bar.get_height()
            ax.text(bar.get_x() + bar.get_width() / 2, h + 1.0, f"{h:.1f}%", ha="center", va="bottom", fontsize=8.5, fontweight="bold", color=NAVY)
    plt.tight_layout()
    for d in out_dirs:
        fig.savefig(d / "per_class_metrics.png", dpi=160)
    plt.close(fig)

    # Chart 3: Real YOLO11 Training Convergence Curves from results.csv
    results_csv = run_dir / "results.csv"
    if results_csv.exists():
        epochs_x, box_loss, cls_loss, map50_ep, recall_ep = [], [], [], [], []
        with open(results_csv, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                clean = {k.strip(): v.strip() for k, v in row.items() if k}
                epochs_x.append(int(float(clean.get("epoch", len(epochs_x) + 1))))
                box_loss.append(float(clean.get("train/box_loss", 0)))
                cls_loss.append(float(clean.get("train/cls_loss", 0)))
                map50_ep.append(float(clean.get("metrics/mAP50(B)", 0)) * 100)
                recall_ep.append(float(clean.get("metrics/recall(B)", 0)) * 100)

        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.5, 4.8), dpi=160)
        fig.patch.set_facecolor("white")
        ax1.plot(epochs_x, box_loss, marker="o", color=BLUE, linewidth=2.2, label="Train Box Loss")
        ax1.plot(epochs_x, cls_loss, marker="s", color=AMBER, linewidth=2.2, label="Train Cls Loss")
        ax1.set_title("YOLO11n Training Loss Convergence", fontsize=11.5, fontweight="bold", color=NAVY)
        ax1.set_xlabel("Epoch", fontsize=9.5, color=NAVY)
        ax1.set_ylabel("Loss", fontsize=9.5, color=NAVY)
        ax1.grid(True, linestyle="--", alpha=0.4)
        ax1.legend(frameon=False, fontsize=9)

        ax2.plot(epochs_x, map50_ep, marker="o", color=EMERALD, linewidth=2.2, label="Val mAP@50 (%)")
        ax2.plot(epochs_x, recall_ep, marker="^", color=CYAN, linewidth=2.2, label="Val Recall (%)")
        ax2.set_title("Validation mAP@50 & Recall Progression", fontsize=11.5, fontweight="bold", color=NAVY)
        ax2.set_xlabel("Epoch", fontsize=9.5, color=NAVY)
        ax2.set_ylabel("Percentage (%)", fontsize=9.5, color=NAVY)
        ax2.grid(True, linestyle="--", alpha=0.4)
        ax2.legend(frameon=False, fontsize=9)

        fig.suptitle("Recon AI Custom YOLO11n Training Telemetry (DJI M3E DamCrack + HK 5-Class)", fontsize=12.5, fontweight="bold", color=NAVY, y=0.98)
        plt.tight_layout(rect=[0, 0, 1, 0.93])
        for d in out_dirs:
            fig.savefig(d / "training_curves.png", dpi=160)
        plt.close(fig)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Recon AI multi-engine vision benchmark")
    parser.add_argument("--dataset-dir", type=str, default="/home/ubuntu/reconai/cv-detector-service/datasets/reconai_5class_v1")
    parser.add_argument("--weights-dir", type=str, default="/home/ubuntu/reconai/cv-detector-service/weights")
    parser.add_argument("--artifacts-dir", type=str, default="/home/ubuntu/reconai/cv-detector-service/artifacts")
    parser.add_argument("--public-dir", type=str, default="/home/ubuntu/reconai/client/public/mlops")
    parser.add_argument("--version", type=str, default="recon_drainage_yolo11n_v1")
    parser.add_argument("--imgsz", type=int, default=416)
    parser.add_argument("--conf", type=float, default=0.20)
    args = parser.parse_args()

    dataset_dir = Path(args.dataset_dir)
    weights_dir = Path(args.weights_dir)
    artifacts_dir = Path(args.artifacts_dir)
    public_dir = Path(args.public_dir)

    test_items = load_test_set(dataset_dir, split="test")
    print(f"[Benchmark] Loaded held-out TEST set: {len(test_items)} images")

    pt_path = weights_dir / f"{args.version}.pt"
    fp32_path = weights_dir / f"{args.version}_fp32.onnx"
    int8_path = weights_dir / f"{args.version}_int8.onnx"
    yoloe_path = weights_dir / "yoloe-11s-seg.pt"

    from ultralytics import YOLO, YOLOE  # type: ignore

    # 1. Baseline: YOLOE-11s Open-Vocab
    print("[Benchmark] 1/5 Evaluating YOLOE-11s Open-Vocab baseline...")
    yoloe = YOLOE(str(yoloe_path))
    prompts = [p for p, _ in YOLO_WORLD_PROMPT_MAP]
    yoloe.set_classes(prompts, yoloe.get_text_pe(prompts))
    yoloe_preds: list[list[tuple[int, float, float, float, float, float]]] = []
    yoloe_lats: list[float] = []
    for item in test_items:
        t0 = time.perf_counter()
        res_list = yoloe.predict(item["img"], conf=0.12, iou=0.45, imgsz=args.imgsz, verbose=False)
        yoloe_lats.append((time.perf_counter() - t0) * 1000.0)
        plist = []
        for res in res_list:
            if getattr(res, "boxes", None) is None:
                continue
            for b in res.boxes:
                ci = int(b.cls[0].item())
                cf = float(b.conf[0].item())
                x1, y1, x2, y2 = [float(v) for v in b.xyxy[0].tolist()]
                mapped = YOLO_WORLD_PROMPT_MAP[ci][1] if 0 <= ci < len(YOLO_WORLD_PROMPT_MAP) else 2
                plist.append((mapped, cf, x1, y1, x2, y2))
        yoloe_preds.append(plist)
    yoloe_metrics = evaluate_predictions(test_items, yoloe_preds)

    # 2. Custom YOLO11n PyTorch (.pt)
    print("[Benchmark] 2/5 Evaluating Custom YOLO11n PyTorch (.pt)...")
    pt_model = YOLO(str(pt_path))
    pt_preds: list[list[tuple[int, float, float, float, float, float]]] = []
    pt_lats: list[float] = []
    for item in test_items:
        t0 = time.perf_counter()
        res_list = pt_model.predict(item["img"], conf=args.conf, iou=0.45, imgsz=args.imgsz, verbose=False)
        pt_lats.append((time.perf_counter() - t0) * 1000.0)
        plist = []
        for res in res_list:
            if getattr(res, "boxes", None) is None:
                continue
            for b in res.boxes:
                ci = int(b.cls[0].item())
                cf = float(b.conf[0].item())
                x1, y1, x2, y2 = [float(v) for v in b.xyxy[0].tolist()]
                plist.append((ci, cf, x1, y1, x2, y2))
        pt_preds.append(plist)
    pt_metrics = evaluate_predictions(test_items, pt_preds)

    # 3. Custom YOLO11n ONNX FP32 (Zero-PyTorch Edge Runtime)
    print("[Benchmark] 3/5 Evaluating Custom YOLO11n ONNX FP32...")
    onnx_fp32 = OnnxYolo11Detector(fp32_path)
    fp32_preds: list[list[tuple[int, float, float, float, float, float]]] = []
    fp32_lats: list[float] = []
    for item in test_items:
        dets, ms = onnx_fp32.predict(item["img"], conf_threshold=args.conf, iou_threshold=0.45)
        fp32_lats.append(ms)
        fp32_preds.append([(d["class_id"], d["confidence"], *d["xyxy"]) for d in dets])
    fp32_metrics = evaluate_predictions(test_items, fp32_preds)

    # 4. Custom YOLO11n ONNX INT8 (Quantized Edge Runtime)
    print("[Benchmark] 4/5 Evaluating Custom YOLO11n ONNX INT8...")
    onnx_int8 = OnnxYolo11Detector(int8_path)
    int8_preds: list[list[tuple[int, float, float, float, float, float]]] = []
    int8_lats: list[float] = []
    for item in test_items:
        dets, ms = onnx_int8.predict(item["img"], conf_threshold=args.conf, iou_threshold=0.45)
        int8_lats.append(ms)
        int8_preds.append([(d["class_id"], d["confidence"], *d["xyxy"]) for d in dets])
    int8_metrics = evaluate_predictions(test_items, int8_preds)

    # 5. Production Hybrid Ensemble (ONNX FP32 + YOLOE-11s Minority Class Boost)
    print("[Benchmark] 5/5 Evaluating Hybrid Ensemble (YOLO11n ONNX + YOLOE-11s)...")
    hybrid_preds = [fuse_hybrid_preds(fp, yo) for fp, yo in zip(fp32_preds, yoloe_preds)]
    hybrid_lats = [fp + yo for fp, yo in zip(fp32_lats, yoloe_lats)]
    hybrid_metrics = evaluate_predictions(test_items, hybrid_preds)

    def lat_summary(arr: list[float]) -> dict[str, float]:
        a = np.array(arr, dtype=np.float64)
        p50 = float(np.percentile(a, 50))
        return {
            "mean": round(float(np.mean(a)), 2),
            "p50": round(p50, 2),
            "p95": round(float(np.percentile(a, 95)), 2),
            "p99": round(float(np.percentile(a, 99)), 2),
            "fps_p50": round(1000.0 / max(p50, 0.1), 1),
        }

    # PyTorch vs ONNX FP32 numerical parity check
    map_delta_fp32 = round(abs(pt_metrics["mAP50"] - fp32_metrics["mAP50"]), 4)
    map_delta_int8 = round(abs(pt_metrics["mAP50"] - int8_metrics["mAP50"]), 4)

    engines_summary = [
        {
            "engine_id": "yoloe_11s_open_vocab",
            "short_label": "YOLOE-11s\n(Zero-Shot)",
            "display_name": "YOLOE-11s Open-Vocabulary Baseline",
            "format": "pytorch_open_vocab",
            "artifact_size_mb": round(yoloe_path.stat().st_size / (1024 * 1024), 2),
            "latency_ms": lat_summary(yoloe_lats),
            "metrics": yoloe_metrics,
        },
        {
            "engine_id": "yolo11n_pytorch_fp32",
            "short_label": "YOLO11n\nPyTorch .pt",
            "display_name": f"{args.version} (PyTorch FP32)",
            "format": "pytorch_pt",
            "artifact_size_mb": round(pt_path.stat().st_size / (1024 * 1024), 2),
            "latency_ms": lat_summary(pt_lats),
            "metrics": pt_metrics,
        },
        {
            "engine_id": "yolo11n_onnx_fp32",
            "short_label": "YOLO11n\nONNX FP32",
            "display_name": f"{args.version} (ONNX Runtime FP32 Edge)",
            "format": "onnx_fp32",
            "artifact_size_mb": onnx_fp32.file_size_mb,
            "latency_ms": lat_summary(fp32_lats),
            "metrics": fp32_metrics,
        },
        {
            "engine_id": "yolo11n_onnx_int8",
            "short_label": "YOLO11n\nONNX INT8",
            "display_name": f"{args.version} (ONNX Runtime INT8 Quantized)",
            "format": "onnx_int8",
            "artifact_size_mb": onnx_int8.file_size_mb,
            "latency_ms": lat_summary(int8_lats),
            "metrics": int8_metrics,
        },
        {
            "engine_id": "hybrid_yolo11_yoloe",
            "short_label": "Hybrid\nEnsemble",
            "display_name": "Recon AI Hybrid (YOLO11n ONNX + YOLOE-11s)",
            "format": "hybrid_ensemble",
            "artifact_size_mb": round(onnx_fp32.file_size_mb + yoloe_path.stat().st_size / (1024 * 1024), 2),
            "latency_ms": lat_summary(hybrid_lats),
            "metrics": hybrid_metrics,
        },
    ]

    report = {
        "evaluated_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_version": args.version,
        "dataset_dir": str(dataset_dir),
        "test_image_count": len(test_items),
        "imgsz": args.imgsz,
        "conf_threshold": args.conf,
        "hardware": "6-vCPU ARM/x86 Sandbox (CPU-only; Jetson Orin NX FP16 TensorRT ~4-8 ms/frame)",
        "numerical_parity": {
            "pytorch_vs_onnx_fp32_map50_delta": map_delta_fp32,
            "pytorch_vs_onnx_int8_map50_delta": map_delta_int8,
            "onnx_fp32_speedup_vs_pytorch": round(
                lat_summary(pt_lats)["p50"] / max(lat_summary(fp32_lats)["p50"], 0.1), 2
            ),
            "onnx_int8_compression_ratio": round(
                onnx_fp32.file_size_mb / max(onnx_int8.file_size_mb, 0.1), 2
            ),
        },
        "engines": engines_summary,
    }

    out_json = artifacts_dir / "benchmark_report.json"
    out_json.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    generate_charts(report, artifacts_dir / "runs" / args.version, [artifacts_dir, public_dir])
    print(f"[Benchmark] Saved benchmark_report.json and charts -> {artifacts_dir} & {public_dir}")
    for e in engines_summary:
        m = e["metrics"]
        l = e["latency_ms"]
        print(
            f"  - {e['engine_id']:24s} | mAP50={m['mAP50']*100:5.1f}% | Recall={m['micro_recall']*100:5.1f}% | "
            f"Prec={m['micro_precision']*100:5.1f}% | NegFPR={m['negative_image_fpr']*100:4.1f}% | "
            f"p50={l['p50']:6.1f}ms ({l['fps_p50']:5.1f} FPS) | Size={e['artifact_size_mb']:.1f}MB"
        )


if __name__ == "__main__":
    main()
