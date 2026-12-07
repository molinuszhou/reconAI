import React, { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { Slope3DViewer } from "@/components/Slope3DViewer";
import { DJI_ENTERPRISE_DRONES } from "@shared/reconai";
import { toast } from "sonner";
import {
  Download,
  Code2,
  ShieldAlert,
  Play,
  CheckCircle2,
  Plane,
  X,
} from "lucide-react";

const TEMPLATE_META = {
  full_face: {
    zh: "全坡面贴近采集 (Full-Face Slope Adaptive)",
    desc: "沿坡面等距分层蛇形航线，覆盖坡顶截水沟、马道渠、坡面与坡脚，用于全坡面基线建档。",
  },
  drainage_focused: {
    zh: "排水专项精拍 (Drainage-Focused Close-Up)",
    desc: "聚焦表面 U 型渠、阶梯急流槽、集水井格栅与挡土墙排水孔口，追求 <0.3 cm/px 超清 GSD。",
  },
  targeted_reinspection: {
    zh: "局部复巡补拍 (Targeted Re-inspection)",
    desc: "针对历史缺陷点或上次标记为 Not Observable 的遮挡区执行近距多角度补拍。",
  },
};

export default function Missions() {
  const utils = trpc.useUtils();
  const { data: slopes = [] } = trpc.slopes.list.useQuery();
  const { data: missions = [] } = trpc.missions.list.useQuery();

  const urlSlopeId = useMemo(() => {
    const p = new URLSearchParams(window.location.search).get("slopeId");
    return p ? Number(p) : null;
  }, []);

  const [slopeId, setSlopeId] = useState<number>(0);
  const [templateType, setTemplateType] = useState<
    "full_face" | "drainage_focused" | "targeted_reinspection"
  >("drainage_focused");
  const [droneModel, setDroneModel] = useState<string>("m4e");
  const [payloadModel, setPayloadModel] = useState<string>("m4e_cam");
  const [standoffDistM, setStandoffDistM] = useState<number>(12);
  const [flightSpeedMs, setFlightSpeedMs] = useState<number>(2.5);
  const [frontOverlapPct, setFrontOverlapPct] = useState<number>(80);
  const [sideOverlapPct, setSideOverlapPct] = useState<number>(75);
  const [gimbalPitchDeg, setGimbalPitchDeg] = useState<number>(-45);
  const [missionName, setMissionName] = useState<string>("");
  const [cadPermissionRef, setCadPermissionRef] = useState<string>("CAD-AO-2026-PENDING");
  const [previewMissionId, setPreviewMissionId] = useState<number | null>(null);
  const [xmlTab, setXmlTab] = useState<"template" | "waylines">("waylines");

  useEffect(() => {
    if (slopes.length > 0 && slopeId === 0) {
      const target = slopes.find(s => s.id === urlSlopeId) ?? slopes[0];
      setSlopeId(target.id);
      setMissionName(`${target.slopeNo} 排水专项贴坡巡检航线`);
    }
  }, [slopes, slopeId, urlSlopeId]);

  const activeDrone =
    DJI_ENTERPRISE_DRONES.find(d => d.id === droneModel) ?? DJI_ENTERPRISE_DRONES[1];
  const activeSlope = slopes.find(s => s.id === slopeId) ?? slopes[0];

  const handleDroneChange = (newDroneId: string) => {
    setDroneModel(newDroneId);
    const prof = DJI_ENTERPRISE_DRONES.find(d => d.id === newDroneId);
    if (prof && prof.payloads.length > 0) {
      setPayloadModel(prof.payloads[0].id);
    }
  };

  const simulateMutation = trpc.missions.simulate.useMutation();
  const createMutation = trpc.missions.create.useMutation({
    onSuccess: created => {
      toast.success(`已保存大疆 WPML 航线 ${created?.missionCode ?? ""}，可立即导出 .kmz`);
      utils.missions.list.invalidate();
      if (created?.id) setPreviewMissionId(created.id);
    },
    onError: err => toast.error(`航线创建失败：${err.message}`),
  });

  const { data: xmlPreview } = trpc.missions.previewWpml.useQuery(
    { id: previewMissionId ?? 0 },
    { enabled: Boolean(previewMissionId) }
  );

  // Trigger simulation whenever parameters or slope change
  useEffect(() => {
    if (!slopeId) return;
    const timer = setTimeout(() => {
      simulateMutation.mutate({
        slopeId,
        templateType,
        droneModel,
        payloadModel,
        standoffDistM,
        flightSpeedMs,
        frontOverlapPct,
        sideOverlapPct,
        gimbalPitchDeg,
      });
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    slopeId,
    templateType,
    droneModel,
    payloadModel,
    standoffDistM,
    flightSpeedMs,
    frontOverlapPct,
    sideOverlapPct,
    gimbalPitchDeg,
  ]);

  const sim = simulateMutation.data;

  return (
    <AppShell
      title="大疆行业机航线规划与 WPML / KMZ 导出"
      subtitle="内置 DJI Cloud API 官方机型/负载枚举（M350 RTK / M4E / M4T / M3E / Dock 2 / Dock 3），生成标准 wpmz/*.wpml 压缩包"
      badge="DJI WPML 1.0.2 Standard"
    >
      <div className="space-y-6">
        {/* Top Configurator + 3D Preview Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Parameter Form */}
          <div className="xl:col-span-7 bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plane className="w-4 h-4 text-[#D96B27]" />
                <h2 className="text-sm font-semibold text-[#0E1B2A]">
                  边坡自适应 3D 航线参数配置
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#526275]">
                droneEnum={activeDrone.droneEnumValue}-{activeDrone.droneSubEnumValue}
              </span>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">目标香港登记斜坡</span>
                  <select
                    value={slopeId}
                    onChange={e => {
                      const id = Number(e.target.value);
                      setSlopeId(id);
                      const s = slopes.find(item => item.id === id);
                      if (s) setMissionName(`${s.slopeNo} 排水专项贴坡巡检航线`);
                    }}
                    className="w-full px-2.5 py-2 rounded border border-[#CFD8E3] bg-white"
                  >
                    {slopes.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.slopeNo} — {s.name} ({s.slopeHeightM}m / {s.slopeAngleDeg}°)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">任务名称</span>
                  <input
                    value={missionName}
                    onChange={e => setMissionName(e.target.value)}
                    className="w-full px-2.5 py-2 rounded border border-[#CFD8E3]"
                    placeholder="输入航线任务名称"
                  />
                </label>
              </div>

              {/* 3 Slope-Adaptive Templates */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#334155]">
                  选择边坡自适应巡检模板
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    Object.keys(TEMPLATE_META) as Array<keyof typeof TEMPLATE_META>
                  ).map(key => {
                    const active = templateType === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setTemplateType(key);
                          if (key === "drainage_focused") {
                            setStandoffDistM(11);
                            setGimbalPitchDeg(-45);
                          } else if (key === "full_face") {
                            setStandoffDistM(18);
                            setGimbalPitchDeg(-35);
                          } else {
                            setStandoffDistM(9);
                            setGimbalPitchDeg(-25);
                          }
                        }}
                        className={`text-left p-3 rounded-md border transition-colors ${
                          active
                            ? "bg-[#EFF7F7] border-[#0D7A7A] ring-1 ring-[#0D7A7A]/30"
                            : "bg-white border-[#DCE3EC] hover:bg-slate-50"
                        }`}
                      >
                        <div className="font-semibold text-[#0E1B2A] text-xs">
                          {TEMPLATE_META[key].zh.split(" (")[0]}
                        </div>
                        <p className="text-[11px] text-[#526275] mt-1 leading-snug">
                          {TEMPLATE_META[key].desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* DJI Enterprise Aircraft & Payload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">
                    大疆行业机平台（Cloud API 官方枚举）
                  </span>
                  <select
                    value={droneModel}
                    onChange={e => handleDroneChange(e.target.value)}
                    className="w-full px-2.5 py-2 rounded border border-[#CFD8E3] bg-white"
                  >
                    {DJI_ENTERPRISE_DRONES.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name} [Enum {d.droneEnumValue}-{d.droneSubEnumValue}]
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[#334155]">云台相机负载</span>
                  <select
                    value={payloadModel}
                    onChange={e => setPayloadModel(e.target.value)}
                    className="w-full px-2.5 py-2 rounded border border-[#CFD8E3] bg-white"
                  >
                    {activeDrone.payloads.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} [Enum {p.payloadEnumValue}]
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Numeric Engineering Sliders */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#526275]">贴坡净距 (m)</span>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={standoffDistM}
                    onChange={e => setStandoffDistM(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#526275]">飞行速度 (m/s)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    max={10}
                    value={flightSpeedMs}
                    onChange={e => setFlightSpeedMs(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#526275]">航向重叠 (%)</span>
                  <input
                    type="number"
                    min={55}
                    max={92}
                    value={frontOverlapPct}
                    onChange={e => setFrontOverlapPct(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#526275]">旁向重叠 (%)</span>
                  <input
                    type="number"
                    min={55}
                    max={88}
                    value={sideOverlapPct}
                    onChange={e => setSideOverlapPct(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#526275]">云台俯仰 (°)</span>
                  <input
                    type="number"
                    min={-90}
                    max={0}
                    value={gimbalPitchDeg}
                    onChange={e => setGimbalPitchDeg(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                  />
                </label>
              </div>

              {/* CAD Compliance Warning Banner */}
              <div
                className={`p-3 rounded-md border flex items-start gap-2.5 ${
                  activeDrone.deliveryFormat === "format3_dock" ||
                  activeDrone.deliveryFormat === "format4_mobile"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-[#F0F7FA] border-[#B8D8E6] text-[#143F54]"
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold">
                    香港民航处（CAD）飞行合规提示 · {activeDrone.gateway}
                  </div>
                  <p className="text-[11px] leading-relaxed">{activeDrone.cadNote}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE3EC]">
                <label className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <span className="text-[11px] text-[#526275] whitespace-nowrap">CAD 许可编号：</span>
                  <input
                    value={cadPermissionRef}
                    onChange={e => setCadPermissionRef(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded border border-[#CFD8E3] font-mono text-xs"
                  />
                </label>
                <button
                  type="button"
                  disabled={!slopeId || createMutation.isPending}
                  onClick={() =>
                    createMutation.mutate({
                      slopeId,
                      name: missionName || `${activeSlope?.slopeNo ?? "HK"} 大疆巡检航线`,
                      templateType,
                      droneModel,
                      payloadModel,
                      standoffDistM,
                      flightSpeedMs,
                      frontOverlapPct,
                      sideOverlapPct,
                      gimbalPitchDeg,
                      cadPermissionRef,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#D96B27] text-white font-medium hover:bg-[#C25C1E] disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  {createMutation.isPending ? "生成航线中..." : "生成并保存大疆 WPML 航线"}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Live Telemetry Metrics + 3D Waypoint Simulation */}
          <div className="xl:col-span-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-3">
              <div className="bg-white border border-[#DCE3EC] rounded-lg p-3">
                <div className="text-[11px] text-[#526275]">估算地面分辨率 (GSD)</div>
                <div className="font-mono text-xl font-bold text-[#0D7A7A] mt-1 tabular-nums">
                  {sim ? `${sim.gsdCmPx} cm/px` : "—"}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  排水裂缝建议 ≤ 0.35 cm/px
                </div>
              </div>
              <div className="bg-white border border-[#DCE3EC] rounded-lg p-3">
                <div className="text-[11px] text-[#526275]">三维航点数 / 预计耗时</div>
                <div className="font-mono text-xl font-bold text-[#0E1B2A] mt-1 tabular-nums">
                  {sim ? `${sim.waypointCount} 点 · ${sim.estimatedDurationMin} min` : "—"}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  单架次续航上限 {activeDrone.maxFlightTimeMin} min
                </div>
              </div>
            </div>

            {activeSlope && (
              <Slope3DViewer
                slopeNo={activeSlope.slopeNo}
                slopeHeightM={activeSlope.slopeHeightM}
                slopeAngleDeg={activeSlope.slopeAngleDeg}
                mode="mission"
                waypoints={(sim?.waypoints ?? []).map(wp => ({
                  index: wp.index,
                  altitudeM: wp.altM,
                  standoffM: standoffDistM,
                  zoneLabel: wp.targetFeature,
                }))}
                accessPathNote={
                  sim?.clearanceChecked
                    ? `净空防撞校验通过（贴坡安全净距 ${standoffDistM}m ≥ 6m 阈值），支持导入 DJI Pilot 2 / FlightHub 2。`
                    : "警告：贴坡净距过近（<6m），请检查植被树冠及电线障碍物净空！"
                }
              />
            )}
          </div>
        </div>

        {/* Saved Missions Table with Direct .KMZ Download & WPML XML Preview */}
        <div className="bg-white border border-[#DCE3EC] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0E1B2A]">
              已保存大疆 WPML 航线库（支持直接下载 .kmz 导入 DJI Pilot 2 / FlightHub 2）
            </h2>
            <span className="font-mono text-xs text-[#526275]">共 {missions.length} 条航线</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE3EC] bg-[#F8FAFC] text-[#526275]">
                  <th className="py-2.5 px-4 font-medium">航线编码 / 名称</th>
                  <th className="py-2.5 px-3 font-medium">斜坡</th>
                  <th className="py-2.5 px-3 font-medium">大疆机型与负载</th>
                  <th className="py-2.5 px-3 font-medium">关键参数 (GSD / 航点)</th>
                  <th className="py-2.5 px-3 font-medium">CAD 合规门禁</th>
                  <th className="py-2.5 px-4 font-medium text-right">操作与交付</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F6]">
                {missions.map(m => {
                  const drone = DJI_ENTERPRISE_DRONES.find(d => d.id === m.droneModel);
                  return (
                    <tr key={m.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-[#0E1B2A]">
                          {m.missionCode}
                        </div>
                        <div className="text-[#334155] mt-0.5">{m.name}</div>
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-[#0E1B2A]">
                        {m.slope?.slopeNo ?? `#${m.slopeId}`}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#0E1B2A]">{drone?.name ?? m.droneModel}</div>
                        <div className="font-mono text-[10px] text-[#526275]">
                          payload={m.payloadModel} · 净距 {m.standoffDistM}m
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        <div className="text-[#0D7A7A] font-semibold">{m.gsdCmPx} cm/px</div>
                        <div className="text-[11px] text-[#526275]">
                          {m.waypointCount} 点 · {m.estimatedDurationMin} min
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {m.cadComplianceStatus === "cleared_vlos" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-medium">
                            <CheckCircle2 className="w-3 h-3" /> VLOS 合规就绪
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-medium">
                            <ShieldAlert className="w-3 h-3" />
                            {m.cadComplianceStatus === "pending_ac016_dock"
                              ? "需 CAD AC-016 审批"
                              : "需 CAD AC-002 许可"}
                          </span>
                        )}
                        <div className="font-mono text-[10px] text-[#64748B] mt-0.5">
                          {m.cadPermissionRef ?? "—"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setPreviewMissionId(m.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white text-[#0E1B2A] hover:bg-slate-50 text-[11px]"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          查看 WPML
                        </button>
                        <a
                          href={`/api/missions/${m.id}/kmz`}
                          download={`${m.missionCode}.kmz`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0E1B2A] text-white hover:bg-[#1B314C] text-[11px] font-medium"
                        >
                          <Download className="w-3.5 h-3.5" />
                          导出 .kmz
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* WPML XML Inspector Modal */}
      {previewMissionId && xmlPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#DCE3EC] w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#0E1B2A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#F4A261]" />
                <span className="font-mono text-xs font-semibold">
                  {xmlPreview.mission.missionCode}.kmz — DJI Cloud API WPML XML 规范预览
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMissionId(null)}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-2 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center justify-between">
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setXmlTab("waylines")}
                  className={`px-3 py-1 rounded font-mono ${
                    xmlTab === "waylines"
                      ? "bg-[#0E1B2A] text-white"
                      : "bg-white border border-[#DCE3EC] text-[#334155]"
                  }`}
                >
                  wpmz/waylines.wpml
                </button>
                <button
                  type="button"
                  onClick={() => setXmlTab("template")}
                  className={`px-3 py-1 rounded font-mono ${
                    xmlTab === "template"
                      ? "bg-[#0E1B2A] text-white"
                      : "bg-white border border-[#DCE3EC] text-[#334155]"
                  }`}
                >
                  wpmz/template.kml
                </button>
              </div>
              <a
                href={`/api/missions/${xmlPreview.mission.id}/kmz`}
                download={`${xmlPreview.mission.missionCode}.kmz`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#D96B27] text-white text-xs font-medium hover:bg-[#C25C1E]"
              >
                <Download className="w-3.5 h-3.5" /> 下载完整 .kmz 包
              </a>
            </div>
            <pre className="p-4 bg-[#0B1420] text-emerald-200 font-mono text-[11px] leading-relaxed overflow-auto flex-1">
              {xmlTab === "waylines" ? xmlPreview.waylinesWpml : xmlPreview.templateKml}
            </pre>
          </div>
        </div>
      )}
    </AppShell>
  );
}
