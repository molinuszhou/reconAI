import React, { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { BboxAnnotator } from "@/components/BboxAnnotator";
import { Slope3DViewer } from "@/components/Slope3DViewer";
import {
  DefectCategoryBadge,
  DRAINAGE_ELEMENT_LABELS,
  REVIEW_STATUS_LABELS,
} from "@/components/DefectBadge";
import { DEFECT_CATEGORIES } from "@shared/reconai";
import { toast } from "sonner";
import {
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Save,
  FileArchive,
  FileJson,
} from "lucide-react";

type ReviewStatusVal = "confirmed" | "modified" | "rejected_fp" | "not_observable";
type ReviewedCatVal =
  | "siltation"
  | "vegetation_intrusion"
  | "debris_accumulation"
  | "channel_cracking"
  | "weephole_blockage"
  | "not_observable"
  | "false_positive";
type FollowupVal = "open" | "scheduled" | "cleared" | "referred_rge";

export default function ReviewWorkbench() {
  const utils = trpc.useUtils();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { data, isLoading } = trpc.review.queue.useQuery(
    statusFilter === "all" ? undefined : { status: statusFilter }
  );

  const items = data?.items ?? [];
  const auditLogs = data?.auditLogs ?? [];
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const activeItem = useMemo(
    () => items.find(i => i.id === selectedId) ?? items[0] ?? null,
    [items, selectedId]
  );

  // Review Form State
  const [reviewStatus, setReviewStatus] = useState<ReviewStatusVal>("confirmed");
  const [reviewedCategory, setReviewedCategory] = useState<ReviewedCatVal>("siltation");
  const [escalationRequired, setEscalationRequired] = useState<boolean>(false);
  const [followupStatus, setFollowupStatus] = useState<FollowupVal>("scheduled");
  const [reviewerName, setReviewerName] = useState<string>("林国栋 (RGE / 顾问工程师)");
  const [reviewerRole, setReviewerRole] = useState<string>("香港注册专业工程师 (岩土)");
  const [reviewerNotes, setReviewerNotes] = useState<string>("");
  const [accessPathNote, setAccessPathNote] = useState<string>("");

  useEffect(() => {
    if (!activeItem) return;
    setSelectedId(activeItem.id);
    const effCat = (activeItem.reviewedCategory || activeItem.aiCategory) as ReviewedCatVal;
    setReviewedCategory(effCat);
    setReviewStatus(
      activeItem.reviewStatus === "pending"
        ? activeItem.aiCategory === "not_observable"
          ? "not_observable"
          : "confirmed"
        : (activeItem.reviewStatus as ReviewStatusVal)
    );
    setEscalationRequired(activeItem.escalationRequired);
    setFollowupStatus((activeItem.followupStatus as FollowupVal) || "scheduled");
    setReviewerNotes(activeItem.reviewerNotes ?? "");
    setAccessPathNote(
      activeItem.accessPathNote ?? activeItem.slope?.accessPathNotes ?? ""
    );
  }, [activeItem?.id]);

  const submitMutation = trpc.review.submitDecision.useMutation({
    onSuccess: () => {
      toast.success("人工复核决策已保存并写入不可篡改审计日志");
      utils.review.queue.invalidate();
      utils.dashboard.summary.invalidate();
    },
    onError: err => toast.error(`提交失败：${err.message}`),
  });

  // Pins for same slope
  const slopePins = useMemo(() => {
    if (!activeItem?.slopeId) return [];
    return items
      .filter(i => i.slopeId === activeItem.slopeId)
      .map(i => ({
        id: i.id,
        code: i.findingCode,
        category:
          i.reviewedCategory && i.reviewedCategory !== "false_positive"
            ? i.reviewedCategory
            : i.aiCategory,
        x: (i.slope3dPosJson?.xPct ?? 50) / 100,
        y: (i.slope3dPosJson?.yPct ?? 50) / 100,
        zoneLabel: i.slope3dPosJson?.zoneLabel,
      }));
  }, [items, activeItem?.slopeId]);

  return (
    <AppShell
      title="人工复核与三维上下文工作台"
      subtitle="面向日常巡检员与 RGE 顾问工程师：核验 AI 候选框、修正分类、标注 Not Observable 或触发 Geoguide 5 Section 3.1.5 上报"
      badge={`当前队列 ${items.length} 项`}
    >
      <div className="space-y-5">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#DCE3EC] rounded-lg px-4 py-2.5">
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {[
              { key: "all", label: "全部缺陷项" },
              { key: "pending", label: "待人工复核" },
              { key: "confirmed", label: "已确认" },
              { key: "modified", label: "已修正分类" },
              { key: "not_observable", label: "不可观测 (Not Observable)" },
              { key: "rejected_fp", label: "已标记误报" },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  statusFilter === tab.key
                    ? "bg-[#0E1B2A] text-white"
                    : "text-[#526275] hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-[#526275] flex flex-wrap items-center gap-2">
              <span>复核即沉淀训练集：</span>
              <a
                href="/api/datasets/export/yolo11.zip?scope=human_verified_only&hardNegatives=1&bundleImages=1"
                download
                onClick={() => toast.success("正在导出已人工复核的 YOLO11 训练集 (.zip)...")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E1B2A] text-white hover:bg-[#1B314C] font-medium"
              >
                <FileArchive className="w-3.5 h-3.5 text-[#F4A261]" />
                导出 YOLO11 (.zip)
              </a>
              <a
                href="/api/datasets/export/coco.json?scope=human_verified_only&hardNegatives=1"
                download
                onClick={() => toast.success("正在导出已人工复核的 MS COCO 1.0 (.json)...")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#0D7A7A] text-[#0D7A7A] bg-[#EFF7F7] hover:bg-[#E0F2F2] font-medium"
              >
                <FileJson className="w-3.5 h-3.5" />
                导出 COCO (.json)
              </a>
          </div>
        </div>

        {/* 3-Pane Review Layout */}
        {isLoading ? (
          <div className="p-8 bg-white border border-[#DCE3EC] rounded-lg text-center text-xs text-[#526275]">
            正在加载复核队列...
          </div>
        ) : !activeItem ? (
          <div className="p-8 bg-white border border-[#DCE3EC] rounded-lg text-center text-xs text-[#526275]">
            当前筛选条件下无待处理项
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Pane 1: Queue */}
            <div className="xl:col-span-3 bg-white border border-[#DCE3EC] rounded-lg overflow-hidden flex flex-col max-h-[760px]">
              <div className="px-3.5 py-2.5 border-b border-[#DCE3EC] bg-[#FAFBFD] text-xs font-semibold text-[#0E1B2A]">
                复核队列 ({items.length})
              </div>
              <div className="divide-y divide-[#EDF1F6] overflow-y-auto flex-1">
                {items.map(item => {
                  const isSelected = activeItem.id === item.id;
                  const statusMeta = REVIEW_STATUS_LABELS[item.reviewStatus];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-3 space-y-1.5 transition-colors ${
                        isSelected ? "bg-[#EFF7F7]" : "hover:bg-[#FAFBFD]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[#0E1B2A]">
                          {item.slope?.slopeNo ?? `#${item.slopeId}`}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] ${
                            statusMeta?.cls ?? ""
                          }`}
                        >
                          {statusMeta?.zh ?? item.reviewStatus}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <DefectCategoryBadge
                          category={item.reviewedCategory || item.aiCategory}
                        />
                        {item.escalationRequired && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium">
                            Sec 3.1.5
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#526275] line-clamp-2 leading-snug">
                        {item.vlmEvidenceDesc}
                      </p>
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#64748B]">
                        <span>{item.findingCode}</span>
                        <span>AI {Math.round(item.confidence * 100)}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pane 2: Image Annotator + 3D Slope Context */}
            <div className="xl:col-span-5 space-y-4">
              {activeItem.image && (
                <BboxAnnotator
                  imageUrl={activeItem.image.imageUrl}
                  fileName={activeItem.image.fileName}
                  findings={[activeItem]}
                  activeFindingId={activeItem.id}
                />
              )}

              {activeItem.slope && (
                <Slope3DViewer
                  slopeNo={activeItem.slope.slopeNo}
                  slopeHeightM={activeItem.slope.slopeHeightM}
                  slopeAngleDeg={activeItem.slope.slopeAngleDeg}
                  mode="findings"
                  pins={slopePins}
                  activePinId={activeItem.id}
                  onSelectPin={setSelectedId}
                  accessPathNote={accessPathNote || activeItem.slope.accessPathNotes}
                />
              )}
            </div>

            {/* Pane 3: Human Review Form */}
            <div className="xl:col-span-4 bg-white border border-[#DCE3EC] rounded-lg overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#0E1B2A]">
                    {activeItem.findingCode}
                  </span>
                  <span className="font-mono text-[10px] text-[#526275]">
                    {activeItem.modelVersion}
                  </span>
                </div>
                <div className="text-xs text-[#526275] mt-0.5">
                  构件：{DRAINAGE_ELEMENT_LABELS[activeItem.drainageElement] ?? activeItem.drainageElement} ·{" "}
                  {activeItem.slope3dPosJson?.zoneLabel ?? ""}
                </div>
              </div>

              <div className="p-4 space-y-3.5 text-xs flex-1 overflow-y-auto">
                {/* Original AI Evidence Card */}
                <div className="p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#526275]">
                      AI 原始筛查结果（置信度 {Math.round(activeItem.confidence * 100)}%）
                    </span>
                    <DefectCategoryBadge category={activeItem.aiCategory} />
                  </div>
                  <p className="text-[#1E293B] leading-relaxed">{activeItem.vlmEvidenceDesc}</p>
                  {activeItem.vlmNotObservableNote && (
                    <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded p-2">
                      <strong>不可观测边界：</strong>
                      {activeItem.vlmNotObservableNote}
                    </div>
                  )}
                  {activeItem.reviewCue && (
                    <div className="text-[11px] text-[#0D7A7A]">
                      <strong>人工复核建议：</strong>
                      {activeItem.reviewCue}
                    </div>
                  )}
                </div>

                {/* Review Action Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#334155]">复核判定动作</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: "confirmed", label: "确认 AI 分类" },
                        { key: "modified", label: "修正缺陷分类" },
                        { key: "not_observable", label: "改为 Not Observable" },
                        { key: "rejected_fp", label: "标记误报 (FP)" },
                      ] as const
                    ).map(btn => (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => {
                          setReviewStatus(btn.key);
                          if (btn.key === "not_observable") setReviewedCategory("not_observable");
                          if (btn.key === "rejected_fp") setReviewedCategory("false_positive");
                          if (btn.key === "confirmed") {
                            setReviewedCategory(activeItem.aiCategory as ReviewedCatVal);
                          }
                        }}
                        className={`px-2.5 py-2 rounded border text-xs font-medium transition-colors ${
                          reviewStatus === btn.key
                            ? "bg-[#0E1B2A] text-white border-[#0E1B2A]"
                            : "bg-white text-[#334155] border-[#CFD8E3] hover:bg-slate-50"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Category Select */}
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">最终核定类别</span>
                  <select
                    value={reviewedCategory}
                    onChange={e => setReviewedCategory(e.target.value as ReviewedCatVal)}
                    className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white"
                  >
                    {Object.values(DEFECT_CATEGORIES).map(c => (
                      <option key={c.key} value={c.key}>
                        {c.zh} ({c.en})
                      </option>
                    ))}
                    <option value="false_positive">误报 — 非排水缺陷 (False Positive)</option>
                  </select>
                </label>

                {/* Geoguide 5 Section 3.1.5 Escalation Flag */}
                <label className="flex items-start gap-2.5 p-3 rounded-md border border-rose-200 bg-rose-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={escalationRequired}
                    onChange={e => {
                      setEscalationRequired(e.target.checked);
                      if (e.target.checked) setFollowupStatus("referred_rge");
                    }}
                    className="mt-0.5 accent-rose-600"
                  />
                  <div>
                    <div className="font-semibold text-rose-800 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      触发 Geoguide 5 Section 3.1.5 紧急上报标记
                    </div>
                    <p className="text-[11px] text-rose-700 mt-0.5 leading-snug">
                      如观察到持续渗流、渠槽结构开裂或严重阻塞隐患，请标记并转介合资格人员/RGE 现场核查。
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#334155]">跟进状态</span>
                    <select
                      value={followupStatus}
                      onChange={e => setFollowupStatus(e.target.value as FollowupVal)}
                      className="w-full px-2 py-1.5 rounded border border-[#CFD8E3] bg-white"
                    >
                      <option value="open">待安排处理</option>
                      <option value="scheduled">已排期清理维护</option>
                      <option value="cleared">已清理关闭</option>
                      <option value="referred_rge">已转介 RGE 现场核验</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#334155]">复核人姓名</span>
                    <input
                      value={reviewerName}
                      onChange={e => setReviewerName(e.target.value)}
                      className="w-full px-2 py-1.5 rounded border border-[#CFD8E3]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">复核人专业角色</span>
                  <input
                    value={reviewerRole}
                    onChange={e => setReviewerRole(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">复核批注与现场指引</span>
                  <textarea
                    rows={3}
                    value={reviewerNotes}
                    onChange={e => setReviewerNotes(e.target.value)}
                    placeholder="记录现场核验要点、维护建议或补拍要求..."
                    className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3]"
                  />
                </label>

                <button
                  type="button"
                  disabled={submitMutation.isPending}
                  onClick={() =>
                    submitMutation.mutate({
                      findingId: activeItem.id,
                      reviewStatus,
                      reviewedCategory,
                      escalationRequired,
                      followupStatus,
                      reviewerName,
                      reviewerRole,
                      reviewerNotes,
                      accessPathNote,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-[#D96B27] text-white font-medium hover:bg-[#C25C1E] disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {submitMutation.isPending ? "写入审计日志中..." : "提交人工复核决策"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Immutable Audit Trail Table */}
        <div className="bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0D7A7A]" />
              <h2 className="text-sm font-semibold text-[#0E1B2A]">
                不可篡改复核与合规审计流水（支持港府/屋苑验收追溯）
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#526275]">最新 {auditLogs.length} 条记录</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE3EC] bg-[#F8FAFC] text-[#526275]">
                  <th className="py-2 px-4 font-medium">时间</th>
                  <th className="py-2 px-3 font-medium">审计动作</th>
                  <th className="py-2 px-3 font-medium">操作人 / 角色</th>
                  <th className="py-2 px-3 font-medium">模型版本</th>
                  <th className="py-2 px-4 font-medium">说明与变更</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F6]">
                {auditLogs.slice(0, 12).map(log => (
                  <tr key={log.id} className="hover:bg-[#FAFBFD]">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#526275] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(log.createdAt).toLocaleString("zh-CN")}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#0E1B2A]">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-[#0E1B2A]">{log.actorName}</span>
                      <span className="text-[#526275]"> · {log.actorRole}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#0D7A7A]">
                      {log.modelVersion ?? "—"}
                    </td>
                    <td className="py-2.5 px-4 text-[#334155]">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        {log.notes}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
