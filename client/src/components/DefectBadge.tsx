import React from "react";
import { DEFECT_CATEGORIES, type DefectCategoryKey } from "@shared/reconai";

export const SLOPE_ZONE_LABELS: Record<string, string> = {
  crest_channel: "坡顶截水沟 (Crest Channel)",
  berm_channel: "马道排水渠 (Berm Channel)",
  stepped_channel: "阶梯急流槽 (Stepped Channel)",
  toe_channel: "坡脚排水渠 (Toe Channel)",
  retaining_wall_weepholes: "挡土墙排水孔 (Weepholes)",
  catchpit: "集水井/沉砂井 (Catchpit)",
};

export const DRAINAGE_ELEMENT_LABELS: Record<string, string> = {
  u_channel: "U 型表面渠",
  stepped_channel: "阶梯急流渠",
  catchpit: "集水井/沉砂井",
  weephole: "排水孔口",
  berm_drain: "坡顶/马道截水沟",
};

export const OWNERSHIP_LABELS: Record<string, { zh: string; cls: string }> = {
  government: { zh: "政府负责 (Gov)", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  private: { zh: "私人权属 (Private)", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  mixed: { zh: "混合权属 (Mixed)", cls: "bg-violet-50 text-violet-800 border-violet-200" },
};

export const FEATURE_TYPE_LABELS: Record<string, string> = {
  cut_slope: "削土坡 (Cut Slope)",
  fill_slope: "填土坡 (Fill Slope)",
  retaining_wall: "挡土墙 (Retaining Wall)",
  disturbed_terrain: "扰动天然山坡 (Disturbed Terrain)",
};

export const CAD_ZONE_LABELS: Record<string, { zh: string; cls: string }> = {
  standard_a1_a2: { zh: "CAD 甲1/甲2类标准区", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  advanced_ac002: { zh: "CAD AC-002 进阶审批区", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  restricted_rfz: { zh: "CAD 限制飞行区 (RFZ)", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

export const REVIEW_STATUS_LABELS: Record<string, { zh: string; cls: string }> = {
  pending: { zh: "待复核", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  confirmed: { zh: "已确认", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  modified: { zh: "已修正分类", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  rejected_fp: { zh: "标记误报", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  not_observable: { zh: "不可观测", cls: "bg-slate-100 text-slate-700 border-slate-300" },
};

export function DefectCategoryBadge({
  category,
  showEnglish = false,
}: {
  category: string;
  showEnglish?: boolean;
}) {
  if (category === "false_positive") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
        误报 (False Positive)
      </span>
    );
  }
  const meta = DEFECT_CATEGORIES[category as DefectCategoryKey];
  if (!meta) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
        {category}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium border"
      style={{
        backgroundColor: meta.bgTint,
        color: meta.color,
        borderColor: `${meta.color}33`,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      <span>{meta.zh}</span>
      {showEnglish && <span className="font-mono text-[10px] opacity-80">{meta.en}</span>}
    </span>
  );
}

export function ConsequenceBadge({ cat }: { cat: string }) {
  const styles: Record<string, { label: string; cls: string }> = {
    cat1: { label: "Cat 1 · 高生命后果", cls: "bg-rose-50 text-rose-800 border-rose-200" },
    cat2: { label: "Cat 2 · 中生命后果", cls: "bg-amber-50 text-amber-800 border-amber-200" },
    cat3: { label: "Cat 3 · 低生命后果", cls: "bg-teal-50 text-teal-800 border-teal-200" },
  };
  const s = styles[cat] ?? { label: cat, cls: "bg-slate-100 text-slate-700 border-slate-200" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${s.cls}`}>
      {s.label}
    </span>
  );
}
