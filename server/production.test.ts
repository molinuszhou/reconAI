import { describe, expect, it } from "vitest";
import {
  computeSignoffHash,
  extractSessionTokenFromRequest,
  hashPassword,
  hasRolePermission,
  verifyPassword,
} from "./services/authRbac";
import { extractDjiExifMetadata } from "./services/exifExtractor";
import { validateHkAirspaceAndCollision } from "./services/hkAirspaceCad";
import { generateAppendixBPdfBuffer } from "./services/appendixBPdf";
import { djiMqttBridge } from "./services/djiMqttBridge";
import {
  EDGE_API_KEY,
  evaluateSentinelTelemetry,
  verifyEdgeApiKey,
} from "./services/edgeSyncService";
import { appRouter } from "./routers";
import type { Request } from "express";
import type { Finding, Inspection, InspectionImage, Slope } from "../drizzle/schema";

describe("Recon AI Production-Grade Upgrades (P0/P1/P2)", () => {
  it("1. Multi-Tenant RBAC: scrypt password hashing, verification & 5-role permission matrix", () => {
    const hash = hashPassword("ReconAI@2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("ReconAI@2026", hash)).toBe(true);
    expect(verifyPassword("WrongPass!", hash)).toBe(false);

    // Role permission boundary checks
    expect(hasRolePermission("rge", "canSignOffRge")).toBe(true);
    expect(hasRolePermission("inspector", "canReviewFindings")).toBe(true);
    expect(hasRolePermission("inspector", "canSignOffRge")).toBe(false);
    expect(hasRolePermission("pilot", "canFlyAndUpload")).toBe(true);
    expect(hasRolePermission("pilot", "canReviewFindings")).toBe(false);
    expect(hasRolePermission("viewer", "canFlyAndUpload")).toBe(false);
    expect(hasRolePermission("viewer", "canView")).toBe(true);

    // Deterministic tamper-evident SHA-256 sign-off digest
    const digestA = computeSignoffHash({
      entityType: "appendix_b_pdf",
      entityId: 1,
      actorName: "林国栋 (RGE)",
      actorRole: "RGE",
      licenseNo: "RGE-HK-2041",
      decisionSummary: "confirmed=3",
      timestampIso: "2026-12-09T00:00:00.000Z",
    });
    const digestB = computeSignoffHash({
      entityType: "appendix_b_pdf",
      entityId: 1,
      actorName: "林国栋 (RGE)",
      actorRole: "RGE",
      licenseNo: "RGE-HK-2041",
      decisionSummary: "confirmed=3",
      timestampIso: "2026-12-09T00:00:00.000Z",
    });
    expect(digestA).toHaveLength(64);
    expect(digestA).toBe(digestB);
  });

  it("2. Real Binary DJI XMP/EXIF telemetry parser extracts GPS, RTK Flag 50, altitude & gimbal pitch", () => {
    const mockDjiJpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
      Buffer.from(
        `<x:xmpmeta xmlns:x="adobe:ns:meta/">
          <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
            <rdf:Description
              tiff:Model="DJI Matrice 4E"
              xmp:CreateDate="2026-12-09T09:15:22+08:00"
              drone-dji:GpsLatitude="+22.317624"
              drone-dji:GpsLongitude="+114.259811"
              drone-dji:AbsoluteAltitude="+86.4"
              drone-dji:RelativeAltitude="+24.5"
              drone-dji:GimbalPitchDegree="-62.4"
              drone-dji:GimbalYawDegree="+135.2"
              drone-dji:RtkFlag="50" />
          </rdf:RDF>
        </x:xmpmeta>`,
        "latin1"
      ),
    ]);

    const parsed = extractDjiExifMetadata(mockDjiJpeg);
    expect(parsed.hasDjiXmp).toBe(true);
    expect(parsed.cameraModel).toBe("DJI Matrice 4E");
    expect(parsed.rtkFlag).toBe("RTK_FIX (50)");
    expect(parsed.latitude).toBeCloseTo(22.317624, 5);
    expect(parsed.longitude).toBeCloseTo(114.259811, 5);
    expect(parsed.relativeAltitudeM).toBeCloseTo(24.5, 1);
    expect(parsed.gimbalPitchDeg).toBe(-62);
  });

  it("3. Hong Kong CAD SUA Restricted Flying Zone (RFZ) & 3D Obstacle Clearance Validator", () => {
    // Inside Victoria Harbour / Tamar RFZ
    const rfzCheck = validateHkAirspaceAndCollision({
      slopeLat: 22.2792,
      slopeLng: 114.1618,
      slopeHeightM: 25,
      standoffDistM: 3.5,
      waypoints: [{ index: 1, lat: 22.2792, lng: 114.1618, altM: 96 }],
    });
    expect(rfzCheck.airspaceStatus).toBe("restricted_rfz_overlap");
    expect(rfzCheck.cadComplianceTier).toBe("restricted_rfz");
    expect(rfzCheck.overlappingZones.length).toBeGreaterThan(0);
    expect(rfzCheck.exceeds90mCap).toBe(true);
    expect(rfzCheck.collisionRiskCount).toBeGreaterThanOrEqual(2);

    // Remote Tai Po / Sai Kung slope cleared for A1/A2
    const clearedCheck = validateHkAirspaceAndCollision({
      slopeLat: 22.391,
      slopeLng: 114.274,
      slopeHeightM: 18,
      standoffDistM: 12,
      waypoints: [{ index: 1, lat: 22.391, lng: 114.274, altM: 26 }],
    });
    expect(clearedCheck.airspaceStatus).toBe("cleared_a1_a2");
    expect(clearedCheck.cadComplianceTier).toBe("standard_a1_a2");
    expect(clearedCheck.collisionRiskCount).toBe(0);
  });

  it("4. DJI Cloud API v2 MQTT Bridge exposes clean standby status and protocol envelope", async () => {
    const status = djiMqttBridge.getStatus();
    expect(["standby_no_broker", "connected", "connecting", "error"]).toContain(status.status);

    const res = await djiMqttBridge.publishCloudApiCommand(
      "1581F6Q8D24A80000123",
      "flighttask_prepare",
      { mission_id: 101 }
    );
    expect(res.topic).toBe("thing/product/1581F6Q8D24A80000123/services");
    expect(res.envelope.method).toBe("flighttask_prepare");
  });

  it("5. Server-Side Typst PDF Compiler generates valid Geoguide 5 Appendix B PDF with SHA-256 seal", async () => {
    const mockSlope = {
      id: 1,
      organizationId: 1,
      slopeNo: "11SW-D/C241",
      name: "薄扶林道南侧护坡",
      district: "南区 (Southern)",
      consequenceCategory: "cat1",
    } as unknown as Slope;

    const mockInspection = {
      id: 1,
      slopeId: 1,
      batchCode: "INS-20261209-C241-001",
      inspectionDate: "2026-12-09",
      weatherCondition: "晴朗 · 东北风 2 级",
      droneUsed: "DJI Matrice 4E",
      pilotName: "林伟杰 (CAD Pilot)",
    } as unknown as Inspection;

    const mockImages = [
      { id: 1, pdpoRedactedCount: 1 } as unknown as InspectionImage,
    ];

    const mockFindings = [
      {
        id: 1,
        findingCode: "FND-2026-001",
        drainageElement: "u_channel",
        aiCategory: "siltation",
        reviewedCategory: "siltation",
        confidence: 0.91,
        reviewStatus: "confirmed",
        escalationRequired: false,
        vlmEvidenceDesc: "坡脚 U 型渠底部见明显灰褐色泥沙淤积，约占渠底可见宽度 40%。",
      } as unknown as Finding,
    ];

    const { pdfBuffer, signoffHash, reportCode } = await generateAppendixBPdfBuffer({
      slope: mockSlope,
      inspection: mockInspection,
      images: mockImages,
      findings: mockFindings,
      preparedBy: "林国栋 (RGE)",
      reviewerRole: "香港注册岩土工程师 (RGE)",
      rgeLicenseNo: "RGE-HK-2041",
    });

    expect(reportCode).toContain("RPT-G5B-");
    expect(signoffHash).toHaveLength(64);
    expect(pdfBuffer.byteLength).toBeGreaterThan(5000);
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("6. Edge Runtime API Key Verification rejects missing or invalid credentials", () => {
    expect(verifyEdgeApiKey(EDGE_API_KEY)).toBe(true);
    expect(verifyEdgeApiKey([EDGE_API_KEY])).toBe(true);
    expect(verifyEdgeApiKey("invalid-edge-key")).toBe(false);
    expect(verifyEdgeApiKey(undefined)).toBe(false);
    expect(verifyEdgeApiKey("")).toBe(false);
  });

  it("7. Strict auth mode (REQUIRE_AUTH=true) blocks anonymous reads, inquiries.list, and switchRole; extracts Bearer JWT", async () => {
    const bearerReq = {
      headers: { authorization: "Bearer test-jwt-token-123" },
    } as unknown as Request;
    expect(extractSessionTokenFromRequest(bearerReq)).toBe("test-jwt-token-123");

    const cookieReq = {
      headers: { cookie: "foo=bar; reconai_local_session=cookie-jwt-456" },
    } as unknown as Request;
    expect(extractSessionTokenFromRequest(cookieReq)).toBe("cookie-jwt-456");

    const prev = process.env.REQUIRE_AUTH;
    process.env.REQUIRE_AUTH = "true";
    try {
      const caller = appRouter.createCaller({
        req: { headers: {} } as Request,
        res: {} as never,
        user: null,
      });
      await expect(caller.dashboard.summary()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(caller.inquiries.list({ limit: 5 })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      await expect(caller.auth.switchRole({ role: "rge" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    } finally {
      if (prev === undefined) delete process.env.REQUIRE_AUTH;
      else process.env.REQUIRE_AUTH = prev;
    }
  });

  it("8. Recon Sentinel-D evaluator handles normal monitoring, rain-correlated false-alarm suppression, and blockage dispatch", () => {
    const normal = evaluateSentinelTelemetry({
      nodeUid: "SENTINEL-01",
      slopeNo: "11SW-A/C142",
      drainagePoint: "Crest U-Channel",
      waterLevelMm: 20,
      siltDepthMm: 15,
      batteryMv: 3580,
      rainfallMmHr: 2,
      rssiDbm: -86,
    });
    expect(normal.severity).toBe("normal");
    expect(normal.falseAlarmSuppressed).toBe(false);
    expect(normal.recommendedAction).toBe("keep_monitoring");

    const rainWatch = evaluateSentinelTelemetry({
      nodeUid: "SENTINEL-02",
      slopeNo: "11SE-D/FR18",
      drainagePoint: "Catchpit Grate",
      waterLevelMm: 88,
      siltDepthMm: 30,
      batteryMv: 3540,
      rainfallMmHr: 45,
      rssiDbm: -92,
    });
    expect(rainWatch.severity).toBe("watch");
    expect(rainWatch.falseAlarmSuppressed).toBe(true);
    expect(rainWatch.recommendedAction).toBe("rain_correlated_watch");

    const critical = evaluateSentinelTelemetry({
      nodeUid: "SENTINEL-03",
      slopeNo: "11SW-D/C241",
      drainagePoint: "Berm Channel",
      waterLevelMm: 168,
      siltDepthMm: 102,
      batteryMv: 3520,
      rainfallMmHr: 58,
      rssiDbm: -91,
    });
    expect(critical.severity).toBe("critical_blockage");
    expect(critical.falseAlarmSuppressed).toBe(false);
    expect(critical.recommendedAction).toBe("dispatch_drone_verification");
  });
});
