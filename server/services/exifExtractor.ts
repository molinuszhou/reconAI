/**
 * Zero-dependency binary DJI XMP / EXIF metadata extractor.
 * Parses DJI Enterprise drone-dji XMP tags embedded in JPEG APP1 packets:
 * - drone-dji:GpsLatitude / GpsLongitude
 * - drone-dji:AbsoluteAltitude / RelativeAltitude
 * - drone-dji:GimbalPitchDegree / GimbalYawDegree
 * - drone-dji:RtkFlag (50 = RTK FIX, 34 = FLOAT, 16 = SINGLE)
 * - tiff:Model / xmp:CreateDate
 */

export interface ExtractedDjiExif {
  hasDjiXmp: boolean;
  cameraModel?: string;
  rtkFlag?: string;
  latitude?: number;
  longitude?: number;
  absoluteAltitudeM?: number;
  relativeAltitudeM?: number;
  gimbalPitchDeg?: number;
  gimbalYawDeg?: number;
  capturedAt?: string;
}

function parseAttrOrTag(xml: string, key: string): string | undefined {
  const attrRe = new RegExp(`${key}="([^"]+)"`, "i");
  const m1 = xml.match(attrRe);
  if (m1?.[1]) return m1[1].trim();
  const tagRe = new RegExp(`<${key}[^>]*>([^<]+)</${key}>`, "i");
  const m2 = xml.match(tagRe);
  if (m2?.[1]) return m2[1].trim();
  return undefined;
}

function parseNum(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/^\+/, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function mapRtkFlag(raw?: string): string | undefined {
  if (!raw) return undefined;
  if (raw === "50") return "RTK_FIX (50)";
  if (raw === "34") return "RTK_FLOAT (34)";
  if (raw === "16") return "GPS_SINGLE (16)";
  return `FLAG_${raw}`;
}

export function extractDjiExifMetadata(buffer: Buffer): ExtractedDjiExif {
  // Scan first 256 KB where JPEG APP1 XMP packet resides
  const sliceLen = Math.min(buffer.length, 262144);
  const text = buffer.subarray(0, sliceLen).toString("latin1");

  const xmpStart = text.indexOf("<x:xmpmeta");
  const xmpEnd = xmpStart >= 0 ? text.indexOf("</x:xmpmeta>", xmpStart) : -1;

  if (xmpStart < 0 || xmpEnd < 0) {
    return { hasDjiXmp: false };
  }

  const xml = text.slice(xmpStart, xmpEnd + "</x:xmpmeta>".length);
  const lat =
    parseNum(parseAttrOrTag(xml, "drone-dji:GpsLatitude")) ??
    parseNum(parseAttrOrTag(xml, "drone-dji:GpsLat"));
  const lng =
    parseNum(parseAttrOrTag(xml, "drone-dji:GpsLongitude")) ??
    parseNum(parseAttrOrTag(xml, "drone-dji:GpsLong"));
  const absAlt = parseNum(parseAttrOrTag(xml, "drone-dji:AbsoluteAltitude"));
  const relAlt = parseNum(parseAttrOrTag(xml, "drone-dji:RelativeAltitude"));
  const gimbalPitch = parseNum(parseAttrOrTag(xml, "drone-dji:GimbalPitchDegree"));
  const gimbalYaw = parseNum(parseAttrOrTag(xml, "drone-dji:GimbalYawDegree"));
  const rtkFlag = mapRtkFlag(parseAttrOrTag(xml, "drone-dji:RtkFlag"));
  const cameraModel =
    parseAttrOrTag(xml, "tiff:Model") || parseAttrOrTag(xml, "drone-dji:DroneModel");
  const capturedAt =
    parseAttrOrTag(xml, "xmp:CreateDate") || parseAttrOrTag(xml, "exif:DateTimeOriginal");

  const hasAny =
    lat !== undefined ||
    lng !== undefined ||
    absAlt !== undefined ||
    gimbalPitch !== undefined ||
    Boolean(cameraModel);

  return {
    hasDjiXmp: hasAny,
    cameraModel,
    rtkFlag,
    latitude: lat,
    longitude: lng,
    absoluteAltitudeM: absAlt,
    relativeAltitudeM: relAlt,
    gimbalPitchDeg: gimbalPitch !== undefined ? Math.round(gimbalPitch) : undefined,
    gimbalYawDeg: gimbalYaw !== undefined ? Math.round(gimbalYaw) : undefined,
    capturedAt,
  };
}
