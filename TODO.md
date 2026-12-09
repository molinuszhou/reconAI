# Recon AI MVP v1.5 — 实施任务清单

- [x] **1. 香港斜坡资产台账管理**
  - 支持录入、检索、筛选与编辑 CEDD/GEO 登记人造斜坡编号（如 `11SW-D/C241`）、地区、权属类型（政府 `government` / 私人 `private` / 混合 `mixed`）、斜坡特征类型（削土坡、填土坡、挡土墙等）、生命后果类别（`Cat 1` / `Cat 2` / `Cat 3`）及按 Geoguide 5 表 3.1 / 3.3 映射的建议日常巡检与工程师巡检周期。
  - 预置贴合香港真实地理与斜坡结构的示范斜坡资产数据，并记录维护手册状态、CSDI 3D 模型可用性与民航处（CAD）空域合规备注。

- [x] **2. 大疆行业机航线规划与 WPML/KMZ 导出**
  - 内置大疆行业无人机与云台负载官方 Cloud API 枚举参数：M350 RTK（`89-0` + H30T/H20T）、Matrice 4E/4T（`99-0`/`99-1`）、Mavic 3E/3T（`77-0`/`77-1`）、Dock 2 + M3D/M3TD（`91-0`/`91-1`）、Dock 3 + M4D/M4TD（`100-0`/`100-1`）。
  - 提供全坡面采集（`full_face`）、排水专项巡检（`drainage_focused`）与局部复巡补拍（`targeted_reinspection`）三种边坡自适应航线模板，实时计算 GSD、预计飞行时长、拍照点数与三维航点剖面预览。
  - 后端生成符合大疆 WPML 规范的标准 `.kmz` 压缩包（含 `wpmz/template.kml` 与 `wpmz/waylines.wpml`），支持一键下载导入 DJI Pilot 2 / FlightHub 2，并附带 CAD SUA / AC-002 / AC-016 飞行权限核查提示。

- [x] **3. 无人机影像入库与质量预检**
  - 支持在巡检批次中批量上传真实影像至云端对象存储，或从预置真实样本一键入库。
  - 自动记录或解析拍摄位姿（经纬度、高度、云台俯仰/偏航角、机型负载），执行影像清晰度/模糊预检、曝光状态检查、覆盖盲区提示及 PDPO 隐私遮蔽核验标识。

- [x] **4. 五类可见排水缺陷两阶段 AI 视觉分析**
  - 严格限定 MVP v1.5 五类外部可见排水缺陷：淤积（`siltation`）、植被入侵（`vegetation_intrusion`）、杂物堆积（`debris_accumulation`）、渠道裂缝（`channel_cracking`）、排水孔口堵塞（`weephole_blockage`）。
  - 实现两阶段视觉分析流程：第一阶段执行五类目标检测框定位与置信度筛查；第二阶段调用内置多模态视觉大模型（受限固定词表 JSON Schema）生成证据链结构化中英文描述。
  - 严格遵守 Geoguide 5 合规边界：对遮挡、光线不足或内部暗管/过流能力/坡体稳定性等不可见项显式标注 `Not Observable`，不输出自动工程结论或定级。

- [x] **5. 人工复核与三维上下文工作台**
  - 提供面向日常巡检员与 RGE 顾问工程师的复核队列，支持查看原图检测框叠加、三维坡面上下文定位点与维护通道参考路径。
  - 支持逐项核验（确认 / 修正分类 / 标记误报 / 改为 Not Observable / 标记 Geoguide 5 Section 3.1.5 需立即上报人工跟进），并完整留存模型版本、原始 AI 分类、人工修正值、复核人角色与时间戳审计日志。

- [x] **6. Geoguide 5 附录 B 巡检记录草案导出**
  - 自动汇总指定巡检批次的斜坡基本信息、覆盖与质量概况、按 Geoguide 5 附录 B 组织的排水设施检查表（U 型渠、阶梯渠、集水井/沉砂井、排水孔口）、已核验缺陷清单及证据影像。
  - 显式附加合规声明（仅为初步视觉巡检草案，不替代工程师维护巡检及专业签字），支持一键打印/另存 PDF、导出 CSV 明细与 JSON 完整档案。

- [x] **7. 开源视觉与空间基础数据集中心**
  - 汇总互联网权威开源基础数据集（香港 CEDD 登记人造斜坡目录、LandsD CSDI 3D 空间数据、Zenodo 涵洞视觉堵塞数据集、UAV 无人机混凝土裂缝分割数据集、HU Infrastructure Cracks v3、SDNET2018、CODEBRIM、洪涝堵塞杂物数据集），提供来源链接、许可协议、规模及与 Recon AI 五类缺陷的映射说明。
  - 内置 9 张真实边坡与排水渠缺陷影像评测样本库，支持按五类缺陷筛选、查阅 RGE 标注规范，并一键导入巡检任务运行实时两阶段 AI 推理评测。

- [x] **8. 多次巡检历史对比与试点管理总览**
  - 提供组合总览看板：香港斜坡资产统计、地理分布交互地图、五类缺陷分布图、待复核队列与大疆四种产品交付形态（纯云端 / 机载边缘 / 机场无人值守 / 车载移动机场）演进追踪。
  - 提供同一斜坡多批次历史对比视图，追踪缺陷新增、持续、已清理或仍不可观测状态，明确区分“可见变化观察”与“已确认工程结论”。

- [x] **9. 实景三维自动航线规划与大疆现场飞控系统（CesiumJS + 独立飞控端 + Android MSDK v5 App）**
  - **门户集成模块（`/flight-control`）**：基于 CesiumJS WGS84 真实地理三维地球，支持卫星影像 / 香港地政总署电子地图 / OSM 底图切换，支持加载香港 CSDI / 大疆智图 `3D Tiles (tileset.json)` 实景三维模型 URL 与本地 `.glb/.gltf` 模型。
  - **三维目标自动识别与三维矢量导出**：自动识别坡顶截水 U 型渠、马道 U 型渠、阶梯急流槽、坡脚明渠、集水井格栅、挡土墙排水孔口群等 6 类排水目标及外法向量，持久化至 MySQL（`slope3dVectors`），支持一键导出标准 RFC 7946 `3D GeoJSON` 与 `3D KML`。
  - **法向偏置避障自动航线与大疆飞控**：沿三维表面法向量自动计算贴坡航点、云台俯仰/偏航角、GSD 与安全避障包络，一键生成并下载大疆 Pilot 2 WPML 1.0.2 `.kmz`，提供 DJI Cloud API v2 MQTT 下发报文预览、三维/FPV 执飞仿真与飞控审计日志（`flightControlLogs`）。
  - **独立全屏飞控端（`/field-pilot` PWA）与配套 Android App 源码（`mobile-pilot-app/`）**：支持脱离门户侧边栏独立全屏访问与离线壳 PWA 安装，并同步交付基于 Kotlin + Jetpack Compose + DJI Mobile SDK v5 的原生 Android 现场飞控 App 工程源码（不编译打包 APK）。

- [x] **10. 真实点云几何分割、香港 SatRef NTRIP RTK 与实时视频图传叠加扩展**
  - **服务端真实 `.las / .ply` 点云解析与几何分割（`server/services/pointCloudAnalyzer.ts`）**：支持解析二进制/ASCII `.ply` 与标准 ASPRS `.las` 点云，自动拟合坡面法向与高程带，几何分割 6 类排水目标三维矢量，并通过 CesiumJS `PointPrimitiveCollection` 实时叠加渲染上传点云；提供 `/api/slopes/:id/sample-pointcloud.ply` 示范点云下载。
  - **香港地政总署 SatRef NTRIP RTK 配置与诊断（`server/services/satrefNtrip.ts` + `fieldLinkConfigs` 表）**：内置香港 6 个核心 SatRef CORS 基准站（`HKSC` / `HKQT` / `HKST` / `HKSL` / `HKFN` / `HKVRS`）并按当前斜坡经纬度自动计算最近距离推荐，支持实时 TCP/NTRIP 握手探测与 `/api/rtk/config` 持久化同步。
  - **实时视频图传叠加（WebRTC WHEP / RTSP→MediaMTX / HLS / 机载 OSD+AI框演练）与 Android MSDK v5 同步升级**：在 `/flight-control` 与 `/field-pilot` 新增可缩放画中画图传叠加组件 `LiveVideoHud.tsx`，并在 `mobile-pilot-app/` 新增 `SatRefRtkManager.kt` 与 `DjiLiveStreamManager.kt`（原生 FPV Surface 画中画 + RTSP/RTMP 推流 + SatRef 一键直连，不编译 APK）。

- [x] **11. 香港政府多底图自由切换（保留原有底图）与香港 SatRef / 内地千寻双地 RTK 预设**
  - 在 `SlopeCesiumScene.tsx` 扩展为 5 种底图自由切换（`港政航拍`、`港政矢量`、`Esri 卫星`、`暗色`、`OSM`），支持独立开关香港地政总署中文路名/地标注记层，并内置香港 CSDI 官方 3D Visualisation Map（`tileset.json`）快速接入向导。
  - 校准香港 SatRef 官方主机 `www.geodetic.gov.hk:2101`（`VRS32G`），并内置香港 SatRef 与内地千寻 FindCM（`8002 WGS84` / `8003 CGCS2000` / `8001 ITRF2008`）4 套一键切换预设，同步至 Web 端与 Android MSDK v5 客户端。

- [x] **12. Python 第一阶段视觉检测推理微服务 + 标准化 YOLO11 / COCO 训练数据闭环导出**
  - **独立 Python Stage-1 视觉检测微服务（`cv-detector-service/`）**：基于 FastAPI + OpenCV/NumPy + Ultralytics YOLO11 热插拔架构（默认端口 `8100`），冷启动即运行真实像素级多光谱排水缺陷检测（拉普拉斯清晰度分、曝光评估、超绿植被分割、泥沙淤积聚簇、黑帽线性裂缝、暗孔圆度检测与杂物边缘熵），放入自训 `weights/recon_drainage_yolo11.pt` 后零代码切换神经网络推理。
  - **真两阶段流水线与实时视频帧检测**：升级 `visionAnalyzer.ts` 自动串联 Stage-1 像素候选框/质检指标 → Stage-2 受限 VLM 核验与 Geoguide 5 合规证据撰写；升级 `LiveVideoHud.tsx` 接入 `/api/cv/detect-frame`，对 FPV 演练帧与 WebRTC/HLS 实时视频流运行真实毫秒级 Stage-1 检测框叠加。
  - **复核数据一键导出 YOLO11 `.zip` 与 MS COCO 1.0 `.json`（`server/services/datasetExporter.ts`）**：支持从「开源数据集中心」与「人工复核工作台」一键导出含 `data.yaml`、`images/train|val`、`labels/train|val/*.txt`、误报困难负样本（Hard Negatives 空白标签）与 `train_yolo11.py` 训练脚本的标准数据集包，形成现场巡检→复核→训练→热更新的完整数据飞轮。

- [x] **13. 首次无底模快速实景三维建模与在线发布（`/modeling` · Rapid 3D Photogrammetry）**
  - **零三维底模自动建模航线规划（`server/services/rapid3dModeler.ts`）**：首次前往尚无实景三维模型的斜坡时，仅凭 CEDD 斜坡几何台账自动生成 3 种摄影测量建模航线——五向井字倾斜摄影（`oblique_5dir_grid`）、仿坡面分层贴近摄影（`facade_oblique_strip`）、应急环绕极速建模（`rapid_perimeter_orbit`），自动计算 GSD、航向/旁向重叠率与预计拍照数，并支持一键导出大疆 Pilot 2 标准 WPML `.kmz`。
  - **服务器端快速三维实景重建引擎（`cv-detector-service/photogrammetry.py`）**：挂载于 `POST /photogrammetry/reconstruct`，支持上传多视角无人机实拍照片或调用香港斜坡示范航拍集，实时执行 OpenCV ORB 特征提取 + RANSAC 几何内点匹配（SfM 空三）、1024×1024 真实照片 UV 纹理图集烘焙、带排水沟槽起伏的实景网格重构，输出标准二进制 glTF 2.0（`model.glb`）、OGC 3D Tiles 1.1（`tileset.json`，精确绑定 WGS84 ECEF `eastNorthUpToFixedFrame` 矩阵）与密集彩色点云（`cloud.ply`）。
  - **在线发布与下游飞控无缝闭环（`GET /api/modeling/tiles/:jobCode/:fileName` + `RapidModeling.tsx` + `SlopeCesiumScene.tsx`）**：提供三步式「快速建模与发布工作台」，可在 CesiumJS 实时预览建模航线与重建后的 OGC 3D Tiles 1.1 模型、下载 `.glb` / `.ply` / 复制 `tileset.json` URL；点击「一键发布至斜坡资产」自动写入 `slopes.publishedTilesetUrl`，并同步对新建 `cloud.ply` 运行真实点云几何分割自动提取 6 类排水目标三维矢量，进入 `/flight-control` 或 `/field-pilot` 自动挂载自建实景三维模型执行贴坡巡检。

- [x] **14. 专属视觉模型实训、ONNX/INT8/TensorRT 边缘导出与机载断网回传台架（`/ai-edge` · M10–M27）**
  - **商业合规数据集与可复现 YOLO11n 实训管线（`cv-detector-service/mlops/`）**：编译 100% 商用合规的 5 类数据集（`DamCrack` DJI M3E CC BY 4.0 + `ConcreteCrack` 负样本 + 香港 5 类精标，779 帧 / 5,806 标注框），完成 YOLO11n 实训与 ONNX FP32（`10.08 MB`）/ ONNX INT8（`2.80 MB`）量化导出，并生成 SHA-256 签名清单 `model_manifest.json` 及 Jetson Orin NX TensorRT 构建脚本 `build_tensorrt_jetson.sh`。
  - **五引擎独立测试集评测与 CV 微服务 v2.0 热切换**：在 100 张零泄漏独立测试集上实测 `YOLOE-11s`、`YOLO11n PyTorch`、`YOLO11n ONNX FP32`（`41.2 ms / 24.3 FPS`，较 PyTorch 加速 `3.22×`，负样本误报率由 `33.3%` 降至 `11.1%`）、`YOLO11n ONNX INT8`（`40.4 ms / 24.8 FPS`）与 `Hybrid` 融合引擎，输出 3 张高分辨率实测图表及工程评测报告（`docs/ReconAI_Vision_Model_and_Edge_Benchmark_Report.md`）；CV 微服务 v2.0 支持 `POST /models/switch` 零停机切换。
  - **零 PyTorch 机载边缘运行时与全栈控制台（`edge-runtime/` + `/ai-edge`）**：交付支持 `linux/arm64`（Jetson Orin NX / DJI Manifold 3）与 `linux/amd64` 的独立边缘代理（`edge_agent.py` + WAL 模式 SQLite `sync_store.py` + 端侧 HK PDPO 脱敏 + 确定性幂等断网回传），新增 MySQL `mlModelVersions` / `edgeNodes` / `edgeSyncBatches` 三表与 `/ai-edge` 控制台，并通过 7 步真机级端到端实测（`edge-runtime/test_edge_e2e.py`）与 14 项 Vitest 测试。
