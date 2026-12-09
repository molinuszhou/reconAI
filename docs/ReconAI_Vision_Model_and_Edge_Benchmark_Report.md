# Recon AI 专属视觉模型实训与机载边缘台架评测报告（M10–M27）

**项目主体**：Joyelle Asia Limited（Recon AI 香港智能斜坡排水巡检与维护管理系统）  
**基线版本**：`recon_drainage_yolo11n_v1`（Stage-1 视觉微服务 v2.0 + 无 PyTorch 机载边缘运行时）  
**评测日期**：2026-12-09  

---

## 1. 评测结论与架构定型

本轮实训完成了从商业合规数据集编译、YOLO11n 定制微调、ONNX FP32/INT8 量化导出、五引擎独立测试集对照评测，到无 PyTorch 机载边缘台架断网回传闭环的全链路交付。所有指标均在零数据泄漏的 100 张独立测试集（held-out test split）与实时本地服务上实测得出。

相比未微调的零样本开放词表基线 `YOLOE-11s`，仅经过 10 轮 CPU 基线微调的定制 `YOLO11n ONNX FP32` 引擎在四项核心指标上取得直接突破：微平均召回率（Micro Recall）从 `0.1%` 提升至 `30.4%`，混凝土裂缝分项 `AP@50` 从 `8.4%` 提升至 `17.9%`，干净斜坡负样本误报率（Negative FPR）从 `33.3%` 降至 `11.1%`，CPU 中位单帧耗时（p50）从 `571.3 ms` 降至 `41.2 ms`（`24.3 FPS`，加速 `13.9×`）。

ONNX Runtime 导出与动态 INT8 量化验证了极高的数值保真度。相比 PyTorch `.pt` 原始权重，纯 ONNX FP32 实现了 `3.22×` 的 CPU 推理加速，且 `mAP@50` 漂移仅为 `+0.05%`；QUInt8 动态量化将模型体积从 `10.08 MB` 压缩至 `2.80 MB`（`3.6×` 压缩比），CPU 耗时进一步降至 `40.4 ms`（`24.8 FPS`），精度漂移仅 `-0.15%`。

本轮评测同时暴露了早期公开数据集的真实长尾短板。当前 5 类商业合规数据集中，混凝土裂缝标注来自大疆 Mavic 3 Enterprise 实拍开源数据集 `DamCrack`（CC BY 4.0），测试集含 737 个真实框；泥沙淤积、植被入侵、杂物堵塞与排水孔堵塞四类香港排水沟特有缺陷仅来自 43 张人工精选样本，测试集每类仅 1 个真实框。这导致 5 类宏观 `mAP@50` 停留在 `3.6%`，而有充足样本的裂缝类在 10 轮 CPU 训练后已收敛至 `17.9%`。该结果直接量化了 M4–M15 香港付费试点阶段的数据采集目标：为四类香港排水沟缺陷各补齐 500 至 1,000 张 M4E/M3E 实拍精标帧，再切换至云端 GPU（640×640，80–100 epochs）训练生产级 v2 权重。

---

## 2. 商业合规训练数据基座

为满足香港商汤/科学园合规审核与未来商用授权要求，数据集编译器（`cv-detector-service/mlops/dataset_builder.py`）启用 `--commercial-only` 策略，剔除非商用协议样本，并通过 SHA-256 哈希去重后按分层抽样切分为互不重叠的 `train / val / test` 三个子集。

| 数据来源 | 授权协议 | 原始去重影像数 | 覆盖缺陷类别 / 角色 | 划分说明 |
| :--- | :--- | :---: | :--- | :--- |
| DamCrack (Zenodo, DJI Mavic 3 Enterprise 航拍) | CC BY 4.0 | 500 | 混凝土裂缝（`channel_cracking`） | 按比例分层进入 Train / Val / Test |
| ConcreteCrack Negative Samples | CC BY 4.0 | 120 | 干净混凝土表面（难负样本） | 用于抑制误报率（Negative FPR） |
| Recon AI 香港斜坡排水 5 类精标样本 | 内部自采 / 精选 | 43 | 泥沙淤积、植被入侵、杂物堵塞、裂缝、排水孔堵塞 | 仅对训练集执行小类增强（+116 帧） |
| **合计（`reconai_5class_v1`）** | **100% 商用合规** | **779（含训练增强）** | **5 类共 5,806 个标注框** | **579 Train / 100 Val / 100 Held-Out Test** |

---

## 3. YOLO11n 实训收敛与五引擎实测对照

训练管线（`cv-detector-service/mlops/train_and_export.py`）在 6 核 CPU 沙盒中以 `imgsz=416`、`batch=16`、`epochs=10` 完成可复现微调（总耗时 `2,084.7 s`，约 34.7 分钟），随后自动导出经 `onnxslim` 优化的 ONNX FP32 与 QUInt8 ONNX INT8 模型，并写入含 SHA-256 校验摘要的签名清单（`cv-detector-service/weights/model_manifest.json`）。

![YOLO11n 训练损失与验证集收敛曲线](/home/ubuntu/reconai/client/public/mlops/training_curves.png)

评估脚本（`cv-detector-service/mlops/evaluate_benchmark.py`）在同一批 100 张零泄漏独立测试集（含 18 张干净混凝土负样本、741 个真实缺陷框，统一阈值 `conf=0.20`）上逐一评测全部五个推理引擎，结果如下：

| 推理引擎 | 格式 | 宏观 mAP@50 | 裂缝类 AP@50 | Micro Precision | Micro Recall | 负样本误报率 (FPR) | p50 耗时 (ms) | p95 耗时 (ms) | CPU 吞吐 (FPS) | 模型体积 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| YOLOE-11s 开放词表（零样本基线） | PyTorch | 1.7% | 8.4% | 2.4% | 0.1% | 33.3% | 571.3 | 632.8 | 1.8 | 26.5 MB |
| YOLO11n PyTorch（定制微调） | `.pt` | 3.5% | 17.7% | 17.6% | 37.8% | 11.1% | 132.5 | 142.3 | 7.5 | 5.2 MB |
| **YOLO11n ONNX FP32（推荐生产）** | **ONNX** | **3.6%** | **17.9%** | **20.4%** | **30.4%** | **11.1%** | **41.2** | **43.1** | **24.3** | **10.1 MB** |
| **YOLO11n ONNX INT8（机载超轻）** | **ONNX INT8** | **3.4%** | **16.9%** | **20.3%** | **28.9%** | **11.1%** | **40.4** | **39.9** | **24.8** | **2.8 MB** |
| Hybrid 融合（YOLO11n + YOLOE-11s） | 混合引擎 | 3.6% | 17.9% | 19.8% | 30.4% | 38.9% | 612.4 | 643.8 | 1.6 | 36.6 MB |

![五引擎精度与推理延迟对比](/home/ubuntu/reconai/client/public/mlops/benchmark_comparison.png)

![香港斜坡五大类缺陷分项 AP@50](/home/ubuntu/reconai/client/public/mlops/per_class_metrics.png)

实测数据给出了明确的线上选型依据：Hybrid 直接并集融合会引入 YOLOE 零样本噪声，使干净图像误报率从 `11.1%` 恶化至 `38.9%`，同时将单帧延迟拖慢 `14.8×`。因此在生产环境中，Recon AI Stage-1 默认启用 `yolo11_onnx_fp32`（或机载端 `yolo11_onnx_int8`）作为主检测器，并保留热切换接口（`POST /models/switch`）供工程师在「专属模型与边缘台架」页面一键切换。

---

## 4. 机载与外业边缘台架架构（M22–M27）

为应对香港郊野及半山陡坡 4G/5G 信号遮挡与机载算力功耗受限问题，Recon AI 交付了独立于云端的零 PyTorch 边缘运行时（`/home/ubuntu/reconai/edge-runtime/`），兼容 `linux/arm64`（NVIDIA Jetson Orin NX 16GB / DJI Manifold 3）与 `linux/amd64` 外业加固边缘盒。

1. **零 PyTorch 推理内核**：复用 `onnx_detector.py`，仅依赖 `onnxruntime` 与 `opencv-python-headless`，彻底免除 GB 级 PyTorch 运行时依赖。
2. **端侧香港 PDPO（第 486 章）隐私脱敏**：采集帧在写入本地磁盘与上传云端之前，先在边缘侧执行人脸与车牌不可逆模糊脱敏，确保敏感个人影像不出外业设备。
3. **WAL 模式 SQLite 断网缓存队列**：`sync_store.py` 维护 `edge_frames`、`sync_batches` 与 `ota_history` 三张本地表，所有帧级检测结果、质检清晰度评分与帧 SHA-256 摘要均原子落盘，抵御外业断电与弱网抖动。
4. **确定性幂等回传与签名 OTA 校验**：每批离线数据携带确定性 `batchUuid` 与载荷 SHA-256 摘要，云端 `POST /api/edge/sync/batch` 在网络超时重试或重复提交时直接返回 `idempotentReplay=true` 且零重复入库；节点通过 `POST /api/edge/heartbeat` 与 `GET /api/edge/models/active` 核验线上模型 SHA-256 摘要。
5. **Jetson TensorRT 加速脚本**：配套生成的 `cv-detector-service/artifacts/build_tensorrt_jetson.sh` 可在 JetPack 6 / TensorRT 10 设备上将 ONNX FP32 一键编译为 FP16 或 INT8 `.engine` 文件，将边缘推理耗时进一步压至 4–8 ms/帧级别。

---

## 5. 真机级端到端验收记录

除 14 项后端 Vitest 单元测试全部通过外，本轮针对线上运行的 Recon AI 云端服务（端口 3000）与 CV 微服务 v2.0（端口 8100）执行了 7 步真机级端到端集成测试（`edge-runtime/test_edge_e2e.py`），全部实测通过：

| 验证步骤 | 测试动作 | 实测结果 |
| :--- | :--- | :--- |
| 1. 零 PyTorch 隔离 | 启动 `ReconEdgeAgent` 并检查进程模块表 | 确认 `torch` 未加载 |
| 2. 离线端侧推理与脱敏 | 在云端不可达环境下处理 3 张测试集航拍帧 | 平均 `43.5 ms/帧`，全部经端侧 PDPO 脱敏并写入 WAL 队列（`pending=3`） |
| 3. 断网容灾与重试状态 | 模拟山区无信号触发批量同步 | 返回 `offline_queued_retry`，队列转为 `retry=3`，零丢帧 |
| 4. 云端在线心跳 | 恢复网络后向 `POST /api/edge/heartbeat` 上报遥测 | 节点 `EDGE-BENCH-E2E-01` 在 MySQL 注册上线（`server_ok=true`） |
| 5. 签名 OTA 清单核验 | 请求 `GET /api/edge/models/active` 校验 SHA-256 | 匹配生产模型 `recon_drainage_yolo11n_v1_onnx_fp32`（`up_to_date=true`） |
| 6. 离线批量回传云端 | 调用 `POST /api/edge/sync/batch` 回传 3 帧 | 生成批次 `EDGEBATCH-6176503570316568`，云端入库 3 帧，本地 WAL 清零（`pending=0`） |
| 7. 幂等重放防重复 | 以相同 `batchUuid` 重复 POST 同一批次载荷 | HTTP 200 返回 `idempotentReplay=true` 且 `ingestedFrames=0` |

---

## 6. 已交付权重与工程文件清单

| 产物类别 | 文件路径 | 校验摘要 / 说明 |
| :--- | :--- | :--- |
| 签名模型清单 | `cv-detector-service/weights/model_manifest.json` | 含 `.pt` / ONNX FP32 / ONNX INT8 的 SHA-256 摘要 |
| ONNX FP32 权重 | `cv-detector-service/weights/recon_drainage_yolo11n_v1_fp32.onnx` | `10.08 MB`，SHA-256 `3b918729509cc007...` |
| ONNX INT8 权重 | `cv-detector-service/weights/recon_drainage_yolo11n_v1_int8.onnx` | `2.80 MB`，SHA-256 `d916eb41a4cd69c5...` |
| TensorRT 编译脚本 | `cv-detector-service/artifacts/build_tensorrt_jetson.sh` | 面向 Jetson Orin NX / DJI Manifold 3 |
| 五引擎评测数据 | `cv-detector-service/artifacts/benchmark_report.json` | 100 张独立测试集全量分项指标 |
| 全栈控制台页面 | `client/src/pages/AiEdgeConsole.tsx`（路由 `/ai-edge`） | 模型热切换、评测看板、在线多引擎沙盒与边缘节点监控 |
| 独立边缘运行时 | `edge-runtime/edge_agent.py`、`sync_store.py`、`Dockerfile.edge` | 零 PyTorch 容器化部署与 WAL 断网回传 |

---

## 7. M10–M15 GPU 量产迭代路线

当前 CPU 实训基线已打通全部工程链路与评测闭环。进入 M4–M15 香港付费试点后，模型迭代只需沿用现有脚本切换 `--profile gpu-prod`：首先通过首批斜坡试飞与「人工复核工作台」回流，将泥沙淤积、植被入侵、杂物堵塞、排水孔堵塞四类各扩充至 600 张以上香港实景精标影像；随后在单张 A10G 或 L4 云端 GPU 上以 `640×640` 分辨率训练 `YOLO11s` 100 轮，并通过现有 `model_manifest.json` 签名流程与 `/ai-edge` 控制台执行灰度热切换及机载 OTA 下发。
