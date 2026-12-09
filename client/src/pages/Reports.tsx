import React, { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import {
  ConsequenceBadge,
  DefectCategoryBadge,
  DRAINAGE_ELEMENT_LABELS,
  OWNERSHIP_LABELS,
  REVIEW_STATUS_LABELS,
} from "@/components/DefectBadge";
import { toast } from "sonner";
import {
  Printer,
  FileDown,
  FileJson,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export default function Reports() {
  const utils = trpc.useUtils();
  const { data: inspections = [] } = trpc.inspections.list.useQuery();

  const urlInspectionId = useMemo(() => {
    const p = new URLSearchParams(window.location.search).get("inspectionId");
    return p ? Number(p) : null;
  }, []);

  const [inspectionId, setInspectionId] = useState<number>(0);
  const [preparedBy, setPreparedBy] = useState<string>("林国栋 (RGE / 巡检负责人)");
  const [reviewerRole, setReviewerRole] = useState<string>("香港注册专业工程师 (岩土)");

  useEffect(() => {
    if (inspections.length > 0 && inspectionId === 0) {
      const target = inspections.find(i => i.id === urlInspectionId) ?? inspections[0];
      setInspectionId(target.id);
    }
  }, [inspections, inspectionId, urlInspectionId]);

  const { data: draft, isLoading } = trpc.reports.getDraft.useQuery(
    { inspectionId },
    { enabled: inspectionId > 0 }
  );

  const exportMutation = trpc.reports.recordExport.useMutation({
    onSuccess: res => {
      toast.success(
        `已记录签核报告 ${res.reportCode}${res.signoffHash ? ` · SHA-256: ${res.signoffHash.slice(0, 12)}...` : ""}`
      );
      utils.reports.getDraft.invalidate({ inspectionId });
    },
    onError: err => toast.error(`导出权限或参数校验失败：${err.message}`),
  });

  const handlePrintPdf = async () => {
    await exportMutation.mutateAsync({
      inspectionId,
      format: "appendix_b_html",
      preparedBy,
      reviewerRole,
    });
    window.print();
  };

  return (
    <AppShell
      title="Geoguide 5 附录 B 日常维护巡检记录草案"
      subtitle="参考香港土力工程处 Geoguide 5 第4版 附录 B 排水检查表结构自动汇总，支持打印/PDF、CSV 明细及 JSON 完整档案导出"
      badge="Appendix B Draft Compiler"
      actions={
        inspectionId > 0 && (
          <>
            <a
              href={`/api/reports/${inspectionId}/pdf?preparedBy=${encodeURIComponent(
                preparedBy
              )}&reviewerRole=${encodeURIComponent(reviewerRole)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0382F9] text-white text-xs font-medium hover:bg-[#026BD6] shadow-xs"
            >
              <FileDown className="w-3.5 h-3.5" />
              服务端生成正式 PDF (SHA-256 签核)
            </a>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#081224] text-white text-xs font-medium hover:bg-[#1B314C]"
            >
              <Printer className="w-3.5 h-3.5" />
              浏览器打印
            </button>
            <a
              href={`/api/reports/${inspectionId}/csv`}
              onClick={() =>
                exportMutation.mutate({
                  inspectionId,
                  format: "csv",
                  preparedBy,
                  reviewerRole,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-[#D8E4F2] text-[#081224] text-xs font-medium hover:bg-slate-50"
            >
              <FileDown className="w-3.5 h-3.5 text-[#0284C7]" />
              导出 CSV 明细
            </a>
            <a
              href={`/api/reports/${inspectionId}/json`}
              onClick={() =>
                exportMutation.mutate({
                  inspectionId,
                  format: "json",
                  preparedBy,
                  reviewerRole,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-[#D8E4F2] text-[#081224] text-xs font-medium hover:bg-slate-50"
            >
              <FileJson className="w-3.5 h-3.5 text-[#0382F9]" />
              导出 JSON 档案
            </a>
          </>
        )
      }
    >
      <div className="space-y-5">
        {/* Selector Controls (hidden on print) */}
        <div className="no-print bg-white border border-[#D8E4F2] rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">选择巡检批次</span>
            <select
              value={inspectionId}
              onChange={e => setInspectionId(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white"
            >
              {inspections.map(i => (
                <option key={i.id} value={i.id}>
                  [{i.slope?.slopeNo ?? `#${i.slopeId}`}] {i.inspectionDate} · {i.title}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">拟稿 / 复核人</span>
            <input
              value={preparedBy}
              onChange={e => setPreparedBy(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#334155]">复核人专业身份</span>
            <input
              value={reviewerRole}
              onChange={e => setReviewerRole(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-[#CFD8E3]"
            />
          </label>
        </div>

        {/* Printable Engineering Report Sheet */}
        {isLoading || !draft ? (
          <div className="p-8 bg-white border border-[#D8E4F2] rounded-lg text-center text-xs text-[#526275]">
            正在编译 Geoguide 5 附录 B 草案...
          </div>
        ) : (
          <article className="print-full bg-white border border-[#D8E4F2] rounded-lg p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Official Document Header */}
            <div className="border-b-2 border-[#081224] pb-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <img
                    src="/brand/reconai-horizontal-light.png"
                    alt="Recon AI"
                    className="h-9 w-auto object-contain"
                  />
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#E8F4FF] text-[#0284C7] border border-[#0284C7]/20 font-semibold uppercase tracking-wider">
                    MVP v1.5 · GEOGUIDE 5 APPENDIX B DRAFT
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#081224] mt-1">
                  香港人造斜坡日常维护视觉巡检记录草案（附录 B 排水专项）
                </h2>
                <p className="text-xs text-[#526275] mt-1">
                  Routine Maintenance Inspection Visual Screening Draft — Surface Drainage Focus (Non-Statutory Draft)
                </p>
              </div>
              <div className="text-right font-mono text-xs space-y-0.5">
                <div className="font-bold text-[#081224]">
                  Slope No: {draft.slope?.slopeNo ?? "—"}
                </div>
                <div className="text-[#526275]">Batch: {draft.inspection.batchCode}</div>
                <div className="text-[#526275]">Date: {draft.inspection.inspectionDate}</div>
              </div>
            </div>

            {/* Mandatory Compliance Disclaimer */}
            <div className="p-3.5 rounded-md bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2.5 text-xs leading-relaxed">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>{draft.disclaimer}</div>
            </div>

            {/* Section 1: Slope & Mission Metadata */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#081224] border-l-4 border-[#0382F9] pl-2.5">
                一、斜坡基本信息与无人机采集概况 (Slope & Acquisition Metadata)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs border border-[#D8E4F2] rounded-md p-3.5 bg-[#FAFBFD]">
                <div>
                  <div className="text-[10px] text-[#526275]">CEDD 斜坡编号 / 地区</div>
                  <div className="font-mono font-semibold text-[#081224] mt-0.5">
                    {draft.slope?.slopeNo} · {draft.slope?.district}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">斜坡名称与权属</div>
                  <div className="font-medium text-[#081224] mt-0.5">
                    {draft.slope?.name} (
                    {OWNERSHIP_LABELS[draft.slope?.ownership ?? ""]?.zh ?? draft.slope?.ownership})
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">生命后果类别</div>
                  <div className="mt-1">
                    {draft.slope && <ConsequenceBadge cat={draft.slope.consequenceCategory} />}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">执飞大疆机型 / 飞手</div>
                  <div className="font-medium text-[#081224] mt-0.5">
                    {draft.inspection.droneUsed} · {draft.inspection.pilotName}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">维护责任方</div>
                  <div className="text-[#081224] mt-0.5">{draft.slope?.responsibleParty}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">天气条件</div>
                  <div className="text-[#081224] mt-0.5">{draft.inspection.weatherCondition}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">影像入库与覆盖率</div>
                  <div className="font-mono text-[#0284C7] font-semibold mt-0.5">
                    {draft.images.length} 张影像 · 覆盖 {draft.inspection.coverageScorePct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#526275]">维护手册参考号</div>
                  <div className="font-mono text-[#081224] mt-0.5">
                    {draft.slope?.maintenanceManualRef ?? "—"}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Geoguide 5 Appendix B Drainage Checklist Table */}
            <section className="space-y-2.5 print-break-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#081224] border-l-4 border-[#0284C7] pl-2.5">
                二、Geoguide 5 附录 B 表面排水设施检查表 (Surface Drainage Checklist)
              </h3>
              <div className="overflow-x-auto border border-[#D8E4F2] rounded-md">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#081224] text-white">
                      <th className="py-2 px-3 font-mono w-14">项次</th>
                      <th className="py-2 px-3">排水构件 (Geoguide 5 对应项)</th>
                      <th className="py-2 px-3">本次外部可见视觉观察结果</th>
                      <th className="py-2 px-3">不可观测边界与人工核查提示</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8E4F2]">
                    {draft.checklistElements.map(row => (
                      <tr key={row.code} className="align-top">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#081224]">
                          {row.code}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#081224]">{row.zhName}</div>
                          <div className="font-mono text-[10px] text-[#526275] mt-0.5">
                            {row.geoguideRef}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-[#081224] font-medium">{row.statusText}</div>
                          {row.escalated && (
                            <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                              <AlertTriangle className="w-3 h-3" /> 建议按 Section 3.1.5 立即人工跟进
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#526275]">
                          {row.boundaryNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 3: Verified Findings & Photographic Evidence */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#081224] border-l-4 border-[#081224] pl-2.5">
                三、缺陷核验明细与证据影像索引 ({draft.findings.length} 项)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.findings.map(f => {
                  const statusMeta = REVIEW_STATUS_LABELS[f.reviewStatus];
                  return (
                    <div
                      key={f.id}
                      className="print-break-avoid border border-[#D8E4F2] rounded-md overflow-hidden flex flex-col bg-white"
                    >
                      <div className="px-3 py-2 bg-[#FAFBFD] border-b border-[#D8E4F2] flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#081224]">{f.findingCode}</span>
                        <div className="flex items-center gap-1.5">
                          <DefectCategoryBadge category={f.reviewedCategory || f.aiCategory} />
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] ${
                              statusMeta?.cls ?? ""
                            }`}
                          >
                            {statusMeta?.zh}
                          </span>
                        </div>
                      </div>
                      <div className="p-3 flex gap-3 text-xs">
                        {f.image && (
                          <img
                            src={f.image.imageUrl}
                            alt={f.image.fileName}
                            className="w-28 h-24 object-cover rounded border border-[#D8E4F2] shrink-0"
                          />
                        )}
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="text-[11px] text-[#526275] font-mono">
                            构件：{DRAINAGE_ELEMENT_LABELS[f.drainageElement] ?? f.drainageElement} ·
                            置信度 {Math.round(f.confidence * 100)}%
                          </div>
                          <p className="text-[#1E293B] leading-snug">{f.vlmEvidenceDesc}</p>
                          {f.vlmNotObservableNote && (
                            <p className="text-[10px] text-amber-800">
                              <strong>边界：</strong>
                              {f.vlmNotObservableNote}
                            </p>
                          )}
                          {f.reviewerNotes && (
                            <p className="text-[11px] text-[#0284C7] bg-[#EFF7F7] px-2 py-1 rounded">
                              <strong>人工批注（{f.reviewerName}）：</strong>
                              {f.reviewerNotes}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 4: Human Sign-off Block */}
            <section className="print-break-avoid pt-4 border-t border-[#D8E4F2] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded border border-[#D8E4F2] bg-[#FAFBFD]">
                <div className="text-[10px] text-[#526275]">草案拟稿人 / 复核人</div>
                <div className="font-semibold text-[#081224] mt-1">{preparedBy}</div>
                <div className="text-[11px] text-[#526275]">{reviewerRole}</div>
              </div>
              <div className="p-3 rounded border border-[#D8E4F2] bg-[#FAFBFD]">
                <div className="text-[10px] text-[#526275]">维护状况评定（须由人工填写）</div>
                <div className="font-mono text-[#64748B] mt-2">
                  [ ] Good &nbsp; [ ] Fair &nbsp; [ ] Poor （AI 禁止自动定级）
                </div>
              </div>
              <div className="p-3 rounded border border-[#D8E4F2] bg-[#FAFBFD]">
                <div className="text-[10px] text-[#526275]">合资格人员 / RGE 现场签核</div>
                <div className="text-[#64748B] mt-2 border-b border-dashed border-slate-400 pb-1">
                  签字 / 日期：______________________
                </div>
              </div>
            </section>
          </article>
        )}

        {/* Export Audit History (hidden on print) */}
        {draft && draft.exportsHistory.length > 0 && (
          <div className="no-print bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#D8E4F2] bg-[#FAFBFD] text-xs font-semibold text-[#081224]">
              本批次草案导出留存记录 ({draft.exportsHistory.length})
            </div>
            <div className="divide-y divide-[#EDF1F6] text-xs">
              {draft.exportsHistory.map(exp => (
                <div
                  key={exp.id}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="font-mono font-semibold text-[#081224]">{exp.reportCode}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px]">
                      {exp.format}
                    </span>
                  </div>
                  <div className="text-[#526275]">
                    {exp.preparedBy} ({exp.reviewerRole}) · 确认 {exp.confirmedFindingsCount} · 上报{" "}
                    {exp.escalatedCount} ·{" "}
                    <span className="font-mono">
                      {new Date(exp.createdAt).toLocaleString("zh-CN")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
