import type { Slope, WaypointItem } from "../../drizzle/schema";
import { DJI_ENTERPRISE_DRONES } from "../../shared/reconai";
import { getSlopeGeometrySpec } from "./slope3dVector";
import { CV_DETECTOR_URL } from "./cvStage1Client";

export interface EnuWaypoint3D {
  index: number;
  vectorCode: string;
  featureClass: string;
  camX: number;
  camY: number;
  camZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  standoffActualM: number;
  gsdCmPx: number;
  clearanceSafe: boolean;
  wgs: WaypointItem;
}

export type CapturePattern =
  | "oblique_5dir_grid"
  | "facade_oblique_strip"
  | "rapid_perimeter_orbit";

export const CAPTURE_PATTERN_META: Record<
  CapturePattern,
  {
    zh: string;
    en: string;
    description: string;
    recommendedFor: string;
    defaultOverlapFront: number;
    defaultOverlapSide: number;
    defaultAltAboveCrestM: number;
  }
> = {
  oblique_5dir_grid: {
    zh: "五向井字倾斜摄影（Smart Oblique）",
    en: "5-Direction Cross-Grid Oblique",
    description:
      "1 组正射（-90°）+ 4 组倾斜（-55° 多向交叉扫拍），完整覆盖坡顶、马道与陡坡立面，重建无拉花高精实景网格。",
    recommendedFor: "首次进场常规高精度建模（M4E / M3E / M350+P1 首选）",
    defaultOverlapFront: 80,
    defaultOverlapSide: 70,
    defaultAltAboveCrestM: 28,
  },
  facade_oblique_strip: {
    zh: "仿坡面分层贴近摄影（高陡削土坡/挡土墙）",
    en: "Slope-Facade Layered Oblique Strip",
    description:
      "按斜坡实测坡角与坡高自动分层，沿法向外扩安全距等距扫拍，云台垂直于坡面，专治 55° 以上陡坡立面遮挡。",
    recommendedFor: "高陡削土坡、石砌挡土墙与密林边缘水渠精细建模",
    defaultOverlapFront: 82,
    defaultOverlapSide: 72,
    defaultAltAboveCrestM: 18,
  },
  rapid_perimeter_orbit: {
    zh: "应急环绕 + 坡顶双圈极速建模",
    en: "Rapid Perimeter & Crest Orbit",
    description:
      "高低双圈环绕 + 坡顶俯拍，单架次 6 分钟内完成采图，专为暴雨/台风后应急快速三维重建设计。",
    recommendedFor: "黑雨/山泥倾泻预警后的应急快速出图（< 8 分钟）",
    defaultOverlapFront: 78,
    defaultOverlapSide: 68,
    defaultAltAboveCrestM: 22,
  },
};

function enuToWgs(
  originLat: number,
  originLng: number,
  baseAltM: number,
  xEast: number,
  yUp: number,
  zSouth: number
) {
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((originLat * Math.PI) / 180);
  return {
    lng: Number((originLng + xEast / mPerDegLng).toFixed(7)),
    lat: Number((originLat - zSouth / mPerDegLat).toFixed(7)),
    altM: Number((baseAltM + yUp).toFixed(2)),
  };
}

export interface ModelingFlightPlanResult {
  pattern: CapturePattern;
  droneModel: string;
  payloadModel: string;
  flightSpeedMs: number;
  gimbalPitchDeg: number;
  overlapFrontPct: number;
  overlapSidePct: number;
  altAboveCrestM: number;
  estimatedGsdCm: number;
  estimatedPhotos: number;
  estimatedDurationMin: number;
  totalPathLengthM: number;
  waypoints: WaypointItem[];
  waypoints3d: EnuWaypoint3D[];
}

/**
 * Automatically generates a 3D photogrammetry modeling flight plan directly from
 * basic Hong Kong CEDD slope register metadata — requiring NO pre-existing 3D model!
 */
export function generateRapidModelingFlightPlan(params: {
  slope: Slope;
  pattern: CapturePattern;
  droneModel: string;
  overlapFrontPct?: number;
  overlapSidePct?: number;
  altAboveCrestM?: number;
  flightSpeedMs?: number;
}): ModelingFlightPlanResult {
  const { slope, pattern, droneModel } = params;
  const meta = CAPTURE_PATTERN_META[pattern];
  const drone =
    DJI_ENTERPRISE_DRONES.find(d => d.name === droneModel || d.id === droneModel) ??
    DJI_ENTERPRISE_DRONES[0];
  const primaryPayload =
    drone.payloads.find(p => p.id === "p1") ?? drone.payloads[0];

  const overlapFront = Math.max(65, Math.min(90, params.overlapFrontPct ?? meta.defaultOverlapFront));
  const overlapSide = Math.max(60, Math.min(85, params.overlapSidePct ?? meta.defaultOverlapSide));
  const altAboveCrest = Math.max(12, Math.min(75, params.altAboveCrestM ?? meta.defaultAltAboveCrestM));
  const flightSpeedMs = Math.max(2.0, Math.min(8.0, params.flightSpeedMs ?? 4.5));

  const spec = getSlopeGeometrySpec(slope);
  const { spanM, heightM, runM, baseAltM } = spec;
  const halfSpan = spanM / 2 + 8; // +8m margin on both sides for complete boundary reconstruction

  const gsdCm = Number(
    (altAboveCrest * 0.042 * (drone.name.includes("4E") || primaryPayload?.id === "p1" ? 0.88 : 1.0)).toFixed(2)
  );
  const waypoints: WaypointItem[] = [];
  const waypoints3d: EnuWaypoint3D[] = [];

  let wpIndex = 0;
  const addWp = (
    camX: number,
    camY: number,
    camZ: number,
    tgtX: number,
    tgtY: number,
    tgtZ: number,
    pitchDeg: number,
    yawDeg: number,
    tag: string
  ) => {
    const wgs = enuToWgs(slope.latitude, slope.longitude, baseAltM, camX, camY, camZ);
    const wp: WaypointItem = {
      index: wpIndex++,
      lng: wgs.lng,
      lat: wgs.lat,
      altM: wgs.altM,
      gimbalPitch: Math.round(pitchDeg),
      gimbalYaw: Math.round(((yawDeg % 360) + 360) % 360),
      action: "takePhoto",
      targetFeature: tag,
    };
    waypoints.push(wp);
    waypoints3d.push({
      index: wp.index,
      vectorCode: tag,
      featureClass: "crest_u_channel",
      camX: Number(camX.toFixed(2)),
      camY: Number(camY.toFixed(2)),
      camZ: Number(camZ.toFixed(2)),
      targetX: Number(tgtX.toFixed(2)),
      targetY: Number(tgtY.toFixed(2)),
      targetZ: Number(tgtZ.toFixed(2)),
      standoffActualM: Number(
        Math.hypot(camX - tgtX, camY - tgtY, camZ - tgtZ).toFixed(1)
      ),
      gsdCmPx: gsdCm,
      clearanceSafe: camY >= 6,
      wgs: wp,
    });
  };

  if (pattern === "oblique_5dir_grid") {
    const flyY = heightM + altAboveCrest;
    const zMin = -runM - 10;
    const zMax = 12;
    const nStrips = 4;
    const nAlong = 5;

    // Pass 1: Nadir (-90 deg) cross strips along East-West
    for (let r = 0; r < nStrips; r++) {
      const z = zMax + ((zMin - zMax) * r) / (nStrips - 1);
      const rev = r % 2 === 1;
      for (let c = 0; c < nAlong; c++) {
        const u = rev ? 1 - c / (nAlong - 1) : c / (nAlong - 1);
        const x = -halfSpan + u * (halfSpan * 2);
        addWp(x, flyY, z, x, heightM * 0.45, z, -90, rev ? 270 : 90, `NADIR-S${r + 1}`);
      }
    }

    // Pass 2: Oblique (-55 deg) facing slope face (North) & opposing angles along North-South grid
    const obliqueCols = 3;
    for (let c = 0; c < obliqueCols; c++) {
      const x = -halfSpan * 0.75 + (c * halfSpan * 1.5) / (obliqueCols - 1);
      const rev = c % 2 === 1;
      for (let r = 0; r < 4; r++) {
        const v = rev ? 1 - r / 3 : r / 3;
        const z = zMax + (zMin - zMax) * v;
        const tgtZ = z - 12;
        addWp(x, flyY - 4, z, x, heightM * 0.4, tgtZ, -55, 0, `OBLIQUE-N${c + 1}`);
      }
    }
  } else if (pattern === "facade_oblique_strip") {
    const standoff = Math.max(12, Math.min(28, altAboveCrest));
    const layers = 4;
    const cols = 6;
    const pitch = -Math.max(20, Math.min(60, 90 - Math.min(75, slope.slopeAngleDeg || 45)));

    for (let ly = 0; ly < layers; ly++) {
      const frac = ly / (layers - 1);
      const tgtY = 2 + frac * (heightM - 2);
      const tgtZ = -frac * runM;
      const camY = tgtY + standoff * 0.38;
      const camZ = tgtZ + standoff * 0.92;
      const rev = ly % 2 === 1;
      for (let c = 0; c < cols; c++) {
        const u = rev ? 1 - c / (cols - 1) : c / (cols - 1);
        const x = -halfSpan * 0.9 + u * (halfSpan * 1.8);
        addWp(x, camY, camZ, x, tgtY, tgtZ, pitch, 0, `FACADE-L${ly + 1}`);
      }
    }
  } else {
    // rapid_perimeter_orbit: 2 concentric oblique rings around the slope center
    const cx = 0;
    const cz = -runM * 0.45;
    const rx = halfSpan * 0.92;
    const rz = runM * 0.72 + 12;
    const rings = [
      { alt: heightM + altAboveCrest, pts: 12, pitch: -52, tag: "ORBIT-HI" },
      { alt: heightM * 0.65 + altAboveCrest * 0.55, pts: 12, pitch: -35, tag: "ORBIT-LO" },
    ];
    for (const ring of rings) {
      for (let k = 0; k < ring.pts; k++) {
        const theta = (k / ring.pts) * Math.PI * 2;
        const camX = cx + Math.cos(theta) * rx;
        const camZ = cz + Math.sin(theta) * rz;
        const yawDeg = (Math.atan2(cx - camX, -(cz - camZ)) * 180) / Math.PI;
        addWp(camX, ring.alt, camZ, cx, heightM * 0.45, cz, ring.pitch, yawDeg, ring.tag);
      }
    }
  }

  let totalPathM = 0;
  for (let i = 1; i < waypoints3d.length; i++) {
    const a = waypoints3d[i - 1];
    const b = waypoints3d[i];
    totalPathM += Math.hypot(b.camX - a.camX, b.camY - a.camY, b.camZ - a.camZ);
  }

  // Realistic shutter count considering timed interval shooting at 80% overlap
  const photoSpacingM = Math.max(3.5, (altAboveCrest * 0.55) * (1 - overlapFront / 100));
  const estimatedPhotos = Math.max(waypoints.length * 2, Math.round(totalPathM / photoSpacingM));
  const estimatedDurationMin = Number(
    Math.max(4.5, totalPathM / (flightSpeedMs * 60) + waypoints.length * 0.05 + 2.0).toFixed(1)
  );

  return {
    pattern,
    droneModel: drone.name,
    payloadModel: primaryPayload?.name ?? "Wide Mapping Camera",
    flightSpeedMs,
    gimbalPitchDeg: pattern === "oblique_5dir_grid" ? -55 : pattern === "facade_oblique_strip" ? -38 : -45,
    overlapFrontPct: overlapFront,
    overlapSidePct: overlapSide,
    altAboveCrestM: altAboveCrest,
    estimatedGsdCm: gsdCm,
    estimatedPhotos,
    estimatedDurationMin,
    totalPathLengthM: Math.round(totalPathM),
    waypoints,
    waypoints3d,
  };
}

export interface ServerReconstructionResult {
  job_code: string;
  status: string;
  engine: string;
  photo_count: number;
  keypoints_count: number;
  matched_pairs_count: number;
  inlier_ratio: number;
  mesh_vertices: number;
  mesh_triangles: number;
  ply_points: number;
  processing_seconds: number;
  output_dir: string;
  glb_bytes: number;
  ply_bytes: number;
  stage_logs: Array<{ ts: string; stage: string; detail: string }>;
}

export async function runServerSide3dReconstruction(params: {
  jobCode: string;
  slope: Slope;
  gsdCm: number;
  photos: Array<{ name: string; image_base64?: string; image_url?: string }>;
}): Promise<ServerReconstructionResult> {
  const spec = getSlopeGeometrySpec(params.slope);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const resp = await fetch(`${CV_DETECTOR_URL}/photogrammetry/reconstruct`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        job_code: params.jobCode,
        slope_no: params.slope.slopeNo,
        latitude: params.slope.latitude,
        longitude: params.slope.longitude,
        base_alt_m: spec.baseAltM,
        span_m: spec.spanM,
        height_m: spec.heightM,
        run_m: spec.runM,
        gsd_cm: params.gsdCm,
        photos: params.photos,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Photogrammetry engine HTTP ${resp.status}: ${txt.slice(0, 200)}`);
    }
    return (await resp.json()) as ServerReconstructionResult;
  } finally {
    clearTimeout(timer);
  }
}
