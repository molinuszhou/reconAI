import React, { useState } from "react";
import { RotateCw, Layers } from "lucide-react";
import { DEFECT_CATEGORIES, type DefectCategoryKey } from "@shared/reconai";

export interface Slope3DWaypoint {
  index: number;
  altitudeM: number;
  standoffM: number;
  zoneLabel: string;
}

export interface Slope3DPin {
  id: number;
  code: string;
  category: string;
  x: number; // 0..1 across width
  y: number; // 0..1 from toe(0) to crest(1)
  zoneLabel?: string;
}

interface Slope3DViewerProps {
  slopeNo: string;
  slopeHeightM: number;
  slopeAngleDeg: number;
  mode: "mission" | "findings";
  waypoints?: Slope3DWaypoint[];
  pins?: Slope3DPin[];
  activePinId?: number | null;
  onSelectPin?: (pinId: number) => void;
  accessPathNote?: string | null;
}

export function Slope3DViewer({
  slopeNo,
  slopeHeightM,
  slopeAngleDeg,
  mode,
  waypoints = [],
  pins = [],
  activePinId,
  onSelectPin,
  accessPathNote,
}: Slope3DViewerProps) {
  const [perspective, setPerspective] = useState<"iso" | "front">("iso");

  // Isometric projection helper for a normalized slope face (u: 0..1 along width, v: 0..1 from toe to crest, standoff: 0..1 forward)
  const proj = (u: number, v: number, standoffNorm = 0) => {
    if (perspective === "front") {
      const x = 70 + u * 340;
      const y = 245 - v * 165 - standoffNorm * 14;
      return { x, y };
    }
    // Isometric oblique view
    const baseX = 75 + u * 270;
    const depthX = v * 92 - standoffNorm * 62;
    const baseY = 252 - u * 16;
    const elevY = -v * 148 + standoffNorm * 32;
    return { x: baseX + depthX, y: baseY + elevY };
  };

  // Slope corners
  const toeL = proj(0, 0);
  const toeR = proj(1, 0);
  const crestR = proj(1, 1);
  const crestL = proj(0, 1);
  // Berm mid-line
  const bermL = proj(0, 0.52);
  const bermR = proj(1, 0.52);
  // Stepped channel line along u=0.52
  const stepBot = proj(0.52, 0.02);
  const stepTop = proj(0.52, 0.98);
  // Maintenance stair path on left flank u=0.1
  const stairBot = proj(0.1, 0);
  const stairTop = proj(0.1, 1);

  const wpCoords = waypoints.map((wp, idx) => {
    const rowCount = Math.max(1, Math.ceil(waypoints.length / 4));
    const row = Math.floor(idx / 4);
    const colInRow = idx % 4;
    const serpentineCol = row % 2 === 0 ? colInRow : 3 - colInRow;
    const u = 0.12 + (serpentineCol / 3) * 0.76;
    const v = Math.min(0.95, Math.max(0.08, wp.altitudeM / Math.max(10, slopeHeightM + 8)));
    return { ...wp, ...proj(u, v, 0.62) };
  });

  return (
    <div className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-[#0284C7] shrink-0" />
          <span className="text-xs font-semibold text-[#081224] truncate">
            3D 边坡上下文模型 · <span className="font-mono">{slopeNo}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#526275]">
            H={slopeHeightM}m / θ={slopeAngleDeg}°
          </span>
          <button
            type="button"
            onClick={() => setPerspective(p => (p === "iso" ? "front" : "iso"))}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-white border border-[#D8E4F2] hover:bg-slate-50 text-[#081224]"
          >
            <RotateCw className="w-3 h-3" />
            {perspective === "iso" ? "切至正立面" : "切至 3D 等轴测"}
          </button>
        </div>
      </div>

      <div className="topo-grid-bg p-2">
        <svg viewBox="0 0 480 285" className="w-full h-[250px] block select-none">
          {/* Crest Plateau */}
          <polygon
            points={`${crestL.x},${crestL.y} ${crestR.x},${crestR.y} ${crestR.x + 28},${crestR.y - 14} ${crestL.x + 28},${crestL.y - 14}`}
            fill="#DDE7DF"
            stroke="#94A89B"
            strokeWidth="1"
          />
          {/* Main Slope Face */}
          <polygon
            points={`${toeL.x},${toeL.y} ${toeR.x},${toeR.y} ${crestR.x},${crestR.y} ${crestL.x},${crestL.y}`}
            fill="#E7EEE9"
            stroke="#64748B"
            strokeWidth="1.4"
          />
          {/* Toe Pavement Strip */}
          <polygon
            points={`${toeL.x},${toeL.y} ${toeR.x},${toeR.y} ${toeR.x - 18},${toeR.y + 18} ${toeL.x - 18},${toeL.y + 18}`}
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1"
          />

          {/* Drainage Channels (Blue Engineering Lines) */}
          {/* Crest Channel */}
          <line
            x1={crestL.x + 4}
            y1={crestL.y + 4}
            x2={crestR.x - 4}
            y2={crestR.y + 4}
            stroke="#0284C7"
            strokeWidth="3"
          />
          {/* Berm Channel */}
          <line
            x1={bermL.x + 2}
            y1={bermL.y}
            x2={bermR.x - 2}
            y2={bermR.y}
            stroke="#0284C7"
            strokeWidth="2.6"
            strokeDasharray="6 2"
          />
          {/* Toe U-Channel */}
          <line
            x1={toeL.x + 4}
            y1={toeL.y - 4}
            x2={toeR.x - 4}
            y2={toeR.y - 4}
            stroke="#0369A1"
            strokeWidth="3.2"
          />
          {/* Stepped Channel */}
          <line
            x1={stepBot.x}
            y1={stepBot.y}
            x2={stepTop.x}
            y2={stepTop.y}
            stroke="#0284C7"
            strokeWidth="3"
          />

          {/* Weepholes row */}
          {[0.24, 0.36, 0.66, 0.78, 0.88].map((u, idx) => {
            const p = proj(u, 0.22);
            return (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r="2.8"
                fill="#081224"
                opacity="0.7"
              />
            );
          })}

          {/* Maintenance Access Stairway (Dashed Orange Path) */}
          <line
            x1={stairBot.x}
            y1={stairBot.y}
            x2={stairTop.x}
            y2={stairTop.y}
            stroke="#0382F9"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <text
            x={stairBot.x - 16}
            y={stairBot.y + 13}
            className="fill-[#B45309] text-[9px] font-medium"
          >
            维修梯道
          </text>

          {/* Engineering Labels */}
          <text x={crestR.x - 52} y={crestR.y - 4} className="fill-[#0369A1] text-[9px] font-medium">
            坡顶截水沟
          </text>
          <text x={bermR.x - 52} y={bermR.y - 4} className="fill-[#0369A1] text-[9px] font-medium">
            马道排水渠
          </text>
          <text x={toeR.x - 62} y={toeR.y + 13} className="fill-[#0369A1] text-[9px] font-medium">
            坡脚 U 型渠
          </text>

          {/* Mode A: DJI Mission 3D Waypoints & Flight Path */}
          {mode === "mission" && wpCoords.length > 0 && (
            <g>
              <polyline
                fill="none"
                stroke="#0382F9"
                strokeWidth="2"
                strokeDasharray="5 3"
                points={wpCoords.map(w => `${w.x},${w.y}`).join(" ")}
              />
              {wpCoords.map(w => (
                <g key={w.index}>
                  <circle
                    cx={w.x}
                    cy={w.y}
                    r="4.5"
                    fill="#081224"
                    stroke="#38BDF8"
                    strokeWidth="1.6"
                  />
                  <text
                    x={w.x + 6}
                    y={w.y + 3}
                    className="fill-[#081224] font-mono text-[8.5px] font-semibold"
                  >
                    W{w.index + 1}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Mode B: 3D Defect Findings Pins */}
          {mode === "findings" &&
            pins.map(pin => {
              const pt = proj(
                Math.min(0.95, Math.max(0.05, pin.x)),
                Math.min(0.95, Math.max(0.05, pin.y))
              );
              const meta = DEFECT_CATEGORIES[pin.category as DefectCategoryKey];
              const color = meta?.color ?? "#475569";
              const isSelected = activePinId === pin.id;
              return (
                <g
                  key={pin.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  className="cursor-pointer"
                  onClick={() => onSelectPin?.(pin.id)}
                >
                  {isSelected && <circle r="13" fill={color} opacity="0.22" />}
                  <circle
                    r={isSelected ? 7 : 5.5}
                    fill={color}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <rect
                    x="8"
                    y="-10"
                    width="64"
                    height="15"
                    rx="2.5"
                    fill={isSelected ? "#081224" : "rgba(255,255,255,0.92)"}
                    stroke={color}
                    strokeWidth="0.9"
                  />
                  <text
                    x="12"
                    y="0.5"
                    className={`font-mono text-[8.5px] font-semibold ${
                      isSelected ? "fill-white" : "fill-[#081224]"
                    }`}
                  >
                    {pin.code.slice(-9)}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      {accessPathNote && (
        <div className="px-3.5 py-2 bg-[#FFF9F2] border-t border-[#F3D8BE] text-[11px] text-[#7C3F14]">
          <span className="font-semibold">维护接近路径提示：</span>
          {accessPathNote}
        </div>
      )}
    </div>
  );
}
