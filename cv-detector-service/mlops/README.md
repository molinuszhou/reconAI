# Recon AI YOLO11 主动学习与长尾重训流水线（MLOps v2）

针对 `reconai_5class_v1` 基准中 4 类香港排水细分缺陷（`siltation`、`vegetation_intrusion`、`debris_accumulation`、`weephole_blockage`）样本稀缺的长尾问题，本目录提供**三步可复现重训闭环**：

## 第 1 步：导出已人工复核的真机航拍训练集

在 Recon AI 控制台（`/datasets` 或 `/ai-edge`）点击下载，或直接请求：

```bash
curl -H "Authorization: Bearer <JWT_TOKEN>" \
  "https://www.reconaigeo.com/api/datasets/export/yolo11.zip?scope=human_verified_only&hardNegatives=1" \
  -o reconai_export_hk_verified.zip
```

> 说明：`rejected_fp`（工程师驳回的误报帧）会自动导出为空 `.txt` 难负样本；`not_observable`（盲区）自动排除，避免污染检测器语义。

## 第 2 步：合并、SHA-256 去重并执行训练集长尾平衡过采样

```bash
python cv-detector-service/mlops/dataset_builder.py \
  --ingest-export reconai_export_hk_verified.zip \
  --commercial-only \
  --min-class-train-boxes 150 \
  --out-dir cv-detector-service/datasets/reconai_5class_v2
```

- 默认全部使用仓库相对路径，可在 Linux / Windows / AWS GPU 实例直接运行。
- 仅在 `train` 集上执行确定性增强（水平翻转、雨雾低对比度、阴天压暗、阴影提亮、轻微模糊），绝不泄漏至 `val` / `test`。
- 自动输出 `dataset_readiness_report.json`，统计每类真实唯一影像数、相对 500 张/类生产目标的缺口与类别不均衡比例。

## 第 3 步：GPU 生产级 YOLO11s 训练 + mAP@50 回归门禁导出

```bash
python cv-detector-service/mlops/train_and_export.py \
  --data cv-detector-service/datasets/reconai_5class_v2/data.yaml \
  --profile prod-gpu-v2 \
  --version recon_drainage_yolo11s_v2 \
  --min-map50-gate 0.35
```

- `--profile prod-gpu-v2` 预设：`yolo11s.pt`、`imgsz=640`、`epochs=100`、`copy_paste=0.15`、`mixup=0.10`、`close_mosaic=15`、`cls=1.2`。
- `--min-map50-gate`：若验证集 `mAP@50` 未达门禁，仅保存带版本号的 `.pt` / `.onnx` 归档，不覆盖现网 `recon_drainage_yolo11*.onnx`（可加 `--force` 强行覆盖）。
- 导出完成后在 `/ai-edge` 页面点击「同步磁盘实训产物」即可热切换并向边缘节点下发 OTA。
