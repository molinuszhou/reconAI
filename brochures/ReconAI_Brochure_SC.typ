#import "brochure_template.typ": render-brochure

#render-brochure((
  meta_title: "Recon AI — 香港智慧边坡排水巡检与维护管理平台产品宣传册（简体中文版）",
  lang: "zh",
  fonts: ("Noto Sans", "Noto Sans CJK SC"),
  header_sub: "香港智慧边坡排水巡检与维护管理平台",
  footer_left: "Recon AI · 面向大疆行业无人机与香港《岩土指南第五册》Geoguide 5 日常维护巡检",

  // Page 1 Cover
  cover_edition_badge: "简体中文版 · 产品手册",
  cover_eyebrow: "HONG KONG INTELLIGENT SLOPE DRAINAGE INSPECTION PLATFORM",
  cover_title: "让城市边坡排水巡检\n迈向三维自动化与 AI 闭环",
  cover_subtitle: "专为香港逾六万个人造斜坡及高密度城市边坡治理打造。深度融合零底模快速实景三维重建、CesiumJS 贴坡自动航线飞控、两阶段视觉 AI 筛查与《岩土指南第五册》Geoguide 5 合规报告工作流。",
  cover_hero_tag: "实景三维自动航线与大疆飞控中心 (/flight-control)",
  cover_hero_cap: "系统真实界面：CesiumJS 实景地球 + 真实 .las/.ply 点云分割排水矢量 + 34 航点法向偏置贴坡轨迹与港政航拍底图切换。",
  cover_sub1_tag: "RGE 人工复核与三维上下文 (/review)",
  cover_sub1_cap: "原图检测框 + 三维边坡定位 + Sec 3.1.5 紧急上报。",
  cover_sub2_tag: "首次快速实景三维建模 (/modeling)",
  cover_sub2_cap: "零底模倾斜规划 + OGC 3D Tiles 1.1 实时发布。",
  cover_pillars: (
    (tag: "ZERO-MODEL 3D", title: "首飞快速三维建模", desc: "无底模自动规划倾斜摄影，服务器端秒级发布 OGC 3D Tiles 1.1。"),
    (tag: "CESIUMJS PILOT", title: "实景三维自动飞控", desc: "点云分割六类排水设施，法向偏置贴坡航线直出大疆 WPML .kmz。"),
    (tag: "DUAL-STAGE AI", title: "YOLO11 → VLM 双引擎", desc: "快速定位与语义证据核验联动，严守 Not Observable 诚实边界。"),
    (tag: "GEOGUIDE 5", title: "附录 B 合规闭环", desc: "RGE 人机协同复核、Sec 3.1.5 上报预警、PDPO 隐私脱敏留痕。"),
  ),
  cover_footer_left: "全面兼容 DJI Enterprise 行业无人机生态 · 香港地政总署底图 · SatRef / 千寻双 RTK",
  cover_footer_right: "PRODUCT BROCHURE · 2026",

  // Page 2 Overview
  p2_tag: "01 · 平台概览",
  p2_title: "破解陡峭边坡日常维护痛点，构建端到端数字化闭环",
  p2_lead: "高密度山地城市山多坡陡、暴雨集中，排水渠淤塞与渗漏往往是滑坡崩塌的前兆。Recon AI 依托大疆行业无人机与实景三维空间智能，将高危、低效、依赖经验的人工巡检，全面升级为标准化、可量化、可审计的智能工程作业流。",
  p2_kpis: (
    (value: "60,000+", label: "全港登记人造斜坡", sub: "全面对接 CEDD 斜坡编号与 HK80/WGS84 坐标", accent: "#081224"),
    (value: "5 + 1", label: "排水缺陷与诚实边界", sub: "聚焦 5 类外部可见缺陷 + Not Observable 机制", accent: "#0382F9"),
    (value: "3 – 5 s", label: "快速三维建模发布", sub: "首飞影像自动重建 .glb 与 OGC 3D Tiles 1.1", accent: "#0284C7"),
    (value: "100%", label: "Geoguide 5 审计留痕", sub: "人机复核意见、时间戳与历史轨迹不可篡改", accent: "#0EA5E9"),
  ),
  p2_dash_tag: "香港智慧边坡排水巡检总览看板 (/)",
  p2_dash_caption: "平台真实运行截图：实时汇总全港 CEDD 登记斜坡地理分布（HK80/WGS84）、五类可见缺陷与不可观测统计、近期巡检批次及不可篡改审计日志。",
  p2_pain_heading: "边坡维护现场的四大核心痛点",
  p2_pains: (
    (title: "高空高危作业", body: "陡峭削土坡与高耸挡土墙需搭设脚手架或由巡检员攀爬马道，安全风险与人力成本极高。"),
    (title: "巡检死角盲区", body: "坡顶截水渠、阶梯式急流槽与高位排水孔口视野受限，传统目视巡查极易漏检早期淤塞。"),
    (title: "极端暴雨响应", body: "特大暴雨及台风前后需在数小时内完成数百幅边坡普查，纯人工排班难以满足应急时效。"),
    (title: "记录难以追溯", body: "纸质附录 B 表格与分散照片缺少统一三维空间锚点，难以进行跨年度恶化趋势量化对比。"),
  ),
  p2_photo_caption: "香港典型多级混凝土削土坡实景——Recon AI 已内置多幅本地边坡与排水设施基准影像资产。",
  p2_loop_heading: "Recon AI 六大端到端全业务闭环",
  p2_steps: (
    (num: "01", color: "#081224", title: "首飞零底模快速建模", desc: "凭 CEDD 几何台账自动规划倾斜航线，服务器端重建并发布 3D Tiles 1.1。"),
    (num: "02", color: "#0284C7", title: "三维排水设施自动矢量化", desc: "解析 .las/.ply 点云或实景网格，自动分割坡顶/马道/坡脚渠、集水井与排水孔口。"),
    (num: "03", color: "#0382F9", title: "贴坡法向偏置自动执飞", desc: "依据表面法向与安全包络生成 WPML .kmz，对接大疆 Pilot 2、PWA 及 Android 飞控。"),
    (num: "04", color: "#2563EB", title: "两阶段视觉 AI 精准筛查", desc: "第一阶段 YOLO11/YOLOE 毫秒定位，第二阶段 VLM 结合《岩土指南》语义复核。"),
    (num: "05", color: "#0F766E", title: "RGE 工程师协同复核与飞轮", desc: "三维上下文工作台快速确认/修正/标注不可观测，一键导出 YOLO11/COCO 训练集。"),
    (num: "06", color: "#1D4ED8", title: "附录 B 报告与纵向趋势追踪", desc: "自动生成 Geoguide 5 附录 B 草案与 Sec 3.1.5 紧急上报，沉淀跨批次演变曲线。"),
  ),

  // Page 3 3D & Flight
  p3_tag: "02 · 实景三维与大疆飞控",
  p3_title: "从零底模快速建模到 CesiumJS 三维自动飞控",
  p3_lead: "针对首次到访边坡缺乏既有实景模型的行业常态，Recon AI 首创“零底模首飞建模 → 服务器极速重建 → 三维自动巡检”一体化引擎，彻底打通从空间采集到精准执飞的最后一公里。",
  p3_img1_tag: "首次快速建模",
  p3_img1_cap: "零底模倾斜规划 + OGC 3D Tiles 1.1 发布",
  p3_img2_tag: "CesiumJS 飞控中心",
  p3_img2_cap: "点云分割、34 航点贴坡与港政底图切换",
  p3_img3_tag: "独立全屏飞控端 /field-pilot",
  p3_img3_cap: "专为 iPad 与大疆 RC Plus 优化的现场 PWA",
  p3_cards: (
    (
      badge: "RAPID 3D PHOTOGRAMMETRY",
      title: "零底模首飞自动规划与三维发布",
      accent: "#0382F9",
      bullets: (
        "仅需斜坡高度、倾角与边界台账，即可自动生成五向井字倾斜、仿坡面分层贴近或应急双圈环绕航线，直接导出标准大疆 WPML .kmz。",
        "内置 OpenCV ORB+RANSAC 多视角 SfM 引擎与 1024×1024 实景纹理烘焙，数秒内输出 .glb、OGC 3D Tiles 1.1 tileset.json 及密集 .ply 点云。",
        "一键绑定斜坡资产，下游 CesiumJS 飞控中心即时自动加载实景模型并触发排水矢量提取。"
      )
    ),
    (
      badge: "3D VECTOR & NORMAL-OFFSET",
      title: "点云实测分割与毫米级贴坡航线",
      accent: "#0284C7",
      bullets: (
        "支持直接上传大疆禅思 L2/L1 导出的标准 ASPRS .las/.ply 点云，服务器端自动完成高程与法向几何分割，输出 GeoJSON 与 3D KML。",
        "涵盖 6 类核心排水构件：坡顶截水渠、马道 U 型渠、阶梯式急流槽、坡脚明渠、集水井格栅及挡土墙排水孔口群。",
        "自动反算贴坡安全包络、云台俯仰/偏航角及地面分辨率（GSD ≈ 0.25 cm/px），确保高清近距拍摄无死角。"
      )
    ),
    (
      badge: "HK LANDSD & DUAL RTK",
      title: "香港官方多底图与双制式高精度 RTK",
      accent: "#081224",
      bullets: (
        "内置 5 套实时可切换专业底图：香港地政总署 LandsD 航拍影像、地政总署电子矢量图、Esri 全球卫星、暗色地形图与 OSM，并支持 CSDI 3D Tiles 接入。",
        "预置双区域厘米级 RTK 参数：香港作业一键选用免费官方 SatRef-RTK（VRS32G，HK80 基准）；内地与大湾区无缝切换千寻位置 FindCM。",
        "支持 DJI Cloud API MQTT 遥测、WebRTC/RTSP 实时图传叠加 OSD 飞行仪表与一键返航保护。"
      )
    ),
    (
      badge: "MULTI-TERMINAL FIELD PILOT",
      title: "多终端一体化现场作业体系",
      accent: "#0EA5E9",
      bullets: (
        "除 Web 门户内嵌飞控外，提供无侧边栏的独立全屏触控端 /field-pilot（支持 PWA 离线安装），专为 iPad 与大疆 RC Plus 遥控器户外强光环境优化。",
        "同步交付原生 Android Kotlin 工程源码（mobile-pilot-app），完整对接大疆 Mobile SDK v5，覆盖 WaypointMissionManager、NTRIP RTK 与实时图传。",
        "飞手在现场无需复杂桌面软件，即可完成航线加载、安全复核、实时执飞与影像回传。"
      )
    ),
  ),
  p3_spec_title: "三维飞控核心技术指标",
  p3_specs: (
    (k: "支持大疆主力行业机型", v: "Matrice 350/300 RTK（禅思 H30T / P1 / L2）、Matrice 4E / 4T、Mavic 3 Enterprise、DJI Dock 2 / Dock 3。"),
    (k: "标准空间与航线开放格式", v: "大疆 WPML 1.0.2 (.kmz)、OGC 3D Tiles 1.1、glTF 2.0 (.glb)、ASPRS .las / .ply、GeoJSON、Google Earth 3D KML。"),
    (k: "定位与影像覆盖精度", v: "RTK 水平精度 ±1–2 cm；倾斜摄影航向/旁向重叠 80%/70%；排水沟渠近距巡检 GSD 达 0.25–0.30 cm/px。"),
  ),

  // Page 4 Vision AI
  p4_tag: "03 · 两阶段视觉 AI 引擎",
  p4_title: "YOLO11/YOLOE 与约束型 VLM 联动，兼顾高召回与工程证据",
  p4_lead: "Recon AI 摒弃单一黑盒模型，创新采用“第一阶段轻量目标检测 + 第二阶段约束型视觉大模型复核”双层串联架构，在控制算力成本的同时大幅压降误报率，并为每项缺陷提供符合《岩土指南》术语的结构化证据。",
  p4_pipeline: (
    (stage: "STEP 01 · INPUT", title: "无人机巡检影像", desc: "高分辨率实景照片 + RTK 地理坐标 + 构件类型上下文", bg: "#F4F8FC", border: "#D8E4F2", accent: "#081224"),
    (stage: "STEP 02 · STAGE-1", title: "YOLOE-11s / YOLO11", desc: "毫秒级全图扫描提取候选框，兼顾零样本召回与微调加速", bg: "#EBF5FF", border: "#BFDBFE", accent: "#0382F9"),
    (stage: "STEP 03 · STAGE-2", title: "约束型 VLM 语义复核", desc: "逐框裁切核验，过滤阴影落叶误报，输出 Geoguide 5 证据链", bg: "#ECFEFF", border: "#BAE6FD", accent: "#0284C7"),
    (stage: "STEP 04 · FLYWHEEL", title: "RGE 复核 → 数据飞轮", desc: "人工核验沉淀黄金标注，一键导出 YOLO11 / COCO 持续微调", bg: "#EFF6FF", border: "#C7D2FE", accent: "#0EA5E9"),
  ),
  p4_gallery_title: "香港真实边坡混凝土排水五类核心可见缺陷筛查图谱（MVP v1.5 严格范围）",
  p4_defects: (
    (img: "assets_opt/siltation_channel_19691d46.jpg", code: "CLASS 01", color: "#B85D19", name: "渠道淤积", desc: "U 型渠或截水沟底部泥沙淤积与过水断面收窄。"),
    (img: "assets_opt/hk_uchannel_veg_91a147aa.jpg", code: "CLASS 02", color: "#1B7F5C", name: "植被入侵", desc: "杂草、藤蔓或灌木根系侵入明渠、阶梯槽或孔口。"),
    (img: "assets_opt/debris_catchpit_aa445e3e.jpg", code: "CLASS 03", color: "#6C4AB6", name: "杂物堆积", desc: "枯枝落叶、石块或建筑杂物阻塞集水井及格栅。"),
    (img: "assets_opt/channel_crack_8df7c3fc.jpg", code: "CLASS 04", color: "#C0392B", name: "渠道裂缝", desc: "混凝土渠壁开裂、接缝脱开或结构局部破损渗水。"),
    (img: "assets_opt/weephole_stain_d42815d2.jpg", code: "CLASS 05", color: "#0D7A7A", name: "排水孔口堵塞", desc: "挡土墙排水孔口杂物堵塞、泥垢结壳或异常渗渍。"),
  ),
  p4_bench_caption: "真实香港排水样本实测对比：橙色虚线框为第一阶段 Ultralytics YOLOE-11s 零样本候选检测，翠绿实线框为第二阶段 VLM 复核确认及 Sec 3.1.5 严重度标记结果。",
  p4_side_cards: (
    (color: "#0382F9", title: "为何必须两阶段串联？", body: "实测验证表明，纯零样本目标检测在复杂边坡阴影中易漏检或混淆淤积与杂物；引入第二阶段 VLM 后，不仅补全漏检目标、剔除建筑背景误报，更能精准判定裂缝与严重阻塞并触发 Sec 3.1.5 上报。"),
    (color: "#081224", title: "诚实不可观测边界（Not Observable）", body: "当藤蔓枯枝完全覆盖排水孔或渠底处于深阴影无法成像时，系统强制标注为“不可观测（需人工现场核查）”，绝不猜测遮蔽物下方是否畅通，杜绝虚假安全结论。"),
    (color: "#0F766E", title: "复核即沉淀训练数据飞轮", body: "RGE 与日常巡检员在工作台修正的每一条标注，均自动入库并可一键导出标准 Ultralytics YOLO11 (.zip) 与 MS COCO 1.0 (.json)，让专属边坡检测权重越用越准。"),
  ),

  // Page 5 RGE Review & Compliance
  p5_tag: "04 · RGE 协同复核与合规治理",
  p5_title: "人机协同工作台、纵向趋势追踪与 Geoguide 5 合规体系",
  p5_lead: "Recon AI 定位于注册岩土工程师（RGE）与承建商的数字化辅助平台，通过结构化复核界面、三维空间定位上下文及不可篡改的审计日志，全面赋能日常维护巡检（RMI）合规交付。",
  p5_img1_tag: "RGE 人工复核工作台",
  p5_img1_cap: "原图检测框 + 三维边坡上下文锚点 + 一键触发 Sec 3.1.5",
  p5_img2_tag: "Geoguide 5 附录 B 草案编译器 (/reports)",
  p5_img2_cap: "自动汇编附录 B 表面排水检查表，支持 PDF / CSV / JSON 导出",
  p5_table_title: "传统人工巡检 vs. Recon AI 智慧边坡平台成效对比",
  p5_th1: "作业维度",
  p5_th2: "传统人工巡检模式",
  p5_th3: "Recon AI 数字化闭环平台",
  p5_rows: (
    (dim: "作业安全与成本", trad: "需攀爬高陡坡面或搭设临时通道，高空安全风险与现场人力成本居高不下。", recon: "无人机遥控自动贴坡采集，人员全程在安全区域监控，大幅降低高空暴露风险。"),
    (dim: "首次进场建模", trad: "缺乏三维底模时需另聘专业测绘团队，外业与内业耗时数日至数周。", recon: "首飞自动生成倾斜航线，服务器端数秒完成快速三维重建并即刻投入自动巡检。"),
    (dim: "缺陷筛查与复核", trad: "人工逐张翻查数百张照片，易受疲劳与主观经验影响，漏检风险难以量化。", recon: "YOLO11 → VLM 两阶段自动预筛与证据排序，RGE 专注核验高风险与不可观测项。"),
    (dim: "合规报告交付", trad: "手工填报纸质附录 B 表格与粘贴照片，耗时繁琐且难以核对原始拍摄位置。", recon: "自动汇编 Geoguide 5 附录 B 草案，附带三维构件坐标、AI 依据与人工签核轨迹。"),
    (dim: "跨年度趋势追踪", trad: "历次巡检影像孤立存档，难以直观比对同一沟渠在旱季与暴雨后的恶化速率。", recon: "固定三维航线确保视角一致，支持同位置多批次对比与植被/淤积复发监测。"),
  ),
  p5_gov_title: "严格坚守香港法规与岩土工程专业边界",
  p5_gov_items: (
    (k: "法定职责不替代：", v: "明确定位为辅助筛查与草案记录工具，绝不替代 RGE 或合资格工程师的现场维护判断与法定签署。"),
    (k: "Section 3.1.5 紧急上报：", v: "遇渠道结构裂缝、持续渗流或严重阻塞时，自动高亮标记并引导转介 RGE 现场核查。"),
    (k: "PDPO 隐私合规设计：", v: "内置隐私保护机制，支持拍摄范围界定及民居窗户、车牌与行人面部脱敏处理。"),
    (k: "全链路不可篡改审计：", v: "完整记录每次建图、飞控、AI 推论、人工修改类别及报告导出的操作者与时间戳。"),
  ),

  // Page 6 DJI Formats & AWS Cloud
  p6_tag: "05 · 形态演进与云端部署",
  p6_title: "四大交付形态平滑演进，支持 AWS 云端与私有化一键部署",
  p6_lead: "面向香港政府部门、顾问公司、大型物业管理及基建承建商的不同作业阶段，Recon AI 与大疆行业硬件体系深度协同，提供从纯云端首发到全自动无人值守机场的完整演进路线。",
  p6_img1_tag: "大疆行业航线库与 WPML .kmz 导出 (/missions)",
  p6_img1_cap: "内置 M350 / M4E / M4T / Dock 2 机型枚举、GSD 估算与民航处 CAD 合规门禁。",
  p6_img2_tag: "Stage-1 YOLOE 引擎与开源数据集中心 (/datasets)",
  p6_img2_cap: "实时显示 Python 推理服务状态、一键导出 YOLO11/COCO 训练集与 8 套基准数据集。",
  p6_formats_title: "大疆行业生态四大产品交付形态",
  p6_formats: (
    (badge: "形态一 · 已上线", title: "纯云端 SaaS 平台", color: "#0382F9", active: true, desc: "现有 M350 / M4E / M4T 零改装接入；Pilot 2 执行 WPML 航线，影像回传云端完成建图、AI 筛查与附录 B 交付。"),
    (badge: "形态二 · 机载边缘", title: "机载 AI 实时告警", color: "#0284C7", active: false, desc: "搭载 DJI Manifold 3 边缘算力与 TensorRT INT8 专属权重，飞行途中实时识别堵塞并推送近距补拍指引。"),
    (badge: "形态三 · 无人值守", title: "大疆机场自动巡航", color: "#081224", active: false, desc: "对接 DJI Dock 2 / Dock 3 与司空 2，在高风险边坡群实现定时周期巡检与暴雨前后全自动应急覆盖。"),
    (badge: "形态四 · 移动车载", title: "车载机场跨区机动", color: "#2563EB", active: false, desc: "结合移动巡检工程车与车载机场，突破定点半径限制，满足跨区大量零散私人与政府斜坡快速巡检。"),
  ),
  p6_aws_title: "AWS 香港区（ap-east-1）Docker 一键生产部署与数据主权保障",
  p6_aws_cols: (
    (h: "全栈容器化架构", b: "提供开箱即用 docker-compose.aws.yml：Web/API 服务（Node 22）、Python CV/SfM 微服务（FastAPI + YOLOE-11s）、MediaMTX WebRTC 流媒体与 Caddy 自动 HTTPS 反代。"),
    (h: "AWS 原生云资源对接", b: "无缝对接 AWS S3 存储桶（支持 EC2 IAM Role 免密授权与影像持久化）、Amazon RDS MySQL 8.0 托管数据库，所有业务数据留存香港区域，满足数据主权要求。"),
    (h: "灵活私有化与扩展", b: "原生支持自有 OpenAI / Gemini 兼容大模型 API 密钥及私有 VPC 离线部署；提供完整部署手册与自动化脚本，最快 30 分钟完成企业生产环境上线。"),
  ),
  p6_cta_badge: "开启智慧边坡试点合作",
  p6_cta_body: "欢迎预约实景系统演示或免费试点评估——仅需提供 1 至 3 幅目标边坡 CEDD 编号及首批巡检照片，我们即可为贵团队完成首飞三维建模、两阶段 AI 缺陷筛查与 Geoguide 5 附录 B 样本报告验证。",
  p6_targets: "适用客户：香港政府工务部门（CEDD / GEO / HyD / ArchSD） · 注册岩土工程顾问（RGE） · 大型物业与屋苑管理 · 基础设施承建商",
  p6_contact_title: "项目信息与技术支持",
  p6_contact_lines: (
    "项目代码库：github.com/molinuszhou/reconAI",
    "当前版本：Recon AI MVP v1.5（AWS Docker 就绪）",
    "部署区域：AWS Hong Kong (ap-east-1) / 私有云",
    "合规标准：GEO Geoguide 5 · HK PDPO · OGC 3D Tiles"
  ),
))
