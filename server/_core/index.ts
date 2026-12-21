import "dotenv/config";
import express from "express";
import { createServer } from "http";
import path from "path";
import fs from "fs";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import * as db from "../db";
import { generateDjiKmzBuffer } from "../services/djiWpml";
import {
  build3dGeoJson,
  build3dKml,
  extractSlope3dVectors,
  type VectorFeatureClass,
} from "../services/slope3dVector";
import { generateSampleSlopePly } from "../services/pointCloudAnalyzer";
import { HK_SATREF_STATIONS, RTK_PROVIDER_PRESETS } from "../services/satrefNtrip";
import { DEFECT_CATEGORIES } from "../../shared/reconai";
import {
  buildCocoDatasetJson,
  buildYolo11ZipBuffer,
  type ExportScope,
} from "../services/datasetExporter";
import { getStage1Health, runStage1Detect } from "../services/cvStage1Client";
import { storageGetSignedUrl } from "../storage";
import { generateAppendixBPdfBuffer } from "../services/appendixBPdf";
import {
  ensureDefaultOrgsAndUsers,
  requireStrictAuthMiddleware,
  setLocalSessionCookie,
  signLocalSessionToken,
  verifyPassword,
  type EngineeringRole,
} from "../services/authRbac";
import { eq } from "drizzle-orm";
import { users } from "../../drizzle/schema";
import { djiMqttBridge } from "../services/djiMqttBridge";
import { checkNodeOdmHealth } from "../services/webodmClient";
import { jobQueueMetrics, registerJobHandler } from "../services/jobQueue";
import { runTwoStageVisualAnalysis } from "../services/visionAnalyzer";
import {
  handleEdgeHeartbeat,
  handleEdgeSyncBatch,
  handleSentinelTelemetry,
  syncModelRegistryFromArtifacts,
  verifyEdgeApiKey,
  type EdgeSyncBatchPayload,
  type SentinelTelemetryPayload,
} from "../services/edgeSyncService";

const serverStartedAt = Date.now();
let httpRequestsTotal = 0;

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((_req, _res, next) => {
    httpRequestsTotal += 1;
    next();
  });

  // Register persistent async job worker handlers
  registerJobHandler("ai_batch_analyze", async (payload, reportProgress) => {
    const imageId = Number(payload.imageId);
    const image = await db.getImageById(imageId);
    if (!image) throw new Error(`Image ${imageId} not found`);
    const slope = await db.getSlopeById(image.slopeId);
    await reportProgress(35, `Running Stage-1 YOLOE + Stage-2 VLM on ${image.fileName}`);
    const analysis = await runTwoStageVisualAnalysis({
      imageUrl: image.imageUrl,
      storageKey: image.storageKey,
      fileName: image.fileName,
      slopeNo: slope?.slopeNo ?? "HK-SLOPE",
      slopeZone: image.slopeZone,
      altitudeM: image.altitudeM,
    });
    await reportProgress(85, `Persisting ${analysis.findings.length} findings`);
    await db.updateInspectionImage(image.id, {
      qualityFlag: analysis.qualityFlag,
      blurScore: analysis.blurScore,
      exposureStatus: analysis.exposureStatus,
      analysisStatus: "completed",
    });
    return {
      imageId: image.id,
      fileName: image.fileName,
      findingsCount: analysis.findings.length,
      modelVersion: analysis.modelVersion,
    };
  });

  // Initialize multi-tenant orgs/users & optional DJI EMQX MQTT bridge
  void ensureDefaultOrgsAndUsers().catch(err => console.warn("[AuthSeed]", err));
  void syncModelRegistryFromArtifacts().catch(err => console.warn("[MLOpsSeed]", err));
  djiMqttBridge.init();

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  // Local password login endpoint returning signed JWT (cookie + Bearer token for Android MSDK v5 app)
  app.post("/api/auth/login", async (req, res) => {
    try {
      await ensureDefaultOrgsAndUsers();
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!email || !password) {
        res.status(400).json({ error: "email and password are required" });
        return;
      }
      const dbConn = await db.getDb();
      if (!dbConn) {
        res.status(503).json({ error: "Database unavailable" });
        return;
      }
      const rows = await dbConn.select().from(users).where(eq(users.email, email)).limit(1);
      const user = rows[0];
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }
      const token = await signLocalSessionToken({
        id: user.id,
        openId: user.openId,
        organizationId: user.organizationId,
        engineeringRole: user.engineeringRole as EngineeringRole,
        name: user.name,
      });
      setLocalSessionCookie(res, token, req);
      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          engineeringRole: user.engineeringRole,
          rgeLicenseNo: user.rgeLicenseNo,
          organizationId: user.organizationId,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Login failed" });
    }
  });

  // Production Kubernetes / AWS ALB Readiness Probe
  app.get("/api/health/ready", async (_req, res) => {
    try {
      const [slopesList, cvHealth, nodeOdm] = await Promise.all([
        db.listSlopes(),
        getStage1Health(),
        checkNodeOdmHealth(),
      ]);
      const mqttState = djiMqttBridge.getStatus();
      res.json({
        status: "ready",
        uptimeSeconds: Math.round((Date.now() - serverStartedAt) / 1000),
        checks: {
          mysql: { ok: true, slopeCount: slopesList.length },
          cvDetector: { ok: cvHealth.online, engine: cvHealth.engine },
          webOdm: { configured: nodeOdm.configured, reachable: nodeOdm.reachable },
          djiMqtt: { status: mqttState.status, activeAircraft: mqttState.activeAircraftCount },
        },
      });
    } catch (err) {
      res.status(503).json({
        status: "degraded",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Prometheus Text Exposition Metrics Endpoint (/api/metrics)
  app.get("/api/metrics", requireStrictAuthMiddleware, (_req, res) => {
    const mem = process.memoryUsage();
    const mqttState = djiMqttBridge.getStatus();
    const uptimeSec = Math.round((Date.now() - serverStartedAt) / 1000);
    const lines = [
      "# HELP reconai_http_requests_total Total HTTP requests handled by Recon AI API",
      "# TYPE reconai_http_requests_total counter",
      `reconai_http_requests_total ${httpRequestsTotal}`,
      "# HELP reconai_uptime_seconds Server process uptime in seconds",
      "# TYPE reconai_uptime_seconds gauge",
      `reconai_uptime_seconds ${uptimeSec}`,
      "# HELP reconai_nodejs_heap_used_bytes Node.js V8 heap used in bytes",
      "# TYPE reconai_nodejs_heap_used_bytes gauge",
      `reconai_nodejs_heap_used_bytes ${mem.heapUsed}`,
      "# HELP reconai_async_jobs_enqueued_total Total background jobs enqueued",
      "# TYPE reconai_async_jobs_enqueued_total counter",
      `reconai_async_jobs_enqueued_total ${jobQueueMetrics.enqueuedTotal}`,
      "# HELP reconai_async_jobs_completed_total Total background jobs completed",
      "# TYPE reconai_async_jobs_completed_total counter",
      `reconai_async_jobs_completed_total ${jobQueueMetrics.completedTotal}`,
      "# HELP reconai_async_jobs_failed_total Total background jobs failed",
      "# TYPE reconai_async_jobs_failed_total counter",
      `reconai_async_jobs_failed_total ${jobQueueMetrics.failedTotal}`,
      "# HELP reconai_async_jobs_active Currently active background job workers",
      "# TYPE reconai_async_jobs_active gauge",
      `reconai_async_jobs_active ${jobQueueMetrics.activeWorkers}`,
      "# HELP reconai_dji_mqtt_connected Whether DJI Cloud API v2 EMQX MQTT broker is connected (1/0)",
      "# TYPE reconai_dji_mqtt_connected gauge",
      `reconai_dji_mqtt_connected ${mqttState.status === "connected" ? 1 : 0}`,
      "# HELP reconai_dji_mqtt_aircraft_active Active aircraft telemetry streams over MQTT",
      "# TYPE reconai_dji_mqtt_aircraft_active gauge",
      `reconai_dji_mqtt_aircraft_active ${mqttState.activeAircraftCount}`,
    ];
    res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
    res.send(lines.join("\n") + "\n");
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  // Direct download: Real DJI Enterprise WPML `.kmz` package (importable in DJI Pilot 2 / FlightHub 2)
  // Direct download: Extracted 3D Slope Target Vectors as RFC 7946 3D GeoJSON
  app.get("/api/slopes/:id/vectors/geojson", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid slope ID" });
        return;
      }
      const slope = await db.getSlopeById(id);
      if (!slope) {
        res.status(404).json({ error: "Slope not found" });
        return;
      }
      let vectors = await db.listSlope3dVectors(id);
      if (vectors.length === 0) {
        const defaults: VectorFeatureClass[] = [
          "crest_u_channel",
          "berm_u_channel",
          "stepped_channel",
          "toe_channel",
          "catchpit",
          "weephole_array",
        ];
        vectors = await db.replaceSlope3dVectors(
          id,
          extractSlope3dVectors(
            slope,
            defaults,
            `HK_CSDI_3D_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.3dtiles`
          )
        );
      }
      const geojson = build3dGeoJson(slope, vectors);
      res.setHeader("Content-Type", "application/geo+json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="ReconAI_3DVectors_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.geojson"`
      );
      res.send(JSON.stringify(geojson, null, 2));
    } catch (err) {
      console.error("[GeoJSON Export] Failed:", err);
      res.status(500).json({ error: "Failed to export 3D GeoJSON" });
    }
  });

  // Direct download: Extracted 3D Slope Target Vectors as 3D KML
  app.get("/api/slopes/:id/vectors/kml", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid slope ID" });
        return;
      }
      const slope = await db.getSlopeById(id);
      if (!slope) {
        res.status(404).json({ error: "Slope not found" });
        return;
      }
      let vectors = await db.listSlope3dVectors(id);
      if (vectors.length === 0) {
        const defaults: VectorFeatureClass[] = [
          "crest_u_channel",
          "berm_u_channel",
          "stepped_channel",
          "toe_channel",
          "catchpit",
          "weephole_array",
        ];
        vectors = await db.replaceSlope3dVectors(
          id,
          extractSlope3dVectors(
            slope,
            defaults,
            `HK_CSDI_3D_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.3dtiles`
          )
        );
      }
      const kml = build3dKml(slope, vectors);
      res.setHeader("Content-Type", "application/vnd.google-earth.kml+xml; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="ReconAI_3DVectors_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.kml"`
      );
      res.send(kml);
    } catch (err) {
      console.error("[KML Export] Failed:", err);
      res.status(500).json({ error: "Failed to export 3D KML" });
    }
  });

  // Direct download: Realistic benchmark HK slope ASCII .ply point cloud for immediate testing
  app.get("/api/slopes/:id/sample-pointcloud.ply", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid slope ID" });
        return;
      }
      const slope = await db.getSlopeById(id);
      if (!slope) {
        res.status(404).json({ error: "Slope not found" });
        return;
      }
      const plyText = generateSampleSlopePly(slope);
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="ReconAI_LiDAR_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.ply"`
      );
      res.send(plyText);
    } catch (err) {
      console.error("[Sample PLY Export] Failed:", err);
      res.status(500).json({ error: "Failed to generate sample PLY point cloud" });
    }
  });

  // Android MSDK v5 & DJI Pilot 2 live SatRef NTRIP RTK config sync endpoint
  app.get("/api/rtk/config", requireStrictAuthMiddleware, async (_req, res) => {
    try {
      const cfg = await db.getOrCreateFieldLinkConfig("default");
      res.json({
        enabled: cfg.ntripEnabled,
        host: cfg.ntripHost,
        port: cfg.ntripPort,
        mountpoint: cfg.ntripMountpoint,
        username: cfg.ntripUsername,
        password: cfg.ntripPassword,
        coordinateSystem: cfg.coordinateSystem,
        hkpdGeoidOffsetM: cfg.hkpdGeoidOffsetM,
        stations: HK_SATREF_STATIONS,
        presets: RTK_PROVIDER_PRESETS,
        updatedAt: cfg.updatedAt,
      });
    } catch (err) {
      console.error("[RTK Config] Failed:", err);
      res.status(500).json({ error: "Failed to load SatRef RTK config" });
    }
  });

  // Android MSDK v5 & WebRTC/RTSP live video stream config sync endpoint
  app.get("/api/stream/config", requireStrictAuthMiddleware, async (_req, res) => {
    try {
      const cfg = await db.getOrCreateFieldLinkConfig("default");
      res.json({
        protocol: cfg.streamProtocol,
        whepPlayUrl: cfg.whepPlayUrl,
        rtspPushUrl: cfg.rtspPushUrl,
        rtmpPushUrl: cfg.rtmpPushUrl,
        hlsPlayUrl: cfg.hlsPlayUrl,
        videoQuality: cfg.videoQuality,
        updatedAt: cfg.updatedAt,
      });
    } catch (err) {
      console.error("[Stream Config] Failed:", err);
      res.status(500).json({ error: "Failed to load stream config" });
    }
  });

  // Stage-1 Python CV Microservice health & live frame detection proxy (used by LiveVideoHud & Datasets page)
  app.get("/api/cv/health", requireStrictAuthMiddleware, async (_req, res) => {
    const health = await getStage1Health();
    res.json(health);
  });

  // Recon Sentinel-D 60 GHz millimeter-wave drainage sensor telemetry (device API-key authenticated)
  app.post("/api/sentinel/telemetry", async (req, res) => {
    if (!verifyEdgeApiKey(req.headers["x-reconai-edge-key"])) {
      res.status(401).json({ error: "Invalid or missing X-ReconAI-Edge-Key" });
      return;
    }
    try {
      const body = req.body as Partial<SentinelTelemetryPayload>;
      if (
        !body?.nodeUid ||
        !body?.slopeNo ||
        !body?.drainagePoint ||
        typeof body.waterLevelMm !== "number" ||
        typeof body.siltDepthMm !== "number"
      ) {
        res.status(400).json({
          error: "nodeUid, slopeNo, drainagePoint, waterLevelMm, and siltDepthMm are required",
        });
        return;
      }
      const result = await handleSentinelTelemetry({
        nodeUid: body.nodeUid,
        slopeNo: body.slopeNo,
        drainagePoint: body.drainagePoint,
        waterLevelMm: body.waterLevelMm,
        siltDepthMm: body.siltDepthMm,
        batteryMv: typeof body.batteryMv === "number" ? body.batteryMv : 3550,
        rainfallMmHr: typeof body.rainfallMmHr === "number" ? body.rainfallMmHr : 0,
        rssiDbm: typeof body.rssiDbm === "number" ? body.rssiDbm : -90,
        observedAt: typeof body.observedAt === "string" ? body.observedAt : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Airborne / Field Edge Node REST API (device API-key authenticated)
  app.post("/api/edge/heartbeat", async (req, res) => {
    if (!verifyEdgeApiKey(req.headers["x-reconai-edge-key"])) {
      res.status(401).json({ error: "Invalid or missing X-ReconAI-Edge-Key" });
      return;
    }
    try {
      const result = await handleEdgeHeartbeat(req.body ?? {});
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/edge/sync/batch", async (req, res) => {
    if (!verifyEdgeApiKey(req.headers["x-reconai-edge-key"])) {
      res.status(401).json({ error: "Invalid or missing X-ReconAI-Edge-Key" });
      return;
    }
    try {
      const payload = req.body as EdgeSyncBatchPayload;
      if (!payload?.batchUuid || !payload?.deviceUid || !Array.isArray(payload.frames)) {
        res.status(400).json({ error: "batchUuid, deviceUid, and frames[] are required" });
        return;
      }
      const result = await handleEdgeSyncBatch(payload);
      res.json(result);
    } catch (err) {
      console.error("[EdgeSync] Batch ingestion failed:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/edge/models/active", async (req, res) => {
    if (!verifyEdgeApiKey(req.headers["x-reconai-edge-key"])) {
      res.status(401).json({ error: "Invalid or missing X-ReconAI-Edge-Key" });
      return;
    }
    try {
      await syncModelRegistryFromArtifacts();
      const models = await db.listMlModelVersions();
      const active =
        models.find(m => m.status === "active") ??
        models.find(m => m.format === "onnx_fp32") ??
        models[0] ??
        null;
      res.json({
        ok: true,
        activeModel: active
          ? {
              modelCode: active.modelCode,
              name: active.name,
              format: active.format,
              engineMode: active.engineMode,
              sha256: active.sha256,
              fileSizeMb: active.fileSizeMb,
              inputSize: active.inputSize,
              artifactPath: active.artifactPath,
            }
          : null,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Live published Rapid 3D Reality Mesh & OGC 3D Tiles 1.1 server (tileset.json, model.glb, cloud.ply)
  app.get("/api/modeling/tiles/:jobCode/:fileName", requireStrictAuthMiddleware, (req, res) => {
    const safeJob = String(req.params.jobCode || "").replace(/[^A-Za-z0-9_-]/g, "");
    const safeFile = path.basename(String(req.params.fileName || ""));
    if (!safeJob || !["tileset.json", "model.glb", "cloud.ply"].includes(safeFile)) {
      res.status(400).json({ error: "Invalid 3D Tiles asset path" });
      return;
    }
    const filePath = path.resolve(
      process.env.PUBLISHED_MODELS_DIR ||
        path.join(process.cwd(), "cv-detector-service", "published_models"),
      safeJob,
      safeFile
    );
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: "Published 3D model artifact not found" });
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-cache");
    if (safeFile === "tileset.json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    } else if (safeFile === "model.glb") {
      res.setHeader("Content-Type", "model/gltf-binary");
    } else {
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Content-Disposition", `attachment; filename="${safeJob}_${safeFile}"`);
    }
    fs.createReadStream(filePath).pipe(res);
  });

  app.post("/api/cv/detect-frame", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const { imageBase64, imageUrl, confThreshold, maxDetections } = req.body ?? {};
      let resolvedUrl: string | undefined =
        typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : undefined;
      if (resolvedUrl && /^\/(?:storage|manus-storage)\//.test(resolvedUrl)) {
        const key = resolvedUrl.replace(/^\/(?:storage|manus-storage)\//, "");
        resolvedUrl = await storageGetSignedUrl(key, 300);
      }
      const result = await runStage1Detect({
        imageBase64: typeof imageBase64 === "string" ? imageBase64 : undefined,
        imageUrl: resolvedUrl,
        confThreshold: typeof confThreshold === "number" ? confThreshold : 0.42,
        maxDetections: typeof maxDetections === "number" ? maxDetections : 5,
        fastFrame: true,
      });
      if (!result) {
        res.status(503).json({
          online: false,
          error: "Stage-1 Python CV microservice unavailable",
        });
        return;
      }
      res.json({ online: true, ...result });
    } catch (err) {
      console.error("[CV Frame Detect] Failed:", err);
      res.status(500).json({ online: false, error: "Frame detection failed" });
    }
  });

  // Direct download: Standard Ultralytics YOLO11 / YOLOv8 Training Package (.zip)
  app.get("/api/datasets/export/yolo11.zip", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const scope: ExportScope =
        req.query.scope === "include_pending_ai" ? "include_pending_ai" : "human_verified_only";
      const includeHardNegatives = req.query.hardNegatives !== "0";
      const bundleImages = req.query.bundleImages !== "0";
      const valRatio = Number(req.query.valRatio ?? 0.2);

      const { buffer, summary } = await buildYolo11ZipBuffer({
        scope,
        includeHardNegatives,
        valSplitRatio: Number.isFinite(valRatio) ? valRatio : 0.2,
        bundleImages,
      });

      await db.createAuditLog({
        entityType: "report",
        entityId: 0,
        action: "TRAINING_DATASET_EXPORT_YOLO11",
        actorName: "算法工程师 / 复核管理员",
        actorRole: "数据闭环导出",
        modelVersion: "reconai.yolo11.export.v1.5",
        afterJson: summary,
        notes: `导出 YOLO11 训练集 ZIP（scope=${scope}，图片 ${summary.totalImages} 张，标注框 ${summary.totalBoxes} 个）`,
      });

      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="ReconAI_YOLO11_Dataset_${scope}_${stamp}.zip"`
      );
      res.send(buffer);
    } catch (err) {
      console.error("[YOLO11 Export] Failed:", err);
      res.status(500).json({ error: "Failed to export YOLO11 dataset zip" });
    }
  });

  // Direct download: Standard MS COCO 1.0 JSON Annotation Dataset
  app.get("/api/datasets/export/coco.json", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const scope: ExportScope =
        req.query.scope === "include_pending_ai" ? "include_pending_ai" : "human_verified_only";
      const includeHardNegatives = req.query.hardNegatives !== "0";

      const coco = await buildCocoDatasetJson({ scope, includeHardNegatives });

      await db.createAuditLog({
        entityType: "report",
        entityId: 0,
        action: "TRAINING_DATASET_EXPORT_COCO",
        actorName: "算法工程师 / 复核管理员",
        actorRole: "数据闭环导出",
        modelVersion: "reconai.coco10.export.v1.5",
        afterJson: {
          scope,
          images: coco.images.length,
          annotations: coco.annotations.length,
        },
        notes: `导出 MS COCO 1.0 训练集 JSON（scope=${scope}，图片 ${coco.images.length} 张，标注 ${coco.annotations.length} 个）`,
      });

      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="ReconAI_COCO10_Dataset_${scope}_${stamp}.json"`
      );
      res.send(JSON.stringify(coco, null, 2));
    } catch (err) {
      console.error("[COCO Export] Failed:", err);
      res.status(500).json({ error: "Failed to export COCO dataset json" });
    }
  });

  app.get("/api/missions/:id/kmz", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid mission ID" });
        return;
      }
      const mission = await db.getMissionById(id);
      if (!mission) {
        res.status(404).json({ error: "Mission not found" });
        return;
      }
      const slope = await db.getSlopeById(mission.slopeId);
      const buffer = await generateDjiKmzBuffer({
        missionCode: mission.missionCode,
        missionName: mission.name,
        slopeNo: slope?.slopeNo ?? "HK-SLOPE",
        droneModel: mission.droneModel,
        payloadModel: mission.payloadModel,
        flightSpeedMs: mission.flightSpeedMs,
        gimbalPitchDeg: mission.gimbalPitchDeg,
        waypoints: mission.waypointsJson,
      });

      await db.updateMissionStatus(mission.id, "exported");
      await db.createAuditLog({
        entityType: "mission",
        entityId: mission.id,
        action: "WPML_KMZ_DOWNLOADED",
        actorName: "飞手 / 航线操作员",
        actorRole: "外业飞行组",
        modelVersion: "DJI-WPML-1.0.2",
        afterJson: { missionCode: mission.missionCode, bytes: buffer.byteLength },
        notes: `下载标准大疆 KMZ 航线包 (${mission.missionCode}.kmz)`,
      });

      res.setHeader("Content-Type", "application/vnd.google-earth.kmz");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${mission.missionCode}.kmz"`
      );
      res.send(buffer);
    } catch (err) {
      console.error("[KMZ Download] Failed:", err);
      res.status(500).json({ error: "Failed to generate DJI KMZ package" });
    }
  });

  // Direct download: Geoguide 5 Appendix B Draft CSV
  // Direct download: Server-Side Compiled Geoguide 5 Appendix B Official PDF (Typst + SHA-256 Sign-off)
  app.get("/api/reports/:inspectionId/pdf", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const inspectionId = Number(req.params.inspectionId);
      if (!Number.isInteger(inspectionId) || inspectionId <= 0) {
        res.status(400).json({ error: "Invalid inspection ID" });
        return;
      }
      const inspection = await db.getInspectionById(inspectionId);
      if (!inspection) {
        res.status(404).json({ error: "Inspection not found" });
        return;
      }
      const [slope, images, inspFindings] = await Promise.all([
        db.getSlopeById(inspection.slopeId),
        db.listImagesByInspection(inspectionId),
        db.listFindings({ inspectionId }),
      ]);
      if (!slope) {
        res.status(404).json({ error: "Slope not found" });
        return;
      }
      const preparedBy = String(req.query.preparedBy || "林国栋 (RGE)");
      const reviewerRole = String(req.query.reviewerRole || "注册岩土工程师 (RGE)");
      const { pdfBuffer, signoffHash, reportCode } = await generateAppendixBPdfBuffer({
        slope,
        inspection,
        images,
        findings: inspFindings,
        preparedBy,
        reviewerRole,
      });

      await db.createReportExport({
        inspectionId: inspection.id,
        slopeId: inspection.slopeId,
        reportCode,
        format: "appendix_b_pdf",
        preparedBy,
        reviewerRole,
        signoffHash,
        confirmedFindingsCount: inspFindings.filter(
          f => f.reviewStatus === "confirmed" || f.reviewStatus === "modified"
        ).length,
        notObservableCount: inspFindings.filter(
          f => f.reviewedCategory === "not_observable" || f.aiCategory === "not_observable"
        ).length,
        escalatedCount: inspFindings.filter(f => f.escalationRequired).length,
        disclaimerAccepted: true,
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("X-ReconAI-Signoff-SHA256", signoffHash);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Geoguide5_AppendixB_${inspection.batchCode}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (err) {
      console.error("[PDF Export] Failed:", err);
      res.status(500).json({ error: "Failed to compile Geoguide 5 Appendix B PDF" });
    }
  });

  app.get("/api/reports/:inspectionId/csv", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const inspectionId = Number(req.params.inspectionId);
      if (!Number.isInteger(inspectionId) || inspectionId <= 0) {
        res.status(400).json({ error: "Invalid inspection ID" });
        return;
      }
      const inspection = await db.getInspectionById(inspectionId);
      if (!inspection) {
        res.status(404).json({ error: "Inspection not found" });
        return;
      }
      const [slope, inspFindings] = await Promise.all([
        db.getSlopeById(inspection.slopeId),
        db.listFindings({ inspectionId }),
      ]);

      const headers = [
        "Slope_No",
        "Batch_Code",
        "Inspection_Date",
        "Finding_Code",
        "Drainage_Element",
        "AI_Category",
        "Reviewed_Category",
        "Confidence",
        "Review_Status",
        "Escalation_Sec315",
        "Followup_Status",
        "VLM_Visible_Evidence",
        "Not_Observable_Boundary",
        "Reviewer_Name",
        "Reviewer_Notes",
        "Model_Version",
      ];

      const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = inspFindings.map(f => {
        const aiLabel = DEFECT_CATEGORIES[f.aiCategory]?.zh ?? f.aiCategory;
        const revLabel = f.reviewedCategory
          ? f.reviewedCategory === "false_positive"
            ? "误报 (False Positive)"
            : DEFECT_CATEGORIES[f.reviewedCategory]?.zh ?? f.reviewedCategory
          : "待复核";
        return [
          slope?.slopeNo ?? "",
          inspection.batchCode,
          inspection.inspectionDate,
          f.findingCode,
          f.drainageElement,
          aiLabel,
          revLabel,
          f.confidence,
          f.reviewStatus,
          f.escalationRequired ? "YES_FLAGGED_FOR_HUMAN_REVIEW" : "NO",
          f.followupStatus,
          f.vlmEvidenceDesc,
          f.vlmNotObservableNote,
          f.reviewerName ?? "",
          f.reviewerNotes ?? "",
          f.modelVersion,
        ]
          .map(esc)
          .join(",");
      });

      const disclaimerRows = [
        esc(
          "【Geoguide 5 合规边界声明 / COMPLIANCE DISCLAIMER】本 CSV 文件仅为 Recon AI MVP v1.5 辅助生成的日常维护视觉巡检草案明细（参考香港土力工程处 Geoguide 5 第4版 附录 B 字段结构），不构成工程定级或边坡稳定性结论，亦不替代合资格人员或香港注册专业工程师（岩土）（RGE）之现场维护巡检及法定签核。"
        ),
        "",
      ];
      const csv = "\uFEFF" + [...disclaimerRows, headers.join(","), ...rows].join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Geoguide5_AppendixB_${inspection.batchCode}.csv"`
      );
      res.send(csv);
    } catch (err) {
      console.error("[CSV Export] Failed:", err);
      res.status(500).json({ error: "Failed to export CSV" });
    }
  });

  // Direct download: Geoguide 5 Appendix B JSON Archive
  app.get("/api/reports/:inspectionId/json", requireStrictAuthMiddleware, async (req, res) => {
    try {
      const inspectionId = Number(req.params.inspectionId);
      if (!Number.isInteger(inspectionId) || inspectionId <= 0) {
        res.status(400).json({ error: "Invalid inspection ID" });
        return;
      }
      const inspection = await db.getInspectionById(inspectionId);
      if (!inspection) {
        res.status(404).json({ error: "Inspection not found" });
        return;
      }
      const [slope, images, inspFindings, audits] = await Promise.all([
        db.getSlopeById(inspection.slopeId),
        db.listImagesByInspection(inspectionId),
        db.listFindings({ inspectionId }),
        db.listAuditLogs(500),
      ]);

      const payload = {
        schemaVersion: "reconai.geoguide5.appendix_b.draft.v1.5",
        exportedAt: new Date().toISOString(),
        complianceDisclaimer:
          "Draft preliminary visual-inspection record aligned with Geoguide 5 Appendix B fields. Does not replace Routine Maintenance Inspection sign-off or Engineer Inspection for Maintenance by a Hong Kong RGE.",
        slope,
        inspection,
        images,
        findings: inspFindings,
        auditTrail: audits.filter(
          a =>
            (a.entityType === "inspection" && a.entityId === inspectionId) ||
            (a.entityType === "report" && a.entityId === inspectionId) ||
            (a.entityType === "finding" && inspFindings.some(f => f.id === a.entityId))
        ),
      };

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Geoguide5_AppendixB_${inspection.batchCode}.json"`
      );
      res.send(JSON.stringify(payload, null, 2));
    } catch (err) {
      console.error("[JSON Export] Failed:", err);
      res.status(500).json({ error: "Failed to export JSON archive" });
    }
  });

  registerOAuthRoutes(app);
  registerStorageProxy(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
