import {
  boolean,
  double,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  organizationId: int("organizationId").default(1).notNull(),
  engineeringRole: mysqlEnum("engineeringRole", [
    "admin",
    "rge",
    "inspector",
    "pilot",
    "viewer",
  ])
    .default("rge")
    .notNull(),
  rgeLicenseNo: varchar("rgeLicenseNo", { length: 64 }),
  passwordHash: varchar("passwordHash", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  region: varchar("region", { length: 64 }).default("Hong Kong").notNull(),
  plan: mysqlEnum("plan", ["pilot", "enterprise", "government"]).default("enterprise").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = typeof organizations.$inferInsert;

export const slopes = mysqlTable("slopes", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").default(1).notNull(),
  slopeNo: varchar("slopeNo", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  district: varchar("district", { length: 80 }).notNull(),
  locationDesc: text("locationDesc").notNull(),
  ownership: mysqlEnum("ownership", ["government", "private", "mixed"]).notNull(),
  responsibleParty: varchar("responsibleParty", { length: 160 }).notNull(),
  featureType: mysqlEnum("featureType", [
    "cut_slope",
    "fill_slope",
    "retaining_wall",
    "disturbed_terrain",
  ]).notNull(),
  consequenceCategory: mysqlEnum("consequenceCategory", ["cat1", "cat2", "cat3"]).notNull(),
  slopeHeightM: double("slopeHeightM").notNull(),
  slopeAngleDeg: double("slopeAngleDeg").notNull(),
  slopeAreaSqm: double("slopeAreaSqm").notNull(),
  latitude: double("latitude").notNull(),
  longitude: double("longitude").notNull(),
  csdiModelAvailable: boolean("csdiModelAvailable").default(true).notNull(),
  publishedTilesetUrl: varchar("publishedTilesetUrl", { length: 255 }),
  cadAirspaceZone: mysqlEnum("cadAirspaceZone", [
    "standard_a1_a2",
    "advanced_ac002",
    "restricted_rfz",
  ]).notNull(),
  maintenanceManualRef: varchar("maintenanceManualRef", { length: 120 }),
  accessPathNotes: text("accessPathNotes"),
  lastRoutineDate: varchar("lastRoutineDate", { length: 32 }),
  nextRoutineDue: varchar("nextRoutineDue", { length: 32 }),
  nextEngineerDue: varchar("nextEngineerDue", { length: 32 }),
  drainageInventory: json("drainageInventory").$type<{
    uChannels: number;
    steppedChannels: number;
    catchpits: number;
    weepholes: number;
  }>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Slope = typeof slopes.$inferSelect;
export type InsertSlope = typeof slopes.$inferInsert;

export interface WaypointItem {
  index: number;
  lat: number;
  lng: number;
  altM: number;
  gimbalPitch: number;
  gimbalYaw: number;
  action: "takePhoto" | "hoverCheck" | "gimbalSweep";
  targetFeature: string;
}

export const missions = mysqlTable("missions", {
  id: int("id").autoincrement().primaryKey(),
  slopeId: int("slopeId").notNull(),
  missionCode: varchar("missionCode", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  templateType: mysqlEnum("templateType", [
    "full_face",
    "drainage_focused",
    "targeted_reinspection",
  ]).notNull(),
  deliveryFormat: mysqlEnum("deliveryFormat", [
    "format1_cloud",
    "format2_edge",
    "format3_dock",
    "format4_mobile",
  ])
    .default("format1_cloud")
    .notNull(),
  droneModel: varchar("droneModel", { length: 48 }).notNull(),
  payloadModel: varchar("payloadModel", { length: 48 }).notNull(),
  standoffDistM: double("standoffDistM").notNull(),
  flightSpeedMs: double("flightSpeedMs").notNull(),
  frontOverlapPct: int("frontOverlapPct").notNull(),
  sideOverlapPct: int("sideOverlapPct").notNull(),
  gimbalPitchDeg: int("gimbalPitchDeg").notNull(),
  gsdCmPx: double("gsdCmPx").notNull(),
  estimatedDurationMin: double("estimatedDurationMin").notNull(),
  waypointCount: int("waypointCount").notNull(),
  clearanceChecked: boolean("clearanceChecked").default(true).notNull(),
  cadPermissionRef: varchar("cadPermissionRef", { length: 120 }),
  cadComplianceStatus: mysqlEnum("cadComplianceStatus", [
    "cleared_vlos",
    "pending_ac002",
    "pending_ac016_dock",
  ])
    .default("cleared_vlos")
    .notNull(),
  waypointsJson: json("waypointsJson").$type<WaypointItem[]>().notNull(),
  status: mysqlEnum("status", ["draft", "simulated", "exported", "flown"])
    .default("simulated")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Mission = typeof missions.$inferSelect;
export type InsertMission = typeof missions.$inferInsert;

export const inspections = mysqlTable("inspections", {
  id: int("id").autoincrement().primaryKey(),
  slopeId: int("slopeId").notNull(),
  missionId: int("missionId"),
  batchCode: varchar("batchCode", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  inspectionType: mysqlEnum("inspectionType", [
    "routine_visual",
    "post_rainstorm",
    "targeted_followup",
  ]).notNull(),
  inspectionDate: varchar("inspectionDate", { length: 32 }).notNull(),
  weatherCondition: varchar("weatherCondition", { length: 80 }).notNull(),
  pilotName: varchar("pilotName", { length: 80 }).notNull(),
  droneUsed: varchar("droneUsed", { length: 80 }).notNull(),
  coverageScorePct: int("coverageScorePct").default(92).notNull(),
  qualitySummary: json("qualitySummary").$type<{
    totalImages: number;
    blurFlagged: number;
    exposureFlagged: number;
    privacyMasked: number;
    coverageGaps: string[];
  }>(),
  status: mysqlEnum("status", [
    "uploading",
    "analyzing",
    "in_review",
    "draft_ready",
    "archived",
  ])
    .default("in_review")
    .notNull(),
  inspectorSummary: text("inspectorSummary"),
  escalationFlag: boolean("escalationFlag").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Inspection = typeof inspections.$inferSelect;
export type InsertInspection = typeof inspections.$inferInsert;

export const inspectionImages = mysqlTable("inspectionImages", {
  id: int("id").autoincrement().primaryKey(),
  inspectionId: int("inspectionId").notNull(),
  slopeId: int("slopeId").notNull(),
  fileName: varchar("fileName", { length: 200 }).notNull(),
  storageKey: varchar("storageKey", { length: 255 }),
  imageUrl: varchar("imageUrl", { length: 500 }).notNull(),
  sourceType: mysqlEnum("sourceType", ["drone_upload", "open_dataset_sample"])
    .default("drone_upload")
    .notNull(),
  datasetRef: varchar("datasetRef", { length: 160 }),
  capturedAt: varchar("capturedAt", { length: 48 }),
  latitude: double("latitude"),
  longitude: double("longitude"),
  altitudeM: double("altitudeM"),
  gimbalPitchDeg: int("gimbalPitchDeg"),
  gimbalYawDeg: int("gimbalYawDeg"),
  slopeZone: mysqlEnum("slopeZone", [
    "crest_channel",
    "berm_channel",
    "stepped_channel",
    "toe_channel",
    "retaining_wall_weepholes",
    "catchpit",
  ])
    .default("berm_channel")
    .notNull(),
  blurScore: double("blurScore").default(92).notNull(),
  exposureStatus: mysqlEnum("exposureStatus", ["ok", "underexposed", "overexposed"])
    .default("ok")
    .notNull(),
  qualityFlag: mysqlEnum("qualityFlag", [
    "pass",
    "warn_blur",
    "warn_exposure",
    "warn_occlusion",
  ])
    .default("pass")
    .notNull(),
  privacyMasked: boolean("privacyMasked").default(true).notNull(),
  pdpoRedacted: boolean("pdpoRedacted").default(false).notNull(),
  pdpoRedactedCount: int("pdpoRedactedCount").default(0).notNull(),
  pdpoRedactedTypesJson: json("pdpoRedactedTypesJson").$type<string[]>(),
  exifMetaJson: json("exifMetaJson").$type<{
    cameraModel?: string;
    rtkFlag?: string;
    absoluteAltitudeM?: number;
    relativeAltitudeM?: number;
    gimbalPitchDeg?: number;
    gimbalYawDeg?: number;
    capturedAt?: string;
  }>(),
  analysisStatus: mysqlEnum("analysisStatus", ["pending", "completed", "failed"])
    .default("pending")
    .notNull(),
  modelVersion: varchar("modelVersion", { length: 120 }),
  vlmSummary: text("vlmSummary"),
  vlmLimitations: text("vlmLimitations"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type InspectionImage = typeof inspectionImages.$inferSelect;
export type InsertInspectionImage = typeof inspectionImages.$inferInsert;

export const findings = mysqlTable("findings", {
  id: int("id").autoincrement().primaryKey(),
  inspectionId: int("inspectionId").notNull(),
  imageId: int("imageId").notNull(),
  slopeId: int("slopeId").notNull(),
  findingCode: varchar("findingCode", { length: 64 }).notNull(),
  aiCategory: mysqlEnum("aiCategory", [
    "siltation",
    "vegetation_intrusion",
    "debris_accumulation",
    "channel_cracking",
    "weephole_blockage",
    "not_observable",
  ]).notNull(),
  reviewedCategory: mysqlEnum("reviewedCategory", [
    "siltation",
    "vegetation_intrusion",
    "debris_accumulation",
    "channel_cracking",
    "weephole_blockage",
    "not_observable",
    "false_positive",
  ]),
  confidence: double("confidence").notNull(),
  bboxJson: json("bboxJson").$type<{ x: number; y: number; w: number; h: number }>().notNull(),
  slope3dPosJson: json("slope3dPosJson").$type<{
    xPct: number;
    yPct: number;
    zElevationM: number;
    zoneLabel: string;
  }>(),
  drainageElement: mysqlEnum("drainageElement", [
    "u_channel",
    "stepped_channel",
    "catchpit",
    "weephole",
    "berm_drain",
  ]).notNull(),
  vlmEvidenceDesc: text("vlmEvidenceDesc").notNull(),
  vlmNotObservableNote: text("vlmNotObservableNote").notNull(),
  reviewCue: mysqlEnum("reviewCue", [
    "routine_cleanup",
    "close_up_recapture",
    "field_probing_needed",
    "section_315_escalate",
    "monitor_next_visit",
  ]).notNull(),
  reviewStatus: mysqlEnum("reviewStatus", [
    "pending",
    "confirmed",
    "modified",
    "rejected_fp",
    "not_observable",
  ])
    .default("pending")
    .notNull(),
  escalationRequired: boolean("escalationRequired").default(false).notNull(),
  reviewerName: varchar("reviewerName", { length: 80 }),
  reviewerRole: varchar("reviewerRole", { length: 80 }),
  reviewerNotes: text("reviewerNotes"),
  accessPathNote: text("accessPathNote"),
  followupStatus: mysqlEnum("followupStatus", [
    "open",
    "scheduled",
    "cleared",
    "referred_rge",
  ])
    .default("open")
    .notNull(),
  modelVersion: varchar("modelVersion", { length: 120 }).notNull(),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Finding = typeof findings.$inferSelect;
export type InsertFinding = typeof findings.$inferInsert;

export const auditLogs = mysqlTable("auditLogs", {
  id: int("id").autoincrement().primaryKey(),
  entityType: mysqlEnum("entityType", ["finding", "inspection", "report", "mission"]).notNull(),
  entityId: int("entityId").notNull(),
  action: varchar("action", { length: 80 }).notNull(),
  actorName: varchar("actorName", { length: 80 }).notNull(),
  actorRole: varchar("actorRole", { length: 80 }).notNull(),
  modelVersion: varchar("modelVersion", { length: 120 }),
  beforeJson: json("beforeJson").$type<Record<string, unknown>>(),
  afterJson: json("afterJson").$type<Record<string, unknown>>(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;

export const reportExports = mysqlTable("reportExports", {
  id: int("id").autoincrement().primaryKey(),
  inspectionId: int("inspectionId").notNull(),
  slopeId: int("slopeId").notNull(),
  reportCode: varchar("reportCode", { length: 64 }).notNull(),
  format: mysqlEnum("format", ["appendix_b_html", "appendix_b_pdf", "csv", "json"]).notNull(),
  preparedBy: varchar("preparedBy", { length: 80 }).notNull(),
  reviewerRole: varchar("reviewerRole", { length: 80 }).notNull(),
  signoffHash: varchar("signoffHash", { length: 128 }),
  confirmedFindingsCount: int("confirmedFindingsCount").default(0).notNull(),
  notObservableCount: int("notObservableCount").default(0).notNull(),
  escalatedCount: int("escalatedCount").default(0).notNull(),
  disclaimerAccepted: boolean("disclaimerAccepted").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ReportExport = typeof reportExports.$inferSelect;
export type InsertReportExport = typeof reportExports.$inferInsert;

export interface VectorPoint3D {
  /** Local ENU coordinates in meters relative to slope toe center (X=East/Along, Y=Up/Elevation, Z=Forward/Outward) */
  x: number;
  y: number;
  z: number;
  /** Outward surface normal unit vector in local ENU */
  nx: number;
  ny: number;
  nz: number;
  /** Georeferenced WGS84 coordinates */
  lng: number;
  lat: number;
  altM: number;
}

export const slope3dVectors = mysqlTable("slope3dVectors", {
  id: int("id").autoincrement().primaryKey(),
  slopeId: int("slopeId").notNull(),
  vectorCode: varchar("vectorCode", { length: 64 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  featureClass: mysqlEnum("featureClass", [
    "crest_u_channel",
    "berm_u_channel",
    "stepped_channel",
    "toe_channel",
    "catchpit",
    "weephole_array",
  ]).notNull(),
  geometryType: mysqlEnum("geometryType", ["LineStringZ", "PolygonZ", "MultiPointZ"]).notNull(),
  sourceMeshName: varchar("sourceMeshName", { length: 160 }).notNull(),
  confidence: double("confidence").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  lengthOrAreaM: double("lengthOrAreaM").default(0).notNull(),
  pointCount: int("pointCount").default(0).notNull(),
  pointsJson: json("pointsJson").$type<VectorPoint3D[]>().notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Slope3dVector = typeof slope3dVectors.$inferSelect;
export type InsertSlope3dVector = typeof slope3dVectors.$inferInsert;

export const flightControlLogs = mysqlTable("flightControlLogs", {
  id: int("id").autoincrement().primaryKey(),
  missionId: int("missionId").notNull(),
  slopeId: int("slopeId").notNull(),
  gatewayType: mysqlEnum("gatewayType", [
    "dji_pilot2_cloud_api",
    "dji_flighthub2",
    "dji_msdk_v5_app",
    "field_simulator",
  ]).notNull(),
  command: mysqlEnum("command", [
    "PREFLIGHT_CHECK",
    "FLIGHTTASK_PREPARE",
    "FLIGHTTASK_EXECUTE",
    "MISSION_PAUSE",
    "MISSION_RESUME",
    "MANUAL_TAKEOVER",
    "RTH_TRIGGERED",
    "MISSION_COMPLETED",
  ]).notNull(),
  status: mysqlEnum("status", ["ok", "warning", "blocked"]).default("ok").notNull(),
  telemetryJson: json("telemetryJson").$type<{
    altM?: number;
    speedMs?: number;
    batteryPct?: number;
    rtkStatus?: string;
    waypointIdx?: number;
    photosCaptured?: number;
  }>(),
  operatorName: varchar("operatorName", { length: 80 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FlightControlLog = typeof flightControlLogs.$inferSelect;
export type InsertFlightControlLog = typeof flightControlLogs.$inferInsert;

export const fieldLinkConfigs = mysqlTable("fieldLinkConfigs", {
  id: int("id").autoincrement().primaryKey(),
  configKey: varchar("configKey", { length: 64 }).notNull().unique(),
  // HK SatRef NTRIP RTK Configuration
  ntripEnabled: boolean("ntripEnabled").default(true).notNull(),
  ntripHost: varchar("ntripHost", { length: 160 }).default("www.geodetic.gov.hk").notNull(),
  ntripPort: int("ntripPort").default(2101).notNull(),
  ntripMountpoint: varchar("ntripMountpoint", { length: 80 }).default("VRS32G").notNull(),
  ntripUsername: varchar("ntripUsername", { length: 120 }).default("satref_pilot_demo").notNull(),
  ntripPassword: varchar("ntripPassword", { length: 120 }).default("").notNull(),
  coordinateSystem: varchar("coordinateSystem", { length: 64 }).default("WGS84 / HK1980 Grid").notNull(),
  hkpdGeoidOffsetM: double("hkpdGeoidOffsetM").default(-2.18).notNull(),
  // Live Video Stream Overlay Configuration (WebRTC WHEP / RTSP / RTMP / HLS)
  streamProtocol: mysqlEnum("streamProtocol", [
    "simulated_hud",
    "webrtc_whep",
    "hls_http",
    "rtsp_mediamtx",
  ])
    .default("simulated_hud")
    .notNull(),
  whepPlayUrl: varchar("whepPlayUrl", { length: 255 })
    .default("http://127.0.0.1:8889/dji-m4e/whep")
    .notNull(),
  rtspPushUrl: varchar("rtspPushUrl", { length: 255 })
    .default("rtsp://192.168.1.100:8554/dji-m4e")
    .notNull(),
  rtmpPushUrl: varchar("rtmpPushUrl", { length: 255 })
    .default("rtmp://192.168.1.100:1935/live/dji-m4e")
    .notNull(),
  hlsPlayUrl: varchar("hlsPlayUrl", { length: 255 })
    .default("https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8")
    .notNull(),
  videoQuality: mysqlEnum("videoQuality", ["adaptive", "smooth", "hd_720p", "fhd_1080p"])
    .default("fhd_1080p")
    .notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type FieldLinkConfig = typeof fieldLinkConfigs.$inferSelect;
export type InsertFieldLinkConfig = typeof fieldLinkConfigs.$inferInsert;

export const modelingJobs = mysqlTable("modelingJobs", {
  id: int("id").autoincrement().primaryKey(),
  jobCode: varchar("jobCode", { length: 64 }).notNull().unique(),
  slopeId: int("slopeId").notNull(),
  missionId: int("missionId"),
  capturePattern: mysqlEnum("capturePattern", [
    "oblique_5dir_grid",
    "facade_oblique_strip",
    "rapid_perimeter_orbit",
  ])
    .default("oblique_5dir_grid")
    .notNull(),
  engine: mysqlEnum("engine", ["builtin_fast_sfm", "nodeodm_gpu", "dji_terra_api"])
    .default("builtin_fast_sfm")
    .notNull(),
  status: mysqlEnum("status", [
    "mission_planned",
    "processing",
    "completed",
    "published",
    "failed",
  ])
    .default("mission_planned")
    .notNull(),
  progressPct: int("progressPct").default(0).notNull(),
  currentStage: varchar("currentStage", { length: 120 }).default("航线已生成，等待航拍影像入库").notNull(),
  photoCount: int("photoCount").default(0).notNull(),
  keypointsCount: int("keypointsCount").default(0).notNull(),
  matchedPairsCount: int("matchedPairsCount").default(0).notNull(),
  meshVertices: int("meshVertices").default(0).notNull(),
  meshTriangles: int("meshTriangles").default(0).notNull(),
  gsdCm: double("gsdCm").default(1.2).notNull(),
  processingSeconds: double("processingSeconds").default(0).notNull(),
  tilesetUrl: varchar("tilesetUrl", { length: 255 }),
  glbUrl: varchar("glbUrl", { length: 255 }),
  plyUrl: varchar("plyUrl", { length: 255 }),
  publishedToSlope: boolean("publishedToSlope").default(false).notNull(),
  logsJson: json("logsJson").$type<Array<{ ts: string; stage: string; detail: string }>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ModelingJob = typeof modelingJobs.$inferSelect;
export type InsertModelingJob = typeof modelingJobs.$inferInsert;

export const asyncJobs = mysqlTable("asyncJobs", {
  id: int("id").autoincrement().primaryKey(),
  jobKey: varchar("jobKey", { length: 64 }).notNull().unique(),
  jobType: mysqlEnum("jobType", [
    "pdpo_redact",
    "ai_batch_analyze",
    "rapid_3d_reconstruct",
    "webodm_reconstruct",
    "pointcloud_segment",
    "appendix_b_pdf",
  ]).notNull(),
  status: mysqlEnum("status", ["queued", "running", "completed", "failed"])
    .default("queued")
    .notNull(),
  progressPct: int("progressPct").default(0).notNull(),
  stageLabel: varchar("stageLabel", { length: 160 }).default("Queued").notNull(),
  attempts: int("attempts").default(0).notNull(),
  maxAttempts: int("maxAttempts").default(3).notNull(),
  organizationId: int("organizationId").default(1).notNull(),
  actorName: varchar("actorName", { length: 80 }).default("System").notNull(),
  payloadJson: json("payloadJson").$type<Record<string, unknown>>(),
  resultJson: json("resultJson").$type<Record<string, unknown>>(),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type AsyncJob = typeof asyncJobs.$inferSelect;
export type InsertAsyncJob = typeof asyncJobs.$inferInsert;

export const pilotInquiries = mysqlTable("pilotInquiries", {
  id: int("id").autoincrement().primaryKey(),
  inquiryCode: varchar("inquiryCode", { length: 64 }).notNull().unique(),
  organizationName: varchar("organizationName", { length: 160 }).notNull(),
  organizationType: mysqlEnum("organizationType", [
    "property_management",
    "engineering_consultant",
    "rge_firm",
    "contractor",
    "government_ngo",
    "investor_partner",
    "other",
  ])
    .default("property_management")
    .notNull(),
  contactName: varchar("contactName", { length: 80 }).notNull(),
  contactTitle: varchar("contactTitle", { length: 80 }),
  email: varchar("email", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 48 }).notNull(),
  district: varchar("district", { length: 80 }).notNull(),
  slopeCountRange: varchar("slopeCountRange", { length: 48 }).notNull(),
  preferredFormat: mysqlEnum("preferredFormat", [
    "format1_cloud",
    "format2_edge",
    "format3_dock",
    "format4_mobile",
  ])
    .default("format1_cloud")
    .notNull(),
  hasExistingDrone: boolean("hasExistingDrone").default(false).notNull(),
  slopeRefs: text("slopeRefs"),
  notes: text("notes"),
  locale: varchar("locale", { length: 16 }).default("zh-HK").notNull(),
  status: mysqlEnum("status", ["new", "contacted", "scheduled", "completed"])
    .default("new")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PilotInquiry = typeof pilotInquiries.$inferSelect;
export type InsertPilotInquiry = typeof pilotInquiries.$inferInsert;

export const mlModelVersions = mysqlTable("mlModelVersions", {
  id: int("id").autoincrement().primaryKey(),
  modelCode: varchar("modelCode", { length: 96 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  architecture: varchar("architecture", { length: 64 }).notNull(),
  engineMode: mysqlEnum("engineMode", [
    "hybrid_yolo11_yoloe",
    "yolo11_onnx_fp32",
    "yolo11_onnx_int8",
    "yolo11_ultralytics",
    "yoloe_11s_open_vocab",
  ]).notNull(),
  format: mysqlEnum("format", [
    "pytorch_pt",
    "onnx_fp32",
    "onnx_int8",
    "tensorrt_fp16",
    "hybrid_ensemble",
  ]).notNull(),
  trainingDataset: varchar("trainingDataset", { length: 160 }).notNull(),
  inputSize: int("inputSize").default(416).notNull(),
  artifactPath: varchar("artifactPath", { length: 255 }).notNull(),
  sha256: varchar("sha256", { length: 128 }).notNull(),
  fileSizeMb: double("fileSizeMb").default(0).notNull(),
  status: mysqlEnum("status", ["staging", "active", "archived"]).default("staging").notNull(),
  metricsJson: json("metricsJson").$type<{
    mAP50: number;
    mAP50_95: number;
    precision: number;
    recall: number;
    f1: number;
    negativeFpr: number;
    latencyP50Ms: number;
    latencyP95Ms: number;
    fpsP50: number;
    perClassAp50?: Record<string, number>;
  }>(),
  promotedBy: varchar("promotedBy", { length: 80 }),
  promotedAt: timestamp("promotedAt"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MlModelVersion = typeof mlModelVersions.$inferSelect;
export type InsertMlModelVersion = typeof mlModelVersions.$inferInsert;

export const edgeNodes = mysqlTable("edgeNodes", {
  id: int("id").autoincrement().primaryKey(),
  deviceUid: varchar("deviceUid", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  organizationId: int("organizationId").default(1).notNull(),
  hardwareProfile: varchar("hardwareProfile", { length: 120 }).notNull(),
  firmwareVersion: varchar("firmwareVersion", { length: 64 }).default("recon-edge-v2.0.0").notNull(),
  activeModelCode: varchar("activeModelCode", { length: 96 }).notNull(),
  targetModelCode: varchar("targetModelCode", { length: 96 }),
  activeModelSha256: varchar("activeModelSha256", { length: 128 }),
  status: mysqlEnum("status", ["online", "offline", "syncing", "degraded"]).default("online").notNull(),
  pendingQueueCount: int("pendingQueueCount").default(0).notNull(),
  totalSyncedFrames: int("totalSyncedFrames").default(0).notNull(),
  telemetryJson: json("telemetryJson").$type<{
    arch?: string;
    ortProviders?: string[];
    diskFreeGb?: number;
    tempC?: number;
    batteryPct?: number;
    signalDbm?: number;
  }>(),
  lastHeartbeatAt: timestamp("lastHeartbeatAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EdgeNode = typeof edgeNodes.$inferSelect;
export type InsertEdgeNode = typeof edgeNodes.$inferInsert;

export const edgeSyncBatches = mysqlTable("edgeSyncBatches", {
  id: int("id").autoincrement().primaryKey(),
  batchUuid: varchar("batchUuid", { length: 96 }).notNull().unique(),
  deviceUid: varchar("deviceUid", { length: 64 }).notNull(),
  slopeId: int("slopeId"),
  slopeNo: varchar("slopeNo", { length: 48 }).notNull(),
  missionCode: varchar("missionCode", { length: 64 }).notNull(),
  inspectionId: int("inspectionId"),
  frameCount: int("frameCount").default(0).notNull(),
  detectionsCount: int("detectionsCount").default(0).notNull(),
  pdpoRedactedCount: int("pdpoRedactedCount").default(0).notNull(),
  payloadSha256: varchar("payloadSha256", { length: 128 }).notNull(),
  status: mysqlEnum("status", ["synced", "duplicate_ignored", "failed"]).default("synced").notNull(),
  capturedOfflineAt: varchar("capturedOfflineAt", { length: 48 }).notNull(),
  reconciliationNotes: text("reconciliationNotes"),
  syncedAt: timestamp("syncedAt").defaultNow().notNull(),
});

export type EdgeSyncBatch = typeof edgeSyncBatches.$inferSelect;
export type InsertEdgeSyncBatch = typeof edgeSyncBatches.$inferInsert;
