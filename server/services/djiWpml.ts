import JSZip from "jszip";
import { DJI_ENTERPRISE_DRONES } from "../../shared/reconai";
import type { WaypointItem } from "../../drizzle/schema";

export interface MissionPlanInput {
  slopeNo: string;
  slopeName: string;
  latitude: number;
  longitude: number;
  slopeHeightM: number;
  slopeAngleDeg: number;
  templateType: "full_face" | "drainage_focused" | "targeted_reinspection";
  droneModel: string;
  payloadModel: string;
  standoffDistM: number;
  flightSpeedMs: number;
  frontOverlapPct: number;
  sideOverlapPct: number;
  gimbalPitchDeg: number;
  cadAirspaceZone?: "standard_a1_a2" | "advanced_ac002" | "restricted_rfz";
}

export interface GeneratedMissionMetrics {
  gsdCmPx: number;
  estimatedDurationMin: number;
  waypointCount: number;
  waypoints: WaypointItem[];
  clearanceChecked: boolean;
  cadComplianceStatus: "cleared_vlos" | "pending_ac002" | "pending_ac016_dock";
}

/**
 * Generates slope-adaptive 3D waypoints and calculates GSD & mission metrics
 * tailored to Hong Kong man-made slopes and DJI Enterprise cameras.
 */
export function computeSlopeMissionPlan(input: MissionPlanInput): GeneratedMissionMetrics {
  const drone =
    DJI_ENTERPRISE_DRONES.find(d => d.id === input.droneModel) ?? DJI_ENTERPRISE_DRONES[1];
  const payload =
    drone.payloads.find(p => p.id === input.payloadModel) ?? drone.payloads[0];

  // GSD (cm/px) = (Standoff Distance [m] * Sensor Width [mm] * 100) / (Focal Length [mm] * Image Width [px])
  const gsdCmPx = Number(
    (
      (input.standoffDistM * payload.sensorWidthMm * 100) /
      (payload.focalLengthMm * payload.imageWidthPx)
    ).toFixed(2)
  );

  // Convert meters to approximate WGS84 degree offsets at Hong Kong latitude (~22.3°N)
  const metersToLat = 1 / 110740;
  const metersToLng = 1 / (111320 * Math.cos((input.latitude * Math.PI) / 180));

  const waypoints: WaypointItem[] = [];
  const baseAlt = 15; // relative takeoff base altitude (m)
  const slopeSpanM = Math.max(24, Math.min(85, input.slopeHeightM * 1.8));
  const footprintW = Math.max(
    4,
    (input.standoffDistM * payload.sensorWidthMm) / payload.focalLengthMm
  );
  const footprintH = footprintW * 0.75;
  const stepAlongM = Math.max(3, footprintW * (1 - Math.min(0.92, input.frontOverlapPct / 100)));
  const stepVertM = Math.max(3, footprintH * (1 - Math.min(0.9, input.sideOverlapPct / 100)));
  const rawTiers = Math.ceil(input.slopeHeightM / stepVertM) + 1;
  const rawPts = Math.ceil(slopeSpanM / stepAlongM) + 1;
  const tiers =
    input.templateType === "full_face"
      ? Math.max(3, Math.min(7, rawTiers))
      : input.templateType === "drainage_focused"
        ? Math.max(2, Math.min(5, Math.ceil(rawTiers * 0.75)))
        : 2;
  const ptsPerTier =
    input.templateType === "full_face"
      ? Math.max(4, Math.min(8, rawPts))
      : input.templateType === "drainage_focused"
        ? Math.max(3, Math.min(6, Math.ceil(rawPts * 0.75)))
        : Math.max(2, Math.min(4, Math.ceil(rawPts * 0.5)));

  const featureLabels =
    input.templateType === "drainage_focused"
      ? ["坡顶截水 U 型渠", "马道排水渠与集水井", "阶梯急流槽与排水孔排线"]
      : input.templateType === "targeted_reinspection"
        ? ["疑似堵塞集水井补拍", "挡土墙排水孔近距复核"]
        : ["坡顶截水沟", "上坡面与马道", "中坡面与阶梯渠", "坡脚挡土墙排水孔"];

  let idx = 0;
  const angleRad = (Math.max(25, Math.min(75, input.slopeAngleDeg)) * Math.PI) / 180;
  const horizontalRunM = input.slopeHeightM / Math.tan(angleRad);

  for (let t = 0; t < tiers; t++) {
    const progressV = t / (tiers - 1); // 0 = top, 1 = bottom
    const zHeight = Number((baseAlt + input.slopeHeightM * (1 - progressV) + 8).toFixed(1));
    const offsetBackM = input.standoffDistM + progressV * horizontalRunM;

    for (let p = 0; p < ptsPerTier; p++) {
      // Serpentine sweep along the slope width for efficient DJI flight
      const col = t % 2 === 0 ? p : ptsPerTier - 1 - p;
      const progressH = col / (ptsPerTier - 1) - 0.5;
      const alongM = progressH * slopeSpanM;

      const lat = Number((input.latitude - offsetBackM * metersToLat).toFixed(7));
      const lng = Number((input.longitude + alongM * metersToLng).toFixed(7));

      waypoints.push({
        index: idx,
        lat,
        lng,
        altM: zHeight,
        gimbalPitch: input.gimbalPitchDeg,
        gimbalYaw: 0,
        action:
          input.templateType === "targeted_reinspection" && idx % 2 === 1
            ? "hoverCheck"
            : "takePhoto",
        targetFeature: `${featureLabels[t % featureLabels.length]} #${col + 1}`,
      });
      idx++;
    }
  }

  // Estimate path length & duration
  const approxPathM = tiers * slopeSpanM + tiers * (input.slopeHeightM / tiers) + 80;
  const photoHoverSec = waypoints.length * 2.4;
  const estimatedDurationMin = Number(
    ((approxPathM / Math.max(1.5, input.flightSpeedMs) + photoHoverSec) / 60).toFixed(1)
  );

  const cadComplianceStatus =
    drone.deliveryFormat === "format3_dock" || drone.deliveryFormat === "format4_mobile"
      ? "pending_ac016_dock"
      : drone.id === "m350_rtk" ||
          input.cadAirspaceZone === "advanced_ac002" ||
          input.cadAirspaceZone === "restricted_rfz"
        ? "pending_ac002"
        : "cleared_vlos";

  return {
    gsdCmPx,
    estimatedDurationMin,
    waypointCount: waypoints.length,
    waypoints,
    clearanceChecked: input.standoffDistM >= 8,
    cadComplianceStatus,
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
 * Builds DJI WPML 1.0.2 compliant `template.kml` and `waylines.wpml` XML strings
 * according to DJI Enterprise Cloud API documentation.
 */
export function buildDjiWpmlXml(params: {
  missionCode: string;
  missionName: string;
  slopeNo: string;
  droneModel: string;
  payloadModel: string;
  flightSpeedMs: number;
  gimbalPitchDeg: number;
  waypoints: WaypointItem[];
}): { templateKml: string; waylinesWpml: string } {
  const drone =
    DJI_ENTERPRISE_DRONES.find(d => d.id === params.droneModel) ?? DJI_ENTERPRISE_DRONES[1];
  const payload =
    drone.payloads.find(p => p.id === params.payloadModel) ?? drone.payloads[0];
  const nowMs = Date.now();
  const safeTakeoff =
    drone.deliveryFormat === "format3_dock" || drone.deliveryFormat === "format4_mobile"
      ? 25
      : 20;

  const missionConfigXml = `    <wpml:missionConfig>
      <wpml:flyToWaylineMode>safely</wpml:flyToWaylineMode>
      <wpml:finishAction>goHome</wpml:finishAction>
      <wpml:exitOnRCLost>executeLostAction</wpml:exitOnRCLost>
      <wpml:executeRCLostAction>goBack</wpml:executeRCLostAction>
      <wpml:takeOffSecurityHeight>${safeTakeoff}</wpml:takeOffSecurityHeight>
      <wpml:globalTransitionalSpeed>6</wpml:globalTransitionalSpeed>
      <wpml:globalRTHHeight>${Math.max(45, Math.ceil(Math.max(...params.waypoints.map(w => w.altM), 30) + 15))}</wpml:globalRTHHeight>
      <wpml:droneInfo>
        <wpml:droneEnumValue>${drone.droneEnumValue}</wpml:droneEnumValue>
        <wpml:droneSubEnumValue>${drone.droneSubEnumValue}</wpml:droneSubEnumValue>
      </wpml:droneInfo>
      <wpml:payloadInfo>
        <wpml:payloadEnumValue>${payload.payloadEnumValue}</wpml:payloadEnumValue>
        <wpml:payloadSubEnumValue>${payload.payloadSubEnumValue}</wpml:payloadSubEnumValue>
        <wpml:payloadPositionIndex>${payload.payloadPositionIndex}</wpml:payloadPositionIndex>
      </wpml:payloadInfo>
    </wpml:missionConfig>`;

  const buildPlacemark = (wp: WaypointItem, isWayline: boolean) => {
    const suffix = `${params.slopeNo.replace(/[^A-Za-z0-9]/g, "_")}_WP${String(wp.index + 1).padStart(2, "0")}`;
    return `      <Placemark>
        <Point>
          <coordinates>${wp.lng},${wp.lat}</coordinates>
        </Point>
        <wpml:index>${wp.index}</wpml:index>
        ${
          isWayline
            ? `<wpml:executeHeight>${wp.altM.toFixed(2)}</wpml:executeHeight>
        <wpml:waypointSpeed>${params.flightSpeedMs.toFixed(1)}</wpml:waypointSpeed>
        <wpml:waypointHeadingParam>
          <wpml:waypointHeadingMode>smoothTransition</wpml:waypointHeadingMode>
          <wpml:waypointHeadingAngle>${wp.gimbalYaw}</wpml:waypointHeadingAngle>
          <wpml:waypointHeadingPathMode>followBadArc</wpml:waypointHeadingPathMode>
        </wpml:waypointHeadingParam>
        <wpml:waypointTurnParam>
          <wpml:waypointTurnMode>toPointAndStopWithDiscontinuityCurvature</wpml:waypointTurnMode>
          <wpml:waypointTurnDampingDist>0</wpml:waypointTurnDampingDist>
        </wpml:waypointTurnParam>`
            : `<wpml:ellipsoidHeight>${wp.altM.toFixed(2)}</wpml:ellipsoidHeight>
        <wpml:height>${wp.altM.toFixed(2)}</wpml:height>
        <wpml:useGlobalHeight>0</wpml:useGlobalHeight>
        <wpml:useGlobalSpeed>1</wpml:useGlobalSpeed>
        <wpml:useGlobalHeadingParam>1</wpml:useGlobalHeadingParam>
        <wpml:useGlobalTurnParam>1</wpml:useGlobalTurnParam>
        <wpml:gimbalPitchAngle>${wp.gimbalPitch}</wpml:gimbalPitchAngle>`
        }
        <wpml:actionGroup>
          <wpml:actionGroupId>${wp.index}</wpml:actionGroupId>
          <wpml:actionGroupStartIndex>${wp.index}</wpml:actionGroupStartIndex>
          <wpml:actionGroupEndIndex>${wp.index}</wpml:actionGroupEndIndex>
          <wpml:actionGroupMode>sequence</wpml:actionGroupMode>
          <wpml:actionTrigger>
            <wpml:actionTriggerType>reachPoint</wpml:actionTriggerType>
          </wpml:actionTrigger>
          <wpml:action>
            <wpml:actionId>0</wpml:actionId>
            <wpml:actionActuatorFunc>gimbalRotate</wpml:actionActuatorFunc>
            <wpml:actionActuatorFuncParam>
              <wpml:gimbalRotateMode>absoluteAngle</wpml:gimbalRotateMode>
              <wpml:gimbalPitchRotateEnable>1</wpml:gimbalPitchRotateEnable>
              <wpml:gimbalPitchRotateAngle>${wp.gimbalPitch}</wpml:gimbalPitchRotateAngle>
              <wpml:gimbalRollRotateEnable>0</wpml:gimbalRollRotateEnable>
              <wpml:gimbalRollRotateAngle>0</wpml:gimbalRollRotateAngle>
              <wpml:gimbalYawRotateEnable>0</wpml:gimbalYawRotateEnable>
              <wpml:gimbalYawRotateAngle>${wp.gimbalYaw}</wpml:gimbalYawRotateAngle>
              <wpml:gimbalRotateTimeEnable>0</wpml:gimbalRotateTimeEnable>
              <wpml:gimbalRotateTime>0</wpml:gimbalRotateTime>
              <wpml:payloadPositionIndex>${payload.payloadPositionIndex}</wpml:payloadPositionIndex>
            </wpml:actionActuatorFuncParam>
          </wpml:action>
          ${
            wp.action === "hoverCheck"
              ? `<wpml:action>
            <wpml:actionId>1</wpml:actionId>
            <wpml:actionActuatorFunc>hover</wpml:actionActuatorFunc>
            <wpml:actionActuatorFuncParam>
              <wpml:hoverTime>3</wpml:hoverTime>
            </wpml:actionActuatorFuncParam>
          </wpml:action>
          <wpml:action>
            <wpml:actionId>2</wpml:actionId>
            <wpml:actionActuatorFunc>takePhoto</wpml:actionActuatorFunc>
            <wpml:actionActuatorFuncParam>
              <wpml:fileSuffix>${escapeXml(suffix)}_HOVER</wpml:fileSuffix>
              <wpml:payloadPositionIndex>${payload.payloadPositionIndex}</wpml:payloadPositionIndex>
            </wpml:actionActuatorFuncParam>
          </wpml:action>`
              : `<wpml:action>
            <wpml:actionId>1</wpml:actionId>
            <wpml:actionActuatorFunc>takePhoto</wpml:actionActuatorFunc>
            <wpml:actionActuatorFuncParam>
              <wpml:fileSuffix>${escapeXml(suffix)}</wpml:fileSuffix>
              <wpml:payloadPositionIndex>${payload.payloadPositionIndex}</wpml:payloadPositionIndex>
            </wpml:actionActuatorFuncParam>
          </wpml:action>`
          }
        </wpml:actionGroup>
      </Placemark>`;
  };

  const templateKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
    <wpml:author>Recon AI MVP v1.5 (Joyelle Asia Limited)</wpml:author>
    <wpml:createTime>${nowMs}</wpml:createTime>
    <wpml:updateTime>${nowMs}</wpml:updateTime>
${missionConfigXml}
    <Folder>
      <wpml:templateType>waypoint</wpml:templateType>
      <wpml:templateId>0</wpml:templateId>
      <wpml:waylineCoordinateSysParam>
        <wpml:coordinateMode>WGS84</wpml:coordinateMode>
        <wpml:heightMode>relativeToStartPoint</wpml:heightMode>
        <wpml:positioningType>RTKBaseStation</wpml:positioningType>
      </wpml:waylineCoordinateSysParam>
      <wpml:autoFlightSpeed>${params.flightSpeedMs.toFixed(1)}</wpml:autoFlightSpeed>
      <wpml:globalHeight>${(params.waypoints[0]?.altM ?? 25).toFixed(1)}</wpml:globalHeight>
      <wpml:gimbalPitchMode>usePointSetting</wpml:gimbalPitchMode>
      <wpml:globalWaypointHeadingParam>
        <wpml:waypointHeadingMode>smoothTransition</wpml:waypointHeadingMode>
        <wpml:waypointHeadingAngle>0</wpml:waypointHeadingAngle>
        <wpml:waypointHeadingPathMode>followBadArc</wpml:waypointHeadingPathMode>
      </wpml:globalWaypointHeadingParam>
      <wpml:globalWaypointTurnMode>toPointAndStopWithDiscontinuityCurvature</wpml:globalWaypointTurnMode>
      <wpml:globalUseStraightLine>1</wpml:globalUseStraightLine>
      <wpml:payloadParam>
        <wpml:payloadPositionIndex>${payload.payloadPositionIndex}</wpml:payloadPositionIndex>
        <wpml:imageFormat>${payload.imageFormats}</wpml:imageFormat>
      </wpml:payloadParam>
${params.waypoints.map(wp => buildPlacemark(wp, false)).join("\n")}
    </Folder>
  </Document>
</kml>`;

  const waylinesWpml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:wpml="http://www.dji.com/wpmz/1.0.2">
  <Document>
${missionConfigXml}
    <Folder>
      <wpml:templateId>0</wpml:templateId>
      <wpml:executeHeightMode>relativeToStartPoint</wpml:executeHeightMode>
      <wpml:waylineId>0</wpml:waylineId>
      <wpml:autoFlightSpeed>${params.flightSpeedMs.toFixed(1)}</wpml:autoFlightSpeed>
${params.waypoints.map(wp => buildPlacemark(wp, true)).join("\n")}
    </Folder>
  </Document>
</kml>`;

  return { templateKml, waylinesWpml };
}

/**
 * Packages template.kml and waylines.wpml into a real DJI Pilot 2 / FlightHub 2 `.kmz` ZIP archive.
 */
export async function generateDjiKmzBuffer(params: {
  missionCode: string;
  missionName: string;
  slopeNo: string;
  droneModel: string;
  payloadModel: string;
  flightSpeedMs: number;
  gimbalPitchDeg: number;
  waypoints: WaypointItem[];
}): Promise<Buffer> {
  const { templateKml, waylinesWpml } = buildDjiWpmlXml(params);
  const zip = new JSZip();
  const folder = zip.folder("wpmz");
  folder?.file("template.kml", templateKml);
  folder?.file("waylines.wpml", waylinesWpml);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
