import React, { useState } from "react";
import { Eye, EyeOff, ZoomIn, ZoomOut } from "lucide-react";
import { DEFECT_CATEGORIES, type DefectCategoryKey } from "@shared/reconai";

export interface AnnotatorFinding {
  id: number;
  findingCode: string;
  aiCategory: string;
  reviewedCategory?: string | null;
  confidence: number;
  bboxJson: { x: number; y: number; w: number; h: number };
  reviewStatus: string;
}

interface BboxAnnotatorProps {
  imageUrl: string;
  fileName: string;
  findings: AnnotatorFinding[];
  activeFindingId?: number | null;
  onSelectFinding?: (id: number) => void;
}

export function BboxAnnotator({
  imageUrl,
  fileName,
  findings,
  activeFindingId,
  onSelectFinding,
}: BboxAnnotatorProps) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [zoomed, setZoomed] = useState(false);

  return (
    <div className="bg-[#0B1420] rounded-lg overflow-hidden border border-[#223247]">
      <div className="px-3 py-2 bg-[#0E1B2A] border-b border-[#1E3248] flex items-center justify-between gap-2 text-xs text-slate-300">
        <span className="font-mono text-[11px] truncate text-slate-200">{fileName}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowBoxes(v => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#172A40] hover:bg-[#1E3550] text-[11px] text-slate-200"
          >
            {showBoxes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {showBoxes ? "隐藏检测框" : "显示检测框"}
          </button>
          <button
            type="button"
            onClick={() => setZoomed(z => !z)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#172A40] hover:bg-[#1E3550] text-[11px] text-slate-200"
          >
            {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
            {zoomed ? "还原" : "放大检查"}
          </button>
        </div>
      </div>

      <div className={`relative overflow-auto ${zoomed ? "max-h-[560px]" : ""}`}>
        <div className={`relative mx-auto ${zoomed ? "w-[155%]" : "w-full"}`}>
          <img
            src={imageUrl}
            alt={fileName}
            className="w-full h-auto block max-h-[460px] object-contain bg-[#09111B]"
          />

          {showBoxes && findings.length > 0 && (
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {findings.map(f => {
                const effCat = (
                  f.reviewedCategory && f.reviewedCategory !== "false_positive"
                    ? f.reviewedCategory
                    : f.aiCategory
                ) as DefectCategoryKey;
                const meta = DEFECT_CATEGORIES[effCat];
                const color = f.reviewStatus === "rejected_fp" ? "#94A3B8" : (meta?.color ?? "#D96B27");
                const isSelected = activeFindingId === f.id;
                const rawX = f.bboxJson?.x ?? 100;
                const rawY = f.bboxJson?.y ?? 100;
                const rawW = f.bboxJson?.w ?? 300;
                const rawH = f.bboxJson?.h ?? 300;
                const scale = Math.max(rawX, rawY, rawW, rawH) <= 1.05 ? 1000 : 1;
                const x = rawX * scale;
                const y = rawY * scale;
                const w = rawW * scale;
                const h = rawH * scale;

                return (
                  <g
                    key={f.id}
                    className="pointer-events-auto cursor-pointer"
                    onClick={() => onSelectFinding?.(f.id)}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      fill={color}
                      fillOpacity={isSelected ? 0.2 : 0.08}
                      stroke={color}
                      strokeWidth={isSelected ? 6 : 3.5}
                      strokeDasharray={effCat === "not_observable" ? "14 8" : undefined}
                    />
                    <rect
                      x={x}
                      y={Math.max(4, y - 36)}
                      width={Math.min(460, Math.max(210, w))}
                      height={34}
                      rx={4}
                      fill={color}
                    />
                    <text
                      x={x + 10}
                      y={Math.max(27, y - 12)}
                      fill="#FFFFFF"
                      fontSize="21"
                      fontFamily="IBM Plex Sans, Noto Sans SC, sans-serif"
                      fontWeight="600"
                    >
                      {meta?.zh ?? effCat} · {Math.round(f.confidence * 100)}%
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
