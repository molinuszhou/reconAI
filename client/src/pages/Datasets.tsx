import React, { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { DefectCategoryBadge } from "@/components/DefectBadge";
import { DEFECT_CATEGORIES } from "@shared/reconai";
import { toast } from "sonner";
import {
  ExternalLink,
  Sparkles,
  Database,
  BookOpen,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

const DOMAIN_LABELS: Record<string, { zh: string; cls: string }> = {
  spatial_hk: { zh: "香港空间与斜坡基准数据", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  drainage_blockage: {
    zh: "排水口/涵洞堵塞视觉集",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  concrete_crack: {
    zh: "无人机/混凝土裂缝视觉集",
    cls: "bg-rose-50 text-rose-800 border-rose-200",
  },
  slope_hazard: { zh: "边坡灾害参照集", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

export default function Datasets() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = trpc.datasets.overview.useQuery();
  const [catFilter, setCatFilter] = useState<string>("all");
  const [targetInspectionId, setTargetInspectionId] = useState<number>(0);
  const [runningSampleId, setRunningSampleId] = useState<string | null>(null);

  useEffect(() => {
    if (data?.availableInspections?.length && targetInspectionId === 0) {
      setTargetInspectionId(data.availableInspections[0].id);
    }
  }, [data?.availableInspections, targetInspectionId]);

  const importAndAnalyze = trpc.inspections.importSampleImage.useMutation({
    onSuccess: () => {
      toast.success("已导入实景样本并完成实时两阶段 AI 推理！正在跳转至分析详情页...");
      setRunningSampleId(null);
      setLocation(`/inspections/${targetInspectionId}`);
    },
    onError: err => {
      toast.error(`导入推理失败：${err.message}`);
      setRunningSampleId(null);
    },
  });

  const filteredSamples = (data?.curatedSamples ?? []).filter(s =>
    catFilter === "all" ? true : s.primaryCategory === catFilter
  );

  return (
    <AppShell
      title="开源视觉与空间基础数据集中心"
      subtitle="整合互联网权威开源基础数据集（香港 CEDD/CSDI 空间基准 + Zenodo/UAV 排水堵塞与混凝土裂缝视觉集）及 9 张实景评测样本"
      badge="8 套互联网权威开源数据集"
    >
      {isLoading || !data ? (
        <div className="p-8 bg-white border border-[#DCE3EC] rounded-lg text-center text-xs text-[#526275]">
          正在加载开源数据集目录...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: 8 Curated Internet Open-Source Datasets */}
          <section className="bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#0D7A7A]" />
                <h2 className="text-sm font-semibold text-[#0E1B2A]">
                  已调研并接入的互联网开源基础数据集目录
                </h2>
              </div>
              <span className="text-[11px] text-[#526275]">
                涵盖空间台账底图、涵洞排水堵塞、无人机混凝土裂缝与暴雨杂物堆积预训练语料
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
              {data.catalog.map(ds => {
                const dom = DOMAIN_LABELS[ds.domain];
                return (
                  <div
                    key={ds.id}
                    className="border border-[#DCE3EC] rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-[#0D7A7A]/60 transition-colors bg-[#FAFBFD]/60"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            dom?.cls ?? ""
                          }`}
                        >
                          {dom?.zh ?? ds.domain}
                        </span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {ds.license}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#0E1B2A] leading-snug">
                        {ds.name}
                      </h3>
                      <div className="text-[11px] text-[#526275]">
                        来源：{ds.provider} · 规模：{ds.scale}
                      </div>
                      <p className="text-xs text-[#334155] leading-relaxed">
                        <strong className="text-[#0E1B2A]">在 Recon AI 中的作用：</strong>
                        {ds.roleInReconAi}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 flex-wrap">
                        {ds.mappedCategories.slice(0, 3).map(cat => (
                          <DefectCategoryBadge key={cat} category={cat} />
                        ))}
                        {ds.mappedCategories.length > 3 && (
                          <span className="text-[10px] text-[#526275] font-mono">
                            +{ds.mappedCategories.length - 3}
                          </span>
                        )}
                      </div>
                      <a
                        href={ds.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A7A] hover:underline shrink-0"
                      >
                        访问原始数据源 <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: RGE 5-Category Observable vs Not Observable Rules */}
          <section className="bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#D96B27]" />
              <h2 className="text-sm font-semibold text-[#0E1B2A]">
                RGE 协同标注规范与 MVP v1.5 诚实观测边界（严格五类 + Not Observable）
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4 text-xs">
              {Object.values(DEFECT_CATEGORIES).map(cat => (
                <div
                  key={cat.key}
                  className="p-3.5 rounded-md border border-[#DCE3EC] bg-white space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <DefectCategoryBadge category={cat.key} showEnglish />
                  </div>
                  <div className="font-mono text-[10px] text-[#526275]">{cat.geoguide5Ref}</div>
                  <p className="text-[#1E293B] leading-snug">
                    <strong className="text-[#0D7A7A]">可见判据：</strong>
                    {cat.observableScope}
                  </p>
                  <p className="text-[#7C3F14] bg-[#FFF9F2] p-2 rounded border border-[#F3D8BE] text-[11px] leading-snug">
                    <strong>不可推断边界：</strong>
                    {cat.nonObservableBoundary}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: 9 Curated Real-World Benchmark Sample Images + Live Inference */}
          <section className="bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0E1B2A]">
                  实景边坡与排水渠缺陷评测样本库（9 张真实照片 · 支持一键实时 AI 推理）
                </h2>
                <p className="text-[11px] text-[#526275]">
                  选择目标巡检批次，点击任意实景样本即可将其入库并实时调用两阶段视觉模型（Detector + 受限 VLM）
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#526275]">导入目标批次：</span>
                <select
                  value={targetInspectionId}
                  onChange={e => setTargetInspectionId(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white max-w-[260px]"
                >
                  {data.availableInspections.map(i => (
                    <option key={i.id} value={i.id}>
                      [{i.slopeNo}] {i.batchCode}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Filter Chips */}
            <div className="px-4 py-2.5 border-b border-[#EDF1F6] flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCatFilter("all")}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  catFilter === "all"
                    ? "bg-[#0E1B2A] text-white"
                    : "bg-slate-100 text-[#334155] hover:bg-slate-200"
                }`}
              >
                全部样本 ({data.curatedSamples.length})
              </button>
              {Object.values(DEFECT_CATEGORIES).map(cat => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCatFilter(cat.key)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    catFilter === cat.key
                      ? "bg-[#0E1B2A] text-white"
                      : "bg-slate-100 text-[#334155] hover:bg-slate-200"
                  }`}
                >
                  {cat.zh.replace(" (需人工现场核查)", "")}
                </button>
              ))}
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSamples.map(sample => {
                const isRunning = runningSampleId === sample.id;
                return (
                  <div
                    key={sample.id}
                    className="border border-[#DCE3EC] rounded-lg overflow-hidden flex flex-col bg-white"
                  >
                    <div className="relative h-44 bg-slate-900">
                      <img
                        src={sample.imageUrl}
                        alt={sample.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2">
                        <DefectCategoryBadge category={sample.primaryCategory} />
                      </div>
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white font-mono text-[10px]">
                        Alt {sample.altitudeM}m · Pitch {sample.gimbalPitchDeg}°
                      </div>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1.5">
                        <h3 className="font-semibold text-[#0E1B2A]">{sample.title}</h3>
                        <div className="text-[10px] text-[#526275] flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-[#0D7A7A]" />
                          {sample.sourceLabel}
                        </div>
                        <p className="text-[11px] text-[#334155] leading-relaxed">
                          {sample.expectedNote}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!targetInspectionId || importAndAnalyze.isPending}
                        onClick={() => {
                          setRunningSampleId(sample.id);
                          importAndAnalyze.mutate({
                            inspectionId: targetInspectionId,
                            sampleId: sample.id,
                            autoAnalyze: true,
                          });
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-md bg-[#0E1B2A] text-white font-medium hover:bg-[#1B314C] disabled:opacity-50"
                      >
                        {isRunning ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#F4A261]" />
                        )}
                        {isRunning ? "实时调用 VLM 推理中..." : "导入巡检并运行实时两阶段 AI 推理"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
