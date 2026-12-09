import React, { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import {
  DefectCategoryBadge,
  DRAINAGE_ELEMENT_LABELS,
} from "@/components/DefectBadge";
import {
  GitCompareArrows,
  ShieldAlert,
  ArrowRight,
  PlusCircle,
  Repeat,
  CheckCircle2,
  EyeOff,
} from "lucide-react";

const CHANGE_META = {
  new_observed: {
    zh: "最新批次新观察到",
    cls: "bg-rose-50 text-rose-800 border-rose-200",
    icon: PlusCircle,
  },
  persistent: {
    zh: "两期持续观察到",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Repeat,
  },
  cleared_or_absent: {
    zh: "基线存在 / 最新未检出",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: CheckCircle2,
  },
  not_observable: {
    zh: "不可观测 (遮蔽/盲区)",
    cls: "bg-slate-100 text-slate-700 border-slate-300",
    icon: EyeOff,
  },
};

export default function Compare() {
  const { data: slopes = [] } = trpc.slopes.list.useQuery();

  const urlSlopeId = useMemo(() => {
    const p = new URLSearchParams(window.location.search).get("slopeId");
    return p ? Number(p) : null;
  }, []);

  const [slopeId, setSlopeId] = useState<number>(0);
  const [baselineId, setBaselineId] = useState<number | undefined>(undefined);
  const [targetId, setTargetId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (slopes.length > 0 && slopeId === 0) {
      const target = slopes.find(s => s.id === urlSlopeId) ?? slopes[0];
      setSlopeId(target.id);
    }
  }, [slopes, slopeId, urlSlopeId]);

  const { data, isLoading } = trpc.compare.bySlope.useQuery(
    {
      slopeId,
      baselineInspectionId: baselineId,
      targetInspectionId: targetId,
    },
    { enabled: slopeId > 0 }
  );

  const counts = useMemo(() => {
    const d = data?.deltas ?? [];
    return {
      newObserved: d.filter(x => x.changeType === "new_observed").length,
      persistent: d.filter(x => x.changeType === "persistent").length,
      cleared: d.filter(x => x.changeType === "cleared_or_absent").length,
      notObs: d.filter(x => x.changeType === "not_observable").length,
    };
  }, [data?.deltas]);

  return (
    <AppShell
      title="同一斜坡多次巡检历史对比"
      subtitle="纵向追踪不同批次（如汛前常规巡检 vs 暴雨后复巡）的排水设施可见变化，严格区分“视觉变化观察”与“工程结论”"
      badge="Longitudinal Visual Diff"
    >
      <div className="space-y-5">
        {/* Controls */}
        <div className="bg-white border border-[#D8E4F2] rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">选择香港登记斜坡</span>
            <select
              value={slopeId}
              onChange={e => {
                setSlopeId(Number(e.target.value));
                setBaselineId(undefined);
                setTargetId(undefined);
              }}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white"
            >
              {slopes.map(s => (
                <option key={s.id} value={s.id}>
                  {s.slopeNo} — {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">基线巡检批次 (Baseline)</span>
            <select
              value={data?.baseline?.id ?? ""}
              onChange={e => setBaselineId(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white"
            >
              {(data?.inspections ?? []).map(i => (
                <option key={i.id} value={i.id}>
                  {i.inspectionDate} · {i.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">目标巡检批次 (Target)</span>
            <select
              value={data?.target?.id ?? ""}
              onChange={e => setTargetId(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white"
            >
              {(data?.inspections ?? []).map(i => (
                <option key={i.id} value={i.id}>
                  {i.inspectionDate} · {i.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Boundary Reminder */}
        <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2.5 text-xs">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>纵向视觉对比合规说明：</strong>
            下表仅呈现两期航片在排水构件表层的<strong>可见视觉变化观察（Visual Change Observations）</strong>，受拍摄光照、季节植被与云台角度影响，<strong>不直接等同于已确认的岩土工程恶化或清理完工结论</strong>；须结合维护施工记录与合资格人员现场复核。
          </div>
        </div>

        {isLoading || !data ? (
          <div className="p-8 bg-white border border-[#D8E4F2] rounded-lg text-center text-xs text-[#526275]">
            正在加载多次巡检对比数据...
          </div>
        ) : data.inspections.length === 0 ? (
          <div className="p-8 bg-white border border-[#D8E4F2] rounded-lg text-center text-xs text-[#526275]">
            斜坡 {data.slope?.slopeNo} 暂无历史巡检批次，请先创建巡检批次并上传影像。
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <DeltaStat label="最新批次新观察到" value={counts.newObserved} color="#C82829" />
              <DeltaStat label="两期持续观察到" value={counts.persistent} color="#0382F9" />
              <DeltaStat label="基线有 / 最新未见" value={counts.cleared} color="#15803D" />
              <DeltaStat label="不可观测 (Not Observable)" value={counts.notObs} color="#475569" />
            </div>

            {/* Comparison Banner */}
            {data.baseline && data.target && (
              <div className="bg-white border border-[#D8E4F2] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-mono text-[#526275]">BASELINE</span>
                  <div className="font-semibold text-[#081224]">
                    {data.baseline.inspectionDate} · {data.baseline.title}
                  </div>
                  <div className="font-mono text-[11px] text-[#526275]">
                    {data.baseline.batchCode} · 有效检出 {data.baselineFindingsCount} 项
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#0284C7] hidden sm:block" />
                <div className="sm:text-right">
                  <span className="text-[10px] uppercase font-mono text-[#0284C7]">TARGET</span>
                  <div className="font-semibold text-[#081224]">
                    {data.target.inspectionDate} · {data.target.title}
                  </div>
                  <div className="font-mono text-[11px] text-[#526275]">
                    {data.target.batchCode} · 有效检出 {data.targetFindingsCount} 项
                  </div>
                </div>
              </div>
            )}

            {/* Interactive Before/After Curtain Visual Slider */}
            {(() => {
              const pair = data.deltas.find(d => d.baselineImageUrl && d.targetImageUrl);
              const fallbackBefore =
                pair?.baselineImageUrl || data.deltas.find(d => d.baselineImageUrl)?.baselineImageUrl;
              const fallbackAfter =
                pair?.targetImageUrl || data.deltas.find(d => d.targetImageUrl)?.targetImageUrl;
              if (!fallbackBefore || !fallbackAfter) return null;
              return (
                <div className="bg-white border border-[#D8E4F2] rounded-lg p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-semibold text-[#081224]">
                      交互式前后影像卷帘对比 (Before / After Curtain Slider)
                    </div>
                    <span className="font-mono text-[11px] text-[#0284C7]">
                      左右拖动中央滑块，逐像素核查两期排水设施表层变化
                    </span>
                  </div>
                  <BeforeAfterSlider
                    beforeUrl={fallbackBefore}
                    afterUrl={fallbackAfter}
                    beforeLabel={data.baseline?.inspectionDate ?? "Baseline"}
                    afterLabel={data.target?.inspectionDate ?? "Target"}
                  />
                </div>
              );
            })()}

            {/* Side-by-side Delta Cards */}
            <div className="space-y-3.5">
              {data.deltas.map(row => {
                const meta = CHANGE_META[row.changeType];
                const Icon = meta.icon;
                return (
                  <div
                    key={row.key}
                    className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-[#D8E4F2] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <GitCompareArrows className="w-4 h-4 text-[#0284C7]" />
                        <span className="font-semibold text-[#081224]">
                          {DRAINAGE_ELEMENT_LABELS[row.drainageElement] ?? row.drainageElement}
                        </span>
                        <DefectCategoryBadge category={row.category} />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${meta.cls}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {meta.zh}
                      </span>
                    </div>

                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Baseline Column */}
                      <div className="p-3 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] space-y-2">
                        <div className="font-mono text-[10px] text-[#526275]">
                          基线期 ({data.baseline?.inspectionDate})
                        </div>
                        {row.baselineFinding ? (
                          <div className="flex gap-3">
                            {row.baselineImageUrl && (
                              <img
                                src={row.baselineImageUrl}
                                alt="baseline"
                                className="w-24 h-20 object-cover rounded border border-[#D8E4F2] shrink-0"
                              />
                            )}
                            <div className="space-y-1">
                              <div className="font-mono text-[11px] font-semibold text-[#081224]">
                                {row.baselineFinding.findingCode}
                              </div>
                              <p className="text-[#334155] leading-snug">
                                {row.baselineFinding.vlmEvidenceDesc}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[#64748B] italic py-4">
                            基线批次未在当前排水构件观察到该项可见异常
                          </div>
                        )}
                      </div>

                      {/* Target Column */}
                      <div className="p-3 rounded-md border border-[#E2E8F0] bg-white space-y-2">
                        <div className="font-mono text-[10px] text-[#0284C7]">
                          最新期 ({data.target?.inspectionDate})
                        </div>
                        {row.targetFinding ? (
                          <div className="flex gap-3">
                            {row.targetImageUrl && (
                              <img
                                src={row.targetImageUrl}
                                alt="target"
                                className="w-24 h-20 object-cover rounded border border-[#D8E4F2] shrink-0"
                              />
                            )}
                            <div className="space-y-1">
                              <div className="font-mono text-[11px] font-semibold text-[#081224]">
                                {row.targetFinding.findingCode}
                              </div>
                              <p className="text-[#334155] leading-snug">
                                {row.targetFinding.vlmEvidenceDesc}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="text-emerald-700 italic py-4">
                            最新批次未检出该项（建议核对清淤/维修完工证明确认已处理）
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-2 bg-[#FAFBFD] border-t border-[#EDF1F6] text-[11px] text-[#526275]">
                      {row.note}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function DeltaStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white border border-[#D8E4F2] rounded-lg p-3.5">
      <div className="text-[#526275]">{label}</div>
      <div className="font-mono text-2xl font-bold mt-1 tabular-nums" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
