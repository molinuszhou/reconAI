import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { DJI_ENTERPRISE_DRONES } from "@shared/reconai";
import { toast } from "sonner";
import {
  Plus,
  ScanEye,
  AlertTriangle,
  FileSpreadsheet,
  Upload,
  X,
  CheckCircle2,
} from "lucide-react";

const TYPE_LABELS: Record<string, string> = {
  routine_visual: "日常维护视觉巡检 (Routine)",
  post_rainstorm: "暴雨后应急复巡 (Post-Rainstorm)",
  targeted_followup: "局部缺陷复巡 (Targeted Follow-up)",
};

export default function Inspections() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const { data: inspections = [], isLoading } = trpc.inspections.list.useQuery();
  const { data: slopes = [] } = trpc.slopes.list.useQuery();
  const { data: missions = [] } = trpc.missions.list.useQuery();
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    slopeId: 0,
    missionId: undefined as number | undefined,
    title: "2026年春季排水设施日常无人机巡检",
    inspectionType: "routine_visual" as "routine_visual" | "post_rainstorm" | "targeted_followup",
    inspectionDate: new Date().toISOString().slice(0, 10),
    weatherCondition: "多云间晴，风力 2-3 级，能见度良好",
    pilotName: "陈志强 (CAD SUA 进阶飞手)",
    droneUsed: DJI_ENTERPRISE_DRONES[1].name,
  });

  const createMutation = trpc.inspections.create.useMutation({
    onSuccess: created => {
      toast.success(`已创建巡检批次 ${created?.batchCode ?? ""}`);
      utils.inspections.list.invalidate();
      setShowCreate(false);
      if (created?.id) setLocation(`/inspections/${created.id}`);
    },
    onError: err => toast.error(`创建失败：${err.message}`),
  });

  return (
    <AppShell
      title="巡检影像批次与两阶段 AI 分析"
      subtitle="上传大疆航拍影像或导入开源实景样本，执行影像质量预检 + 五类排水缺陷检测与受限 VLM 证据链生成"
      badge="Detector + Constrained VLM"
      actions={
        <button
          type="button"
          onClick={() => {
            if (slopes.length > 0 && form.slopeId === 0) {
              setForm(f => ({ ...f, slopeId: slopes[0].id }));
            }
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#0382F9] text-white hover:bg-[#C25C1E]"
        >
          <Plus className="w-3.5 h-3.5" />
          新建巡检批次
        </button>
      }
    >
      <div className="space-y-4">
        {/* Two-stage pipeline explainer strip */}
        <div className="bg-white border border-[#D8E4F2] rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <PipelineStep
            step="01"
            title="影像入库与质量预检"
            desc="解析 EXIF/大疆位姿，核查模糊度、过曝/欠曝与 PDPO 隐私遮蔽状态。"
          />
          <PipelineStep
            step="02"
            title="Stage 1 · 五类目标定位"
            desc="检出淤积、植被入侵、杂物堆积、渠道裂缝、排水孔口堵塞候选框。"
          />
          <PipelineStep
            step="03"
            title="Stage 2 · 受限 VLM 描述"
            desc="按固定 JSON Schema 输出中英文视觉证据，遮蔽与暗管强制标 Not Observable。"
          />
          <PipelineStep
            step="04"
            title="人工复核与附录 B 草案"
            desc="复核人逐项确认/修正，一键汇总 Geoguide 5 附录 B 检查表。"
          />
        </div>

        {/* Campaigns Grid */}
        {isLoading ? (
          <div className="p-8 text-center text-xs text-[#526275] bg-white rounded-lg border border-[#D8E4F2]">
            正在加载巡检批次...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {inspections.map(insp => (
              <div
                key={insp.id}
                className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden hover:border-[#0284C7]/60 transition-colors flex flex-col justify-between"
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#081224] text-white">
                          {insp.slope?.slopeNo ?? `SLOPE-${insp.slopeId}`}
                        </span>
                        <span className="font-mono text-[11px] text-[#526275]">
                          {insp.batchCode}
                        </span>
                        {insp.escalationFlag && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium">
                            <AlertTriangle className="w-3 h-3" /> Sec 3.1.5 需上报
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[#081224] mt-2">{insp.title}</h3>
                      <p className="text-xs text-[#526275] mt-0.5">
                        {insp.slope?.name} · {TYPE_LABELS[insp.inspectionType] ?? insp.inspectionType}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border shrink-0 ${
                        insp.status === "draft_ready"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {insp.status === "draft_ready" ? "草案就绪" : "复核中"}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-2.5 text-xs">
                    <div>
                      <div className="font-mono font-bold text-[#081224]">
                        {insp.qualitySummary?.totalImages ?? 0}
                      </div>
                      <div className="text-[10px] text-[#526275]">入库影像</div>
                    </div>
                    <div>
                      <div className="font-mono font-bold text-[#0284C7]">
                        {insp.coverageScorePct}%
                      </div>
                      <div className="text-[10px] text-[#526275]">坡面覆盖率</div>
                    </div>
                    <div>
                      <div className="font-mono font-bold text-[#081224]">
                        {insp.findingsCount}
                      </div>
                      <div className="text-[10px] text-[#526275]">AI 检出项</div>
                    </div>
                    <div>
                      <div className="font-mono font-bold text-[#0382F9]">{insp.pendingCount}</div>
                      <div className="text-[10px] text-[#526275]">待复核</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526275]">
                    <span>
                      日期：<span className="font-mono">{insp.inspectionDate}</span> · 飞手：
                      {insp.pilotName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-3 h-3" />
                      PDPO 隐私遮蔽 {insp.qualitySummary?.privacyMasked ?? 0}/
                      {insp.qualitySummary?.totalImages ?? 0}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-[#FAFBFD] border-t border-[#D8E4F2] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-[#526275] truncate">{insp.droneUsed}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/inspections/${insp.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#081224] text-white text-[11px] font-medium hover:bg-[#1B314C]"
                    >
                      <ScanEye className="w-3.5 h-3.5" />
                      影像上传与 AI 分析
                    </Link>
                    <Link
                      href={`/reports?inspectionId=${insp.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white border border-[#D8E4F2] text-[#081224] text-[11px] font-medium hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#0284C7]" />
                      附录 B 草案
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Batch Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#D8E4F2] w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#0382F9]" />
                <h3 className="text-sm font-semibold text-[#081224]">新建无人机巡检影像批次</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 text-[#526275] hover:text-[#081224]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                createMutation.mutate(form);
              }}
              className="p-5 space-y-3.5 text-xs"
            >
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#334155]">目标登记斜坡 *</span>
                <select
                  required
                  value={form.slopeId}
                  onChange={e => setForm({ ...form, slopeId: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                >
                  {slopes.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.slopeNo} — {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#334155]">关联大疆航线（可选）</span>
                <select
                  value={form.missionId ?? ""}
                  onChange={e =>
                    setForm({
                      ...form,
                      missionId: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                >
                  <option value="">不关联特定航线</option>
                  {missions
                    .filter(m => m.slopeId === form.slopeId)
                    .map(m => (
                      <option key={m.id} value={m.id}>
                        {m.missionCode} — {m.name}
                      </option>
                    ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#334155]">巡检批次标题 *</span>
                <input
                  required
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">巡检类型</span>
                  <select
                    value={form.inspectionType}
                    onChange={e =>
                      setForm({
                        ...form,
                        inspectionType: e.target.value as typeof form.inspectionType,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    <option value="routine_visual">日常维护视觉巡检</option>
                    <option value="post_rainstorm">暴雨后应急复巡</option>
                    <option value="targeted_followup">局部缺陷复巡</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">巡检日期 *</span>
                  <input
                    type="date"
                    required
                    value={form.inspectionDate}
                    onChange={e => setForm({ ...form, inspectionDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">执飞大疆机型</span>
                  <select
                    value={form.droneUsed}
                    onChange={e => setForm({ ...form, droneUsed: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    {DJI_ENTERPRISE_DRONES.map(d => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">飞手姓名</span>
                  <input
                    required
                    value={form.pilotName}
                    onChange={e => setForm({ ...form, pilotName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#334155]">现场天气条件</span>
                <input
                  required
                  value={form.weatherCondition}
                  onChange={e => setForm({ ...form, weatherCondition: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                />
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#D8E4F2]">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-3.5 py-1.5 rounded border border-[#CFD8E3]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-1.5 rounded bg-[#0382F9] text-white font-medium hover:bg-[#C25C1E] disabled:opacity-50"
                >
                  {createMutation.isPending ? "创建中..." : "创建并进入影像入库"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function PipelineStep({ step, title, desc }: { step: string; title: string; desc: string }) {
  return (
    <div className="p-3 rounded-md bg-[#FAFBFD] border border-[#E2E8F0]">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#081224] text-[#38BDF8]">
          {step}
        </span>
        <span className="font-semibold text-[#081224]">{title}</span>
      </div>
      <p className="text-[11px] text-[#526275] mt-1.5 leading-relaxed">{desc}</p>
    </div>
  );
}
