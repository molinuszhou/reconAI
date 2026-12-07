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

/**
 * Official Hong Kong Lands Department SatRef Continuous Operating Reference Stations (CORS)
 * Reference: https://www.geodetic.gov.hk/en/satref/satref.htm
 */
export const HK_SATREF_STATIONS: SatRefStation[] = [
  {
    code: "HKSC",
    nameZh: "京士柏基准站 (九龙/港岛中环推荐)",
    nameEn: "King's Park CORS",
    mountpoint: "HKSC_RTCM32",
    latitude: 22.3222,
    longitude: 114.1412,
    region: "九龙 / 中西区",
    rtcmFormat: "RTCM 3.2 MSM4 (GPS+BDS+GLO+GAL)",
  },
  {
    code: "HKQT",
    nameZh: "鲗鱼涌基准站 (港岛东/渣甸山/南区推荐)",
    nameEn: "Quarry Bay CORS",
    mountpoint: "HKQT_RTCM32",
    latitude: 22.2911,
    longitude: 114.2132,
    region: "港岛东 / 湾仔",
    rtcmFormat: "RTCM 3.2 MSM4 (GPS+BDS+GLO+GAL)",
  },
  {
    code: "HKST",
    nameZh: "沙田基准站 (沙田/九龙塘/西贡推荐)",
    nameEn: "Sha Tin CORS",
    mountpoint: "HKST_RTCM32",
    latitude: 22.3953,
    longitude: 114.1842,
    region: "新界东 / 沙田",
    rtcmFormat: "RTCM 3.2 MSM4 (GPS+BDS+GLO+GAL)",
  },
  {
    code: "HKSL",
    nameZh: "小榄基准站 (新界西/屯门推荐)",
    nameEn: "Siu Lam CORS",
    mountpoint: "HKSL_RTCM32",
    latitude: 22.3720,
    longitude: 113.9280,
    region: "新界西",
    rtcmFormat: "RTCM 3.2 MSM4 (GPS+BDS+GLO+GAL)",
  },
  {
    code: "HKFN",
    nameZh: "粉岭基准站 (北区/大埔推荐)",
    nameEn: "Fanling CORS",
    mountpoint: "HKFN_RTCM32",
    latitude: 22.4947,
    longitude: 114.1382,
    region: "新界北",
    rtcmFormat: "RTCM 3.2 MSM4 (GPS+BDS+GLO+GAL)",
  },
  {
    code: "HKVRS",
    nameZh: "全港虚拟参考站 VRS (长基线推荐)",
    nameEn: "HK SatRef VRS Network",
    mountpoint: "VRS_RTCM32",
    latitude: 22.3193,
    longitude: 114.1694,
    region: "全港覆盖",
    rtcmFormat: "RTCM 3.2 VRS MSM7 (需上报 GGA)",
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
