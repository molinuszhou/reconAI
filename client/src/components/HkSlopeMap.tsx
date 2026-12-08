import React, { useState } from "react";
import { MapPin, Compass } from "lucide-react";

export interface MapSlopeItem {
  id: number;
  slopeNo: string;
  name: string;
  district: string;
  ownership: string;
  consequenceCategory: string;
  latitude: number;
  longitude: number;
  slopeHeightM: number;
  slopeAngleDeg: number;
  cadAirspaceZone: string;
}

interface HkSlopeMapProps {
  slopes: MapSlopeItem[];
  selectedSlopeId?: number | null;
  onSelectSlope?: (slope: MapSlopeItem) => void;
}

// Bounding box covering HK Island, Kowloon, Sha Tin, Tsuen Wan, Tai Po
const LON_MIN = 114.08;
const LON_MAX = 114.27;
const LAT_MIN = 22.21;
const LAT_MAX = 22.46;

function project(lat: number, lon: number, width: number, height: number) {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * width;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * height;
  return { x: Math.max(24, Math.min(width - 24, x)), y: Math.max(24, Math.min(height - 24, y)) };
}

export function HkSlopeMap({ slopes, selectedSlopeId, onSelectSlope }: HkSlopeMapProps) {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const W = 640;
  const H = 340;

  const activeSlope =
    slopes.find(s => s.id === hoveredId) ??
    slopes.find(s => s.id === selectedSlopeId) ??
    slopes[0];

  const pinColor = (cat: string) => {
    if (cat === "cat1") return "#C82829";
    if (cat === "cat2") return "#D96B27";
    return "#0284C7";
  };

  return (
    <div className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-[#D8E4F2] flex items-center justify-between gap-2 bg-[#FAFBFD]">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#0284C7]" />
          <span className="text-sm font-semibold text-[#081224]">
            香港登记人造斜坡地理分布（CEDD / HK80-WGS84 坐标）
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#526275]">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C82829]" /> Cat 1
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D96B27]" /> Cat 2
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> Cat 3
          </span>
        </div>
      </div>

      <div className="relative bg-[#EBF2F7]">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[300px] sm:h-[320px] block select-none">
          <defs>
            <pattern id="hkGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#CBD8E6"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#hkGrid)" />

          {/* Simplified Stylized Geographic Landmasses of Hong Kong */}
          {/* New Territories & Kowloon Peninsula */}
          <path
            d="M 10,10 L 630,10 L 630,185 L 555,195 L 490,170 L 420,175 L 360,210 L 310,235 L 260,222 L 220,192 L 155,190 L 90,155 L 40,170 L 10,140 Z"
            fill="#F4F6F4"
            stroke="#B6C6D6"
            strokeWidth="1.2"
          />
          {/* Tolo Harbour Water Inlet */}
          <path
            d="M 435,90 Q 485,78 555,58 L 620,66 Q 545,104 445,126 Q 418,112 435,90 Z"
            fill="#DCE9F3"
            stroke="#B6C6D6"
            strokeWidth="0.9"
          />
          {/* Hong Kong Island */}
          <path
            d="M 162,258 Q 218,242 292,248 Q 375,244 432,262 Q 465,286 435,314 Q 368,325 290,320 Q 218,314 176,294 Q 150,275 162,258 Z"
            fill="#F4F6F4"
            stroke="#B6C6D6"
            strokeWidth="1.3"
          />
          {/* Tsing Yi & Lantau edge */}
          <path
            d="M 96,192 Q 132,188 144,212 Q 130,232 102,226 Q 84,212 96,192 Z"
            fill="#F4F6F4"
            stroke="#B6C6D6"
            strokeWidth="1.1"
          />

          {/* Geographic labels */}
          <text x="275" y="236" className="fill-[#5E7A94] text-[10px] font-mono tracking-wider">
            VICTORIA HARBOUR 维多利亚港
          </text>
          <text x="255" y="295" className="fill-[#7A8C9E] text-[10px] font-medium">
            香港岛 Hong Kong Island
          </text>
          <text x="285" y="188" className="fill-[#7A8C9E] text-[10px] font-medium">
            九龙 Kowloon
          </text>
          <text x="330" y="96" className="fill-[#7A8C9E] text-[10px] font-medium">
            新界 New Territories (沙田 / 大埔)
          </text>
          <text x="86" y="138" className="fill-[#7A8C9E] text-[10px] font-medium">
            荃湾 Tsuen Wan
          </text>

          {/* Coordinate Ticks */}
          <text x="12" y="332" className="fill-[#64748B] text-[9px] font-mono">
            22.21°N, 114.08°E
          </text>
          <text x="530" y="22" className="fill-[#64748B] text-[9px] font-mono">
            22.46°N, 114.27°E
          </text>

          {/* Slope Markers */}
          {slopes.map(s => {
            const pt = project(s.latitude, s.longitude, W, H);
            const isSelected = s.id === selectedSlopeId || s.id === hoveredId;
            const color = pinColor(s.consequenceCategory);
            return (
              <g
                key={s.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectSlope?.(s)}
              >
                {isSelected && (
                  <circle r="15" fill={color} opacity="0.2">
                    <animate attributeName="r" values="10;18;10" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle
                  r={isSelected ? 7.5 : 6}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <g transform="translate(10, -7)">
                  <rect
                    x="0"
                    y="-9"
                    width="94"
                    height="17"
                    rx="3"
                    fill={isSelected ? "#081224" : "rgba(255,255,255,0.92)"}
                    stroke={isSelected ? "#081224" : "#CBD5E1"}
                    strokeWidth="0.8"
                  />
                  <text
                    x="5"
                    y="3"
                    className={`font-mono text-[9.5px] font-medium ${
                      isSelected ? "fill-white" : "fill-[#081224]"
                    }`}
                  >
                    {s.slopeNo}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Bottom Info Strip for Active Slope */}
        {activeSlope && (
          <div className="px-4 py-2.5 bg-white border-t border-[#D8E4F2] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />
              <span className="font-mono font-semibold text-[#081224]">{activeSlope.slopeNo}</span>
              <span className="text-[#334155] truncate">{activeSlope.name}</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#526275] tabular-nums">
              <span>{activeSlope.district}</span>
              <span>高 {activeSlope.slopeHeightM}m / {activeSlope.slopeAngleDeg}°</span>
              <span>
                {activeSlope.latitude.toFixed(4)}°N, {activeSlope.longitude.toFixed(4)}°E
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
