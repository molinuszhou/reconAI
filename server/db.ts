import { desc, eq, and } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  auditLogs,
  edgeNodes,
  edgeSyncBatches,
  findings,
  fieldLinkConfigs,
  flightControlLogs,
  InsertAuditLog,
  InsertEdgeNode,
  InsertEdgeSyncBatch,
  InsertFieldLinkConfig,
  InsertFinding,
  InsertFlightControlLog,
  InsertInspection,
  InsertInspectionImage,
  InsertMission,
  InsertMlModelVersion,
  InsertModelingJob,
  InsertPilotInquiry,
  InsertReportExport,
  InsertSlope,
  InsertSlope3dVector,
  InsertUser,
  inspectionImages,
  inspections,
  missions,
  mlModelVersions,
  modelingJobs,
  pilotInquiries,
  reportExports,
  slope3dVectors,
  slopes,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await requireDb();

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value !== undefined) {
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

// --- Slopes ---
export async function listSlopes() {
  const db = await requireDb();
  return db.select().from(slopes).orderBy(desc(slopes.updatedAt));
}

export async function getSlopeById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(slopes).where(eq(slopes.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createSlope(data: InsertSlope) {
  const db = await requireDb();
  const [res] = await db.insert(slopes).values(data);
  return getSlopeById(Number(res.insertId));
}

export async function updateSlope(id: number, data: Partial<InsertSlope>) {
  const db = await requireDb();
  await db.update(slopes).set(data).where(eq(slopes.id, id));
  return getSlopeById(id);
}

// --- Missions ---
export async function listMissions(slopeId?: number) {
  const db = await requireDb();
  if (slopeId) {
    return db
      .select()
      .from(missions)
      .where(eq(missions.slopeId, slopeId))
      .orderBy(desc(missions.createdAt));
  }
  return db.select().from(missions).orderBy(desc(missions.createdAt));
}

export async function getMissionById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(missions).where(eq(missions.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createMission(data: InsertMission) {
  const db = await requireDb();
  const [res] = await db.insert(missions).values(data);
  return getMissionById(Number(res.insertId));
}

export async function updateMissionStatus(
  id: number,
  status: "draft" | "simulated" | "exported" | "flown"
) {
  const db = await requireDb();
  await db.update(missions).set({ status }).where(eq(missions.id, id));
  return getMissionById(id);
}

// --- Inspections ---
export async function listInspections(slopeId?: number) {
  const db = await requireDb();
  if (slopeId) {
    return db
      .select()
      .from(inspections)
      .where(eq(inspections.slopeId, slopeId))
      .orderBy(desc(inspections.inspectionDate), desc(inspections.createdAt));
  }
  return db
    .select()
    .from(inspections)
    .orderBy(desc(inspections.inspectionDate), desc(inspections.createdAt));
}

export async function getInspectionById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(inspections).where(eq(inspections.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createInspection(data: InsertInspection) {
  const db = await requireDb();
  const [res] = await db.insert(inspections).values(data);
  return getInspectionById(Number(res.insertId));
}

export async function updateInspection(id: number, data: Partial<InsertInspection>) {
  const db = await requireDb();
  await db.update(inspections).set(data).where(eq(inspections.id, id));
  return getInspectionById(id);
}

// --- Inspection Images ---
export async function listImagesByInspection(inspectionId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(inspectionImages)
    .where(eq(inspectionImages.inspectionId, inspectionId))
    .orderBy(desc(inspectionImages.createdAt));
}

export async function getImageById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(inspectionImages).where(eq(inspectionImages.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createInspectionImage(data: InsertInspectionImage) {
  const db = await requireDb();
  const [res] = await db.insert(inspectionImages).values(data);
  return getImageById(Number(res.insertId));
}

export async function updateInspectionImage(id: number, data: Partial<InsertInspectionImage>) {
  const db = await requireDb();
  await db.update(inspectionImages).set(data).where(eq(inspectionImages.id, id));
  return getImageById(id);
}

// --- Findings ---
export async function listFindings(filters?: {
  inspectionId?: number;
  slopeId?: number;
  reviewStatus?: string;
}) {
  const db = await requireDb();
  const conds = [];
  if (filters?.inspectionId) conds.push(eq(findings.inspectionId, filters.inspectionId));
  if (filters?.slopeId) conds.push(eq(findings.slopeId, filters.slopeId));
  if (filters?.reviewStatus && filters.reviewStatus !== "all") {
    conds.push(
      eq(
        findings.reviewStatus,
        filters.reviewStatus as "pending" | "confirmed" | "modified" | "rejected_fp" | "not_observable"
      )
    );
  }
  if (conds.length === 0) {
    return db.select().from(findings).orderBy(desc(findings.createdAt));
  }
  return db
    .select()
    .from(findings)
    .where(and(...conds))
    .orderBy(desc(findings.createdAt));
}

export async function getFindingById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(findings).where(eq(findings.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createFinding(data: InsertFinding) {
  const db = await requireDb();
  const [res] = await db.insert(findings).values(data);
  return getFindingById(Number(res.insertId));
}

export async function deleteFindingsByImage(imageId: number) {
  const db = await requireDb();
  await db.delete(findings).where(eq(findings.imageId, imageId));
}

export async function updateFinding(id: number, data: Partial<InsertFinding>) {
  const db = await requireDb();
  await db.update(findings).set(data).where(eq(findings.id, id));
  return getFindingById(id);
}

// --- Audit Logs ---
export async function listAuditLogs(limit = 60) {
  const db = await requireDb();
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
}

export async function createAuditLog(data: InsertAuditLog) {
  const db = await requireDb();
  const [res] = await db.insert(auditLogs).values(data);
  return Number(res.insertId);
}

// --- Report Exports ---
export async function listReportExports(inspectionId?: number) {
  const db = await requireDb();
  if (inspectionId) {
    return db
      .select()
      .from(reportExports)
      .where(eq(reportExports.inspectionId, inspectionId))
      .orderBy(desc(reportExports.createdAt));
  }
  return db.select().from(reportExports).orderBy(desc(reportExports.createdAt));
}

export async function createReportExport(data: InsertReportExport) {
  const db = await requireDb();
  const [res] = await db.insert(reportExports).values(data);
  return Number(res.insertId);
}

// --- 3D Reality Mesh Vectors ---
export async function listSlope3dVectors(slopeId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(slope3dVectors)
    .where(eq(slope3dVectors.slopeId, slopeId))
    .orderBy(slope3dVectors.id);
}

export async function replaceSlope3dVectors(slopeId: number, rows: InsertSlope3dVector[]) {
  const db = await requireDb();
  await db.delete(slope3dVectors).where(eq(slope3dVectors.slopeId, slopeId));
  if (rows.length > 0) {
    await db.insert(slope3dVectors).values(rows);
  }
  return listSlope3dVectors(slopeId);
}

export async function toggleSlope3dVector(id: number, enabled: boolean) {
  const db = await requireDb();
  await db.update(slope3dVectors).set({ enabled }).where(eq(slope3dVectors.id, id));
  const rows = await db.select().from(slope3dVectors).where(eq(slope3dVectors.id, id)).limit(1);
  return rows[0] ?? null;
}

// --- Field Flight Control Logs ---
export async function listFlightControlLogs(slopeId?: number, limit = 40) {
  const db = await requireDb();
  if (slopeId) {
    return db
      .select()
      .from(flightControlLogs)
      .where(eq(flightControlLogs.slopeId, slopeId))
      .orderBy(desc(flightControlLogs.createdAt))
      .limit(limit);
  }
  return db.select().from(flightControlLogs).orderBy(desc(flightControlLogs.createdAt)).limit(limit);
}

export async function createFlightControlLog(data: InsertFlightControlLog) {
  const db = await requireDb();
  const [res] = await db.insert(flightControlLogs).values(data);
  const rows = await db
    .select()
    .from(flightControlLogs)
    .where(eq(flightControlLogs.id, Number(res.insertId)))
    .limit(1);
  return rows[0] ?? null;
}

// --- HK SatRef NTRIP RTK & Live Video Stream Config ---
export async function getOrCreateFieldLinkConfig(configKey = "default") {
  const db = await requireDb();
  const existing = await db
    .select()
    .from(fieldLinkConfigs)
    .where(eq(fieldLinkConfigs.configKey, configKey))
    .limit(1);
  if (existing[0]) {
    if (
      existing[0].ntripHost === "rtk.geodetic.gov.hk" &&
      existing[0].ntripMountpoint === "HKSC_RTCM32" &&
      !existing[0].ntripPassword
    ) {
      await db
        .update(fieldLinkConfigs)
        .set({ ntripHost: "www.geodetic.gov.hk", ntripMountpoint: "VRS32G" })
        .where(eq(fieldLinkConfigs.id, existing[0].id));
      return { ...existing[0], ntripHost: "www.geodetic.gov.hk", ntripMountpoint: "VRS32G" };
    }
    return existing[0];
  }

  await db.insert(fieldLinkConfigs).values({ configKey });
  const created = await db
    .select()
    .from(fieldLinkConfigs)
    .where(eq(fieldLinkConfigs.configKey, configKey))
    .limit(1);
  return created[0];
}

export async function updateFieldLinkConfig(
  patch: Partial<Omit<InsertFieldLinkConfig, "id" | "configKey">>,
  configKey = "default"
) {
  const db = await requireDb();
  await getOrCreateFieldLinkConfig(configKey);
  await db
    .update(fieldLinkConfigs)
    .set(patch)
    .where(eq(fieldLinkConfigs.configKey, configKey));
  return getOrCreateFieldLinkConfig(configKey);
}

// --- Rapid 3D Reality Modeling & Publishing Jobs ---
export async function listModelingJobs(slopeId?: number) {
  const db = await requireDb();
  if (slopeId) {
    return db
      .select()
      .from(modelingJobs)
      .where(eq(modelingJobs.slopeId, slopeId))
      .orderBy(desc(modelingJobs.createdAt));
  }
  return db.select().from(modelingJobs).orderBy(desc(modelingJobs.createdAt));
}

export async function getModelingJobById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(modelingJobs).where(eq(modelingJobs.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getModelingJobByCode(jobCode: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(modelingJobs)
    .where(eq(modelingJobs.jobCode, jobCode))
    .limit(1);
  return rows[0] ?? null;
}

export async function createModelingJob(data: InsertModelingJob) {
  const db = await requireDb();
  const [res] = await db.insert(modelingJobs).values(data);
  return getModelingJobById(Number(res.insertId));
}

export async function updateModelingJob(id: number, patch: Partial<InsertModelingJob>) {
  const db = await requireDb();
  await db.update(modelingJobs).set(patch).where(eq(modelingJobs.id, id));
  return getModelingJobById(id);
}

// --- Hong Kong Pilot Booking Inquiries ---
export async function createPilotInquiry(data: InsertPilotInquiry) {
  const db = await requireDb();
  const [res] = await db.insert(pilotInquiries).values(data);
  const rows = await db
    .select()
    .from(pilotInquiries)
    .where(eq(pilotInquiries.id, Number(res.insertId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listPilotInquiries(limit = 30) {
  const db = await requireDb();
  return db
    .select()
    .from(pilotInquiries)
    .orderBy(desc(pilotInquiries.createdAt))
    .limit(limit);
}

// --- MLOps Model Registry ---
export async function listMlModelVersions() {
  const db = await requireDb();
  return db.select().from(mlModelVersions).orderBy(desc(mlModelVersions.id));
}

export async function getMlModelVersionByCode(modelCode: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(mlModelVersions)
    .where(eq(mlModelVersions.modelCode, modelCode))
    .limit(1);
  return rows[0] ?? null;
}

export async function upsertMlModelVersion(data: InsertMlModelVersion) {
  const db = await requireDb();
  await db
    .insert(mlModelVersions)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        name: data.name,
        architecture: data.architecture,
        engineMode: data.engineMode,
        format: data.format,
        trainingDataset: data.trainingDataset,
        inputSize: data.inputSize,
        artifactPath: data.artifactPath,
        sha256: data.sha256,
        fileSizeMb: data.fileSizeMb,
        metricsJson: data.metricsJson,
        notes: data.notes,
      },
    });
  return getMlModelVersionByCode(data.modelCode);
}

export async function setActiveMlModelVersion(modelCode: string, promotedBy: string) {
  const db = await requireDb();
  await db
    .update(mlModelVersions)
    .set({ status: "staging" })
    .where(eq(mlModelVersions.status, "active"));
  await db
    .update(mlModelVersions)
    .set({ status: "active", promotedBy, promotedAt: new Date() })
    .where(eq(mlModelVersions.modelCode, modelCode));
  return getMlModelVersionByCode(modelCode);
}

// --- Edge Fleet Nodes & Offline Resync Batches ---
export async function listEdgeNodes() {
  const db = await requireDb();
  return db.select().from(edgeNodes).orderBy(desc(edgeNodes.lastHeartbeatAt));
}

export async function getEdgeNodeByUid(deviceUid: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(edgeNodes)
    .where(eq(edgeNodes.deviceUid, deviceUid))
    .limit(1);
  return rows[0] ?? null;
}

export async function upsertEdgeNode(data: InsertEdgeNode) {
  const db = await requireDb();
  await db
    .insert(edgeNodes)
    .values(data)
    .onDuplicateKeyUpdate({
      set: {
        name: data.name,
        hardwareProfile: data.hardwareProfile,
        firmwareVersion: data.firmwareVersion,
        activeModelCode: data.activeModelCode,
        targetModelCode: data.targetModelCode,
        activeModelSha256: data.activeModelSha256,
        status: data.status,
        pendingQueueCount: data.pendingQueueCount,
        totalSyncedFrames: data.totalSyncedFrames,
        telemetryJson: data.telemetryJson,
        lastHeartbeatAt: data.lastHeartbeatAt ?? new Date(),
      },
    });
  return getEdgeNodeByUid(data.deviceUid);
}

export async function setEdgeNodeTargetModel(deviceUid: string, targetModelCode: string) {
  const db = await requireDb();
  await db
    .update(edgeNodes)
    .set({ targetModelCode })
    .where(eq(edgeNodes.deviceUid, deviceUid));
  return getEdgeNodeByUid(deviceUid);
}

export async function listEdgeSyncBatches(limit = 50) {
  const db = await requireDb();
  return db
    .select()
    .from(edgeSyncBatches)
    .orderBy(desc(edgeSyncBatches.syncedAt))
    .limit(limit);
}

export async function getEdgeSyncBatchByUuid(batchUuid: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(edgeSyncBatches)
    .where(eq(edgeSyncBatches.batchUuid, batchUuid))
    .limit(1);
  return rows[0] ?? null;
}

export async function createEdgeSyncBatch(data: InsertEdgeSyncBatch) {
  const db = await requireDb();
  const [res] = await db.insert(edgeSyncBatches).values(data);
  const rows = await db
    .select()
    .from(edgeSyncBatches)
    .where(eq(edgeSyncBatches.id, Number(res.insertId)))
    .limit(1);
  return rows[0] ?? null;
}
