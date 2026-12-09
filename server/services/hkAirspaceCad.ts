/**
 * Hong Kong Civil Aviation Department (CAD) Small Unmanned Aircraft (SUA)
 * Restricted Flying Zone (RFZ) & 3D Slope Obstacle Clearance Validator.
 * Reference: Cap. 448G Small Unmanned Aircraft Order & CAD eSUA RFZ Map.
 */

export interface HkRfzZone {
  id: string;
  nameZh: string;
  nameEn: string;
  category: "aerodrome_atz" | "heliport_harbour" | "government_security" | "prison_facility" | "power_infrastructure";
  centerLat: number;
  centerLng: number;
  radiusM: number;
  cadPermitRequired: string;
}

export const HK_CAD_RFZ_ZONES: HkRfzZone[] = [
  {
    id: "RFZ-HKIA",
    nameZh: "香港国际机场 5km 管制区 (Chek Lap Kok ATZ)",
    nameEn: "Hong Kong International Airport 5km ATZ",
    category: "aerodrome_atz",
    centerLat: 22.308,
    centerLng: 113.9185,
    radiusM: 5000,
    cadPermitRequired: "CAD Advance Operation + ATMD Airspace Clearance",
  },
  {
    id: "RFZ-SHEKKONG",
    nameZh: "石岗机场飞行管制区 (Shek Kong Airfield)",
    nameEn: "Shek Kong Airfield RFZ",
    category: "aerodrome_atz",
    centerLat: 22.4366,
    centerLng: 114.0803,
    radiusM: 3000,
    cadPermitRequired: "CAD Advance Operation + Airfield Coordination",
  },
  {
    id: "RFZ-VIC-HARBOUR",
    nameZh: "维多利亚港及湾仔/中环沿岸直升机走廊",
    nameEn: "Victoria Harbour & Wan Chai Heliport Corridor",
    category: "heliport_harbour",
    centerLat: 22.2868,
    centerLng: 114.1694,
    radiusM: 1200,
    cadPermitRequired: "CAD AC-002 Advance Operation Permission",
  },
  {
    id: "RFZ-GOV-TAMAR",
    nameZh: "礼宾府及金钟添马政府总部禁飞区",
    nameEn: "Government House & Tamar Complex RFZ",
    category: "government_security",
    centerLat: 22.279,
    centerLng: 114.1615,
    radiusM: 650,
    cadPermitRequired: "Strict Security Exemption + CAD Advance Permit",
  },
  {
    id: "RFZ-STANLEY-PRISON",
    nameZh: "赤柱监狱法定禁飞区",
    nameEn: "Stanley Prison Statutory RFZ",
    category: "prison_facility",
    centerLat: 22.2194,
    centerLng: 114.2186,
    radiusM: 500,
    cadPermitRequired: "CSD + CAD Special Authorization",
  },
  {
    id: "RFZ-LAMMA-POWER",
    nameZh: "南丫发电厂重要基础设施禁飞区",
    nameEn: "Lamma Power Station Critical Infrastructure RFZ",
    category: "power_infrastructure",
    centerLat: 22.2191,
    centerLng: 114.1072,
    radiusM: 600,
    cadPermitRequired: "Utility Operator + CAD AC-002 Permit",
  },
  {
    id: "RFZ-PENINSULA-HELI",
    nameZh: "尖沙咀半岛酒店直升机坪净空区",
    nameEn: "Peninsula Heliport Approach RFZ",
    category: "heliport_harbour",
    centerLat: 22.2951,
    centerLng: 114.1719,
    radiusM: 750,
    cadPermitRequired: "CAD AC-002 + Heliport Operator Notice",
  },
];

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface AirspaceAndCollisionReport {
  airspaceStatus: "cleared_a1_a2" | "caution_buffer_500m" | "restricted_rfz_overlap";
  cadComplianceTier: "standard_a1_a2" | "advanced_ac002" | "restricted_rfz";
  nearestRfzName: string;
  nearestRfzDistanceM: number;
  overlappingZones: Array<{
    zoneId: string;
    nameZh: string;
    nameEn: string;
    distanceM: number;
    permitRequired: string;
  }>;
  maxAltitudeAglM: number;
  minStandoffM: number;
  exceeds90mCap: boolean;
  collisionRiskCount: number;
  collisionWarnings: string[];
  requiredPermits: string[];
}

export function validateHkAirspaceAndCollision(params: {
  slopeLat: number;
  slopeLng: number;
  slopeHeightM: number;
  standoffDistM: number;
  waypoints?: Array<{ index: number; lat: number; lng: number; altM: number }>;
}): AirspaceAndCollisionReport {
  const points =
    params.waypoints && params.waypoints.length > 0
      ? params.waypoints
      : [{ index: 1, lat: params.slopeLat, lng: params.slopeLng, altM: params.slopeHeightM + 8 }];

  let nearestZone = HK_CAD_RFZ_ZONES[0];
  let nearestEdgeDist = Infinity;
  const overlapMap = new Map<
    string,
    { zoneId: string; nameZh: string; nameEn: string; distanceM: number; permitRequired: string }
  >();

  for (const pt of points) {
    for (const zone of HK_CAD_RFZ_ZONES) {
      const distCenter = haversineMeters(pt.lat, pt.lng, zone.centerLat, zone.centerLng);
      const distEdge = Math.round(distCenter - zone.radiusM);
      if (distEdge < nearestEdgeDist) {
        nearestEdgeDist = distEdge;
        nearestZone = zone;
      }
      if (distEdge <= 0) {
        const prev = overlapMap.get(zone.id);
        if (!prev || distEdge < prev.distanceM) {
          overlapMap.set(zone.id, {
            zoneId: zone.id,
            nameZh: zone.nameZh,
            nameEn: zone.nameEn,
            distanceM: Math.round(distCenter),
            permitRequired: zone.cadPermitRequired,
          });
        }
      }
    }
  }

  const maxAltitudeAglM = Number(
    Math.max(...points.map(p => p.altM), params.slopeHeightM).toFixed(1)
  );
  const exceeds90mCap = maxAltitudeAglM > 90; // Cap. 448G 300 ft ≈ 91.4m AGL limit for Category A2

  const collisionWarnings: string[] = [];
  if (params.standoffDistM < 4.5) {
    collisionWarnings.push(
      `贴坡法向安全距仅 ${params.standoffDistM.toFixed(1)}m（低于 4.5m 推荐包络），存在枝叶/锚杆/灯柱碰擦风险。`
    );
  }
  if (exceeds90mCap) {
    collisionWarnings.push(
      `最高航点相对高度 ${maxAltitudeAglM}m 超过香港《小型无人机令》90m (300ft) 标准高度上限，须申请进阶操作许可。`
    );
  }
  const lowPoints = points.filter(p => p.altM < 3.0);
  if (lowPoints.length > 0) {
    collisionWarnings.push(
      `检测到 ${lowPoints.length} 个低空航点低于 3.0m AGL，建议现场确认坡脚行人通道与护栏净空。`
    );
  }

  const overlappingZones = Array.from(overlapMap.values());
  let airspaceStatus: AirspaceAndCollisionReport["airspaceStatus"] = "cleared_a1_a2";
  let cadComplianceTier: AirspaceAndCollisionReport["cadComplianceTier"] = "standard_a1_a2";
  const requiredPermits: string[] = ["SUA 遥控驾驶员注册及操作手册 (Cap. 448G)"];

  if (overlappingZones.length > 0) {
    airspaceStatus = "restricted_rfz_overlap";
    cadComplianceTier = "restricted_rfz";
    for (const oz of overlappingZones) {
      requiredPermits.push(oz.permitRequired);
    }
  } else if (nearestEdgeDist <= 500 || exceeds90mCap) {
    airspaceStatus = "caution_buffer_500m";
    cadComplianceTier = "advanced_ac002";
    requiredPermits.push("CAD AC-002 进阶操作许可（近禁飞区缓冲带或高空/市区近距）");
  }

  return {
    airspaceStatus,
    cadComplianceTier,
    nearestRfzName: nearestZone.nameZh,
    nearestRfzDistanceM: Math.max(0, nearestEdgeDist),
    overlappingZones,
    maxAltitudeAglM,
    minStandoffM: params.standoffDistM,
    exceeds90mCap,
    collisionRiskCount: collisionWarnings.length,
    collisionWarnings,
    requiredPermits,
  };
}
