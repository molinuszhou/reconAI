# Recon AI — Stage-1 CV Detection Microservice (FastAPI + OpenCV / YOLO11)

本服务为 **Recon AI 两阶段视觉检测流水线** 的第一阶段独立 Python 推理微服务（默认监听 `http://127.0.0.1:8100`，Node 主服务可通过环境变量 `CV_DETECTOR_URL` 指定远程 GPU 服务器地址）。

## 双引擎自动切换机制

1. **冷启动零 GPU 引擎（当前默认在线运行）**：`opencv_multispectral_v1`
   - 实时计算拉普拉斯清晰度评分（`blur_score`）与亮度直方图曝光检测；
   - 基于超绿植被指数（ExG = 2G - R - B）+ HSV 掩膜分割 `vegetation_intrusion`；
   - 基于泥沙色域聚簇检测 `siltation`；
   - 基于 CLAHE + 形态学黑帽线性滤波检测混凝土渠道细裂缝 `channel_cracking`；
   - 基于暗孔圆度滤波检测挡土墙排水孔异常 `weephole_blockage`；
   - 基于局部边缘密度与色度熵检测杂物堆积 `debris_accumulation`。
2. **自定义 YOLO11 / YOLOv8 神经网络引擎（热插拔升级）**：`yolo11_ultralytics`
   - 在 Recon AI「开源数据集中心」一键导出经人工复核的 **YOLO11 训练集（`.zip`）**；
   - 运行 `python3 train_yolo11.py --data ./data.yaml --model yolo11s.pt --epochs 80`；
   - 将产出的 `best.pt` 放入 `cv-detector-service/weights/recon_drainage_yolo11.pt` 并调用 `POST /reload-weights`，无需改一行业务代码即可自动切换为自研神经网络推理！

## 接口列表

- `GET /health` — 返回当前激活引擎、模型名称、累计推理次数与最近耗时（ms）
- `POST /detect` — 供 Recon AI 后端 `visionAnalyzer.ts` 执行两阶段推理（Stage 1 候选框 + 真实模糊/曝光指标 → Stage 2 VLM 核验与 Geoguide 5 合规证据撰写）
- `POST /detect/frame` — 供飞控页面 `LiveVideoHud.tsx` 对 WebRTC / HLS / FPV 实时视频帧执行低延迟像素级检测框叠加
- `POST /reload-weights` — 热重载 `weights/recon_drainage_yolo11.pt`
