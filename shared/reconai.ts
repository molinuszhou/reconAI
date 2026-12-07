export type DefectCategoryKey =
  | "siltation"
  | "vegetation_intrusion"
  | "debris_accumulation"
  | "channel_cracking"
  | "weephole_blockage"
  | "not_observable";

export interface DefectCategoryMeta {
  key: DefectCategoryKey;
  zh: string;
  en: string;
  color: string;
  bgTint: string;
  geoguide5Ref: string;
  observableScope: string;
  nonObservableBoundary: string;
}

export const DEFECT_CATEGORIES: Record<DefectCategoryKey, DefectCategoryMeta> = {
  siltation: {
    key: "siltation",
    zh: "渠道淤积",
    en: "Siltation",
    color: "#B45309",
    bgTint: "#FEF3C7",
    geoguide5Ref: "Geoguide 5 §3.1.4 Table 3.2 — Clear silt/sediment in surface channels & silt traps",
    observableScope: "可见表层泥沙、细粒沉积物覆盖 U 型渠、阶梯渠或沉砂井底部。",
    nonObservableBoundary: "无法仅凭 RGB 影像推断淤泥压实深度、水力过流面积损失百分比或暗渠内部淤塞。",
  },
  vegetation_intrusion: {
    key: "vegetation_intrusion",
    zh: "植被入侵",
    en: "Vegetation Intrusion",
    color: "#15803D",
    bgTint: "#DCFCE7",
    geoguide5Ref: "Geoguide 5 §3.1.4 Table 3.2 — Clear undesirable vegetation encroaching drainage channels",
    observableScope: "杂草、藤蔓、树枝或青苔侵入排水渠槽内、覆盖渠口或遮蔽挡土墙排水孔口。",
    nonObservableBoundary: "不作树木健康、根系结构影响或边坡整体稳定性判断；浓密遮蔽下方记为 Not Observable。",
  },
  debris_accumulation: {
    key: "debris_accumulation",
    zh: "杂物堆积",
    en: "Debris Accumulation",
    color: "#7C3AED",
    bgTint: "#EDE9FE",
    geoguide5Ref: "Geoguide 5 §3.1.4 Table 3.2 — Remove fallen leaves, branches, litter & loose debris",
    observableScope: "枯叶、断枝、碎石块或生活垃圾堆积于排水渠、集水井格栅或急流槽内。",
    nonObservableBoundary: "仅标识可见表层堆积位置，不自动估算堵塞体积或水力阻水率。",
  },
  channel_cracking: {
    key: "channel_cracking",
    zh: "渠道裂缝",
    en: "Channel Cracking",
    color: "#DC2626",
    bgTint: "#FEE2E2",
    geoguide5Ref: "Geoguide 5 §3.1.4 Table 3.2 — Repair cracked concrete surface drainage channels",
    observableScope: "混凝土排水渠壁面或渠底出现外部可见线状开裂、接缝张开或局部剥落。",
    nonObservableBoundary: "不判断裂缝贯穿深度、渗漏路径、结构位移或坡体变形；需工程师现场核验。",
  },
  weephole_blockage: {
    key: "weephole_blockage",
    zh: "排水孔口堵塞",
    en: "Weephole-Mouth Blockage",
    color: "#0369A1",
    bgTint: "#E0F2FE",
    geoguide5Ref: "Geoguide 5 §3.1.1 (p.25) — Unblocking of weepholes and outlet drainpipes",
    observableScope: "挡土墙或护坡表面排水孔口外部可见泥垢、钙化沉积、杂草或异物封堵孔口。",
    nonObservableBoundary: "仅筛查孔口外部可见状况；孔口看似畅通不能证明埋地排水管内部畅通，须人工探通核实。",
  },
  not_observable: {
    key: "not_observable",
    zh: "不可观测 (需人工现场核查)",
    en: "Not Observable",
    color: "#475569",
    bgTint: "#F1F5F9",
    geoguide5Ref: "Recon AI MVP v1.5 Governance — Explicit Honesty Boundary",
    observableScope: "因植被遮蔽、阴影/逆光、拍摄角度受限、模糊或属隐蔽结构（暗管/集水井内壁）无法通过影像确认。",
    nonObservableBoundary: "系统禁止臆测内部状况，须安排补拍或由合资格人员到场探查。",
  },
};

export interface DjiDroneProfile {
  id: string;
  name: string;
  series: string;
  droneEnumValue: number;
  droneSubEnumValue: number;
  gateway: string;
  deliveryFormat: "format1_cloud" | "format2_edge" | "format3_dock" | "format4_mobile";
  maxFlightTimeMin: number;
  rtkSupported: boolean;
  cadNote: string;
  recommendedFor: string;
  payloads: Array<{
    id: string;
    name: string;
    payloadEnumValue: number;
    payloadSubEnumValue: number;
    payloadPositionIndex: number;
    sensorWidthMm: number;
    focalLengthMm: number;
    imageWidthPx: number;
    imageFormats: string;
  }>;
}

export const DJI_ENTERPRISE_DRONES: DjiDroneProfile[] = [
  {
    id: "m350_rtk",
    name: "DJI Matrice 350 RTK",
    series: "行业旗舰多负载平台",
    droneEnumValue: 89,
    droneSubEnumValue: 0,
    gateway: "DJI RC Plus + DJI Pilot 2",
    deliveryFormat: "format1_cloud",
    maxFlightTimeMin: 55,
    rtkSupported: true,
    cadNote: "起飞重量 >7kg，在香港须按民航处 CAD AC-002 申请进阶操作许可（Advanced Operations）及提交行动手册。",
    recommendedFor: "高陡大型削土坡、挡土墙远距变焦精拍、未来形态二机载边缘计算模块挂载验证。",
    payloads: [
      {
        id: "h30t",
        name: "Zenmuse H30T (广角+长焦+红外)",
        payloadEnumValue: 83,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 9.6,
        focalLengthMm: 10.6,
        imageWidthPx: 8064,
        imageFormats: "wide,zoom,ir",
      },
      {
        id: "h20t",
        name: "Zenmuse H20T (多传感器巡检)",
        payloadEnumValue: 43,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 7.4,
        focalLengthMm: 6.83,
        imageWidthPx: 5184,
        imageFormats: "wide,zoom,ir",
      },
      {
        id: "p1",
        name: "Zenmuse P1 (45MP 全画幅测绘)",
        payloadEnumValue: 50,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 35.9,
        focalLengthMm: 35,
        imageWidthPx: 8192,
        imageFormats: "visible",
      },
    ],
  },
  {
    id: "m4e",
    name: "DJI Matrice 4E",
    series: "新一代紧凑型高精度测绘行业机",
    droneEnumValue: 99,
    droneSubEnumValue: 0,
    gateway: "DJI RC Plus 2 + DJI Pilot 2",
    deliveryFormat: "format1_cloud",
    maxFlightTimeMin: 49,
    rtkSupported: true,
    cadNote: "轻量化折叠行业机，适合香港市区甲2类/进阶审批敏捷作业，内置激光测距与贴近斜坡摄影能力。",
    recommendedFor: "私人屋苑及中小规模边坡日常巡检（形态一纯云端首发推荐主力机型）。",
    payloads: [
      {
        id: "m4e_cam",
        name: "Matrice 4E 4/3 CMOS 广角+中长焦相机",
        payloadEnumValue: 88,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 17.3,
        focalLengthMm: 12.29,
        imageWidthPx: 5280,
        imageFormats: "wide,zoom",
      },
    ],
  },
  {
    id: "m4t",
    name: "DJI Matrice 4T",
    series: "紧凑型多光红外巡检行业机",
    droneEnumValue: 99,
    droneSubEnumValue: 1,
    gateway: "DJI RC Plus 2 + DJI Pilot 2",
    deliveryFormat: "format1_cloud",
    maxFlightTimeMin: 49,
    rtkSupported: true,
    cadNote: "支持可见光与热成像同步采集，可用于暴雨后渗水迹象辅助复核（仅作人工参考线索）。",
    recommendedFor: "暴雨后应急复巡、茂密植被边缘排水口定位与阴暗坡面巡检。",
    payloads: [
      {
        id: "m4t_cam",
        name: "Matrice 4T 广角+长焦+红外相机",
        payloadEnumValue: 89,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 9.6,
        focalLengthMm: 6.7,
        imageWidthPx: 8064,
        imageFormats: "wide,zoom,ir",
      },
    ],
  },
  {
    id: "m3e",
    name: "DJI Mavic 3 Enterprise (M3E)",
    series: "便携测绘行业机",
    droneEnumValue: 77,
    droneSubEnumValue: 0,
    gateway: "DJI RC Pro Enterprise + DJI Pilot 2",
    deliveryFormat: "format1_cloud",
    maxFlightTimeMin: 45,
    rtkSupported: true,
    cadNote: "支持 WPML `facadeWaylineEnable` 贴近立面/边坡航线模式，适配小型物业与顾问团队存量设备。",
    recommendedFor: "已有大疆便携行业机的工程顾问与物管团队快速接入 Recon AI SaaS。",
    payloads: [
      {
        id: "m3e_cam",
        name: "Mavic 3E 4/3 CMOS 机械快门相机",
        payloadEnumValue: 66,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 17.3,
        focalLengthMm: 12.29,
        imageWidthPx: 5280,
        imageFormats: "wide,zoom",
      },
    ],
  },
  {
    id: "m3t",
    name: "DJI Mavic 3 Thermal (M3T)",
    series: "便携多光红外行业机",
    droneEnumValue: 77,
    droneSubEnumValue: 1,
    gateway: "DJI RC Pro Enterprise + DJI Pilot 2",
    deliveryFormat: "format1_cloud",
    maxFlightTimeMin: 45,
    rtkSupported: true,
    cadNote: "支持可见光与红外辅助巡检，在香港市区作业须按 CAD 甲2类或 AC-002 要求执行视距内（VLOS）审批。",
    recommendedFor: "暴雨后坡面疑似渗水点热成像辅助排查与存量 M3T 设备接入。",
    payloads: [
      {
        id: "m3t_cam",
        name: "Mavic 3T 广角+长焦+红外三光相机",
        payloadEnumValue: 67,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 6.4,
        focalLengthMm: 4.4,
        imageWidthPx: 8000,
        imageFormats: "wide,zoom,ir",
      },
    ],
  },
  {
    id: "dock2_m3d",
    name: "DJI Dock 2 + Matrice 3D",
    series: "形态三 · 无人值守高精度测绘机场 (规划验证)",
    droneEnumValue: 91,
    droneSubEnumValue: 0,
    gateway: "DJI Dock 2 + FlightHub 2 / Cloud API",
    deliveryFormat: "format3_dock",
    maxFlightTimeMin: 50,
    rtkSupported: true,
    cadNote: "【合规门禁】机场自动化作业须严格符合香港民航处 AC-016（无人驾驶飞机机库运作）及 AC-013 审批，未获批前仅用于模拟预演。",
    recommendedFor: "大型屋苑群高精度可见光固定边坡测绘与定期排水巡检（未来形态三）。",
    payloads: [
      {
        id: "m3d_cam",
        name: "Matrice 3D 4/3 CMOS 机械快门双光负载",
        payloadEnumValue: 80,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 17.3,
        focalLengthMm: 12.29,
        imageWidthPx: 5280,
        imageFormats: "wide,zoom",
      },
    ],
  },
  {
    id: "dock2_m3td",
    name: "DJI Dock 2 + Matrice 3TD",
    series: "形态三 · 无人值守机场系统 (规划验证)",
    droneEnumValue: 91,
    droneSubEnumValue: 1,
    gateway: "DJI Dock 2 + FlightHub 2 / Cloud API",
    deliveryFormat: "format3_dock",
    maxFlightTimeMin: 50,
    rtkSupported: true,
    cadNote: "【合规门禁】机场自动化作业须严格符合香港民航处 AC-016（无人驾驶飞机机库运作）及 AC-013 超视距审批，未获批前仅用于模拟预演。",
    recommendedFor: "大型屋苑群、水务/公路机构高频固定边坡组合（未来形态三）。",
    payloads: [
      {
        id: "m3td_cam",
        name: "Matrice 3TD 广角+长焦+红外三光负载",
        payloadEnumValue: 81,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 9.6,
        focalLengthMm: 6.7,
        imageWidthPx: 8064,
        imageFormats: "wide,zoom,ir",
      },
    ],
  },
  {
    id: "dock3_m4d",
    name: "DJI Dock 3 + Matrice 4D",
    series: "形态三/四 · 新一代固定/车载高精度测绘机场 (规划验证)",
    droneEnumValue: 100,
    droneSubEnumValue: 0,
    gateway: "DJI Dock 3 + FlightHub 2 / Cloud API",
    deliveryFormat: "format4_mobile",
    maxFlightTimeMin: 54,
    rtkSupported: true,
    cadNote: "【合规门禁】支持车载部署形态（形态四），在香港执行任务前须完成车辆安全、CAD AC-016 及场地许可验证。",
    recommendedFor: "公路与承建商多点巡检车队的高清可见光边坡建档与复巡（未来形态四）。",
    payloads: [
      {
        id: "m4d_cam",
        name: "Matrice 4D 4/3 CMOS 高清测绘负载",
        payloadEnumValue: 98,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 17.3,
        focalLengthMm: 12.29,
        imageWidthPx: 5280,
        imageFormats: "wide,zoom",
      },
    ],
  },
  {
    id: "dock3_m4td",
    name: "DJI Dock 3 + Matrice 4TD",
    series: "形态三/四 · 新一代固定/车载机场 (规划验证)",
    droneEnumValue: 100,
    droneSubEnumValue: 1,
    gateway: "DJI Dock 3 + FlightHub 2 / Cloud API",
    deliveryFormat: "format4_mobile",
    maxFlightTimeMin: 54,
    rtkSupported: true,
    cadNote: "【合规门禁】支持车载部署形态（形态四），在香港执行任务前须完成车辆安全、CAD AC-016 及场地许可验证。",
    recommendedFor: "分散型公路与工程承建商多点巡检车队部署（未来形态四）。",
    payloads: [
      {
        id: "m4td_cam",
        name: "Matrice 4TD 高清多光负载",
        payloadEnumValue: 99,
        payloadSubEnumValue: 0,
        payloadPositionIndex: 0,
        sensorWidthMm: 9.6,
        focalLengthMm: 6.7,
        imageWidthPx: 8064,
        imageFormats: "wide,zoom,ir",
      },
    ],
  },
];

export const GEOGUIDE5_FREQUENCIES = {
  cat1: {
    label: "Category 1 (高生命后果)",
    routineIntervalMonths: 12,
    engineerIntervalYears: 5,
    note: "Geoguide 5 表 3.1 / 3.3：建议每年至少一次日常维护巡检、每 5 年一次工程师维护巡检；暴雨后视需要增巡。",
  },
  cat2: {
    label: "Category 2 (中生命后果)",
    routineIntervalMonths: 12,
    engineerIntervalYears: 5,
    note: "Geoguide 5 表 3.1 / 3.3：建议每年至少一次日常维护巡检、每 5 年一次工程师维护巡检。",
  },
  cat3: {
    label: "Category 3 (低生命后果)",
    routineIntervalMonths: 24,
    engineerIntervalYears: 10,
    note: "Geoguide 5 表 3.1 / 3.3：建议每两年一次日常维护巡检、每 10 年一次工程师维护巡检。",
  },
};

export interface PublicDatasetCatalogItem {
  id: string;
  name: string;
  provider: string;
  domain: "spatial_hk" | "drainage_blockage" | "concrete_crack" | "slope_hazard";
  license: string;
  scale: string;
  mappedCategories: DefectCategoryKey[];
  url: string;
  roleInReconAi: string;
  integrationStatus: "live_reference" | "benchmark_ready" | "api_planned";
}

export const PUBLIC_DATASETS_CATALOG: PublicDatasetCatalogItem[] = [
  {
    id: "hk-cedd-slopes",
    name: "Registered Man-made Slopes (香港登记人造斜坡目录)",
    provider: "香港土木工程拓展署 土力工程处 (CEDD / GEO · data.gov.hk)",
    domain: "spatial_hk",
    license: "Hong Kong Open Data Terms",
    scale: "约 61,000 个人造斜坡（政府 39k / 私人 16k / 混合 6k），月度更新",
    mappedCategories: ["siltation", "vegetation_intrusion", "debris_accumulation", "channel_cracking", "weephole_blockage"],
    url: "https://data.gov.hk/en-data/dataset/hk-cedd-csu-cedd-man-made-slopes",
    roleInReconAi: "斜坡资产台账主索引、斜坡编号（如 11SW-D/C241）与权属/地理坐标基准数据源。",
    integrationStatus: "live_reference",
  },
  {
    id: "hk-landsd-csdi-3d",
    name: "Hong Kong 3D Spatial Data (3D-BIT00 · CSDI Portal API)",
    provider: "香港地政总署 (LandsD) & 空间数据共享平台 (CSDI)",
    domain: "spatial_hk",
    license: "CSDI Open Spatial Data Terms",
    scale: "覆盖全港建筑、基础设施与三维地形模型（API 可调取）",
    mappedCategories: ["siltation", "channel_cracking", "weephole_blockage"],
    url: "https://portal.csdi.gov.hk/csdi-webpage/apidoc/3d-spatial-data-api",
    roleInReconAi: "为大疆边坡自适应 3D 航线规划、净空防撞仿真及三维缺陷定位提供授权底图模型。",
    integrationStatus: "api_planned",
  },
  {
    id: "zenodo-culvert-blockage",
    name: "Computer Vision Datasets for Visual Blockage Assessment at Culverts (SIC + VHD)",
    provider: "University of Wollongong / SMART Infrastructure & NVIDIA (Zenodo)",
    domain: "drainage_blockage",
    license: "CC BY 4.0 (允许商业研发与模型训练)",
    scale: "3.3 GB 多视角涵洞/排水口堵塞影像（涵盖城市垃圾、植物枝叶、混合堵塞）",
    mappedCategories: ["debris_accumulation", "vegetation_intrusion", "weephole_blockage"],
    url: "https://zenodo.org/records/7623641",
    roleInReconAi: "第一阶段目标检测器预训练基座，迁移学习识别香港排水渠及孔口外部可见杂物与枝叶堵塞。",
    integrationStatus: "benchmark_ready",
  },
  {
    id: "uav-crack-seg-11k",
    name: "UAV-Based Crack Detection and Segmentation Dataset",
    provider: "Kangcheng Liu 等 (GitHub 开源无人机土木巡检数据集)",
    domain: "concrete_crack",
    license: "Open Academic / Research Reference",
    scale: "11,298 张无人机航拍混凝土结构裂缝像素级标注图像",
    mappedCategories: ["channel_cracking"],
    url: "https://github.com/KangchengLiu/Crack-Detection-and-Segmentation-Dataset-for-UAV-Inspection",
    roleInReconAi: "无人机俯拍/斜拍视角下混凝土排水渠开裂与剥落预训练数据集。",
    integrationStatus: "benchmark_ready",
  },
  {
    id: "hu-infra-cracks-v3",
    name: "HU Infrastructure Cracks Dataset v3.0",
    provider: "The Hashemite University (Zenodo DOI: 10.5281/zenodo.21570780)",
    domain: "concrete_crack",
    license: "CC BY 4.0 (允许商用及 AI 训练)",
    scale: "1,150+ 高清混凝土墙面与路面裂缝图像，含横向/纵向/斜向及轻中重分级元数据",
    mappedCategories: ["channel_cracking"],
    url: "https://zenodo.org/records/21570780",
    roleInReconAi: "补充渠道与挡土墙表层裂缝的多形态评测基线及第二阶段 VLM 词表对齐评测集。",
    integrationStatus: "benchmark_ready",
  },
  {
    id: "sdnet2018",
    name: "SDNET2018 Concrete Crack Benchmark",
    provider: "Utah State University Digital Commons",
    domain: "concrete_crack",
    license: "Open Research Dataset",
    scale: "56,000+ 混凝土墙体、桥面与铺装裂缝/无裂缝二分类与定位样本",
    mappedCategories: ["channel_cracking"],
    url: "https://digitalcommons.usu.edu/all_datasets/48/",
    roleInReconAi: "降低阴暗潮湿混凝土表面误报率（水渍、接缝阴影 vs 真实裂缝）的负样本增强库。",
    integrationStatus: "benchmark_ready",
  },
  {
    id: "codebrim",
    name: "CODEBRIM (Concrete Defect Bridge Image Dataset)",
    provider: "TU Munich",
    domain: "concrete_crack",
    license: "Open Dataset",
    scale: "多目标混凝土缺陷标注（裂缝、剥落、泛碱渗渍、钢筋外露）",
    mappedCategories: ["channel_cracking", "weephole_blockage"],
    url: "https://datasetninja.com/codebrim",
    roleInReconAi: "用于区分挡土墙排水孔周围泛碱/水渍渗流痕迹与结构裂缝，支撑 RGE 标注规则制定。",
    integrationStatus: "benchmark_ready",
  },
  {
    id: "zenodo-bridge-debris-2021",
    name: "Flood Clogging & Floating Debris Accumulation Database",
    provider: "Zenodo (DOI: 10.5281/zenodo.11551195)",
    domain: "drainage_blockage",
    license: "CC BY 4.0",
    scale: "71 组极端暴雨后漂浮杂物与枯枝淤堵实景记录",
    mappedCategories: ["debris_accumulation", "siltation"],
    url: "https://zenodo.org/records/11551195",
    roleInReconAi: "香港黑雨/台风过后边坡排水渠漂浮杂物堆积专项复巡验证参考。",
    integrationStatus: "benchmark_ready",
  },
];

export interface CuratedSampleImage {
  id: string;
  title: string;
  fileName: string;
  imageUrl: string;
  primaryCategory: DefectCategoryKey;
  slopeZone: "crest_channel" | "berm_channel" | "stepped_channel" | "toe_channel" | "retaining_wall_weepholes" | "catchpit";
  drainageElement: "u_channel" | "stepped_channel" | "catchpit" | "weephole" | "berm_drain";
  sourceLabel: string;
  gimbalPitchDeg: number;
  altitudeM: number;
  expectedNote: string;
}

export const CURATED_SAMPLE_IMAGES: CuratedSampleImage[] = [
  {
    id: "sample-siltation-01",
    title: "排水渠严重泥沙淤积与杂草侵蚀",
    fileName: "DJI_20261102_091422_M4E_SILT.jpg",
    imageUrl: "/manus-storage/public/siltation_channel_19691d46.jpg",
    primaryCategory: "siltation",
    slopeZone: "toe_channel",
    drainageElement: "u_channel",
    sourceLabel: "公开边坡排水实景样本 · 暴雨后坡脚排洪沟",
    gimbalPitchDeg: -58,
    altitudeM: 12.5,
    expectedNote: "渠底可见明显灰褐色泥沙沉积，伴随两侧杂草侵入过水断面，需人工核查淤积深度。",
  },
  {
    id: "sample-debris-01",
    title: "集水井格栅枯叶树枝与泥浆堵塞",
    fileName: "DJI_20261102_091608_M4E_DEBRIS.jpg",
    imageUrl: "/manus-storage/public/debris_catchpit_aa445e3e.jpg",
    primaryCategory: "debris_accumulation",
    slopeZone: "catchpit",
    drainageElement: "catchpit",
    sourceLabel: "公开排水设施堵塞样本 · 集水井进水口",
    gimbalPitchDeg: -72,
    altitudeM: 8.2,
    expectedNote: "格栅周边及进水通道堆积大量枯枝落叶与淤泥；格栅下方暗井内部状况属 Not Observable。",
  },
  {
    id: "sample-veg-01",
    title: "香港标准坡面 U 型渠边缘植被覆盖入侵",
    fileName: "DJI_20261102_092145_M350_VEG.jpg",
    imageUrl: "/manus-storage/public/hk_uchannel_veg_91a147aa.jpg",
    primaryCategory: "vegetation_intrusion",
    slopeZone: "berm_channel",
    drainageElement: "u_channel",
    sourceLabel: "香港屋宇署 (BD) 坡面表面排水渠公开示例",
    gimbalPitchDeg: -65,
    altitudeM: 14.0,
    expectedNote: "左侧茂密灌草贴近并部分垂悬覆盖混凝土 U 型渠侧壁，渠底局部阴影区域需补拍复核。",
  },
  {
    id: "sample-crack-01",
    title: "混凝土排水沟壁面开裂与局部结构破损",
    fileName: "DJI_20261102_092811_M350_CRACK.jpg",
    imageUrl: "/manus-storage/public/channel_crack_8df7c3fc.jpg",
    primaryCategory: "channel_cracking",
    slopeZone: "crest_channel",
    drainageElement: "berm_drain",
    sourceLabel: "公开混凝土排水沟损伤样本 · 沟壁裂缝与盖板位移",
    gimbalPitchDeg: -80,
    altitudeM: 9.5,
    expectedNote: "可见明显混凝土沟槽边缘开裂及破损痕迹，需按 Geoguide 5 提请合资格人员现场检查渗漏。",
  },
  {
    id: "sample-weephole-01",
    title: "挡土墙排水孔口渗渍沉积与部分堵塞",
    fileName: "DJI_20261102_093519_H30T_WEEP.jpg",
    imageUrl: "/manus-storage/public/weephole_stain_d42815d2.jpg",
    primaryCategory: "weephole_blockage",
    slopeZone: "retaining_wall_weepholes",
    drainageElement: "weephole",
    sourceLabel: "公开挡土墙排水孔样本 · 孔口钙化泥垢与底部阻塞",
    gimbalPitchDeg: -15,
    altitudeM: 11.0,
    expectedNote: "墙面多处排水孔口见明显棕色渗流沉积条纹，底部两处孔口见局部杂物堵塞；埋管内部畅通性不可观测。",
  },
  {
    id: "sample-weephole-02",
    title: "石砌挡土墙排水孔周边苔藓与枯枝遮蔽",
    fileName: "DJI_20261102_093840_H30T_MOSS.jpg",
    imageUrl: "/manus-storage/public/weephole_moss_53823cd0.jpg",
    primaryCategory: "not_observable",
    slopeZone: "retaining_wall_weepholes",
    drainageElement: "weephole",
    sourceLabel: "公开挡土墙植被遮挡样本 · 墙脚枯枝遮蔽区",
    gimbalPitchDeg: -18,
    altitudeM: 10.2,
    expectedNote: "墙面中部排水孔周围见青苔附着，墙脚下方排水渠被密集枯枝杂草严重遮蔽，标记为植被入侵 + Not Observable。",
  },
  {
    id: "sample-toe-clean-01",
    title: "挡土墙排水孔与坡脚 U 型渠常规参照样本",
    fileName: "DJI_20261102_094105_M4E_REF.jpg",
    imageUrl: "/manus-storage/public/wall_toe_channel_bdd0936b.jpg",
    primaryCategory: "debris_accumulation",
    slopeZone: "toe_channel",
    drainageElement: "u_channel",
    sourceLabel: "公开挡土墙坡脚排水样本 · 零星落叶参照",
    gimbalPitchDeg: -32,
    altitudeM: 9.8,
    expectedNote: "坡脚截水渠可见零星枯叶堆积，排水孔口外部基本畅通，但内部排水管状态仍需人工确认。",
  },
  {
    id: "sample-hk-stepped-01",
    title: "香港典型陡坡阶梯式急流排水渠全貌",
    fileName: "DJI_20261102_094830_M350_STEP.jpg",
    imageUrl: "/manus-storage/public/hk_stepped_channel_4707307e.jpg",
    primaryCategory: "vegetation_intrusion",
    slopeZone: "stepped_channel",
    drainageElement: "stepped_channel",
    sourceLabel: "香港典型高陡边坡阶梯急流槽公开样本",
    gimbalPitchDeg: -35,
    altitudeM: 26.0,
    expectedNote: "全景视角识别两侧浓密林木贴近阶梯渠边缘；中段受树冠遮蔽处需执行排水专项近距贴坡复巡。",
  },
  {
    id: "sample-hk-aerial-01",
    title: "香港半山屋苑周边人造斜坡航拍总览",
    fileName: "DJI_20261102_095512_M4E_OVER.jpg",
    imageUrl: "/manus-storage/public/hk_slope_aerial_182a88c2.jpg",
    primaryCategory: "not_observable",
    slopeZone: "crest_channel",
    drainageElement: "berm_drain",
    sourceLabel: "香港私人屋苑周边边坡高空航拍参照",
    gimbalPitchDeg: -45,
    altitudeM: 68.0,
    expectedNote: "用于全坡面 3D 航线规划上下文与屋苑边界识别；高空广角影像无法识别细小裂缝与排水孔内部状态（Not Observable）。",
  },
];

export const FOUR_DELIVERY_FORMATS = [
  {
    id: "format1_cloud",
    code: "形态一",
    title: "智能巡检 App + 云端 SaaS（纯云端模式）",
    stage: "MVP v1.5 当前可交付",
    status: "active" as const,
    hardware: "客户自有大疆行业机（M4E / M3E / M350 RTK）",
    summary: "标准 WPML 航线规划、云端两阶段 AI 视觉复核、Geoguide 5 附录 B 草案导出与资产档案留存。",
  },
  {
    id: "format2_edge",
    code: "形态二",
    title: "机载边缘 AI 计算模块 + 云端 SaaS（云边协同）",
    stage: "M16–27 实验室台架适配",
    status: "roadmap" as const,
    hardware: "大疆 M350 RTK 载荷扩展 + 机载边缘推理盒（需兼容性与适航验证）",
    summary: "飞行中实时提示疑似缺陷并引导飞手补拍近距视角，离线缓存并于联网后同步至云端。",
  },
  {
    id: "format3_dock",
    code: "形态三",
    title: "大疆机场（Dock 2/3）+ 云端 SaaS（无人值守）",
    stage: "需 CAD AC-016 / 场地许可审批",
    status: "gated" as const,
    hardware: "DJI Dock 2 (M3TD) / Dock 3 (M4TD) + FlightHub 2 OpenAPI",
    summary: "面向大型屋苑或机构高频边坡组合的定时自动化复巡与暴雨后快速响应（非默认超视距）。",
  },
  {
    id: "format4_mobile",
    code: "形态四",
    title: "车载移动智能机场 + 云端 SaaS（机动部署）",
    stage: "未来规模化拓展方向",
    status: "planned" as const,
    hardware: "工程巡检车 + 车载机场 + 本地算力终端",
    summary: "适用于公路网、承建商及跨区分散边坡组合的移动式快速布防与现场初筛。",
  },
];
