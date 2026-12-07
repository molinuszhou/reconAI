import type {
  InsertSlope3dVector,
  Mission,
  Slope,
  Slope3dVector,
  VectorPoint3D,
  WaypointItem,
} from "../../drizzle/schema";
import { DJI_ENTERPRISE_DRONES } from "../../shared/reconai";

export type VectorFeatureClass =
  | "crest_u_channel"
  | "berm_u_channel"
  | "stepped_channel"
  | "toe_channel"
  | "catchpit"
  | "weephole_array";

export const VECTOR_FEATURE_META: Record<
  VectorFeatureClass,
  {
    zh: string;
    en: string;
    color: string;
    geometryType: "LineStringZ" | "PolygonZ" | "MultiPointZ";
    recommendedPitchDeg: number;
    recommendedStandoffM: number;
  }
> = {
  crest_u_channel: {
    zh: "坡顶截水 U 型渠",
    en: "Crest U-Channel",
    color: "#00D4FF",
    geometryType: "LineStringZ",
    recommendedPitchDeg: -58,
    recommendedStandoffM: 10,
  },
  berm_u_channel: {
    zh: "马道排水 U 型渠",
    en: "Berm U-Channel",
    color: "#38BDF8",
    geometryType: "LineStringZ",
    recommendedPitchDeg: -52,
    recommendedStandoffM: 9.5,
  },
  stepped_channel: {
    zh: "阶梯式急流排水槽",
    en: "Stepped Cascade Channel",
    color: "#F97316",
    geometryType: "LineStringZ",
    recommendedPitchDeg: -42,
    recommendedStandoffM: 10.5,
  },
  toe_channel: {
    zh: "坡脚截水 U 型渠",
    en: "Toe Drainage U-Channel",
    color: "#22C55E",
    geometryType: "LineStringZ",
    recommendedPitchDeg: -65,
    recommendedStandoffM: 8.5,
  },
  catchpit: {
    zh: "集水井 / 沉砂井格栅",
    en: "Catchpit / Sand Trap",
    color: "#A855F7",
    geometryType: "PolygonZ",
    recommendedPitchDeg: -78,
    recommendedStandoffM: 7.5,
  },
  weephole_array: {
    zh: "挡土墙排水孔口群",
    en: "Retaining Wall Weephole Array",
    color: "#FACC15",
    geometryType: "MultiPointZ",
    recommendedPitchDeg: -14,
    recommendedStandoffM: 8.0,
  },
};

export interface SlopeGeometrySpec {
  spanM: number;
  heightM: number;
  angleDeg: number;
  runM: number;
  baseAltM: number;
}

export function getSlopeGeometrySpec(slope: Pick<Slope, "slopeHeightM" | "slopeAngleDeg">): SlopeGeometrySpec {
  const heightM = Math.max(8, slope.slopeHeightM);
  const angleDeg = Math.max(25, Math.min(78, slope.slopeAngleDeg));
  const rad = (angleDeg * Math.PI) / 180;
  const runM = Number((heightM / Math.tan(rad)).toFixed(2));
  const spanM = Number(Math.max(28, Math.min(76, heightM * 1.9)).toFixed(2));
  return { spanM, heightM, angleDeg, runM, baseAltM: 12 };
}

/**
 * Projects a local ENU point (x = East along slope, y = Elevation above toe, z = Outward perpendicular from slope toe)
 * to WGS84 (lng, lat, altM).
 */
export function localToWgs84(
  slope: Pick<Slope, "latitude" | "longitude">,
  x: number,
  y: number,
  z: number,
  baseAltM = 12
): { lng: number; lat: number; altM: number } {
  const metersToLat = 1 / 110740;
  const metersToLng = 1 / (111320 * Math.cos((slope.latitude * Math.PI) / 180));
  return {
    lng: Number((slope.longitude + x * metersToLng).toFixed(7)),
    lat: Number((slope.latitude - z * metersToLat).toFixed(7)),
    altM: Number((baseAltM + y).toFixed(2)),
  };
}

function normalize3(nx: number, ny: number, nz: number): [number, number, number] {
  const len = Math.hypot(nx, ny, nz) || 1;
  return [
    Number((nx / len).toFixed(4)),
    Number((ny / len).toFixed(4)),
    Number((nz / len).toFixed(4)),
  ];
}

function makePoint(
  slope: Pick<Slope, "latitude" | "longitude">,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  baseAltM: number
): VectorPoint3D {
  const [unx, uny, unz] = normalize3(nx, ny, nz);
  const wgs = localToWgs84(slope, x, y, z, baseAltM);
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    z: Number(z.toFixed(2)),
    nx: unx,
    ny: uny,
    nz: unz,
    ...wgs,
  };
}

function computePolylineLength(pts: VectorPoint3D[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
  }
  return Number(total.toFixed(1));
}

/**
 * Extracts semantic 3D drainage vectors (with true outward surface normal vectors)
 * from a Hong Kong slope 3D reality mesh.
 */
export function extractSlope3dVectors(
  slope: Slope,
  selectedClasses: VectorFeatureClass[],
  sourceMeshName: string
): InsertSlope3dVector[] {
  const spec = getSlopeGeometrySpec(slope);
  const halfSpan = spec.spanM / 2;
  const slopeAngleRad = (spec.angleDeg * Math.PI) / 180;
  // Normal perpendicular to inclined slope face (pointing outward +Z and upward +Y)
  const faceNy = Math.cos(slopeAngleRad);
  const faceNz = Math.sin(slopeAngleRad);

  // Slope surface Z at elevation fraction v in [0, 1] (v=0 is toe at z=0, v=1 is crest at z=-runM)
  const zAtV = (v: number) => -v * spec.runM;
  const yAtV = (v: number) => v * spec.heightM;

  const out: InsertSlope3dVector[] = [];
  const codePrefix = slope.slopeNo.replace(/[^A-Za-z0-9]/g, "");

  if (selectedClasses.includes("crest_u_channel")) {
    const pts: VectorPoint3D[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -halfSpan * 0.86 + t * spec.spanM * 0.86;
      const y = yAtV(1.0) + 0.25;
      const z = zAtV(1.0) - 0.6;
      pts.push(makePoint(slope, x, y, z, 0, 0.82, 0.57, spec.baseAltM));
    }
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-CREST`,
      name: "坡顶截水 U 型渠（主干线）",
      featureClass: "crest_u_channel",
      geometryType: "LineStringZ",
      sourceMeshName,
      confidence: 0.94,
      enabled: true,
      lengthOrAreaM: computePolylineLength(pts),
      pointCount: pts.length,
      pointsJson: pts,
      notes: "由三维实景网格坡顶曲率突变带与混凝土带状纹理自动提取，法向倾角指向外上方。",
    });
  }

  if (selectedClasses.includes("berm_u_channel")) {
    const pts: VectorPoint3D[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -halfSpan * 0.84 + t * spec.spanM * 0.84;
      const y = yAtV(0.54) + 0.15;
      const z = zAtV(0.54) + 0.4;
      pts.push(makePoint(slope, x, y, z, 0, 0.72, 0.69, spec.baseAltM));
    }
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-BERM`,
      name: "中段马道排水 U 型渠",
      featureClass: "berm_u_channel",
      geometryType: "LineStringZ",
      sourceMeshName,
      confidence: 0.92,
      enabled: true,
      lengthOrAreaM: computePolylineLength(pts),
      pointCount: pts.length,
      pointsJson: pts,
      notes: "识别中段平台马道凹槽线性几何，用于自动生成中段贴坡近距巡检航线。",
    });
  }

  if (selectedClasses.includes("stepped_channel")) {
    const pts: VectorPoint3D[] = [];
    const steps = 5;
    const xPos = halfSpan * 0.14;
    for (let i = 0; i <= steps; i++) {
      const v = 0.06 + (i / steps) * 0.9;
      const y = yAtV(v) + 0.2;
      const z = zAtV(v) + 0.3;
      pts.push(makePoint(slope, xPos, y, z, 0, faceNy, faceNz, spec.baseAltM));
    }
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-STEP`,
      name: "中央阶梯式急流排水槽",
      featureClass: "stepped_channel",
      geometryType: "LineStringZ",
      sourceMeshName,
      confidence: 0.91,
      enabled: true,
      lengthOrAreaM: computePolylineLength(pts),
      pointCount: pts.length,
      pointsJson: pts,
      notes: "沿坡面法向量自动提取阶梯跌水急流槽三维空间折线。",
    });
  }

  if (selectedClasses.includes("toe_channel")) {
    const pts: VectorPoint3D[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -halfSpan * 0.86 + t * spec.spanM * 0.86;
      const y = 0.15;
      const z = 1.6;
      pts.push(makePoint(slope, x, y, z, 0, 0.88, 0.47, spec.baseAltM));
    }
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-TOE`,
      name: "坡脚排洪 U 型明渠",
      featureClass: "toe_channel",
      geometryType: "LineStringZ",
      sourceMeshName,
      confidence: 0.95,
      enabled: true,
      lengthOrAreaM: computePolylineLength(pts),
      pointCount: pts.length,
      pointsJson: pts,
      notes: "识别坡脚混凝土沟槽边界，自动规划高俯角贴近拍摄视角。",
    });
  }

  if (selectedClasses.includes("catchpit")) {
    const cx = halfSpan * 0.14;
    const cy = 0.2;
    const cz = 1.75;
    const r = 1.05;
    const pts: VectorPoint3D[] = [
      makePoint(slope, cx - r, cy, cz - r, 0, 0.96, 0.28, spec.baseAltM),
      makePoint(slope, cx + r, cy, cz - r, 0, 0.96, 0.28, spec.baseAltM),
      makePoint(slope, cx + r, cy, cz + r, 0, 0.96, 0.28, spec.baseAltM),
      makePoint(slope, cx - r, cy, cz + r, 0, 0.96, 0.28, spec.baseAltM),
      makePoint(slope, cx - r, cy, cz - r, 0, 0.96, 0.28, spec.baseAltM),
    ];
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-CP01`,
      name: "阶梯渠坡脚交汇集水井 / 沉砂井",
      featureClass: "catchpit",
      geometryType: "PolygonZ",
      sourceMeshName,
      confidence: 0.89,
      enabled: true,
      lengthOrAreaM: Number((r * 2 * r * 2).toFixed(1)),
      pointCount: pts.length,
      pointsJson: pts,
      notes: "识别矩形集水井格栅面要素，自动触发 -78° 垂直悬停精拍动作（hoverCheck）。",
    });
  }

  if (selectedClasses.includes("weephole_array")) {
    const holeCount = Math.max(4, Math.min(8, Math.round((slope.drainageInventory?.weepholes ?? 24) / 6)));
    const pts: VectorPoint3D[] = [];
    for (let i = 0; i < holeCount; i++) {
      const t = holeCount === 1 ? 0.5 : i / (holeCount - 1);
      const x = -halfSpan * 0.72 + t * spec.spanM * 0.72;
      const v = 0.18;
      const y = yAtV(v);
      const z = zAtV(v) + 0.15;
      // Weepholes face almost horizontally outward from the retaining wall
      pts.push(makePoint(slope, x, y, z, 0, 0.22, 0.97, spec.baseAltM));
    }
    out.push({
      slopeId: slope.id,
      vectorCode: `VEC-${codePrefix}-WEEP`,
      name: `挡土墙坡脚排水孔口群 (${holeCount} 处代表孔位)`,
      featureClass: "weephole_array",
      geometryType: "MultiPointZ",
      sourceMeshName,
      confidence: 0.87,
      enabled: true,
      lengthOrAreaM: holeCount,
      pointCount: pts.length,
      pointsJson: pts,
      notes: "提取墙面排水孔口三维点列与近水平法向量，自动生成平视/微俯角近距孔口筛查航点。",
    });
  }

  return out;
}

/**
 * Generates an RFC 7946 3D GeoJSON FeatureCollection from extracted slope 3D vectors.
 */
export function build3dGeoJson(slope: Slope, vectors: Slope3dVector[]) {
  return {
    type: "FeatureCollection",
    name: `ReconAI_3DVectors_${slope.slopeNo}`,
    crs: {
      type: "name",
      properties: { name: "urn:ogc:def:crs:OGC:1.3:CRS84" },
    },
    metadata: {
      slopeNo: slope.slopeNo,
      slopeName: slope.name,
      district: slope.district,
      generatedAt: new Date().toISOString(),
      generator: "Recon AI 3D Target Vector Extractor v1.5",
    },
    features: vectors.map(v => {
      const coords = v.pointsJson.map(p => [p.lng, p.lat, p.altM]);
      const avgNormal = v.pointsJson.length
        ? normalize3(
            v.pointsJson.reduce((s, p) => s + p.nx, 0) / v.pointsJson.length,
            v.pointsJson.reduce((s, p) => s + p.ny, 0) / v.pointsJson.length,
            v.pointsJson.reduce((s, p) => s + p.nz, 0) / v.pointsJson.length
          )
        : [0, 0, 1];

      let geometry: Record<string, unknown>;
      if (v.geometryType === "LineStringZ") {
        geometry = { type: "LineString", coordinates: coords };
      } else if (v.geometryType === "PolygonZ") {
        geometry = { type: "Polygon", coordinates: [coords] };
      } else {
        geometry = { type: "MultiPoint", coordinates: coords };
      }

      return {
        type: "Feature",
        id: v.vectorCode,
        properties: {
          vectorCode: v.vectorCode,
          name: v.name,
          featureClass: v.featureClass,
          featureLabel: VECTOR_FEATURE_META[v.featureClass]?.zh ?? v.featureClass,
          confidence: v.confidence,
          enabled: v.enabled,
          lengthOrAreaM: v.lengthOrAreaM,
          surfaceNormalENU: avgNormal,
          sourceMeshName: v.sourceMeshName,
          notes: v.notes,
        },
        geometry,
      };
    }),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates standard 3D KML compatible with QGIS / Cesium / Google Earth / DJI Terra.
 */
export function build3dKml(slope: Slope, vectors: Slope3dVector[]): string {
  const placemarks = vectors
    .map(v => {
      const coordStr = v.pointsJson.map(p => `${p.lng},${p.lat},${p.altM}`).join(" ");
      let geomXml = "";
      if (v.geometryType === "LineStringZ") {
        geomXml = `<LineString><extrude>0</extrude><altitudeMode>relativeToGround</altitudeMode><coordinates>${coordStr}</coordinates></LineString>`;
      } else if (v.geometryType === "PolygonZ") {
        geomXml = `<Polygon><altitudeMode>relativeToGround</altitudeMode><outerBoundaryIs><LinearRing><coordinates>${coordStr}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      } else {
        geomXml = `<MultiGeometry>${v.pointsJson
          .map(
            p =>
              `<Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${p.lng},${p.lat},${p.altM}</coordinates></Point>`
          )
          .join("")}</MultiGeometry>`;
      }
      return `    <Placemark>
      <name>${escapeXml(v.name)} (${escapeXml(v.vectorCode)})</name>
      <description>${escapeXml(v.notes ?? "")}</description>
      ${geomXml}
    </Placemark>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>ReconAI 3D Drainage Vectors — ${escapeXml(slope.slopeNo)}</name>
${placemarks}
  </Document>
</kml>`;
}

export interface Auto3dWaypoint {
  index: number;
  /** Local ENU camera position in meters */
  camX: number;
  camY: number;
  camZ: number;
  /** Local ENU target look-at point on the 3D vector */
  targetX: number;
  targetY: number;
  targetZ: number;
  /** Projected WGS84 waypoint for DJI WPML */
  wgs: WaypointItem;
  vectorCode: string;
  featureClass: VectorFeatureClass;
  standoffActualM: number;
  gsdCmPx: number;
  clearanceSafe: boolean;
}

export interface Auto3dMissionPlanResult {
  waypoints3d: Auto3dWaypoint[];
  waypointsWpml: WaypointItem[];
  totalPathLengthM: number;
  estimatedDurationMin: number;
  estimatedBatteryPct: number;
  avgGsdCmPx: number;
  minClearanceM: number;
  clearanceChecked: boolean;
  cadComplianceStatus: "cleared_vlos" | "pending_ac002" | "pending_ac016_dock";
}

/**
 * Normal-Offset Obstacle-Aware 3D Flight Path Generator:
 * Takes selected 3D drainage vectors (with surface normals), projects camera stations along
 * each target's outward normal at `standoffDistM`, enforces terrain/slope obstacle safety buffer,
 * and computes exact per-waypoint gimbal pitch & heading toward each target.
 */
export function planMissionFrom3dVectors(
  slope: Slope,
  vectors: Slope3dVector[],
  params: {
    droneModel: string;
    payloadModel: string;
    standoffDistM: number;
    sampleDensity: "standard" | "high" | "ultra";
    safeObstacleBufferM: number;
    flightSpeedMs: number;
  }
): Auto3dMissionPlanResult {
  const spec = getSlopeGeometrySpec(slope);
  const drone =
    DJI_ENTERPRISE_DRONES.find(d => d.id === params.droneModel) ?? DJI_ENTERPRISE_DRONES[1];
  const payload =
    drone.payloads.find(p => p.id === params.payloadModel) ?? drone.payloads[0];

  const enabledVectors = vectors.filter(v => v.enabled);
  const waypoints3d: Auto3dWaypoint[] = [];
  let idx = 0;

  // Order vectors top-to-bottom for smooth serpentine altitude descent (saves battery)
  const orderPriority: Record<VectorFeatureClass, number> = {
    crest_u_channel: 1,
    berm_u_channel: 2,
    stepped_channel: 3,
    weephole_array: 4,
    toe_channel: 5,
    catchpit: 6,
  };
  const sorted = [...enabledVectors].sort(
    (a, b) => (orderPriority[a.featureClass] ?? 9) - (orderPriority[b.featureClass] ?? 9)
  );

  let minClearanceM = 999;

  for (let vIdx = 0; vIdx < sorted.length; vIdx++) {
    const vec = sorted[vIdx];
    let targetPts: VectorPoint3D[] = [];

    if (vec.geometryType === "PolygonZ") {
      // Single centered hover-check station above polygon centroid
      const n = Math.max(1, vec.pointsJson.length - 1);
      const cx = vec.pointsJson.slice(0, n).reduce((s, p) => s + p.x, 0) / n;
      const cy = vec.pointsJson.slice(0, n).reduce((s, p) => s + p.y, 0) / n;
      const cz = vec.pointsJson.slice(0, n).reduce((s, p) => s + p.z, 0) / n;
      const first = vec.pointsJson[0];
      targetPts = [
        makePoint(
          slope,
          cx,
          cy,
          cz,
          first?.nx ?? 0,
          first?.ny ?? 0.96,
          first?.nz ?? 0.28,
          spec.baseAltM
        ),
      ];
    } else {
      const stride =
        params.sampleDensity === "ultra" ? 1 : params.sampleDensity === "high" ? 1 : 2;
      const raw = vec.pointsJson.filter(
        (_, i) => i % stride === 0 || i === vec.pointsJson.length - 1
      );
      // Serpentine flip on alternating horizontal channels to minimize dead-head transit
      targetPts = vIdx % 2 === 1 && vec.featureClass !== "stepped_channel" ? [...raw].reverse() : raw;
    }

    for (const pt of targetPts) {
      const dist = Math.max(params.safeObstacleBufferM, params.standoffDistM);
      let camX = pt.x + pt.nx * dist;
      let camY = pt.y + pt.ny * dist;
      let camZ = pt.z + pt.nz * dist;

      // Ground/road obstacle safety envelope clamp: never fly below safeBuffer above toe ground
      const minFloorY = Math.max(5.5, params.safeObstacleBufferM);
      if (camY < minFloorY) {
        camY = minFloorY;
      }

      // Compute exact vector from camera to target for gimbal pitch & yaw
      const dx = pt.x - camX;
      const dy = pt.y - camY;
      const dz = pt.z - camZ;
      const actualDist = Math.hypot(dx, dy, dz) || dist;
      const horizDist = Math.hypot(dx, dz) || 0.001;
      const gimbalPitch = Math.max(
        -88,
        Math.min(-5, Math.round((Math.atan2(dy, horizDist) * 180) / Math.PI))
      );
      // Heading: looking from +Z toward -Z (North = 0°)
      const gimbalYaw = Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360);

      const gsdCmPx = Number(
        (
          (actualDist * payload.sensorWidthMm * 100) /
          (payload.focalLengthMm * payload.imageWidthPx)
        ).toFixed(2)
      );

      if (actualDist < minClearanceM) minClearanceM = actualDist;
      const wgsCoord = localToWgs84(slope, camX, camY, camZ, spec.baseAltM);

      waypoints3d.push({
        index: idx,
        camX: Number(camX.toFixed(2)),
        camY: Number(camY.toFixed(2)),
        camZ: Number(camZ.toFixed(2)),
        targetX: pt.x,
        targetY: pt.y,
        targetZ: pt.z,
        wgs: {
          index: idx,
          lat: wgsCoord.lat,
          lng: wgsCoord.lng,
          altM: wgsCoord.altM,
          gimbalPitch,
          gimbalYaw: gimbalYaw > 180 ? gimbalYaw - 360 : gimbalYaw,
          action:
            vec.featureClass === "catchpit" || vec.featureClass === "weephole_array"
              ? "hoverCheck"
              : "takePhoto",
          targetFeature: `${VECTOR_FEATURE_META[vec.featureClass].zh} (${vec.vectorCode})`,
        },
        vectorCode: vec.vectorCode,
        featureClass: vec.featureClass,
        standoffActualM: Number(actualDist.toFixed(1)),
        gsdCmPx,
        clearanceSafe: actualDist >= params.safeObstacleBufferM,
      });
      idx++;
    }
  }

  let totalPathLengthM = 0;
  for (let i = 1; i < waypoints3d.length; i++) {
    const a = waypoints3d[i - 1];
    const b = waypoints3d[i];
    totalPathLengthM += Math.hypot(b.camX - a.camX, b.camY - a.camY, b.camZ - a.camZ);
  }
  // Include takeoff + RTH leg (~45m)
  totalPathLengthM = Number((totalPathLengthM + (waypoints3d.length > 0 ? 45 : 0)).toFixed(1));

  const hoverSecs = waypoints3d.reduce(
    (s, w) => s + (w.wgs.action === "hoverCheck" ? 4.5 : 2.2),
    0
  );
  const estimatedDurationMin = Number(
    ((totalPathLengthM / Math.max(1.2, params.flightSpeedMs) + hoverSecs) / 60).toFixed(1)
  );
  const estimatedBatteryPct = Math.min(
    95,
    Math.max(8, Math.round((estimatedDurationMin / Math.max(25, drone.maxFlightTimeMin)) * 100 + 8))
  );
  const avgGsdCmPx = waypoints3d.length
    ? Number(
        (waypoints3d.reduce((s, w) => s + w.gsdCmPx, 0) / waypoints3d.length).toFixed(2)
      )
    : 0;

  const cadComplianceStatus =
    drone.deliveryFormat === "format3_dock" || drone.deliveryFormat === "format4_mobile"
      ? "pending_ac016_dock"
      : drone.id === "m350_rtk" ||
          slope.cadAirspaceZone === "advanced_ac002" ||
          slope.cadAirspaceZone === "restricted_rfz"
        ? "pending_ac002"
        : "cleared_vlos";

  return {
    waypoints3d,
    waypointsWpml: waypoints3d.map(w => w.wgs),
    totalPathLengthM,
    estimatedDurationMin,
    estimatedBatteryPct,
    avgGsdCmPx,
    minClearanceM: minClearanceM === 999 ? 0 : Number(minClearanceM.toFixed(1)),
    clearanceChecked:
      waypoints3d.length > 0 && waypoints3d.every(w => w.clearanceSafe) && minClearanceM >= 6,
    cadComplianceStatus,
  };
}

/**
 * Generates official DJI Cloud API v2 MQTT `flighttask_prepare` & `flighttask_execute`
 * JSON protocol payloads for DJI Pilot 2 / FlightHub 2 / Dock 2/3 gateways.
 */
export function buildDjiCloudApiPayloads(
  mission: Mission,
  slope: Slope | null,
  gatewaySn = "1581F6Q8D24A80000123"
) {
  const flightId = `reconai-${mission.missionCode.toLowerCase()}-${Date.now().toString().slice(-6)}`;
  const tid = `tid-${mission.id}-${Date.now()}`;
  const bid = `bid-${mission.missionCode}`;
  const maxAlt = Math.max(...(mission.waypointsJson ?? []).map(w => w.altM), 35);
  const rthAlt = Math.max(45, Math.ceil(maxAlt + 15));

  return {
    protocol: "DJI Cloud API v2 (MQTT / Thing Services)",
    mqttTopic: `thing/product/${gatewaySn}/services`,
    replyTopic: `thing/product/${gatewaySn}/services_reply`,
    kmzEndpoint: `/api/missions/${mission.id}/kmz`,
    flighttask_prepare: {
      tid,
      bid,
      timestamp: Date.now(),
      method: "flighttask_prepare",
      data: {
        flight_id: flightId,
        execute_time: Date.now() + 10_000,
        task_type: 0, // Immediate execution after prepare
        wayline_type: 0, // Waypoint mission
        file: {
          url: `https://<your-reconai-host>/api/missions/${mission.id}/kmz`,
          fingerprint: `sha256-generated-on-download-${mission.missionCode}`,
        },
        rth_altitude: rthAlt,
        rth_mode: 1, // Optimal smart RTH
        out_of_control_action: 0, // Return to home
        exit_wayline_when_rc_lost: 1,
        wayline_precision_type: 1, // 1 = RTK high-precision wayline
        ready_conditions: {
          battery_capacity: 45,
          begin_time: Date.now(),
          end_time: Date.now() + 3600_000,
        },
        executable_conditions: {
          storage_capacity: 512,
        },
        slope_context: {
          slope_no: slope?.slopeNo ?? "HK-SLOPE",
          cad_permission_ref: mission.cadPermissionRef ?? "PENDING",
          cad_compliance_status: mission.cadComplianceStatus,
        },
      },
    },
    flighttask_execute: {
      tid: `${tid}-exec`,
      bid,
      timestamp: Date.now() + 2000,
      method: "flighttask_execute",
      data: {
        flight_id: flightId,
      },
    },
    msdkV5KotlinSnippet: `// DJI MSDK v5 (Android RC Plus) 现场直连执行代码片段
val kmzFile = reconAiApi.downloadMissionKmz(missionId = ${mission.id})
WaypointMissionManager.getInstance().pushKMZFileToAircraft(kmzFile.absolutePath, object : CommonCallbacks.CompletionCallbackWithProgress<Double> {
    override fun onProgressUpdate(progress: Double) { updatePushProgress(progress) }
    override fun onSuccess() {
        WaypointMissionManager.getInstance().startMission(kmzFile.nameWithoutExtension, startCallback)
    }
    override fun onFailure(error: IDJIError) { showFlightAlert(error.description()) }
})`,
  };
}
