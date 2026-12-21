import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { TRPCError } from "@trpc/server";
import {
  pilotProcedure,
  publicProcedure,
  reviewerProcedure,
  rgeProcedure,
  router,
  viewerProcedure,
} from "./_core/trpc";
import * as db from "./db";
import { eq } from "drizzle-orm";
import { organizations, users } from "../drizzle/schema";
import { ensureSeedData } from "./seed";
import { buildDjiWpmlXml, computeSlopeMissionPlan } from "./services/djiWpml";
import {
  buildDjiCloudApiPayloads,
  extractSlope3dVectors,
  getSlopeGeometrySpec,
  planMissionFrom3dVectors,
  type VectorFeatureClass,
} from "./services/slope3dVector";
import {
  analyzeSlopePointCloud,
  generateSampleSlopePly,
} from "./services/pointCloudAnalyzer";
import { sendPilotInquiryEmailNotification } from "./services/emailNotifier";
import {
  HK_SATREF_STATIONS,
  probeNtripCaster,
  rankStationsForSlope,
} from "./services/satrefNtrip";
import { runTwoStageVisualAnalysis } from "./services/visionAnalyzer";
import { storageCreatePresignedPutUrl, storagePutPublic } from "./storage";
import {
  ROLE_PERMISSIONS,
  clearLocalSessionCookie,
  computeSignoffHash,
  ensureDefaultOrgsAndUsers,
  isAuthStrictlyRequired,
  setLocalSessionCookie,
  signLocalSessionToken,
  verifyPassword,
  type EngineeringRole,
} from "./services/authRbac";
import { extractDjiExifMetadata } from "./services/exifExtractor";
import { runAutomaticPdpoRedaction } from "./services/pdpoClient";
import { validateHkAirspaceAndCollision } from "./services/hkAirspaceCad";
import { djiMqttBridge } from "./services/djiMqttBridge";
import { checkNodeOdmHealth } from "./services/webodmClient";
import {
  enqueueAsyncJob,
  getAsyncJobByKey,
  listAsyncJobs,
  retryAsyncJob,
} from "./services/jobQueue";
import {
  getTrainingCorpusStats,
  TRAINABLE_CLASSES,
} from "./services/datasetExporter";
import { getStage1Health, runStage1Detect } from "./services/cvStage1Client";
import {
  handleEdgeSyncBatch,
  handleSentinelTelemetry,
  listRecentSentinelAlerts,
  promoteModelVersion,
  readBenchmarkReportFromDisk,
  readModelManifestFromDisk,
  syncModelRegistryFromArtifacts,
} from "./services/edgeSyncService";
import {
  CAPTURE_PATTERN_META,
  generateRapidModelingFlightPlan,
  runServerSide3dReconstruction,
  type CapturePattern,
} from "./services/rapid3dModeler";
import fs from "fs";
import path from "path";
import { storageGetSignedUrl } from "./storage";
import {
  CURATED_SAMPLE_IMAGES,
  DEFECT_CATEGORIES,
  DJI_ENTERPRISE_DRONES,
  FOUR_DELIVERY_FORMATS,
  GEOGUIDE5_FREQUENCIES,
  PUBLIC_DATASETS_CATALOG,
} from "../shared/reconai";

// Ensure initial demo data exists transparently on first dashboard hit
let seedPromise: Promise<unknown> | null = null;
async function autoSeedOnce() {
  if (!seedPromise) {
    seedPromise = ensureSeedData().catch(err => {
      console.warn("[AutoSeed] Warning:", err);
      seedPromise = null;
    });
  }
  await seedPromise;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    session: publicProcedure.query(async opts => {
      await ensureDefaultOrgsAndUsers();
      const u = opts.ctx.user;
      const engRole = (u?.engineeringRole || "rge") as EngineeringRole;
      return {
        user: u
          ? {
              id: u.id,
              openId: u.openId,
              name: u.name,
              email: u.email,
              role: u.role,
              organizationId: u.organizationId,
              engineeringRole: engRole,
              rgeLicenseNo: u.rgeLicenseNo,
            }
          : null,
        activeRole: engRole,
        permissions: ROLE_PERMISSIONS[engRole],
        requireAuth: isAuthStrictlyRequired(),
        availableRoles: Object.entries(ROLE_PERMISSIONS).map(([role, meta]) => ({
          role: role as EngineeringRole,
          ...meta,
        })),
      };
    }),
    organizations: viewerProcedure.query(async () => {
      await ensureDefaultOrgsAndUsers();
      const dbConn = await db.getDb();
      if (!dbConn) return [];
      return dbConn.select().from(organizations);
    }),
    loginLocal: publicProcedure
      .input(z.object({ email: z.string().email(), password: z.string().min(4) }))
      .mutation(async ({ input, ctx }) => {
        await ensureDefaultOrgsAndUsers();
        const dbConn = await db.getDb();
        if (!dbConn) throw new Error("Database unavailable");
        const rows = await dbConn
          .select()
          .from(users)
          .where(eq(users.email, input.email.trim().toLowerCase()))
          .limit(1);
        const user = rows[0];
        if (!user || !verifyPassword(input.password, user.passwordHash)) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: isAuthStrictlyRequired()
              ? "邮箱或密码不正确"
              : "邮箱或密码不正确（演示账号密码为 ReconAI@2026）",
          });
        }
        const token = await signLocalSessionToken({
          id: user.id,
          openId: user.openId,
          organizationId: user.organizationId,
          engineeringRole: user.engineeringRole as EngineeringRole,
          name: user.name,
        });
        setLocalSessionCookie(ctx.res, token, ctx.req);
        return {
          success: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            engineeringRole: user.engineeringRole,
            rgeLicenseNo: user.rgeLicenseNo,
            organizationId: user.organizationId,
          },
        };
      }),
    switchRole: publicProcedure
      .input(z.object({ role: z.enum(["admin", "rge", "inspector", "pilot", "viewer"]) }))
      .mutation(async ({ input, ctx }) => {
        if (isAuthStrictlyRequired()) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "生产鉴权模式（REQUIRE_AUTH=true）已禁用一键切换演示角色，请使用账号密码登录。",
          });
        }
        await ensureDefaultOrgsAndUsers();
        const dbConn = await db.getDb();
        if (!dbConn) throw new Error("Database unavailable");
        const rows = await dbConn
          .select()
          .from(users)
          .where(eq(users.engineeringRole, input.role))
          .limit(1);
        const user = rows[0];
        if (!user) throw new Error(`Demo user for role ${input.role} not found`);
        const token = await signLocalSessionToken({
          id: user.id,
          openId: user.openId,
          organizationId: user.organizationId,
          engineeringRole: user.engineeringRole as EngineeringRole,
          name: user.name,
        });
        setLocalSessionCookie(ctx.res, token, ctx.req);
        return {
          success: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            engineeringRole: user.engineeringRole,
            rgeLicenseNo: user.rgeLicenseNo,
          },
        };
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      clearLocalSessionCookie(ctx.res);
      return { success: true } as const;
    }),
  }),

  // 1. Dashboard & Portfolio Overview
  dashboard: router({
    summary: viewerProcedure.query(async () => {
      await autoSeedOnce();
      const [allSlopes, allMissions, allInspections, allFindings, recentAudits, allExports] =
        await Promise.all([
          db.listSlopes(),
          db.listMissions(),
          db.listInspections(),
          db.listFindings(),
          db.listAuditLogs(12),
          db.listReportExports(),
        ]);

      const categoryCounts: Record<string, number> = {
        siltation: 0,
        vegetation_intrusion: 0,
        debris_accumulation: 0,
        channel_cracking: 0,
        weephole_blockage: 0,
        not_observable: 0,
      };
      let pendingReviews = 0;
      let escalatedCount = 0;
      let confirmedCount = 0;

      for (const f of allFindings) {
        if (f.reviewStatus !== "rejected_fp" && f.reviewedCategory !== "false_positive") {
          const effCat = f.reviewedCategory || f.aiCategory;
          if (effCat in categoryCounts) categoryCounts[effCat]++;
        }
        if (f.reviewStatus === "pending") pendingReviews++;
        if (f.reviewStatus === "confirmed" || f.reviewStatus === "modified") confirmedCount++;
        if (f.escalationRequired) escalatedCount++;
      }

      const ownershipCounts = {
        government: allSlopes.filter(s => s.ownership === "government").length,
        private: allSlopes.filter(s => s.ownership === "private").length,
        mixed: allSlopes.filter(s => s.ownership === "mixed").length,
      };

      return {
        kpis: {
          totalSlopes: allSlopes.length,
          totalMissions: allMissions.length,
          totalInspections: allInspections.length,
          totalFindings: allFindings.length,
          pendingReviews,
          confirmedCount,
          escalatedCount,
          exportedReports: allExports.length,
        },
        ownershipCounts,
        categoryCounts,
        slopes: allSlopes,
        recentInspections: allInspections.slice(0, 6),
        recentAudits,
        deliveryFormats: FOUR_DELIVERY_FORMATS,
      };
    }),
  }),

  // 2. Hong Kong Slope Asset Register
  slopes: router({
    list: viewerProcedure.query(async () => {
      await autoSeedOnce();
      return db.listSlopes();
    }),
    get: viewerProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
      const slope = await db.getSlopeById(input.id);
      if (!slope) return null;
      const [slopeMissions, slopeInspections, slopeFindings] = await Promise.all([
        db.listMissions(input.id),
        db.listInspections(input.id),
        db.listFindings({ slopeId: input.id }),
      ]);
      return { slope, missions: slopeMissions, inspections: slopeInspections, findings: slopeFindings };
    }),
    bulkImport: pilotProcedure
      .input(
        z.object({
          format: z.enum(["csv", "geojson"]),
          content: z.string().min(10),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const existing = await db.listSlopes();
        const existingNos = new Set(existing.map(s => s.slopeNo.trim().toUpperCase()));
        const parsed: Array<{
          slopeNo: string;
          name: string;
          district: string;
          locationDesc: string;
          ownership: "government" | "private" | "mixed";
          responsibleParty: string;
          featureType: "cut_slope" | "fill_slope" | "retaining_wall" | "disturbed_terrain";
          consequenceCategory: "cat1" | "cat2" | "cat3";
          slopeHeightM: number;
          slopeAngleDeg: number;
          slopeAreaSqm: number;
          latitude: number;
          longitude: number;
        }> = [];

        if (input.format === "geojson") {
          const obj = JSON.parse(input.content) as {
            features?: Array<{
              geometry?: { coordinates?: [number, number] };
              properties?: Record<string, unknown>;
            }>;
          };
          for (const feat of obj.features ?? []) {
            const p = feat.properties ?? {};
            const coords = feat.geometry?.coordinates ?? [114.16, 22.28];
            const slopeNo = String(p.SLOPE_NO || p.slopeNo || p.feature_no || "").trim();
            if (!slopeNo) continue;
            parsed.push({
              slopeNo,
              name: String(p.NAME || p.name || `CEDD Slope ${slopeNo}`),
              district: String(p.DISTRICT || p.district || "Hong Kong"),
              locationDesc: String(p.LOCATION || p.locationDesc || `CEDD Feature ${slopeNo}`),
              ownership:
                String(p.OWNERSHIP || p.ownership || "government").toLowerCase().includes("priv")
                  ? "private"
                  : String(p.OWNERSHIP || "").toLowerCase().includes("mix")
                    ? "mixed"
                    : "government",
              responsibleParty: String(p.RESP_PARTY || p.responsibleParty || "CEDD / GEO"),
              featureType: "cut_slope",
              consequenceCategory:
                String(p.CAT || p.consequenceCategory || "cat2").includes("1")
                  ? "cat1"
                  : String(p.CAT || p.consequenceCategory || "").includes("3")
                    ? "cat3"
                    : "cat2",
              slopeHeightM: Number(p.HEIGHT_M || p.slopeHeightM || 18),
              slopeAngleDeg: Number(p.ANGLE_DEG || p.slopeAngleDeg || 48),
              slopeAreaSqm: Number(p.AREA_SQM || p.slopeAreaSqm || 900),
              latitude: Number(coords[1] || 22.28),
              longitude: Number(coords[0] || 114.16),
            });
          }
        } else {
          const lines = input.content
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(Boolean);
          const headers = lines[0].split(",").map(h => h.replace(/^"|"$/g, "").trim().toLowerCase());
          for (const line of lines.slice(1)) {
            const cols = line.split(",").map(c => c.replace(/^"|"$/g, "").trim());
            const get = (keys: string[], fallback = "") => {
              for (const k of keys) {
                const idx = headers.indexOf(k);
                if (idx >= 0 && cols[idx]) return cols[idx];
              }
              return fallback;
            };
            const slopeNo = get(["slope_no", "slopeno", "feature_no", "id"]);
            if (!slopeNo) continue;
            parsed.push({
              slopeNo,
              name: get(["name", "slope_name"], `CEDD Slope ${slopeNo}`),
              district: get(["district"], "Central & Western"),
              locationDesc: get(["location", "location_desc", "address"], `Imported CEDD ${slopeNo}`),
              ownership: get(["ownership"], "government").toLowerCase().includes("priv")
                ? "private"
                : get(["ownership"], "").toLowerCase().includes("mix")
                  ? "mixed"
                  : "government",
              responsibleParty: get(["responsible_party", "resp_party", "owner"], "CEDD / GEO"),
              featureType: "cut_slope",
              consequenceCategory: get(["consequence", "cat", "category"], "cat2").includes("1")
                ? "cat1"
                : get(["consequence", "cat", "category"], "").includes("3")
                  ? "cat3"
                  : "cat2",
              slopeHeightM: Number(get(["height_m", "height"], "18")) || 18,
              slopeAngleDeg: Number(get(["angle_deg", "angle"], "48")) || 48,
              slopeAreaSqm: Number(get(["area_sqm", "area"], "850")) || 850,
              latitude: Number(get(["latitude", "lat"], "22.281")) || 22.281,
              longitude: Number(get(["longitude", "lng", "lon"], "114.158")) || 114.158,
            });
          }
        }

        let importedCount = 0;
        let skippedDuplicates = 0;
        const today = new Date();
        for (const row of parsed.slice(0, 500)) {
          if (existingNos.has(row.slopeNo.toUpperCase())) {
            skippedDuplicates++;
            continue;
          }
          existingNos.add(row.slopeNo.toUpperCase());
          const air = validateHkAirspaceAndCollision({
            slopeLat: row.latitude,
            slopeLng: row.longitude,
            slopeHeightM: row.slopeHeightM,
            standoffDistM: 12,
          });
          const freq = GEOGUIDE5_FREQUENCIES[row.consequenceCategory];
          const nextRoutine = new Date(today);
          nextRoutine.setMonth(nextRoutine.getMonth() + freq.routineIntervalMonths);
          const nextEng = new Date(today);
          nextEng.setFullYear(nextEng.getFullYear() + freq.engineerIntervalYears);
          await db.createSlope({
            ...row,
            organizationId: ctx.user?.organizationId ?? 1,
            csdiModelAvailable: true,
            cadAirspaceZone: air.cadComplianceTier,
            lastRoutineDate: today.toISOString().slice(0, 10),
            nextRoutineDue: nextRoutine.toISOString().slice(0, 10),
            nextEngineerDue: nextEng.toISOString().slice(0, 10),
            drainageInventory: { uChannels: 2, steppedChannels: 1, catchpits: 2, weepholes: 18 },
          });
          importedCount++;
        }

        await db.createAuditLog({
          entityType: "mission",
          entityId: 0,
          action: "CEDD_BULK_SLOPE_IMPORT",
          actorName: ctx.user?.name || "数据导入操作员",
          actorRole: ctx.user?.engineeringRole || "rge",
          afterJson: { format: input.format, parsed: parsed.length, importedCount, skippedDuplicates },
          notes: `批量导入香港 CEDD 斜坡台账 (${input.format.toUpperCase()})：新增 ${importedCount} 座，跳过重复 ${skippedDuplicates} 座`,
        });
        return { parsedCount: parsed.length, importedCount, skippedDuplicates };
      }),
    create: pilotProcedure
      .input(
        z.object({
          slopeNo: z.string().min(3).max(48),
          name: z.string().min(2).max(200),
          district: z.string().min(2).max(80),
          locationDesc: z.string().min(2),
          ownership: z.enum(["government", "private", "mixed"]),
          responsibleParty: z.string().min(2).max(160),
          featureType: z.enum(["cut_slope", "fill_slope", "retaining_wall", "disturbed_terrain"]),
          consequenceCategory: z.enum(["cat1", "cat2", "cat3"]),
          slopeHeightM: z.number().min(2).max(200),
          slopeAngleDeg: z.number().min(10).max(90),
          slopeAreaSqm: z.number().min(20).max(50000),
          latitude: z.number().min(22.1).max(22.6),
          longitude: z.number().min(113.8).max(114.5),
          csdiModelAvailable: z.boolean().default(true),
          cadAirspaceZone: z.enum(["standard_a1_a2", "advanced_ac002", "restricted_rfz"]),
          maintenanceManualRef: z.string().optional(),
          accessPathNotes: z.string().optional(),
          drainageInventory: z
            .object({
              uChannels: z.number().int().min(0),
              steppedChannels: z.number().int().min(0),
              catchpits: z.number().int().min(0),
              weepholes: z.number().int().min(0),
            })
            .optional(),
        })
      )
      .mutation(async ({ input }) => {
        const freq = GEOGUIDE5_FREQUENCIES[input.consequenceCategory];
        const today = new Date();
        const nextRoutine = new Date(today);
        nextRoutine.setMonth(nextRoutine.getMonth() + freq.routineIntervalMonths);
        const nextEng = new Date(today);
        nextEng.setFullYear(nextEng.getFullYear() + freq.engineerIntervalYears);

        return db.createSlope({
          ...input,
          lastRoutineDate: today.toISOString().slice(0, 10),
          nextRoutineDue: nextRoutine.toISOString().slice(0, 10),
          nextEngineerDue: nextEng.toISOString().slice(0, 10),
          drainageInventory: input.drainageInventory ?? {
            uChannels: 2,
            steppedChannels: 1,
            catchpits: 2,
            weepholes: 20,
          },
        });
      }),
  }),

  // 3. DJI Enterprise Mission Planning & WPML/KMZ Generation
  missions: router({
    catalog: viewerProcedure.query(() => ({
      drones: DJI_ENTERPRISE_DRONES,
      deliveryFormats: FOUR_DELIVERY_FORMATS,
    })),
    list: viewerProcedure
      .input(z.object({ slopeId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        await autoSeedOnce();
        const [allMissions, allSlopes] = await Promise.all([
          db.listMissions(input?.slopeId),
          db.listSlopes(),
        ]);
        const slopeMap = new Map(allSlopes.map(s => [s.id, s]));
        return allMissions.map(m => ({
          ...m,
          slope: slopeMap.get(m.slopeId) ?? null,
        }));
      }),
    simulate: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          templateType: z.enum(["full_face", "drainage_focused", "targeted_reinspection"]),
          droneModel: z.string(),
          payloadModel: z.string(),
          standoffDistM: z.number().min(5).max(80),
          flightSpeedMs: z.number().min(1).max(12),
          frontOverlapPct: z.number().min(50).max(95),
          sideOverlapPct: z.number().min(50).max(90),
          gimbalPitchDeg: z.number().min(-90).max(0),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        return computeSlopeMissionPlan({
          slopeNo: slope.slopeNo,
          slopeName: slope.name,
          latitude: slope.latitude,
          longitude: slope.longitude,
          slopeHeightM: slope.slopeHeightM,
          slopeAngleDeg: slope.slopeAngleDeg,
          cadAirspaceZone: slope.cadAirspaceZone,
          ...input,
        });
      }),
    create: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          name: z.string().min(2).max(200),
          templateType: z.enum(["full_face", "drainage_focused", "targeted_reinspection"]),
          droneModel: z.string(),
          payloadModel: z.string(),
          standoffDistM: z.number().min(5).max(80),
          flightSpeedMs: z.number().min(1).max(12),
          frontOverlapPct: z.number().min(50).max(95),
          sideOverlapPct: z.number().min(50).max(90),
          gimbalPitchDeg: z.number().min(-90).max(0),
          cadPermissionRef: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");

        const droneProfile =
          DJI_ENTERPRISE_DRONES.find(d => d.id === input.droneModel) ?? DJI_ENTERPRISE_DRONES[1];
        const computed = computeSlopeMissionPlan({
          slopeNo: slope.slopeNo,
          slopeName: slope.name,
          latitude: slope.latitude,
          longitude: slope.longitude,
          slopeHeightM: slope.slopeHeightM,
          slopeAngleDeg: slope.slopeAngleDeg,
          cadAirspaceZone: slope.cadAirspaceZone,
          templateType: input.templateType,
          droneModel: input.droneModel,
          payloadModel: input.payloadModel,
          standoffDistM: input.standoffDistM,
          flightSpeedMs: input.flightSpeedMs,
          frontOverlapPct: input.frontOverlapPct,
          sideOverlapPct: input.sideOverlapPct,
          gimbalPitchDeg: input.gimbalPitchDeg,
        });

        const code = `WPML-${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "")}-${Date.now().toString().slice(-4)}`;
        const created = await db.createMission({
          slopeId: slope.id,
          missionCode: code,
          name: input.name,
          templateType: input.templateType,
          deliveryFormat: droneProfile.deliveryFormat,
          droneModel: input.droneModel,
          payloadModel: input.payloadModel,
          standoffDistM: input.standoffDistM,
          flightSpeedMs: input.flightSpeedMs,
          frontOverlapPct: input.frontOverlapPct,
          sideOverlapPct: input.sideOverlapPct,
          gimbalPitchDeg: input.gimbalPitchDeg,
          gsdCmPx: computed.gsdCmPx,
          estimatedDurationMin: computed.estimatedDurationMin,
          waypointCount: computed.waypointCount,
          clearanceChecked: computed.clearanceChecked,
          cadPermissionRef: input.cadPermissionRef || "待填报 CAD 飞行审批编号",
          cadComplianceStatus: computed.cadComplianceStatus,
          waypointsJson: computed.waypoints,
          status: "simulated",
        });

        if (created) {
          await db.createAuditLog({
            entityType: "mission",
            entityId: created.id,
            action: "MISSION_PLANNED",
            actorName: "系统巡检员",
            actorRole: "航线规划工程师",
            modelVersion: "DJI-WPML-1.0.2",
            afterJson: { missionCode: code, droneModel: input.droneModel, waypoints: computed.waypointCount },
            notes: `为斜坡 ${slope.slopeNo} 生成大疆 ${droneProfile.name} 自适应航线`,
          });
        }
        return created;
      }),
    previewWpml: viewerProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
      const mission = await db.getMissionById(input.id);
      if (!mission) throw new Error("Mission not found");
      const slope = await db.getSlopeById(mission.slopeId);
      const xml = buildDjiWpmlXml({
        missionCode: mission.missionCode,
        missionName: mission.name,
        slopeNo: slope?.slopeNo ?? "HK-SLOPE",
        droneModel: mission.droneModel,
        payloadModel: mission.payloadModel,
        flightSpeedMs: mission.flightSpeedMs,
        gimbalPitchDeg: mission.gimbalPitchDeg,
        waypoints: mission.waypointsJson,
      });
      return { mission, slope, ...xml };
    }),
  }),

  // 4. Inspections, Image Ingestion & Live Two-Stage AI Vision Analysis
  inspections: router({
    list: viewerProcedure
      .input(z.object({ slopeId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        await autoSeedOnce();
        const [allInspections, allSlopes, allFindings] = await Promise.all([
          db.listInspections(input?.slopeId),
          db.listSlopes(),
          db.listFindings(),
        ]);
        const slopeMap = new Map(allSlopes.map(s => [s.id, s]));
        return allInspections.map(insp => {
          const inspFindings = allFindings.filter(f => f.inspectionId === insp.id);
          return {
            ...insp,
            slope: slopeMap.get(insp.slopeId) ?? null,
            findingsCount: inspFindings.length,
            pendingCount: inspFindings.filter(f => f.reviewStatus === "pending").length,
            escalatedCount: inspFindings.filter(f => f.escalationRequired).length,
          };
        });
      }),
    getDetail: viewerProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
      await autoSeedOnce();
      const inspection = await db.getInspectionById(input.id);
      if (!inspection) return null;
      const [slope, images, inspFindings, mission] = await Promise.all([
        db.getSlopeById(inspection.slopeId),
        db.listImagesByInspection(inspection.id),
        db.listFindings({ inspectionId: inspection.id }),
        inspection.missionId ? db.getMissionById(inspection.missionId) : Promise.resolve(null),
      ]);
      return { inspection, slope, mission, images, findings: inspFindings };
    }),
    create: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          missionId: z.number().optional(),
          title: z.string().min(2).max(200),
          inspectionType: z.enum(["routine_visual", "post_rainstorm", "targeted_followup"]),
          inspectionDate: z.string().min(8),
          weatherCondition: z.string().min(2),
          pilotName: z.string().min(2),
          droneUsed: z.string().min(2),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const batchCode = `INS-${input.inspectionDate.replace(/-/g, "")}-${slope.slopeNo.split("/")[1] || "HK"}-${Date.now().toString().slice(-3)}`;
        return db.createInspection({
          ...input,
          batchCode,
          coverageScorePct: 90,
          qualitySummary: {
            totalImages: 0,
            blurFlagged: 0,
            exposureFlagged: 0,
            privacyMasked: 0,
            coverageGaps: [],
          },
          status: "uploading",
          escalationFlag: false,
        });
      }),
    requestPresignedUpload: pilotProcedure
      .input(
        z.object({
          inspectionId: z.number(),
          fileName: z.string().min(1),
          contentType: z.string().default("image/jpeg"),
        })
      )
      .mutation(async ({ input }) => {
        const safeName = input.fileName.replace(/[^A-Za-z0-9._-]/g, "_");
        return storageCreatePresignedPutUrl(
          `inspections/${input.inspectionId}/${safeName}`,
          input.contentType
        );
      }),
    registerPresignedImage: pilotProcedure
      .input(
        z.object({
          inspectionId: z.number(),
          fileName: z.string().min(1),
          storageKey: z.string().min(1),
          imageUrl: z.string().min(1),
          slopeZone: z.enum([
            "crest_channel",
            "berm_channel",
            "stepped_channel",
            "toe_channel",
            "retaining_wall_weepholes",
            "catchpit",
          ]),
          altitudeM: z.number().default(14),
          gimbalPitchDeg: z.number().default(-55),
          autoAnalyzeAsync: z.boolean().default(true),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const inspection = await db.getInspectionById(input.inspectionId);
        if (!inspection) throw new Error("Inspection not found");
        const slope = await db.getSlopeById(inspection.slopeId);
        const image = await db.createInspectionImage({
          inspectionId: inspection.id,
          slopeId: inspection.slopeId,
          fileName: input.fileName,
          storageKey: input.storageKey,
          imageUrl: input.imageUrl,
          sourceType: "drone_upload",
          capturedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
          latitude: slope?.latitude ?? 22.28,
          longitude: slope?.longitude ?? 114.15,
          altitudeM: input.altitudeM,
          gimbalPitchDeg: input.gimbalPitchDeg,
          gimbalYawDeg: 0,
          slopeZone: input.slopeZone,
          blurScore: 93,
          exposureStatus: "ok",
          qualityFlag: "pass",
          privacyMasked: true,
          pdpoRedacted: true,
          analysisStatus: "pending",
        });
        let queuedJobKey: string | null = null;
        if (image && input.autoAnalyzeAsync) {
          const job = await enqueueAsyncJob({
            jobType: "ai_batch_analyze",
            payload: { imageId: image.id, inspectionId: inspection.id, slopeId: inspection.slopeId },
            actorName: ctx.user?.name || "外业飞手",
            organizationId: ctx.user?.organizationId ?? 1,
            stageLabel: `Queued Stage-1 YOLOE + VLM analysis for ${input.fileName}`,
          });
          queuedJobKey = job.jobKey;
        }
        await refreshInspectionQualitySummary(inspection.id);
        return { image, queuedJobKey };
      }),
    uploadImage: pilotProcedure
      .input(
        z.object({
          inspectionId: z.number(),
          fileName: z.string().min(1),
          mimeType: z.string().default("image/jpeg"),
          base64Data: z.string().min(20),
          slopeZone: z.enum([
            "crest_channel",
            "berm_channel",
            "stepped_channel",
            "toe_channel",
            "retaining_wall_weepholes",
            "catchpit",
          ]),
          altitudeM: z.number().default(14),
          gimbalPitchDeg: z.number().default(-55),
          autoAnalyze: z.boolean().default(true),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const inspection = await db.getInspectionById(input.inspectionId);
        if (!inspection) throw new Error("Inspection not found");
        const slope = await db.getSlopeById(inspection.slopeId);

        const cleanBase64 = input.base64Data.replace(/^data:[^;]+;base64,/, "");
        const buf = Buffer.from(cleanBase64, "base64");
        if (buf.byteLength > 15 * 1024 * 1024) {
          throw new Error("Image exceeds 15MB limit");
        }

        // 1. Real binary DJI EXIF/XMP extraction (RTK altitude, GPS, gimbal pitch/yaw, camera model)
        const exif = extractDjiExifMetadata(buf);

        // 2. Real Hong Kong PDPO automatic privacy redaction (face & license plate blurring BEFORE storage)
        const pdpo = await runAutomaticPdpoRedaction(buf, false);
        const storageBuf = pdpo.redactedBuffer ?? buf;

        const safeName = input.fileName.replace(/[^A-Za-z0-9._-]/g, "_");
        const uploaded = await storagePutPublic(`inspections/${safeName}`, storageBuf, input.mimeType);

        const image = await db.createInspectionImage({
          inspectionId: inspection.id,
          slopeId: inspection.slopeId,
          fileName: input.fileName,
          storageKey: uploaded.key,
          imageUrl: uploaded.url,
          sourceType: "drone_upload",
          capturedAt: exif.capturedAt || new Date().toISOString().slice(0, 19).replace("T", " "),
          latitude: exif.latitude ?? slope?.latitude ?? 22.28,
          longitude: exif.longitude ?? slope?.longitude ?? 114.15,
          altitudeM: exif.relativeAltitudeM ?? exif.absoluteAltitudeM ?? input.altitudeM,
          gimbalPitchDeg: exif.gimbalPitchDeg ?? input.gimbalPitchDeg,
          gimbalYawDeg: exif.gimbalYawDeg ?? 0,
          slopeZone: input.slopeZone,
          blurScore: 93,
          exposureStatus: "ok",
          qualityFlag: "pass",
          privacyMasked: pdpo.pdpoCompliant,
          pdpoRedacted: pdpo.applied,
          pdpoRedactedCount: pdpo.redactedCount,
          pdpoRedactedTypesJson: pdpo.redactedTypes,
          exifMetaJson: exif.hasDjiXmp
            ? {
                cameraModel: exif.cameraModel,
                rtkFlag: exif.rtkFlag,
                absoluteAltitudeM: exif.absoluteAltitudeM,
                relativeAltitudeM: exif.relativeAltitudeM,
                gimbalPitchDeg: exif.gimbalPitchDeg,
                gimbalYawDeg: exif.gimbalYawDeg,
                capturedAt: exif.capturedAt,
              }
            : undefined,
          analysisStatus: "pending",
        });

        await db.createAuditLog({
          entityType: "inspection",
          entityId: inspection.id,
          action: "IMAGE_INGESTED_PDPO_EXIF",
          actorName: ctx.user?.name || "外业飞手",
          actorRole: ctx.user?.engineeringRole || "pilot",
          afterJson: {
            fileName: input.fileName,
            pdpoRedactedCount: pdpo.redactedCount,
            pdpoRedactedTypes: pdpo.redactedTypes,
            hasDjiXmp: exif.hasDjiXmp,
            rtkFlag: exif.rtkFlag,
          },
          notes: `${input.fileName}: ${pdpo.note}${exif.hasDjiXmp ? ` · 解析到 DJI XMP (${exif.rtkFlag || "GPS"})` : ""}`,
        });

        if (image && input.autoAnalyze) {
          const analysis = await runTwoStageVisualAnalysis({
            imageUrl: image.imageUrl,
            storageKey: image.storageKey,
            fileName: image.fileName,
            slopeNo: slope?.slopeNo ?? "HK-SLOPE",
            slopeZone: image.slopeZone,
            altitudeM: image.altitudeM,
          });
          await persistImageAnalysisResult(image.id, inspection.id, inspection.slopeId, analysis);
        }

        await refreshInspectionQualitySummary(inspection.id);
        return db.getImageById(image!.id);
      }),
    importSampleImage: viewerProcedure
      .input(
        z.object({
          inspectionId: z.number(),
          sampleId: z.string(),
          autoAnalyze: z.boolean().default(true),
        })
      )
      .mutation(async ({ input }) => {
        const inspection = await db.getInspectionById(input.inspectionId);
        if (!inspection) throw new Error("Inspection not found");
        const slope = await db.getSlopeById(inspection.slopeId);
        const sample = CURATED_SAMPLE_IMAGES.find(s => s.id === input.sampleId);
        if (!sample) throw new Error("Sample image not found");

        const storageKey = sample.imageUrl.replace(/^\/(?:storage|manus-storage)\//, "");
        const image = await db.createInspectionImage({
          inspectionId: inspection.id,
          slopeId: inspection.slopeId,
          fileName: sample.fileName,
          storageKey,
          imageUrl: sample.imageUrl,
          sourceType: "open_dataset_sample",
          datasetRef: sample.sourceLabel,
          capturedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
          latitude: slope?.latitude ?? 22.28,
          longitude: slope?.longitude ?? 114.15,
          altitudeM: sample.altitudeM,
          gimbalPitchDeg: sample.gimbalPitchDeg,
          gimbalYawDeg: 15,
          slopeZone: sample.slopeZone,
          blurScore: 94.0,
          exposureStatus: "ok",
          qualityFlag: "pass",
          privacyMasked: true,
          analysisStatus: "pending",
        });

        let analysisResult = null;
        if (image && input.autoAnalyze) {
          analysisResult = await runTwoStageVisualAnalysis({
            imageUrl: image.imageUrl,
            storageKey: image.storageKey,
            fileName: image.fileName,
            slopeNo: slope?.slopeNo ?? "HK-SLOPE",
            slopeZone: image.slopeZone,
            altitudeM: image.altitudeM,
          });
          await persistImageAnalysisResult(image.id, inspection.id, inspection.slopeId, analysisResult);
        }

        await refreshInspectionQualitySummary(inspection.id);
        return { image: await db.getImageById(image!.id), analysisResult };
      }),
    analyzeImage: viewerProcedure
      .input(z.object({ imageId: z.number() }))
      .mutation(async ({ input }) => {
        const image = await db.getImageById(input.imageId);
        if (!image) throw new Error("Image not found");
        const slope = await db.getSlopeById(image.slopeId);

        const analysis = await runTwoStageVisualAnalysis({
          imageUrl: image.imageUrl,
          storageKey: image.storageKey,
          fileName: image.fileName,
          slopeNo: slope?.slopeNo ?? "HK-SLOPE",
          slopeZone: image.slopeZone,
          altitudeM: image.altitudeM,
        });

        const priorFindings = await db.listFindings({ inspectionId: image.inspectionId });
        const priorForImg = priorFindings.filter(f => f.imageId === image.id);
        if (priorForImg.length > 0) {
          await db.createAuditLog({
            entityType: "inspection",
            entityId: image.inspectionId,
            action: "AI_REANALYSIS_SUPERSEDED",
            actorName: "系统分析引擎",
            actorRole: "两阶段视觉流水线",
            modelVersion: analysis.modelVersion,
            beforeJson: {
              imageId: image.id,
              priorFindings: priorForImg.map(f => ({
                code: f.findingCode,
                aiCategory: f.aiCategory,
                reviewedCategory: f.reviewedCategory,
                reviewStatus: f.reviewStatus,
              })),
            },
            afterJson: {
              imageId: image.id,
              newCategories: analysis.findings.map(f => f.aiCategory),
            },
            notes: `重新运行影像 ${image.fileName} 的两阶段 AI 推理，已留存历史快照`,
          });
        }
        await db.deleteFindingsByImage(image.id);
        const createdFindings = await persistImageAnalysisResult(
          image.id,
          image.inspectionId,
          image.slopeId,
          analysis
        );
        await refreshInspectionQualitySummary(image.inspectionId);

        return {
          image: await db.getImageById(image.id),
          analysis,
          findings: createdFindings,
        };
      }),
  }),

  // 5. Human-in-the-Loop Review & Audit Trail
  review: router({
    queue: viewerProcedure
      .input(
        z
          .object({
            status: z.string().optional(),
            slopeId: z.number().optional(),
            inspectionId: z.number().optional(),
          })
          .optional()
      )
      .query(async ({ input }) => {
        await autoSeedOnce();
        const [allFindings, allSlopes, allInspections, audits] = await Promise.all([
          db.listFindings({
            slopeId: input?.slopeId,
            inspectionId: input?.inspectionId,
            reviewStatus: input?.status,
          }),
          db.listSlopes(),
          db.listInspections(),
          db.listAuditLogs(40),
        ]);

        const slopeMap = new Map(allSlopes.map(s => [s.id, s]));
        const inspMap = new Map(allInspections.map(i => [i.id, i]));
        const imageIds = Array.from(new Set(allFindings.map(f => f.imageId)));
        const imageMap = new Map<number, Awaited<ReturnType<typeof db.getImageById>>>();
        await Promise.all(
          imageIds.map(async id => {
            imageMap.set(id, await db.getImageById(id));
          })
        );

        return {
          items: allFindings.map(f => ({
            ...f,
            slope: slopeMap.get(f.slopeId) ?? null,
            inspection: inspMap.get(f.inspectionId) ?? null,
            image: imageMap.get(f.imageId) ?? null,
          })),
          auditLogs: audits,
        };
      }),
    submitDecision: reviewerProcedure
      .input(
        z.object({
          findingId: z.number(),
          reviewStatus: z.enum(["confirmed", "modified", "rejected_fp", "not_observable"]),
          reviewedCategory: z.enum([
            "siltation",
            "vegetation_intrusion",
            "debris_accumulation",
            "channel_cracking",
            "weephole_blockage",
            "not_observable",
            "false_positive",
          ]),
          escalationRequired: z.boolean(),
          followupStatus: z.enum(["open", "scheduled", "cleared", "referred_rge"]),
          reviewerName: z.string().min(1),
          reviewerRole: z.string().min(1),
          reviewerNotes: z.string().optional(),
          accessPathNote: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const before = await db.getFindingById(input.findingId);
        if (!before) throw new Error("Finding not found");

        const updated = await db.updateFinding(input.findingId, {
          reviewStatus: input.reviewStatus,
          reviewedCategory: input.reviewedCategory,
          escalationRequired: input.escalationRequired,
          followupStatus: input.followupStatus,
          reviewerName: input.reviewerName,
          reviewerRole: input.reviewerRole,
          reviewerNotes: input.reviewerNotes ?? before.reviewerNotes,
          accessPathNote: input.accessPathNote ?? before.accessPathNote,
          reviewedAt: new Date(),
        });

        await db.createAuditLog({
          entityType: "finding",
          entityId: input.findingId,
          action:
            input.escalationRequired && !before.escalationRequired
              ? "SECTION_315_ESCALATION_FLAGGED"
              : `REVIEW_${input.reviewStatus.toUpperCase()}`,
          actorName: input.reviewerName,
          actorRole: input.reviewerRole,
          modelVersion: before.modelVersion,
          beforeJson: {
            reviewStatus: before.reviewStatus,
            aiCategory: before.aiCategory,
            reviewedCategory: before.reviewedCategory,
            escalationRequired: before.escalationRequired,
          },
          afterJson: {
            reviewStatus: input.reviewStatus,
            reviewedCategory: input.reviewedCategory,
            escalationRequired: input.escalationRequired,
            followupStatus: input.followupStatus,
          },
          notes: input.reviewerNotes || "人工复核已记录",
        });

        // Update inspection escalation/draft readiness
        const siblingFindings = await db.listFindings({ inspectionId: before.inspectionId });
        const hasPending = siblingFindings.some(f => f.reviewStatus === "pending");
        const hasEscalation = siblingFindings.some(f => f.escalationRequired);
        await db.updateInspection(before.inspectionId, {
          escalationFlag: hasEscalation,
          status: hasPending ? "in_review" : "draft_ready",
        });

        return updated;
      }),
  }),

  // 6. Geoguide 5 Appendix B Draft Report Compiler
  reports: router({
    getDraft: viewerProcedure.input(z.object({ inspectionId: z.number() })).query(async ({ input }) => {
      await autoSeedOnce();
      const inspection = await db.getInspectionById(input.inspectionId);
      if (!inspection) return null;
      const [slope, images, inspFindings, exportsHistory, mission] = await Promise.all([
        db.getSlopeById(inspection.slopeId),
        db.listImagesByInspection(inspection.id),
        db.listFindings({ inspectionId: inspection.id }),
        db.listReportExports(inspection.id),
        inspection.missionId ? db.getMissionById(inspection.missionId) : Promise.resolve(null),
      ]);

      const imageMap = new Map(images.map(img => [img.id, img]));
      const activeFindings = inspFindings.filter(f => f.reviewStatus !== "rejected_fp");

      // Map findings to Geoguide 5 Appendix B Drainage Inspection Checklist Rows
      const checklistElements = [
        {
          code: "B-1",
          element: "u_channel",
          zhName: "表面 U 型排水渠 (Surface U-Channels)",
          geoguideRef: "Table 3.2 (Drainage channels)",
        },
        {
          code: "B-2",
          element: "stepped_channel",
          zhName: "阶梯式急流排水渠 (Stepped Channels)",
          geoguideRef: "Table 3.2 (Stepped channels)",
        },
        {
          code: "B-3",
          element: "berm_drain",
          zhName: "坡顶及马道截水沟 (Crest / Berm Channels)",
          geoguideRef: "Table 3.2 (Crest & berm drains)",
        },
        {
          code: "B-4",
          element: "catchpit",
          zhName: "集水井与沉砂井 (Catchpits & Sand Traps)",
          geoguideRef: "Table 3.2 (Catchpits — internal condition Not Observable)",
        },
        {
          code: "B-5",
          element: "weephole",
          zhName: "挡土墙排水孔口 (Weepholes & Outlet Drainpipes)",
          geoguideRef: "Section 3.1.1 (p.25 — external mouth only; buried pipe Not Observable)",
        },
      ].map(row => {
        const matched = activeFindings.filter(f => f.drainageElement === row.element);
        const escalated = matched.some(f => f.escalationRequired);
        const hasNotObs = matched.some(
          f => (f.reviewedCategory || f.aiCategory) === "not_observable"
        );
        const visibleDefects = matched.filter(
          f => (f.reviewedCategory || f.aiCategory) !== "not_observable"
        );

        let statusText = "未在可见影像中检出五类排水异常（仍须人工确认暗部工况）";
        if (visibleDefects.length > 0) {
          const labels = Array.from(
            new Set(
              visibleDefects.map(d => {
                const key = (d.reviewedCategory || d.aiCategory) as keyof typeof DEFECT_CATEGORIES;
                return DEFECT_CATEGORIES[key]?.zh ?? key;
              })
            )
          );
          statusText = `观察到 ${visibleDefects.length} 项可见异常：${labels.join("、")}`;
        } else if (hasNotObs) {
          statusText = "Not Observable — 存在遮挡或视角受限，须现场核查";
        }

        return {
          ...row,
          matchedCount: matched.length,
          escalated,
          hasNotObs,
          statusText,
          boundaryNote:
            row.element === "weephole"
              ? "仅筛查孔口外部可见堵塞；埋地排水管内部是否畅通属 Not Observable，须人工探通。"
              : row.element === "catchpit"
                ? "仅筛查格栅表层堆积；井内淤泥深度与暗管过流能力属 Not Observable，须揭盖核验。"
                : "仅筛查五类外部可见特征；接缝填料、隐蔽渗漏及结构位移属 Not Observable。",
        };
      });

      return {
        inspection,
        slope,
        mission,
        images,
        findings: inspFindings.map(f => ({
          ...f,
          image: imageMap.get(f.imageId) ?? null,
        })),
        checklistElements,
        exportsHistory,
        disclaimer:
          "【Geoguide 5 合规边界声明】本文件为 Recon AI MVP v1.5 辅助生成的日常维护视觉巡检记录草案（参考香港土力工程处 Geoguide 5 第4版 附录 B 字段结构）。所有 AI 标注及受限 VLM 描述均仅反映外部可见影像证据，不自动评定 Geoguide 5 维护状况等级，不推断暗管通畅度、水力过流能力或边坡稳定性，亦不替代合资格人员现场复核或香港注册专业工程师（岩土）（RGE）之工程师维护巡检及法定签核。",
      };
    }),
    recordExport: rgeProcedure
      .input(
        z.object({
          inspectionId: z.number(),
          format: z.enum(["appendix_b_html", "appendix_b_pdf", "csv", "json"]),
          preparedBy: z.string().min(1),
          reviewerRole: z.string().min(1),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const inspection = await db.getInspectionById(input.inspectionId);
        if (!inspection) throw new Error("Inspection not found");
        const slope = await db.getSlopeById(inspection.slopeId);
        const inspFindings = await db.listFindings({ inspectionId: inspection.id });

        const reportCode = `G5-APPB-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${slope?.slopeNo.split("/")[1] || inspection.id}`;
        const confirmedFindingsCount = inspFindings.filter(
          f => f.reviewStatus === "confirmed" || f.reviewStatus === "modified"
        ).length;
        const notObservableCount = inspFindings.filter(
          f => f.reviewedCategory === "not_observable" || f.aiCategory === "not_observable"
        ).length;
        const escalatedCount = inspFindings.filter(f => f.escalationRequired).length;
        const signoffHash = computeSignoffHash({
          entityType: "report_export",
          entityId: inspection.id,
          actorName: input.preparedBy,
          actorRole: input.reviewerRole,
          licenseNo: ctx.user?.rgeLicenseNo ?? "RGE-HK-2041",
          decisionSummary: `${reportCode}:${input.format}:confirmed=${confirmedFindingsCount}:escalated=${escalatedCount}`,
          timestampIso: new Date().toISOString(),
        });

        const id = await db.createReportExport({
          inspectionId: inspection.id,
          slopeId: inspection.slopeId,
          reportCode,
          format: input.format,
          preparedBy: input.preparedBy,
          reviewerRole: input.reviewerRole,
          signoffHash,
          confirmedFindingsCount,
          notObservableCount,
          escalatedCount,
          disclaimerAccepted: true,
        });

        await db.createAuditLog({
          entityType: "report",
          entityId: inspection.id,
          action: `APPENDIX_B_EXPORT_${input.format.toUpperCase()}`,
          actorName: input.preparedBy,
          actorRole: input.reviewerRole,
          afterJson: { reportCode, format: input.format, confirmedFindingsCount, escalatedCount },
          notes: `导出斜坡 ${slope?.slopeNo ?? ""} 的 Geoguide 5 附录 B 草案`,
        });

        return { id, reportCode, signoffHash };
      }),
  }),

  // 7. Open-Source Public Datasets & Curated Sample Benchmark Hub
  datasets: router({
    overview: viewerProcedure.query(async () => {
      await autoSeedOnce();
      const [allInspections, allSlopes, trainingStats, stage1Health] = await Promise.all([
        db.listInspections(),
        db.listSlopes(),
        getTrainingCorpusStats(),
        getStage1Health(),
      ]);
      return {
        catalog: PUBLIC_DATASETS_CATALOG,
        curatedSamples: CURATED_SAMPLE_IMAGES,
        categories: Object.values(DEFECT_CATEGORIES),
        trainableClasses: TRAINABLE_CLASSES,
        trainingStats,
        stage1Health,
        availableInspections: allInspections.map(i => ({
          id: i.id,
          batchCode: i.batchCode,
          title: i.title,
          slopeNo: allSlopes.find(s => s.id === i.slopeId)?.slopeNo ?? "",
        })),
      };
    }),
    stage1Health: viewerProcedure.query(async () => {
      return getStage1Health();
    }),
    trainingExportStats: viewerProcedure.query(async () => {
      await autoSeedOnce();
      return getTrainingCorpusStats();
    }),
    testStage1Sample: viewerProcedure
      .input(z.object({ sampleId: z.string().optional() }).optional())
      .mutation(async ({ input }) => {
        const sample =
          CURATED_SAMPLE_IMAGES.find(s => s.id === input?.sampleId) ?? CURATED_SAMPLE_IMAGES[0];
        let resolvedUrl = sample.imageUrl;
        if (/^\/(?:storage|manus-storage)\//.test(resolvedUrl)) {
          resolvedUrl = await storageGetSignedUrl(
            resolvedUrl.replace(/^\/(?:storage|manus-storage)\//, ""),
            300
          );
        }
        const result = await runStage1Detect({
          imageUrl: resolvedUrl,
          confThreshold: 0.4,
          maxDetections: 6,
          fastFrame: false,
        });
        if (!result) {
          throw new Error("Stage-1 Python CV 检测微服务未响应（请检查 8100 端口服务状态）");
        }
        return {
          sampleTitle: sample.title,
          sampleImageUrl: sample.imageUrl,
          result,
        };
      }),
  }),

  // 8. Multi-Visit Longitudinal Change Comparison
  compare: router({
    bySlope: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          baselineInspectionId: z.number().optional(),
          targetInspectionId: z.number().optional(),
        })
      )
      .query(async ({ input }) => {
        await autoSeedOnce();
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) return null;
        const slopeInspections = await db.listInspections(input.slopeId);
        if (slopeInspections.length === 0) {
          return { slope, inspections: [], baseline: null, target: null, deltas: [] };
        }

        // slopeInspections is ordered newest first
        const target =
          slopeInspections.find(i => i.id === input.targetInspectionId) ?? slopeInspections[0];
        const baseline =
          slopeInspections.find(i => i.id === input.baselineInspectionId) ??
          slopeInspections[1] ??
          slopeInspections[0];

        const [baseFindings, targetFindings, baseImages, targetImages] = await Promise.all([
          db.listFindings({ inspectionId: baseline.id }),
          db.listFindings({ inspectionId: target.id }),
          db.listImagesByInspection(baseline.id),
          db.listImagesByInspection(target.id),
        ]);

        const baseImgMap = new Map(baseImages.map(i => [i.id, i]));
        const targetImgMap = new Map(targetImages.map(i => [i.id, i]));

        type DeltaRow = {
          key: string;
          drainageElement: string;
          category: string;
          changeType: "new_observed" | "persistent" | "cleared_or_absent" | "not_observable";
          baselineFinding: (typeof baseFindings)[number] | null;
          targetFinding: (typeof targetFindings)[number] | null;
          baselineImageUrl: string | null;
          targetImageUrl: string | null;
          note: string;
        };

        const deltas: DeltaRow[] = [];
        const matchedBaseIds = new Set<number>();

        for (const tf of targetFindings) {
          if (tf.reviewStatus === "rejected_fp") continue;
          const tCat = tf.reviewedCategory || tf.aiCategory;
          const match = baseFindings.find(
            bf =>
              bf.reviewStatus !== "rejected_fp" &&
              !matchedBaseIds.has(bf.id) &&
              bf.drainageElement === tf.drainageElement &&
              (bf.reviewedCategory || bf.aiCategory) === tCat
          );
          if (match) {
            matchedBaseIds.add(match.id);
            deltas.push({
              key: `${tf.drainageElement}-${tCat}-${tf.id}`,
              drainageElement: tf.drainageElement,
              category: tCat,
              changeType: tCat === "not_observable" ? "not_observable" : "persistent",
              baselineFinding: match,
              targetFinding: tf,
              baselineImageUrl: baseImgMap.get(match.imageId)?.imageUrl ?? null,
              targetImageUrl: targetImgMap.get(tf.imageId)?.imageUrl ?? null,
              note: "两期航片在同一排水构件均观察到同类可见特征（属视觉对比观察，不直接等同结构恶化结论）。",
            });
          } else {
            deltas.push({
              key: `new-${tf.id}`,
              drainageElement: tf.drainageElement,
              category: tCat,
              changeType: tCat === "not_observable" ? "not_observable" : "new_observed",
              baselineFinding: null,
              targetFinding: tf,
              baselineImageUrl: null,
              targetImageUrl: targetImgMap.get(tf.imageId)?.imageUrl ?? null,
              note:
                tCat === "not_observable"
                  ? "最新批次存在遮蔽或盲区，标记为不可观测。"
                  : "最新批次新观察到的外部可见异常（须区分光照/角度变化与实质物理变化）。",
            });
          }
        }

        for (const bf of baseFindings) {
          if (bf.reviewStatus === "rejected_fp" || matchedBaseIds.has(bf.id)) continue;
          const bCat = bf.reviewedCategory || bf.aiCategory;
          deltas.push({
            key: `cleared-${bf.id}`,
            drainageElement: bf.drainageElement,
            category: bCat,
            changeType: "cleared_or_absent",
            baselineFinding: bf,
            targetFinding: null,
            baselineImageUrl: baseImgMap.get(bf.imageId)?.imageUrl ?? null,
            targetImageUrl: null,
            note: "基线批次观察到该项，最新批次未检出（请结合维护完工记录确认是否已清理，避免漏检误判）。",
          });
        }

        return {
          slope,
          inspections: slopeInspections,
          baseline,
          target,
          baselineFindingsCount: baseFindings.filter(f => f.reviewStatus !== "rejected_fp").length,
          targetFindingsCount: targetFindings.filter(f => f.reviewStatus !== "rejected_fp").length,
          deltas,
        };
      }),
  }),

  // 9. 3D Reality Mesh Target Extraction, 3D Vector Auto-Routing & DJI Field Flight Control
  flightControl: router({
    workspace: viewerProcedure
      .input(z.object({ slopeId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        await autoSeedOnce();
        const allSlopes = await db.listSlopes();
        const slope =
          (input?.slopeId ? allSlopes.find(s => s.id === input.slopeId) : allSlopes[0]) ??
          allSlopes[0];
        if (!slope) {
          return {
            slopes: [],
            slope: null,
            geometrySpec: null,
            vectors: [],
            missions: [],
            flightLogs: [],
          };
        }

        let vectors = await db.listSlope3dVectors(slope.id);
        // Auto-extract initial 3D vectors for demo readiness on first visit to a slope
        if (vectors.length === 0) {
          const defaults: VectorFeatureClass[] = [
            "crest_u_channel",
            "berm_u_channel",
            "stepped_channel",
            "toe_channel",
            "catchpit",
            "weephole_array",
          ];
          const extracted = extractSlope3dVectors(
            slope,
            defaults,
            `HK_CSDI_3D_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}.glb`
          );
          vectors = await db.replaceSlope3dVectors(slope.id, extracted);
        }

        const [slopeMissions, logs] = await Promise.all([
          db.listMissions(slope.id),
          db.listFlightControlLogs(slope.id, 30),
        ]);

        return {
          slopes: allSlopes,
          slope,
          geometrySpec: getSlopeGeometrySpec(slope),
          vectors,
          missions: slopeMissions,
          flightLogs: logs,
        };
      }),

    extractVectors: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          sourceMeshName: z.string().min(1).max(160),
          targetClasses: z
            .array(
              z.enum([
                "crest_u_channel",
                "berm_u_channel",
                "stepped_channel",
                "toe_channel",
                "catchpit",
                "weephole_array",
              ])
            )
            .min(1),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const extracted = extractSlope3dVectors(slope, input.targetClasses, input.sourceMeshName);
        const saved = await db.replaceSlope3dVectors(slope.id, extracted);
        await db.createAuditLog({
          entityType: "mission",
          entityId: slope.id,
          action: "MESH_3D_VECTOR_EXTRACTED",
          actorName: "三维目标提取引擎",
          actorRole: "实景三维自动识别",
          modelVersion: "Recon3D-MeshSeg-v1.5",
          afterJson: {
            slopeNo: slope.slopeNo,
            mesh: input.sourceMeshName,
            vectorCount: saved.length,
            classes: input.targetClasses,
          },
          notes: `从实景三维模型 ${input.sourceMeshName} 自动提取 ${saved.length} 组三维排水目标矢量`,
        });
        return saved;
      }),

    toggleVector: viewerProcedure
      .input(z.object({ vectorId: z.number(), enabled: z.boolean() }))
      .mutation(async ({ input }) => db.toggleSlope3dVector(input.vectorId, input.enabled)),

    previewAutoRoute: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          droneModel: z.string(),
          payloadModel: z.string(),
          standoffDistM: z.number().min(5).max(40),
          sampleDensity: z.enum(["standard", "high", "ultra"]),
          safeObstacleBufferM: z.number().min(4).max(20),
          flightSpeedMs: z.number().min(1).max(10),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const vectors = await db.listSlope3dVectors(slope.id);
        return planMissionFrom3dVectors(slope, vectors, input);
      }),

    generateAutoMission: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          name: z.string().min(2).max(200),
          droneModel: z.string(),
          payloadModel: z.string(),
          standoffDistM: z.number().min(5).max(40),
          sampleDensity: z.enum(["standard", "high", "ultra"]),
          safeObstacleBufferM: z.number().min(4).max(20),
          flightSpeedMs: z.number().min(1).max(10),
          cadPermissionRef: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const vectors = await db.listSlope3dVectors(slope.id);
        const plan = planMissionFrom3dVectors(slope, vectors, input);
        if (plan.waypointsWpml.length === 0) {
          throw new Error("请至少启用一个三维排水目标矢量后再生成航线");
        }

        const droneProfile =
          DJI_ENTERPRISE_DRONES.find(d => d.id === input.droneModel) ?? DJI_ENTERPRISE_DRONES[1];
        const code = `VEC3D-${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "")}-${Date.now().toString().slice(-4)}`;
        const avgPitch = Math.round(
          plan.waypointsWpml.reduce((s, w) => s + w.gimbalPitch, 0) / plan.waypointsWpml.length
        );

        const created = await db.createMission({
          slopeId: slope.id,
          missionCode: code,
          name: input.name,
          templateType: "drainage_focused",
          deliveryFormat: droneProfile.deliveryFormat,
          droneModel: input.droneModel,
          payloadModel: input.payloadModel,
          standoffDistM: input.standoffDistM,
          flightSpeedMs: input.flightSpeedMs,
          frontOverlapPct: input.sampleDensity === "ultra" ? 85 : input.sampleDensity === "high" ? 80 : 75,
          sideOverlapPct: 75,
          gimbalPitchDeg: avgPitch,
          gsdCmPx: plan.avgGsdCmPx,
          estimatedDurationMin: plan.estimatedDurationMin,
          waypointCount: plan.waypointsWpml.length,
          clearanceChecked: plan.clearanceChecked,
          cadPermissionRef: input.cadPermissionRef || "CAD-FIELD-3D-PENDING",
          cadComplianceStatus: plan.cadComplianceStatus,
          waypointsJson: plan.waypointsWpml,
          status: "simulated",
        });

        if (created) {
          await db.createAuditLog({
            entityType: "mission",
            entityId: created.id,
            action: "AUTO_3D_VECTOR_MISSION_CREATED",
            actorName: "现场自动航线引擎",
            actorRole: "3D法向贴近规划",
            modelVersion: "Recon3D-AutoPlanner-WPML1.0.2",
            afterJson: {
              missionCode: code,
              waypoints: plan.waypointsWpml.length,
              avgGsdCmPx: plan.avgGsdCmPx,
              totalPathLengthM: plan.totalPathLengthM,
            },
            notes: `基于 ${vectors.filter(v => v.enabled).length} 组三维矢量目标自动反算大疆贴坡航线 ${code}`,
          });
        }
        return { mission: created, plan };
      }),

    cloudApiPayload: viewerProcedure
      .input(z.object({ missionId: z.number(), gatewaySn: z.string().optional() }))
      .query(async ({ input }) => {
        const mission = await db.getMissionById(input.missionId);
        if (!mission) throw new Error("Mission not found");
        const slope = await db.getSlopeById(mission.slopeId);
        return buildDjiCloudApiPayloads(mission, slope, input.gatewaySn);
      }),

    checkAirspace: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          standoffDistM: z.number().default(12),
          waypoints: z
            .array(
              z.object({
                index: z.number(),
                lat: z.number(),
                lng: z.number(),
                altM: z.number(),
              })
            )
            .optional(),
        })
      )
      .query(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        return validateHkAirspaceAndCollision({
          slopeLat: slope.latitude,
          slopeLng: slope.longitude,
          slopeHeightM: slope.slopeHeightM,
          standoffDistM: input.standoffDistM,
          waypoints: input.waypoints,
        });
      }),

    mqttStatus: viewerProcedure.query(() => djiMqttBridge.getStatus()),

    dispatchCommand: viewerProcedure
      .input(
        z.object({
          missionId: z.number(),
          slopeId: z.number(),
          gatewayType: z.enum([
            "dji_pilot2_cloud_api",
            "dji_flighthub2",
            "dji_msdk_v5_app",
            "field_simulator",
          ]),
          command: z.enum([
            "PREFLIGHT_CHECK",
            "FLIGHTTASK_PREPARE",
            "FLIGHTTASK_EXECUTE",
            "MISSION_PAUSE",
            "MISSION_RESUME",
            "MANUAL_TAKEOVER",
            "RTH_TRIGGERED",
            "MISSION_COMPLETED",
          ]),
          operatorName: z.string().min(1).max(80),
          notes: z.string().optional(),
          telemetryJson: z
            .object({
              altM: z.number().optional(),
              speedMs: z.number().optional(),
              batteryPct: z.number().optional(),
              rtkStatus: z.string().optional(),
              waypointIdx: z.number().optional(),
              photosCaptured: z.number().optional(),
            })
            .optional(),
        })
      )
      .mutation(async ({ input }) => {
        let mqttDelivery: { delivered: boolean; mode: string; topic: string; tid: string } | null = null;
        const mqttMethodMap: Record<
          string,
          "flighttask_prepare" | "flighttask_execute" | "return_home" | "flighttask_pause"
        > = {
          FLIGHTTASK_PREPARE: "flighttask_prepare",
          FLIGHTTASK_EXECUTE: "flighttask_execute",
          RTH_TRIGGERED: "return_home",
          MISSION_PAUSE: "flighttask_pause",
        };
        if (mqttMethodMap[input.command]) {
          mqttDelivery = await djiMqttBridge.publishCloudApiCommand(
            "1581F6Q8D24A80000123",
            mqttMethodMap[input.command],
            { mission_id: input.missionId, slope_id: input.slopeId }
          );
        }
        const log = await db.createFlightControlLog({
          ...input,
          status: input.command === "RTH_TRIGGERED" ? "warning" : "ok",
        });
        if (input.command === "MISSION_COMPLETED") {
          await db.updateMissionStatus(input.missionId, "flown");
        }
        await db.createAuditLog({
          entityType: "mission",
          entityId: input.missionId,
          action: `FLIGHT_CTRL_${input.command}`,
          actorName: input.operatorName,
          actorRole: "现场飞控操作员",
          modelVersion: input.gatewayType,
          afterJson: input.telemetryJson ?? {},
          notes: input.notes ?? `飞控指令 ${input.command} 已下发`,
        });
        return { ...log, mqttDelivery };
      }),

    // Real .las / .ply point cloud upload & geometric drainage feature segmentation
    analyzePointCloud: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          filename: z.string().min(1).max(200),
          fileBase64: z.string().min(16),
          targetClasses: z
            .array(
              z.enum([
                "crest_u_channel",
                "berm_u_channel",
                "stepped_channel",
                "toe_channel",
                "catchpit",
                "weephole_array",
              ])
            )
            .min(1),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const cleanBase64 = input.fileBase64.includes(",")
          ? input.fileBase64.split(",").pop()!
          : input.fileBase64;
        const buffer = Buffer.from(cleanBase64, "base64");
        const result = analyzeSlopePointCloud(slope, input.filename, buffer, input.targetClasses);
        const savedVectors = await db.replaceSlope3dVectors(slope.id, result.vectorsToSave);

        await db.createAuditLog({
          entityType: "mission",
          entityId: slope.id,
          action: "POINTCLOUD_GEOM_SEGMENTED",
          actorName: "三维点云几何分割引擎",
          actorRole: "LiDAR / 实景建模分析",
          modelVersion: `Recon3D-PointCloud-${result.format}`,
          afterJson: {
            filename: result.filename,
            totalPointsParsed: result.totalPointsParsed,
            estimatedSlopeAngleDeg: result.estimatedSlopeAngleDeg,
            extractedVectors: savedVectors.length,
          },
          notes: result.summaryNotes,
        });

        return {
          ...result,
          savedVectors,
        };
      }),

    // One-click real ASCII PLY benchmark point cloud generation + parsing + geometric segmentation
    runSamplePointCloud: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          targetClasses: z
            .array(
              z.enum([
                "crest_u_channel",
                "berm_u_channel",
                "stepped_channel",
                "toe_channel",
                "catchpit",
                "weephole_array",
              ])
            )
            .min(1),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");
        const plyText = generateSampleSlopePly(slope);
        const filename = `DJI_L2_${slope.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}_Sample.ply`;
        const result = analyzeSlopePointCloud(
          slope,
          filename,
          Buffer.from(plyText, "utf8"),
          input.targetClasses
        );
        const savedVectors = await db.replaceSlope3dVectors(slope.id, result.vectorsToSave);

        await db.createAuditLog({
          entityType: "mission",
          entityId: slope.id,
          action: "POINTCLOUD_SAMPLE_SEGMENTED",
          actorName: "三维点云几何分割引擎",
          actorRole: "示范点云实测",
          modelVersion: "Recon3D-PointCloud-ply_ascii",
          afterJson: {
            filename,
            totalPointsParsed: result.totalPointsParsed,
            extractedVectors: savedVectors.length,
          },
          notes: result.summaryNotes,
        });

        return {
          ...result,
          savedVectors,
        };
      }),

    // HK SatRef NTRIP RTK + Live Video Stream Configuration + Ranked Nearest CORS Stations
    fieldLinkConfig: viewerProcedure
      .input(z.object({ slopeId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        const config = await db.getOrCreateFieldLinkConfig("default");
        const slope = input?.slopeId ? await db.getSlopeById(input.slopeId) : null;
        const rankedStations = slope
          ? rankStationsForSlope(slope)
          : HK_SATREF_STATIONS.map(s => ({ ...s, distanceKm: 0 }));

        // DJI Cloud API v2 live_start_push reference payload
        const djiLiveStartPushPayload = {
          tid: `live-${Date.now()}`,
          bid: `recon-live-${slope?.id ?? 1}`,
          timestamp: Date.now(),
          method: "live_start_push",
          data: {
            url_type: config.streamProtocol === "rtsp_mediamtx" ? 1 : 4, // 1=RTMP, 4=WebRTC/WHIP
            url:
              config.streamProtocol === "rtsp_mediamtx"
                ? config.rtmpPushUrl
                : config.whepPlayUrl.replace("/whep", "/whip"),
            video_id: "89-0-0/normal-0",
            video_quality:
              config.videoQuality === "fhd_1080p"
                ? 4
                : config.videoQuality === "hd_720p"
                  ? 3
                  : config.videoQuality === "smooth"
                    ? 1
                    : 0,
          },
        };

        return {
          config,
          rankedStations,
          recommendedStation: rankedStations[0] ?? null,
          djiLiveStartPushPayload,
        };
      }),

    updateFieldLinkConfig: viewerProcedure
      .input(
        z.object({
          ntripEnabled: z.boolean().optional(),
          ntripHost: z.string().min(1).max(160).optional(),
          ntripPort: z.number().int().min(1).max(65535).optional(),
          ntripMountpoint: z.string().min(1).max(80).optional(),
          ntripUsername: z.string().max(120).optional(),
          ntripPassword: z.string().max(120).optional(),
          coordinateSystem: z.string().max(64).optional(),
          hkpdGeoidOffsetM: z.number().min(-20).max(20).optional(),
          streamProtocol: z
            .enum(["simulated_hud", "webrtc_whep", "hls_http", "rtsp_mediamtx"])
            .optional(),
          whepPlayUrl: z.string().max(255).optional(),
          rtspPushUrl: z.string().max(255).optional(),
          rtmpPushUrl: z.string().max(255).optional(),
          hlsPlayUrl: z.string().max(255).optional(),
          videoQuality: z.enum(["adaptive", "smooth", "hd_720p", "fhd_1080p"]).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const updated = await db.updateFieldLinkConfig(input, "default");
        await db.createAuditLog({
          entityType: "mission",
          entityId: 0,
          action: "FIELD_LINK_CONFIG_UPDATED",
          actorName: "飞控系统管理员",
          actorRole: "外业通信配置",
          modelVersion: "SatRef-NTRIP+WebRTC",
          afterJson: {
            ntripHost: updated.ntripHost,
            ntripMountpoint: updated.ntripMountpoint,
            streamProtocol: updated.streamProtocol,
          },
          notes: `已保存香港 SatRef NTRIP (${updated.ntripMountpoint}) 与实时图传 (${updated.streamProtocol}) 配置`,
        });
        return updated;
      }),

    testNtripConnection: viewerProcedure
      .input(
        z.object({
          host: z.string().min(1).max(160),
          port: z.number().int().min(1).max(65535),
          mountpoint: z.string().min(1).max(80),
          username: z.string().optional(),
          password: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => probeNtripCaster(input)),
  }),

  // =====================================================================
  // Rapid 3D Reality Modeling & Publishing (首次无三维模型：自动建模航线 + 服务端重建 + 发布)
  // =====================================================================
  modeling: router({
    engineStatus: viewerProcedure.query(async () => {
      const [nodeOdm, cvHealth] = await Promise.all([
        checkNodeOdmHealth(),
        getStage1Health(),
      ]);
      return {
        fastSfm: {
          engine: "builtin_fast_sfm",
          online: cvHealth.online,
          note: "3–5 秒快速 SfM + glTF 2.0 + OGC 3D Tiles 1.1 现场极速预览引擎",
        },
        webOdm: nodeOdm,
      };
    }),
    overview: viewerProcedure
      .input(z.object({ slopeId: z.number().optional() }).optional())
      .query(async ({ input }) => {
        await ensureSeedData();
        const [slopesList, jobs] = await Promise.all([
          db.listSlopes(),
          db.listModelingJobs(input?.slopeId),
        ]);
        const activeSlope =
          (input?.slopeId ? slopesList.find(s => s.id === input.slopeId) : slopesList[0]) ??
          slopesList[0] ??
          null;
        return {
          slopes: slopesList,
          activeSlope,
          spec: activeSlope ? getSlopeGeometrySpec(activeSlope) : null,
          jobs,
          patterns: CAPTURE_PATTERN_META,
          drones: DJI_ENTERPRISE_DRONES,
        };
      }),

    planFlight: viewerProcedure
      .input(
        z.object({
          slopeId: z.number(),
          pattern: z.enum([
            "oblique_5dir_grid",
            "facade_oblique_strip",
            "rapid_perimeter_orbit",
          ]),
          droneModel: z.string().default("DJI Matrice 4E"),
          overlapFrontPct: z.number().min(65).max(90).optional(),
          overlapSidePct: z.number().min(60).max(85).optional(),
          altAboveCrestM: z.number().min(12).max(75).optional(),
          flightSpeedMs: z.number().min(2).max(8).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const slope = await db.getSlopeById(input.slopeId);
        if (!slope) throw new Error("Slope not found");

        const plan = generateRapidModelingFlightPlan({
          slope,
          pattern: input.pattern as CapturePattern,
          droneModel: input.droneModel,
          overlapFrontPct: input.overlapFrontPct,
          overlapSidePct: input.overlapSidePct,
          altAboveCrestM: input.altAboveCrestM,
          flightSpeedMs: input.flightSpeedMs,
        });

        const stamp = Date.now().toString().slice(-6);
        const cleanSlope = slope.slopeNo.replace(/[^A-Za-z0-9]/g, "");
        const jobCode = `MOD3D-${cleanSlope}-${stamp}`;
        const missionCode = `MAP-${cleanSlope}-${stamp}`;

        const droneProfile =
          DJI_ENTERPRISE_DRONES.find(d => d.name === plan.droneModel) ??
          DJI_ENTERPRISE_DRONES[0];

        const mission = await db.createMission({
          slopeId: slope.id,
          missionCode,
          name: `${slope.slopeNo} 首次快速三维建模航线 (${CAPTURE_PATTERN_META[input.pattern].zh})`,
          templateType: "full_face",
          deliveryFormat: droneProfile.deliveryFormat,
          droneModel: plan.droneModel,
          payloadModel: plan.payloadModel,
          standoffDistM: plan.altAboveCrestM,
          flightSpeedMs: plan.flightSpeedMs,
          frontOverlapPct: plan.overlapFrontPct,
          sideOverlapPct: plan.overlapSidePct,
          gimbalPitchDeg: plan.gimbalPitchDeg,
          gsdCmPx: plan.estimatedGsdCm,
          estimatedDurationMin: plan.estimatedDurationMin,
          waypointCount: plan.waypoints.length,
          clearanceChecked: true,
          cadPermissionRef: "CAD-RAPID-3D-MAPPING",
          cadComplianceStatus: droneProfile.name.includes("350")
            ? "pending_ac002"
            : "cleared_vlos",
          waypointsJson: plan.waypoints,
          status: "simulated",
        });

        const job = await db.createModelingJob({
          slopeId: slope.id,
          missionId: mission?.id ?? null,
          jobCode,
          capturePattern: input.pattern,
          engine: "builtin_fast_sfm",
          status: "mission_planned",
          progressPct: 25,
          currentStage: `已规划 ${plan.waypoints.length} 航点建模航线（${plan.droneModel}）`,
          gsdCm: plan.estimatedGsdCm,
          photoCount: 0,
          logsJson: [
            {
              ts: new Date().toISOString().slice(11, 19),
              stage: "FLIGHT_PLANNED",
              detail: `无三维底模状态下，已基于 CEDD 台账几何参数自动生成 ${plan.waypoints.length} 航点倾斜摄影建模航线（预计采图 ${plan.estimatedPhotos} 张，GSD ${plan.estimatedGsdCm} cm/px，可导出 DJI WPML .kmz）`,
            },
          ],
        });

        await db.createAuditLog({
          entityType: "mission",
          entityId: mission?.id ?? slope.id,
          action: "RAPID_3D_MODELING_FLIGHT_PLANNED",
          actorName: "快速建模航线引擎",
          actorRole: "零底模倾斜摄影规划",
          modelVersion: "Recon3D-ObliquePlanner-v1",
          afterJson: {
            jobCode,
            missionCode,
            pattern: input.pattern,
            waypoints: plan.waypoints.length,
            estimatedPhotos: plan.estimatedPhotos,
            gsdCm: plan.estimatedGsdCm,
          },
          notes: `为 ${slope.slopeNo} 自动生成快速三维建模航线 ${missionCode}`,
        });

        return { job, mission, plan };
      }),

    reconstruct: viewerProcedure
      .input(
        z.object({
          jobId: z.number(),
          useSampleObliqueSet: z.boolean().default(false),
          uploadedPhotos: z
            .array(
              z.object({
                name: z.string().min(1).max(160),
                imageBase64: z.string().min(32),
              })
            )
            .max(12)
            .optional(),
        })
      )
      .mutation(async ({ input }) => {
        const job = await db.getModelingJobById(input.jobId);
        if (!job) throw new Error("Modeling job not found");
        const slope = await db.getSlopeById(job.slopeId);
        if (!slope) throw new Error("Slope not found");

        await db.updateModelingJob(job.id, {
          status: "processing",
          progressPct: 50,
          currentStage: "服务端正在执行 ORB+RANSAC 空三与实景网格烘焙",
        });

        const photosPayload: Array<{
          name: string;
          image_base64?: string;
          image_url?: string;
        }> = [];

        if (input.uploadedPhotos && input.uploadedPhotos.length > 0) {
          for (const p of input.uploadedPhotos) {
            photosPayload.push({ name: p.name, image_base64: p.imageBase64 });
          }
        } else {
          const localOrigin = (
            process.env.INTERNAL_WEB_URL || `http://127.0.0.1:${process.env.PORT || 3000}`
          ).replace(/\/$/, "");
          for (const sample of CURATED_SAMPLE_IMAGES.slice(0, 6)) {
            const resolvedUrl = sample.imageUrl.startsWith("/")
              ? `${localOrigin}${sample.imageUrl}`
              : sample.imageUrl;
            photosPayload.push({
              name: `slope_view_${sample.id}.jpg`,
              image_url: resolvedUrl,
            });
          }
        }

        try {
          const recon = await runServerSide3dReconstruction({
            jobCode: job.jobCode,
            slope,
            gsdCm: job.gsdCm,
            photos: photosPayload,
          });

          const tilesetUrl = `/api/modeling/tiles/${job.jobCode}/tileset.json`;
          const glbUrl = `/api/modeling/tiles/${job.jobCode}/model.glb`;
          const plyUrl = `/api/modeling/tiles/${job.jobCode}/cloud.ply`;

          const prevLogs = Array.isArray(job.logsJson) ? job.logsJson : [];
          const mergedLogs = [...prevLogs, ...recon.stage_logs];

          const updated = await db.updateModelingJob(job.id, {
            status: "completed",
            progressPct: 85,
            currentStage: `重建完成：${recon.mesh_triangles} 三角面片，待发布至斜坡`,
            photoCount: recon.photo_count,
            keypointsCount: recon.keypoints_count,
            matchedPairsCount: recon.matched_pairs_count,
            meshVertices: recon.mesh_vertices,
            meshTriangles: recon.mesh_triangles,
            processingSeconds: recon.processing_seconds,
            tilesetUrl,
            glbUrl,
            plyUrl,
            logsJson: mergedLogs,
          });

          await db.createAuditLog({
            entityType: "mission",
            entityId: job.missionId ?? slope.id,
            action: "RAPID_3D_RECONSTRUCT_COMPLETED",
            actorName: "服务端快速三维建模引擎",
            actorRole: "SfM + glTF 2.0 + OGC 3D Tiles 1.1",
            modelVersion: recon.engine,
            afterJson: {
              jobCode: job.jobCode,
              photos: recon.photo_count,
              keypoints: recon.keypoints_count,
              matches: recon.matched_pairs_count,
              triangles: recon.mesh_triangles,
              processingSeconds: recon.processing_seconds,
              tilesetUrl,
            },
            notes: `服务端完成 ${slope.slopeNo} 快速三维重建（${recon.mesh_triangles} 三角面片，${recon.processing_seconds}s）`,
          });

          return { job: updated, reconstruction: recon };
        } catch (err) {
          await db.updateModelingJob(job.id, { status: "failed" });
          throw err;
        }
      }),

    publishToSlope: viewerProcedure
      .input(
        z.object({
          jobId: z.number(),
          autoExtractVectors: z.boolean().default(true),
        })
      )
      .mutation(async ({ input }) => {
        const job = await db.getModelingJobById(input.jobId);
        if (!job) throw new Error("Modeling job not found");
        if (!job.tilesetUrl) {
          throw new Error("请先完成服务器端三维重建后再发布模型");
        }
        const slope = await db.getSlopeById(job.slopeId);
        if (!slope) throw new Error("Slope not found");

        const updatedSlope = await db.updateSlope(slope.id, {
          csdiModelAvailable: true,
          publishedTilesetUrl: job.tilesetUrl,
        });

        let extractedVectorCount = 0;
        if (input.autoExtractVectors) {
          const plyPath = path.resolve(
            process.env.PUBLISHED_MODELS_DIR ||
              path.join(process.cwd(), "cv-detector-service", "published_models"),
            job.jobCode,
            "cloud.ply"
          );
          if (fs.existsSync(plyPath)) {
            const plyBuf = fs.readFileSync(plyPath);
            const seg = analyzeSlopePointCloud(slope, `${job.jobCode}_cloud.ply`, plyBuf, [
              "crest_u_channel",
              "berm_u_channel",
              "stepped_channel",
              "toe_channel",
              "catchpit",
              "weephole_array",
            ]);
            const saved = await db.replaceSlope3dVectors(slope.id, seg.vectorsToSave);
            extractedVectorCount = saved.length;
          }
        }

        const prevLogs = Array.isArray(job.logsJson) ? job.logsJson : [];
        const publishedJob = await db.updateModelingJob(job.id, {
          status: "published",
          progressPct: 100,
          currentStage: "已发布 OGC 3D Tiles 1.1 并绑定至斜坡三维飞控中心",
          publishedToSlope: true,
          logsJson: [
            ...prevLogs,
            {
              ts: new Date().toISOString().slice(11, 19),
              stage: "PUBLISHED_3D_TILES",
              detail: `已发布 OGC 3D Tiles 1.1 服务至 ${job.tilesetUrl} 并绑定斜坡 ${slope.slopeNo}${extractedVectorCount > 0 ? `；自动从新建点云分割提取 ${extractedVectorCount} 组三维排水目标矢量` : ""}`,
            },
          ],
        });

        await db.createAuditLog({
          entityType: "mission",
          entityId: slope.id,
          action: "RAPID_3D_MODEL_PUBLISHED",
          actorName: "实景三维模型发布中心",
          actorRole: "OGC 3D Tiles 1.1 服务发布",
          modelVersion: job.engine,
          afterJson: {
            jobCode: job.jobCode,
            slopeNo: slope.slopeNo,
            tilesetUrl: job.tilesetUrl,
            extractedVectorCount,
          },
          notes: `已发布 ${slope.slopeNo} 快速三维模型并同步至 CesiumJS 三维飞控中心`,
        });

        return {
          job: publishedJob,
          slope: updatedSlope,
          extractedVectorCount,
        };
      }),
  }),

  // =====================================================================
  // 11. Persistent Async Background Job Queue Monitor (MySQL-backed Worker)
  // =====================================================================
  jobs: router({
    list: viewerProcedure
      .input(z.object({ limit: z.number().min(1).max(100).default(25) }).optional())
      .query(async ({ input }) => listAsyncJobs(input?.limit ?? 25)),
    get: viewerProcedure
      .input(z.object({ jobKey: z.string().min(3) }))
      .query(async ({ input }) => getAsyncJobByKey(input.jobKey)),
    retry: pilotProcedure
      .input(z.object({ jobKey: z.string().min(3) }))
      .mutation(async ({ input }) => {
        const ok = await retryAsyncJob(input.jobKey);
        return { ok };
      }),
    enqueueInspectionBatch: pilotProcedure
      .input(z.object({ inspectionId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const imgs = await db.listImagesByInspection(input.inspectionId);
        const pending = imgs.filter(im => im.analysisStatus !== "completed");
        const targets = pending.length > 0 ? pending : imgs.slice(0, 3);
        const queued: string[] = [];
        for (const im of targets) {
          const res = await enqueueAsyncJob({
            jobType: "ai_batch_analyze",
            payload: { imageId: im.id, inspectionId: im.inspectionId, slopeId: im.slopeId },
            actorName: ctx.user?.name || "巡检复核员",
            organizationId: ctx.user?.organizationId ?? 1,
            stageLabel: `Queued two-stage AI inspection for ${im.fileName}`,
          });
          queued.push(res.jobKey);
        }
        return { queuedCount: queued.length, jobKeys: queued };
      }),
  }),

  // =====================================================================
  // 12. Public Product Website — Hong Kong Pilot Booking Inquiries
  // =====================================================================
  inquiries: router({
    submit: publicProcedure
      .input(
        z.object({
          organizationName: z.string().trim().min(2).max(160),
          organizationType: z.enum([
            "property_management",
            "engineering_consultant",
            "rge_firm",
            "contractor",
            "government_ngo",
            "investor_partner",
            "other",
          ]),
          contactName: z.string().trim().min(2).max(80),
          contactTitle: z.string().trim().max(80).optional(),
          email: z.string().trim().email().max(200),
          phone: z.string().trim().min(6).max(48),
          district: z.string().trim().min(2).max(80),
          slopeCountRange: z.string().trim().min(1).max(48),
          preferredFormat: z
            .enum(["format1_cloud", "format2_edge", "format3_dock", "format4_mobile"])
            .default("format1_cloud"),
          hasExistingDrone: z.boolean().default(false),
          slopeRefs: z.string().trim().max(500).optional(),
          notes: z.string().trim().max(1500).optional(),
          locale: z.enum(["zh-HK", "en", "zh-CN"]).default("zh-HK"),
        })
      )
      .mutation(async ({ input }) => {
        const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, "");
        const rand = String(Math.floor(1000 + Math.random() * 9000));
        const inquiryCode = `PILOT-HK-${stamp}-${rand}`;
        const created = await db.createPilotInquiry({
          inquiryCode,
          organizationName: input.organizationName,
          organizationType: input.organizationType,
          contactName: input.contactName,
          contactTitle: input.contactTitle || null,
          email: input.email,
          phone: input.phone,
          district: input.district,
          slopeCountRange: input.slopeCountRange,
          preferredFormat: input.preferredFormat,
          hasExistingDrone: input.hasExistingDrone,
          slopeRefs: input.slopeRefs || null,
          notes: input.notes || null,
          locale: input.locale,
          status: "new",
        });
        if (created) {
          await db.createAuditLog({
            entityType: "inspection",
            entityId: created.id,
            action: "PILOT_INQUIRY_SUBMITTED",
            actorName: input.contactName,
            actorRole: input.organizationName,
            modelVersion: `website-${input.locale}`,
            afterJson: {
              inquiryCode,
              district: input.district,
              slopeCountRange: input.slopeCountRange,
              preferredFormat: input.preferredFormat,
            },
            notes: `官网收到香港试点预约 ${inquiryCode}（${input.organizationName} / ${input.contactName}）`,
          });
          void sendPilotInquiryEmailNotification({
            inquiryCode,
            organizationName: input.organizationName,
            organizationType: input.organizationType,
            contactName: input.contactName,
            contactTitle: input.contactTitle || null,
            email: input.email,
            phone: input.phone,
            district: input.district,
            slopeCountRange: input.slopeCountRange,
            preferredFormat: input.preferredFormat,
            hasExistingDrone: input.hasExistingDrone,
            slopeRefs: input.slopeRefs || null,
            notes: input.notes || null,
            locale: input.locale,
          });
        }
        return created;
      }),
    list: reviewerProcedure
      .input(z.object({ limit: z.number().min(1).max(50).default(20) }).optional())
      .query(async ({ input }) => db.listPilotInquiries(input?.limit ?? 20)),
  }),

  // =========================================================================
  // MLOps Model Registry, Multi-Engine Benchmark & Live Vision Sandbox
  // =========================================================================
  mlOps: router({
    overview: viewerProcedure.query(async () => {
      await syncModelRegistryFromArtifacts();
      const [models, cvHealth] = await Promise.all([
        db.listMlModelVersions(),
        getStage1Health(),
      ]);
      const manifest = readModelManifestFromDisk();
      const benchmark = readBenchmarkReportFromDisk();
      return {
        models,
        cvHealth,
        manifest,
        benchmark,
      };
    }),
    syncArtifacts: rgeProcedure.mutation(async () => {
      await syncModelRegistryFromArtifacts();
      const models = await db.listMlModelVersions();
      return { ok: true, count: models.length };
    }),
    promoteModel: rgeProcedure
      .input(z.object({ modelCode: z.string().min(2).max(96) }))
      .mutation(async ({ input, ctx }) => {
        const actor = ctx.user?.name || "RGE / MLOps Admin";
        return promoteModelVersion(input.modelCode, actor);
      }),
    liveSandboxDetect: viewerProcedure
      .input(
        z.object({
          imageBase64: z.string().optional(),
          imageUrl: z.string().optional(),
          confThreshold: z.number().min(0.05).max(0.95).default(0.22),
          engineOverride: z
            .enum([
              "hybrid_yolo11_yoloe",
              "yolo11_onnx_fp32",
              "yolo11_onnx_int8",
              "yolo11_ultralytics",
              "yoloe_11s_open_vocab",
            ])
            .optional(),
        })
      )
      .mutation(async ({ input }) => {
        const result = await runStage1Detect({
          imageBase64: input.imageBase64,
          imageUrl: input.imageUrl,
          confThreshold: input.confThreshold,
          maxDetections: 12,
          engineOverride: input.engineOverride,
        });
        if (!result) {
          throw new Error("Stage-1 CV 微服务当前未响应（请确认端口 8100 已启动）");
        }
        return result;
      }),
  }),

  // =========================================================================
  // Airborne / Field Edge Fleet & Offline Store-and-Forward Resync
  // =========================================================================
  edge: router({
    fleetOverview: viewerProcedure.query(async () => {
      await syncModelRegistryFromArtifacts();
      const [nodes, batches, models] = await Promise.all([
        db.listEdgeNodes(),
        db.listEdgeSyncBatches(40),
        db.listMlModelVersions(),
      ]);
      const activeModel = models.find(m => m.status === "active") ?? models[0] ?? null;
      return {
        nodes,
        batches,
        activeModel,
        edgeApiEndpoint: "/api/edge/sync/batch",
      };
    }),
    dispatchOtaTarget: rgeProcedure
      .input(
        z.object({
          deviceUid: z.string().min(2).max(64),
          targetModelCode: z.string().min(2).max(96),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const model = await db.getMlModelVersionByCode(input.targetModelCode);
        if (!model) throw new Error(`Target model not found: ${input.targetModelCode}`);
        const node = await db.setEdgeNodeTargetModel(input.deviceUid, input.targetModelCode);
        await db.createAuditLog({
          entityType: "mission",
          entityId: node?.id ?? 1,
          action: "EDGE_OTA_TARGET_DISPATCHED",
          actorName: ctx.user?.name || "RGE Admin",
          actorRole: "Edge Fleet Governance",
          modelVersion: input.targetModelCode,
          afterJson: { deviceUid: input.deviceUid, targetModelCode: input.targetModelCode, sha256: model.sha256 },
          notes: `向边缘节点 ${input.deviceUid} 下发 OTA 模型目标：${input.targetModelCode}`,
        });
        return node;
      }),
    sentinelAlerts: viewerProcedure
      .input(z.object({ limit: z.number().min(1).max(40).default(15) }).optional())
      .query(({ input }) => listRecentSentinelAlerts(input?.limit ?? 15)),
    simulateSentinelTrigger: pilotProcedure
      .input(
        z
          .object({
            nodeUid: z.string().default("SENTINEL-HK-11SW-01"),
            slopeNo: z.string().default("11SW-A/C142"),
            drainagePoint: z.string().default("Crest U-Channel Turn (CEDD C2409K)"),
            waterLevelMm: z.number().min(0).max(500).default(168),
            siltDepthMm: z.number().min(0).max(300).default(102),
            rainfallMmHr: z.number().min(0).max(200).default(58),
            batteryMv: z.number().min(2000).max(4200).default(3520),
            rssiDbm: z.number().min(-130).max(-30).default(-91),
          })
          .optional()
      )
      .mutation(async ({ input }) => {
        return handleSentinelTelemetry({
          nodeUid: input?.nodeUid ?? "SENTINEL-HK-11SW-01",
          slopeNo: input?.slopeNo ?? "11SW-A/C142",
          drainagePoint: input?.drainagePoint ?? "Crest U-Channel Turn (CEDD C2409K)",
          waterLevelMm: input?.waterLevelMm ?? 168,
          siltDepthMm: input?.siltDepthMm ?? 102,
          rainfallMmHr: input?.rainfallMmHr ?? 58,
          batteryMv: input?.batteryMv ?? 3520,
          rssiDbm: input?.rssiDbm ?? -91,
        });
      }),
    triggerBenchResync: pilotProcedure
      .input(
        z.object({
          deviceUid: z.string().default("EDGE-JETSON-HKSTP-01"),
          slopeNo: z.string().default("11SW-A/C142"),
        })
      )
      .mutation(async ({ input }) => {
        const now = new Date();
        const stamp = now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
        const batchUuid = `EDGEBATCH-BENCH-${stamp}`;
        return handleEdgeSyncBatch({
          batchUuid,
          deviceUid: input.deviceUid,
          slopeNo: input.slopeNo,
          missionCode: `MSN-EDGE-${stamp.slice(0, 8)}`,
          capturedOfflineAt: now.toISOString(),
          payloadSha256: "bench-verified-sha256-" + stamp.padEnd(42, "0"),
          frames: [
            {
              frameUid: `FRM-${stamp}-01`,
              fileName: `DJI_M3E_EDGE_${stamp}_01.jpg`,
              capturedAt: now.toISOString(),
              latitude: 22.2782,
              longitude: 114.1588,
              altitudeM: 66.4,
              gimbalPitchDeg: -65,
              slopeZone: "berm_channel",
              qualityFlag: "pass",
              blurScore: 91.4,
              exposureStatus: "ok",
              pdpoRedacted: true,
              pdpoRedactedCount: 1,
              modelCode: "recon_drainage_yolo11n_v1_onnx_fp32",
              inferenceMs: 28.4,
              detections: [
                {
                  category: "channel_cracking",
                  confidence: 0.78,
                  bbox: { x: 210, y: 310, w: 320, h: 190 },
                  drainage_element: "u_channel",
                },
              ],
            },
            {
              frameUid: `FRM-${stamp}-02`,
              fileName: `DJI_M3E_EDGE_${stamp}_02.jpg`,
              capturedAt: now.toISOString(),
              latitude: 22.2784,
              longitude: 114.1591,
              altitudeM: 69.1,
              gimbalPitchDeg: -68,
              slopeZone: "catchpit",
              qualityFlag: "pass",
              blurScore: 89.2,
              exposureStatus: "ok",
              pdpoRedacted: true,
              pdpoRedactedCount: 0,
              modelCode: "recon_drainage_yolo11n_v1_onnx_fp32",
              inferenceMs: 26.9,
              detections: [
                {
                  category: "debris_accumulation",
                  confidence: 0.71,
                  bbox: { x: 420, y: 260, w: 280, h: 240 },
                  drainage_element: "catchpit",
                },
              ],
            },
          ],
        });
      }),
  }),
});

async function persistImageAnalysisResult(
  imageId: number,
  inspectionId: number,
  slopeId: number,
  analysis: Awaited<ReturnType<typeof runTwoStageVisualAnalysis>>
) {
  await db.updateInspectionImage(imageId, {
    qualityFlag: analysis.qualityFlag,
    blurScore: analysis.blurScore,
    exposureStatus: analysis.exposureStatus,
    analysisStatus: "completed",
    modelVersion: analysis.modelVersion,
    vlmSummary: analysis.vlmSummary,
    vlmLimitations: analysis.vlmLimitations,
  });

  const created = [];
  for (let i = 0; i < analysis.findings.length; i++) {
    const f = analysis.findings[i];
    const code = `FND-${slopeId}-${imageId}-${String(i + 1).padStart(2, "0")}`;
    const row = await db.createFinding({
      inspectionId,
      imageId,
      slopeId,
      findingCode: code,
      aiCategory: f.aiCategory,
      confidence: f.confidence,
      bboxJson: f.bbox,
      slope3dPosJson: f.slope3dPos,
      drainageElement: f.drainageElement,
      vlmEvidenceDesc: f.vlmEvidenceDesc,
      vlmNotObservableNote: f.vlmNotObservableNote,
      reviewCue: f.reviewCue,
      reviewStatus: f.aiCategory === "not_observable" ? "not_observable" : "pending",
      reviewedCategory: f.aiCategory === "not_observable" ? "not_observable" : null,
      escalationRequired: f.escalationRequired,
      followupStatus: "open",
      modelVersion: analysis.modelVersion,
    });
    if (row) created.push(row);
  }
  await db.createAuditLog({
    entityType: "inspection",
    entityId: inspectionId,
    action: "AI_TWO_STAGE_ANALYSIS_RUN",
    actorName: "Recon AI 视觉引擎",
    actorRole: "自动化视觉筛查",
    modelVersion: analysis.modelVersion,
    afterJson: {
      imageId,
      usedLiveVlm: analysis.usedLiveVlm,
      findingsCount: created.length,
      categories: created.map(c => c.aiCategory),
    },
    notes: `完成影像 #${imageId} 两阶段视觉分析（共 ${created.length} 项输出）`,
  });
  return created;
}

async function refreshInspectionQualitySummary(inspectionId: number) {
  const [images, inspFindings] = await Promise.all([
    db.listImagesByInspection(inspectionId),
    db.listFindings({ inspectionId }),
  ]);
  const blurFlagged = images.filter(i => i.qualityFlag === "warn_blur").length;
  const exposureFlagged = images.filter(i => i.qualityFlag === "warn_exposure").length;
  const privacyMasked = images.filter(i => i.privacyMasked).length;
  const occluded = images.filter(i => i.qualityFlag === "warn_occlusion");
  const hasEscalation = inspFindings.some(f => f.escalationRequired);
  const hasPending = inspFindings.some(f => f.reviewStatus === "pending");

  await db.updateInspection(inspectionId, {
    qualitySummary: {
      totalImages: images.length,
      blurFlagged,
      exposureFlagged,
      privacyMasked,
      coverageGaps: occluded.map(o => `${o.fileName} 存在遮挡或盲区（Not Observable）`),
    },
    escalationFlag: hasEscalation,
    status: images.length === 0 ? "uploading" : hasPending ? "in_review" : "draft_ready",
  });
}

export type AppRouter = typeof appRouter;
