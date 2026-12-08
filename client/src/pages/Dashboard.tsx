import React from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { HkSlopeMap } from "@/components/HkSlopeMap";
import { ConsequenceBadge, OWNERSHIP_LABELS } from "@/components/DefectBadge";
import { DEFECT_CATEGORIES } from "@shared/reconai";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Mountain,
  Plane,
  ScanEye,
  AlertTriangle,
  ClipboardCheck,
  FileSpreadsheet,
  ArrowRight,
  ShieldCheck,
  Clock,
  Cpu,
} from "lucide-react";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = trpc.dashboard.summary.useQuery();

  const chartData = Object.entries(DEFECT_CATEGORIES).map(([key, meta]) => ({
    key,
    name: meta.zh.replace(" (需人工现场核查)", ""),
    count: data?.categoryCounts?.[key] ?? 0,
    color: meta.color,
  }));

  return (
    <AppShell
      title="香港智慧边坡排水巡检总览"
      subtitle="Recon AI MVP v1.5 · 面向大疆行业机与香港 Geoguide 5 日常维护视觉巡检工作流"
      badge="MVP v1.5 · 形态一纯云端首发"
      actions={
        <>
          <Link
            href="/missions"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-[#D8E4F2] text-[#081224] hover:bg-slate-50"
          >
            <Plane className="w-3.5 h-3.5 text-[#0284C7]" />
            新建大疆 WPML 航线
          </Link>
          <Link
            href="/review"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#0382F9] text-white hover:bg-[#C25C1E]"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            进入人工复核队列 ({data?.kpis.pendingReviews ?? 0})
          </Link>
        </>
      }
    >
      {isLoading || !data ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-white border border-[#D8E4F2] rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Engineering Metric Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
            <KpiCard
              label="登记斜坡资产"
              value={data.kpis.totalSlopes}
              sub={`私人 ${data.ownershipCounts.private} · 政府 ${data.ownershipCounts.government} · 混合 ${data.ownershipCounts.mixed}`}
              icon={Mountain}
              accent="#081224"
              href="/slopes"
            />
            <KpiCard
              label="大疆 WPML 航线"
              value={data.kpis.totalMissions}
              sub="可导出标准 .kmz"
              icon={Plane}
              accent="#0284C7"
              href="/missions"
            />
            <KpiCard
              label="巡检影像批次"
              value={data.kpis.totalInspections}
              sub="两阶段 AI 视觉筛查"
              icon={ScanEye}
              accent="#0369A1"
              href="/inspections"
            />
            <KpiCard
              label="待人工复核缺陷"
              value={data.kpis.pendingReviews}
              sub={`共检出 ${data.kpis.totalFindings} 项`}
              icon={ClipboardCheck}
              accent="#0382F9"
              href="/review"
            />
            <KpiCard
              label="Sec 3.1.5 需上报"
              value={data.kpis.escalatedCount}
              sub="建议立即人工跟进"
              icon={AlertTriangle}
              accent="#C82829"
              href="/review"
            />
            <KpiCard
              label="附录 B 草案导出"
              value={data.kpis.exportedReports}
              sub="Geoguide 5 格式留存"
              icon={FileSpreadsheet}
              accent="#15803D"
              href="/reports"
            />
          </section>

          {/* Geospatial Map + 5-Category Defect Breakdown */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7">
              <HkSlopeMap
                slopes={data.slopes}
                onSelectSlope={() => setLocation("/slopes")}
              />
            </div>

            <div className="xl:col-span-5 bg-white border border-[#D8E4F2] rounded-lg flex flex-col">
              <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#081224]">
                    五类可见排水缺陷与不可观测分布
                  </h2>
                  <p className="text-[11px] text-[#526275]">
                    严格限定 MVP v1.5 外部可见 5 类 + Not Observable 诚实边界
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#081224] tabular-nums">
                  N={data.kpis.totalFindings}
                </span>
              </div>
              <div className="p-4 flex-1 min-h-[260px]">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#526275" }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={92}
                      tick={{ fontSize: 12, fill: "#081224" }}
                    />
                    <Tooltip
                      formatter={(value: number) => [`${value} 项`, "检出数量"]}
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#D8E4F2",
                        borderRadius: "6px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20}>
                      {chartData.map(entry => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="px-4 py-2.5 bg-[#FAFBFD] border-t border-[#D8E4F2] text-[11px] text-[#526275] flex items-center justify-between">
                <span>已人工核验：{data.kpis.confirmedCount} 项</span>
                <Link href="/datasets" className="text-[#0284C7] font-medium hover:underline">
                  查看 8 套开源基础数据集映射 →
                </Link>
              </div>
            </div>
          </section>

          {/* Recent Inspection Campaigns & Audit Trail */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#081224]">近期无人机巡检批次</h2>
                <Link
                  href="/inspections"
                  className="text-xs text-[#0284C7] font-medium inline-flex items-center gap-1 hover:underline"
                >
                  全部批次 <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D8E4F2] bg-[#F8FAFC] text-[#526275]">
                      <th className="py-2.5 px-4 font-medium">批次编号 / 任务</th>
                      <th className="py-2.5 px-3 font-medium">日期与机型</th>
                      <th className="py-2.5 px-3 font-medium">覆盖质量</th>
                      <th className="py-2.5 px-3 font-medium">状态</th>
                      <th className="py-2.5 px-4 font-medium text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1F6]">
                    {data.recentInspections.map(insp => {
                      const slope = data.slopes.find(s => s.id === insp.slopeId);
                      return (
                        <tr key={insp.id} className="hover:bg-[#FAFBFD]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-[#081224]">
                                {slope?.slopeNo ?? `#${insp.slopeId}`}
                              </span>
                              {insp.escalationFlag && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-medium">
                                  Sec 3.1.5 上报
                                </span>
                              )}
                            </div>
                            <div className="text-[#334155] mt-0.5 truncate max-w-[280px]">
                              {insp.title}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-[#526275]">
                            <div className="font-mono tabular-nums">{insp.inspectionDate}</div>
                            <div className="text-[11px]">{insp.droneUsed}</div>
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums">
                            <div className="text-[#081224] font-medium">
                              覆盖率 {insp.coverageScorePct}%
                            </div>
                            <div className="text-[11px] text-[#526275]">
                              {insp.qualitySummary?.totalImages ?? 0} 张影像
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${
                                insp.status === "draft_ready"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {insp.status === "draft_ready" ? "附录 B 草案就绪" : "待人工复核"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <Link
                              href={`/inspections/${insp.id}`}
                              className="text-[#0284C7] hover:underline font-medium mr-3"
                            >
                              查看影像
                            </Link>
                            <Link
                              href={`/reports?inspectionId=${insp.id}`}
                              className="text-[#081224] hover:underline font-medium"
                            >
                              附录 B 草案
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Immutable Audit Log Feed */}
            <div className="xl:col-span-4 bg-white border border-[#D8E4F2] rounded-lg overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
                  <h2 className="text-sm font-semibold text-[#081224]">全链路合规审计日志</h2>
                </div>
                <span className="font-mono text-[10px] text-[#526275]">Immutable</span>
              </div>
              <div className="divide-y divide-[#EDF1F6] overflow-y-auto max-h-[340px]">
                {data.recentAudits.map(log => (
                  <div key={log.id} className="px-4 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#081224]">
                        {log.action}
                      </span>
                      <span className="font-mono text-[10px] text-[#64748B] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(log.createdAt).toLocaleDateString("zh-CN")}
                      </span>
                    </div>
                    <p className="text-[#334155] mt-0.5 leading-snug">{log.notes}</p>
                    <div className="text-[11px] text-[#64748B] mt-1 flex items-center justify-between">
                      <span>
                        {log.actorName} · {log.actorRole}
                      </span>
                      {log.modelVersion && (
                        <span className="font-mono text-[10px] text-[#0284C7]">
                          {log.modelVersion}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* DJI Four Delivery Formats Roadmap Tracker */}
          <section className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#0382F9]" />
                <h2 className="text-sm font-semibold text-[#081224]">
                  大疆行业机四种产品交付形态与香港民航处（CAD）合规演进路线
                </h2>
              </div>
              <span className="text-[11px] text-[#526275]">
                遵循商业计划书：先云端 MVP 闭环验证，后按合规门禁拓展机载边缘与无人值守机场
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#D8E4F2]">
              {data.deliveryFormats.map(fmt => (
                <div key={fmt.id} className="p-4 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-xs font-bold text-[#081224]">{fmt.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                          fmt.status === "active"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : fmt.status === "gated"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {fmt.stage}
                      </span>
                    </div>
                    <h3 className="text-[13px] font-semibold text-[#081224] leading-snug">
                      {fmt.title}
                    </h3>
                    <p className="text-xs text-[#526275] mt-1.5 leading-relaxed">{fmt.summary}</p>
                  </div>
                  <div className="pt-2 border-t border-[#EDF1F6] text-[11px] text-[#334155]">
                    <span className="font-medium text-[#081224]">硬件栈：</span>
                    {fmt.hardware}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Registered Slopes Quick Preview Strip */}
          <section className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#081224]">重点示范斜坡资产巡检排期</h2>
              <Link href="/slopes" className="text-xs text-[#0284C7] font-medium hover:underline">
                管理完整台账 →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
              {data.slopes.slice(0, 6).map(s => {
                const own = OWNERSHIP_LABELS[s.ownership];
                return (
                  <Link
                    key={s.id}
                    href="/slopes"
                    className="block p-3.5 rounded-md border border-[#D8E4F2] hover:border-[#0284C7] transition-colors bg-[#FAFBFD]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#081224]">
                        {s.slopeNo}
                      </span>
                      <ConsequenceBadge cat={s.consequenceCategory} />
                    </div>
                    <div className="text-xs font-medium text-[#1E293B] mt-1 truncate">{s.name}</div>
                    <div className="flex items-center justify-between mt-2.5 text-[11px] text-[#526275]">
                      <span className={`px-1.5 py-0.5 rounded border ${own?.cls ?? ""}`}>
                        {own?.zh ?? s.ownership}
                      </span>
                      <span className="font-mono tabular-nums">
                        下次日常巡检：{s.nextRoutineDue ?? "待排期"}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  href,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="block bg-white border border-[#D8E4F2] rounded-lg p-3.5 hover:border-[#081224]/40 transition-colors"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#526275]">{label}</span>
        <span
          className="w-7 h-7 rounded flex items-center justify-center text-white"
          style={{ backgroundColor: accent }}
        >
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="text-2xl font-bold font-mono tabular-nums text-[#081224] mt-2">{value}</div>
      <div className="text-[11px] text-[#64748B] mt-1 truncate">{sub}</div>
    </Link>
  );
}
