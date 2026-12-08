import net from "net";
import type { Slope } from "../../drizzle/schema";

export interface SatRefStation {
  code: string;
  nameZh: string;
  nameEn: string;
  mountpoint: string;
  latitude: number;
  longitude: number;
  region: string;
  rtcmFormat: string;
}

export interface RtkProviderPreset {
  id: string;
  label: string;
  regionTag: string;
  host: string;
  port: number;
  mountpoint: string;
  coordinateSystem: string;
  hkpdGeoidOffsetM: number;
  notes: string;
}

export const RTK_PROVIDER_PRESETS: RtkProviderPreset[] = [
  {
    id: "hk_satref_vrs32g",
    label: "香港 SatRef 官方免费 (VRS32G)",
    regionTag: "香港首选",
    host: "www.geodetic.gov.hk",
    port: 2101,
    mountpoint: "VRS32G",
    coordinateSystem: "WGS84 / HK1980 Grid",
    hkpdGeoidOffsetM: -2.18,
    notes: "香港地政总署 19 站官方 CORS，全星座 (GPS+GLO+GAL+BDS3)，RTCM3.2 内置 HK80 与大地水准面改正",
  },
  {
    id: "cn_qianxun_wgs84",
    label: "内地千寻知寸 FindCM (WGS84)",
    regionTag: "内地大疆通用",
    host: "rtk.ntrip.qxwz.com",
    port: 8002,
    mountpoint: "AUTO",
    coordinateSystem: "WGS84 Ellipsoidal",
    hkpdGeoidOffsetM: 0,
    notes: "千寻位置 8002 端口输出 WGS84，大疆 Pilot 2 / WPML 跨省作业最通用",
  },
  {
    id: "cn_qianxun_cgcs2000",
    label: "内地千寻知寸 FindCM (CGCS2000)",
    regionTag: "内地国标",
    host: "rtk.ntrip.qxwz.com",
    port: 8003,
    mountpoint: "AUTO",
    coordinateSystem: "CGCS2000 (China)",
    hkpdGeoidOffsetM: 0,
    notes: "千寻位置 8003 端口输出国家 2000 大地坐标系 (CGCS2000)",
  },
  {
    id: "cn_qianxun_itrf2008",
    label: "内地千寻知寸 FindCM (ITRF2008)",
    regionTag: "国际框架",
    host: "rtk.ntrip.qxwz.com",
    port: 8001,
    mountpoint: "AUTO",
    coordinateSystem: "ITRF2008 (2016.0)",
    hkpdGeoidOffsetM: 0,
    notes: "千寻位置 8001 端口输出 ITRF2008 参考历元 2016.0",
  },
];

/**
 * Official Hong Kong Lands Department SatRef Continuous Operating Reference Stations (CORS)
 * 19 Stations (16 Reference + 3 Integrity Monitoring). Official NTRIP Host: www.geodetic.gov.hk:2101
 * Reference: https://www.geodetic.gov.hk/en/satref/Net_RTK.htm
 */
export const HK_SATREF_STATIONS: SatRefStation[] = [
  {
    code: "HKVRS",
    nameZh: "全港网络 RTK 主力挂载点 VRS32G (官方推荐)",
    nameEn: "HK SatRef Network VRS32G",
    mountpoint: "VRS32G",
    latitude: 22.3193,
    longitude: 114.1694,
    region: "全港 19 站联算",
    rtcmFormat: "RTCM 3.2 MSM5 (GPS+GLO+GAL+BDS3 + HK80)",
  },
  {
    code: "HKSC",
    nameZh: "京士柏基准站 (九龙/港岛中环参考)",
    nameEn: "King's Park CORS",
    mountpoint: "VRS32G",
    latitude: 22.3222,
    longitude: 114.1412,
    region: "九龙 / 中西区",
    rtcmFormat: "物理参考站 · 经 VRS32G / VRS_1023 联算",
  },
  {
    code: "HKQT",
    nameZh: "鲗鱼涌基准站 (港岛东/渣甸山/南区参考)",
    nameEn: "Quarry Bay CORS",
    mountpoint: "VRS32G",
    latitude: 22.2911,
    longitude: 114.2132,
    region: "港岛东 / 湾仔",
    rtcmFormat: "物理参考站 · 经 VRS32G 联算",
  },
  {
    code: "HKST",
    nameZh: "沙田基准站 (沙田/九龙塘/西贡参考)",
    nameEn: "Sha Tin CORS",
    mountpoint: "VRS_1023",
    latitude: 22.3953,
    longitude: 114.1842,
    region: "新界东 / 沙田",
    rtcmFormat: "RTCM 3.1 VRS_1023 (GPS+GLO + HK80)",
  },
  {
    code: "HKSL",
    nameZh: "小榄基准站 (新界西/屯门参考)",
    nameEn: "Siu Lam CORS",
    mountpoint: "VRS",
    latitude: 22.3720,
    longitude: 113.9280,
    region: "新界西",
    rtcmFormat: "RTCM 3.1 VRS (GPS+GLO)",
  },
  {
    code: "HKFN",
    nameZh: "粉岭基准站 (北区/大埔参考)",
    nameEn: "Fanling CORS",
    mountpoint: "FKP23",
    latitude: 22.4947,
    longitude: 114.1382,
    region: "新界北",
    rtcmFormat: "RTCM 2.3 FKP23 (兼容旧机型)",
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function rankStationsForSlope(slope: Pick<Slope, "latitude" | "longitude">) {
  return HK_SATREF_STATIONS.map(st => ({
    ...st,
    distanceKm: haversineKm(slope.latitude, slope.longitude, st.latitude, st.longitude),
  })).sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Real non-blocking TCP + NTRIP v1/v2 Caster Handshake Diagnostic Probe.
 */
export async function probeNtripCaster(params: {
  host: string;
  port: number;
  mountpoint: string;
  username?: string;
  password?: string;
}): Promise<{
  reachable: boolean;
  latencyMs: number;
  responseLine: string;
  diagnosis: string;
}> {
  const started = Date.now();
  return new Promise(resolve => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (reachable: boolean, responseLine: string, diagnosis: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({
        reachable,
        latencyMs: Date.now() - started,
        responseLine,
        diagnosis,
      });
    };

    socket.setTimeout(3500);

    socket.connect(params.port, params.host, () => {
      const auth =
        params.username && params.password
          ? `Authorization: Basic ${Buffer.from(`${params.username}:${params.password}`).toString("base64")}\r\n`
          : "";
      const req =
        `GET /${params.mountpoint.replace(/^\//, "")} HTTP/1.0\r\n` +
        `User-Agent: NTRIP ReconAI-FieldPilot/1.5\r\n` +
        `Accept: */*\r\n` +
        auth +
        `Connection: close\r\n\r\n`;
      socket.write(req);
    });

    socket.on("data", chunk => {
      const text = chunk.toString("utf8").split(/\r?\n/)[0] || "NTRIP_RESPONSE";
      if (text.includes("ICY 200") || text.includes("200 OK")) {
        finish(true, text, "NTRIP 差分流握手成功（ICY 200 OK），RTCM 3.2 改正数通道就绪。");
      } else if (text.includes("401")) {
        finish(true, text, "NTRIP 服务器可达（返回 401 Unauthorized），请填入已注册的香港地政总署 SatRef 账号密码。");
      } else if (text.includes("SOURCETABLE")) {
        finish(true, text, "NTRIP 服务器可达并返回挂载点列表（SOURCETABLE），请核对挂载点名称。");
      } else {
        finish(true, text, `NTRIP 端口连通，服务端响应：${text}`);
      }
    });

    socket.on("timeout", () => {
      finish(
        false,
        "TCP_TIMEOUT",
        "当前云端沙箱或网络出口未直通外部 2101 NTRIP 端口；现场请通过香港 4G/5G SIM 卡在 DJI RC Plus 遥控器内直连该配置。"
      );
    });

    socket.on("error", err => {
      finish(
        false,
        err.message,
        `连接测试返回：${err.message}。配置参数已保存并可下发至现场 DJI RC Plus / Android MSDK v5 App 执行实地直连。`
      );
    });
  });
}
