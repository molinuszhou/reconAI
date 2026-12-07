import React, { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { DJI_ENTERPRISE_DRONES } from "@shared/reconai";
import {
  SlopeCesiumScene,
  type SceneAutoWaypoint,
  type SceneSlopeVector,
} from "./SlopeCesiumScene";
import { toast } from "sonner";
import {
  Activity,
  ArrowLeft,
  BatteryCharging,
  CheckCircle2,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  Hand,
  Home,
  Layers,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Route,
  Satellite,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Wifi,
} from "lucide-react";

type VectorFeatureClass =
  | "crest_u_channel"
  | "berm_u_channel"
  | "stepped_channel"
  | "toe_channel"
  | "catchpit"
  | "weephole_array";

const VECTOR_CLASSES: Array<{
  id: VectorFeatureClass;
  zh: string;
  en: string;
  color: string;
  geom: string;
}> = [
  { id: "crest_u_channel", zh: "坡顶截水 U 型渠", en: "Crest U-Channel", color: "#00D4FF", geom: "LineStringZ" },
  { id: "berm_u_channel", zh: "马道排水 U 型渠", en: "Berm U-Channel", color: "#38BDF8", geom: "LineStringZ" },
  { id: "stepped_channel", zh: "阶梯式急流排水槽", en: "Stepped Channel", color: "#F97316", geom: "LineStringZ" },
  { id: "toe_channel", zh: "坡脚排洪 U 型明渠", en: "Toe U-Channel", color: "#22C55E", geom: "LineStringZ" },
  { id: "catchpit", zh: "集水井 / 沉砂井格栅", en: "Catchpit / Grate", color: "#A855F7", geom: "PolygonZ" },
  { id: "weephole_array", zh: "挡土墙排水孔口群", en: "Weephole Array", color: "#FACC15", geom: "MultiPointZ" },
];

type GatewayType =
  | "dji_pilot2_cloud_api"
  | "dji_flighthub2"
  | "dji_msdk_v5_app"
  | "field_simulator";

interface FlightControlWorkspaceProps {
  mode: "portal" | "standalone";
}

export const FlightControlWorkspace: React.FC<FlightControlWorkspaceProps> = ({ mode }) => {
  const isStandalone = mode === "standalone";

  const [selectedSlopeId, setSelectedSlopeId] = useState<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<"vectors" | "route" | "control" | "mobile">("vectors");
  const [drawerOpen, setDrawerOpen] = useState(true);

  // Target extraction classes & mesh source label
  const [targetClasses, setTargetClasses] = useState<VectorFeatureClass[]>([
    "crest_u_channel",
    "berm_u_channel",
    "stepped_channel",
    "toe_channel",
    "catchpit",
    "weephole_array",
  ]);
  const [meshSourceName, setMeshSourceName] = useState("HK_CSDI_3D_PhotoMesh_CesiumTiles");

  // Auto-routing parameters
  const [droneModel, setDroneModel] = useState<string>("m4e");
  const [payloadModel, setPayloadModel] = useState<string>("m4e_wide_tele");
  const [standoffDistM, setStandoffDistM] = useState<number>(10);
  const [safeObstacleBufferM, setSafeObstacleBufferM] = useState<number>(6.5);
  const [flightSpeedMs, setFlightSpeedMs] = useState<number>(3.0);
  const [sampleDensity, setSampleDensity] = useState<"standard" | "high" | "ultra">("high");
  const [cadRef, setCadRef] = useState<string>("CAD-HK-3D-VLOS-2026");

  // Live preview route state
  const [previewWaypoints, setPreviewWaypoints] = useState<SceneAutoWaypoint[]>([]);
  const [previewStats, setPreviewStats] = useState<{
    totalPathLengthM: number;
    estimatedDurationMin: number;
    estimatedBatteryPct: number;
    avgGsdCmPx: number;
    minClearanceM: number;
    clearanceChecked: boolean;
    cadComplianceStatus: string;
  } | null>(null);
  const [savedMissionId, setSavedMissionId] = useState<number | null>(null);

  // Live field flight control simulation state
  const [gatewayType, setGatewayType] = useState<GatewayType>("dji_msdk_v5_app");
  const [operatorName, setOperatorName] = useState<string>("陈志强 (香港 CAD 进阶飞手)");
  const [flightStatus, setFlightStatus] = useState<
    "STANDBY" | "CHECKED" | "PREPARED" | "FLYING" | "PAUSED" | "RTH" | "MANUAL" | "COMPLETED"
  >("STANDBY");
  const [flightProgress, setFlightProgress] = useState<number>(0);
  const [batteryPct, setBatteryPct] = useState<number>(96);
  const [photosCaptured, setPhotosCaptured] = useState<number>(0);

  // Query workspace data
  const workspaceQuery = trpc.flightControl.workspace.useQuery({ slopeId: selectedSlopeId });
  const workspace = workspaceQuery.data;
  const slope = workspace?.slope ?? null;
  const vectors = (workspace?.vectors ?? []) as SceneSlopeVector[];

  // Sync default drone payload when drone changes
  const selectedDrone = useMemo(
    () => DJI_ENTERPRISE_DRONES.find(d => d.id === droneModel) ?? DJI_ENTERPRISE_DRONES[1],
    [droneModel]
  );

  useEffect(() => {
    if (selectedDrone && !selectedDrone.payloads.some(p => p.id === payloadModel)) {
      setPayloadModel(selectedDrone.payloads[0]?.id ?? "");
    }
  }, [selectedDrone, payloadModel]);

  // Mutations
  const extractMutation = trpc.flightControl.extractVectors.useMutation({
    onSuccess: data => {
      toast.success(`已在 Cesium 实景三维空间自动识别 ${data.length} 组排水目标矢量`);
      workspaceQuery.refetch();
    },
    onError: err => toast.error(`目标提取失败：${err.message}`),
  });

  const toggleVectorMutation = trpc.flightControl.toggleVector.useMutation({
    onSuccess: () => workspaceQuery.refetch(),
  });

  const previewRouteMutation = trpc.flightControl.previewAutoRoute.useMutation({
    onSuccess: res => {
      setPreviewWaypoints(res.waypoints3d as SceneAutoWaypoint[]);
      setPreviewStats({
        totalPathLengthM: res.totalPathLengthM,
        estimatedDurationMin: res.estimatedDurationMin,
        estimatedBatteryPct: res.estimatedBatteryPct,
        avgGsdCmPx: res.avgGsdCmPx,
        minClearanceM: res.minClearanceM,
        clearanceChecked: res.clearanceChecked,
        cadComplianceStatus: res.cadComplianceStatus,
      });
    },
  });

  const generateMissionMutation = trpc.flightControl.generateAutoMission.useMutation({
    onSuccess: res => {
      if (res.mission) {
        setSavedMissionId(res.mission.id);
        toast.success(
          `已生成并保存大疆三维法向航线 ${res.mission.missionCode}（${res.mission.waypointCount} 航点，可直接下载 WPML .kmz）`
        );
      }
      setPreviewWaypoints(res.plan.waypoints3d as SceneAutoWaypoint[]);
      workspaceQuery.refetch();
    },
    onError: err => toast.error(`航线保存失败：${err.message}`),
  });

  const dispatchCommandMutation = trpc.flightControl.dispatchCommand.useMutation({
    onSuccess: () => workspaceQuery.refetch(),
    onError: err => toast.error(`飞控指令记录失败：${err.message}`),
  });

  // Cloud API JSON preview for currently active mission
  const activeMissionId = savedMissionId ?? workspace?.missions?.[0]?.id ?? null;
  const cloudApiQuery = trpc.flightControl.cloudApiPayload.useQuery(
    { missionId: activeMissionId ?? 0 },
    { enabled: Boolean(activeMissionId) }
  );

  // Automatically preview 3D normal-offset route whenever slope / vectors / params change
  const enabledVectorKey = vectors.map(v => `${v.id}:${v.enabled ? 1 : 0}`).join(",");
  useEffect(() => {
    if (!slope) return;
    previewRouteMutation.mutate({
      slopeId: slope.id,
      droneModel,
      payloadModel: payloadModel || selectedDrone.payloads[0]?.id || "m4e_wide_tele",
      standoffDistM,
      sampleDensity,
      safeObstacleBufferM,
      flightSpeedMs,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    slope?.id,
    enabledVectorKey,
    droneModel,
    payloadModel,
    standoffDistM,
    sampleDensity,
    safeObstacleBufferM,
    flightSpeedMs,
  ]);

  // Smooth real-time flight simulation loop when FLYING or RTH
  useEffect(() => {
    if (flightStatus !== "FLYING" && flightStatus !== "RTH") return;
    const totalWps = Math.max(1, previewWaypoints.length);
    const interval = window.setInterval(() => {
      setFlightProgress(prev => {
        if (flightStatus === "RTH") {
          const next = prev - 0.018;
          if (next <= 0) {
            setFlightStatus("STANDBY");
            toast.info("无人机已按安全返航路径降落至坡脚起降点 (RTH 完成)");
            return 0;
          }
          return next;
        }
        const step = 0.0045 * (flightSpeedMs / 3.0);
        const next = prev + step;
        const reachedWps = Math.min(totalWps, Math.floor(next * totalWps) + 1);
        setPhotosCaptured(reachedWps);
        setBatteryPct(b => Math.max(22, Number((b - 0.04).toFixed(1))));
        if (next >= 1) {
          setFlightStatus("COMPLETED");
          if (activeMissionId && slope) {
            dispatchCommandMutation.mutate({
              missionId: activeMissionId,
              slopeId: slope.id,
              gatewayType,
              command: "MISSION_COMPLETED",
              operatorName,
              notes: `自动执飞完成，累计采集 ${totalWps} 张高精度排水设施照片`,
              telemetryJson: {
                altM: previewWaypoints[totalWps - 1]?.wgs.altM ?? 20,
                speedMs: 0,
                batteryPct: Math.round(batteryPct),
                rtkStatus: "RTK_FIX",
                waypointIdx: totalWps,
                photosCaptured: totalWps,
              },
            });
          }
          toast.success(`自动航线执飞完成！共自动触发拍摄 ${totalWps} 张高清巡检影像`);
          return 1;
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flightStatus, flightSpeedMs, previewWaypoints.length]);

  const activeWaypointIdx = useMemo(() => {
    if (previewWaypoints.length === 0) return 0;
    return Math.min(
      previewWaypoints.length - 1,
      Math.floor(flightProgress * previewWaypoints.length)
    );
  }, [flightProgress, previewWaypoints.length]);

  const currentWp = previewWaypoints[activeWaypointIdx] ?? null;

  // Dispatch DJI Flight Control Command
  const handleFlightCommand = (
    cmd:
      | "PREFLIGHT_CHECK"
      | "FLIGHTTASK_PREPARE"
      | "FLIGHTTASK_EXECUTE"
      | "MISSION_PAUSE"
      | "MISSION_RESUME"
      | "MANUAL_TAKEOVER"
      | "RTH_TRIGGERED"
  ) => {
    if (!slope) return;
    if (!activeMissionId) {
      toast.warning("请先点击「保存为大疆三维航线」生成可下发的 WPML 任务后再执飞");
      setActiveTab("route");
      return;
    }

    if (cmd === "PREFLIGHT_CHECK") {
      setFlightStatus("CHECKED");
      setBatteryPct(96);
      toast.success("起飞前自检通过：RTK FIXED (24星) · 六向避障开启 · 香港 CAD 空域边界核验正常");
    } else if (cmd === "FLIGHTTASK_PREPARE") {
      setFlightStatus("PREPARED");
      setFlightProgress(0);
      setPhotosCaptured(0);
      toast.success(`已通过 ${gatewayType} 推送 WPML .kmz 航线任务至机载飞控缓存`);
    } else if (cmd === "FLIGHTTASK_EXECUTE") {
      if (flightProgress >= 0.99) setFlightProgress(0);
      setFlightStatus("FLYING");
      toast.success("开始执行实景三维法向偏置自动巡检航线！");
    } else if (cmd === "MISSION_PAUSE") {
      setFlightStatus("PAUSED");
      toast.info("航线已悬停暂停，无人机当前保持 RTK 厘米级定点悬停");
    } else if (cmd === "MISSION_RESUME") {
      setFlightStatus("FLYING");
      toast.info("已恢复自动航线断点续飞");
    } else if (cmd === "MANUAL_TAKEOVER") {
      setFlightStatus("MANUAL");
      toast.warning("飞手已切换至遥控器 P/S 档手动接管模式（自动航线已安全终止）");
    } else if (cmd === "RTH_TRIGGERED") {
      setFlightStatus("RTH");
      toast.warning("已触发一键智能返航 (RTH)，无人机正按安全高度返航");
    }

    dispatchCommandMutation.mutate({
      missionId: activeMissionId,
      slopeId: slope.id,
      gatewayType,
      command: cmd,
      operatorName,
      telemetryJson: {
        altM: currentWp?.wgs.altM ?? 20,
        speedMs: cmd === "FLIGHTTASK_EXECUTE" ? flightSpeedMs : 0,
        batteryPct: Math.round(batteryPct),
        rtkStatus: "RTK_FIX",
        waypointIdx: activeWaypointIdx + 1,
        photosCaptured,
      },
    });
  };

  const toggleClassSelection = (id: VectorFeatureClass) => {
    setTargetClasses(prev =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter(x => x !== id) : prev) : [...prev, id]
    );
  };

  const standaloneUrl =
    typeof window !== "undefined" ? `${window.location.origin}/field-pilot` : "/field-pilot";

  if (workspaceQuery.isLoading || !slope || !workspace?.geometrySpec) {
    return (
      <div
        className={`min-h-[540px] flex items-center justify-center rounded-lg border ${
          isStandalone
            ? "min-h-screen bg-[#09131F] text-slate-300 border-0"
            : "bg-white text-[#526275] border-[#DCE3EC]"
        }`}
      >
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#D96B27] border-t-transparent animate-spin mx-auto" />
          <div className="text-xs font-mono">正在初始化 CesiumJS 三维地球与斜坡矢量工作台...</div>
        </div>
      </div>
    );
  }

  // Reusable Panel Body (rendered either as Portal right rail or Standalone slide-over drawer)
  const renderControlPanel = () => (
    <div
      className={`flex flex-col h-full ${
        isStandalone
          ? "bg-[#0E1B2A]/95 text-slate-100 border-l border-slate-700/80"
          : "bg-white text-[#0E1B2A] border border-[#DCE3EC] rounded-lg"
      }`}
    >
      {/* Slope Selector + Step Tabs */}
      <div
        className={`p-3 border-b space-y-2.5 ${
          isStandalone ? "border-slate-700/80" : "border-[#DCE3EC]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-medium opacity-75">当前作业斜坡 (CEDD)</label>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#D96B27]/15 text-[#D96B27] border border-[#D96B27]/30">
            {slope.slopeHeightM}m · {slope.slopeAngleDeg}°
          </span>
        </div>
        <select
          value={slope.id}
          onChange={e => {
            setSelectedSlopeId(Number(e.target.value));
            setSavedMissionId(null);
            setFlightProgress(0);
            setFlightStatus("STANDBY");
          }}
          className={`w-full px-2.5 py-1.5 rounded text-xs font-medium border focus:outline-none ${
            isStandalone
              ? "bg-slate-900 border-slate-700 text-white"
              : "bg-[#F5F7F9] border-[#DCE3EC] text-[#0E1B2A]"
          }`}
        >
          {workspace.slopes.map(s => (
            <option key={s.id} value={s.id}>
              {s.slopeNo} · {s.name} ({s.district})
            </option>
          ))}
        </select>

        {/* 4 Workflow Tabs */}
        <div className="grid grid-cols-4 gap-1 text-[11px]">
          {(
            [
              { id: "vectors", label: "① 矢量识别", icon: Layers },
              { id: "route", label: "② 自动航线", icon: Route },
              { id: "control", label: "③ 飞控执飞", icon: Radio },
              { id: "mobile", label: "④ App端", icon: Smartphone },
            ] as const
          ).map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded border transition-colors ${
                  active
                    ? "bg-[#0E1B2A] text-white border-[#D96B27] font-medium"
                    : isStandalone
                      ? "bg-slate-900/70 text-slate-300 border-slate-700/80 hover:bg-slate-800"
                      : "bg-[#F5F7F9] text-[#526275] border-[#DCE3EC] hover:bg-slate-100"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? "text-[#F4A261]" : ""}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* TAB 1: 3D Target Auto-Extraction & 3D Vector Export */}
        {activeTab === "vectors" && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">选择待识别排水设施目标</span>
                <span className="text-[10px] font-mono opacity-65">3D Mesh 几何语义分割</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VECTOR_CLASSES.map(cls => {
                  const checked = targetClasses.includes(cls.id);
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleClassSelection(cls.id)}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-left text-[11px] border transition-all ${
                        checked
                          ? isStandalone
                            ? "bg-sky-950/70 border-sky-400/70 text-white"
                            : "bg-[#E8F3F3] border-[#0D7A7A]/50 text-[#0E1B2A] font-medium"
                          : isStandalone
                            ? "bg-slate-900/50 border-slate-800 text-slate-400"
                            : "bg-slate-50 border-[#DCE3EC] text-[#526275]"
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cls.color }}
                      />
                      <span className="truncate">{cls.zh}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={extractMutation.isPending}
                onClick={() =>
                  extractMutation.mutate({
                    slopeId: slope.id,
                    sourceMeshName: meshSourceName,
                    targetClasses,
                  })
                }
                className="w-full py-2 px-3 rounded-md bg-[#D96B27] hover:bg-[#c35d1e] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {extractMutation.isPending
                  ? "正在三维网格自动识别排水目标..."
                  : "自动识别三维模型目标并生成矢量"}
              </button>
            </div>

            {/* Extracted 3D Vector Layers List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  已提取三维矢量图层 ({vectors.filter(v => v.enabled).length}/{vectors.length})
                </span>
                <div className="flex items-center gap-1">
                  <a
                    href={`/api/slopes/${slope.id}/vectors/geojson`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-sky-600/15 text-sky-500 border border-sky-500/30 hover:bg-sky-600/25"
                  >
                    <Download className="w-3 h-3" /> 3D GeoJSON
                  </a>
                  <a
                    href={`/api/slopes/${slope.id}/vectors/kml`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-600/15 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-600/25"
                  >
                    <Download className="w-3 h-3" /> 3D KML
                  </a>
                </div>
              </div>

              <div className="space-y-1.5">
                {vectors.map(v => {
                  const meta = VECTOR_CLASSES.find(c => c.id === v.featureClass);
                  return (
                    <div
                      key={v.id}
                      className={`p-2 rounded border text-[11px] flex items-start justify-between gap-2 transition-colors ${
                        isStandalone
                          ? "bg-slate-900/75 border-slate-700/70"
                          : "bg-[#F8FAFC] border-[#DCE3EC]"
                      }`}
                    >
                      <label className="flex items-start gap-2 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={v.enabled}
                          onChange={e =>
                            toggleVectorMutation.mutate({
                              vectorId: v.id,
                              enabled: e.target.checked,
                            })
                          }
                          className="mt-0.5 accent-[#D96B27]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta?.color ?? "#00D4FF" }}
                            />
                            <span className="font-medium truncate">{v.name}</span>
                          </div>
                          <div className="font-mono text-[10px] opacity-70 mt-0.5">
                            {v.vectorCode} · {v.geometryType} · {v.pointsJson.length} 顶点 ·{" "}
                            {Math.round(v.confidence * 100)}% 置信度
                          </div>
                        </div>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB 2: Normal-Offset Auto-Waypoint Planning & DJI WPML Export */}
        {activeTab === "route" && (
          <>
            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-medium block mb-1">大疆行业机型</label>
                <select
                  value={droneModel}
                  onChange={e => setDroneModel(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded text-xs border ${
                    isStandalone
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-[#F5F7F9] border-[#DCE3EC]"
                  }`}
                >
                  {DJI_ENTERPRISE_DRONES.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.series})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-medium block mb-1">机载载荷镜头</label>
                <select
                  value={payloadModel}
                  onChange={e => setPayloadModel(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded text-xs border ${
                    isStandalone
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-[#F5F7F9] border-[#DCE3EC]"
                  }`}
                >
                  {selectedDrone.payloads.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.imageWidthPx}px · {p.focalLengthMm}mm)
                    </option>
                  ))}
                </select>
              </div>

              {/* Numeric Sliders */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>法向贴坡距</span>
                    <span className="font-mono font-semibold text-[#D96B27]">{standoffDistM} m</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={28}
                    step={0.5}
                    value={standoffDistM}
                    onChange={e => setStandoffDistM(Number(e.target.value))}
                    className="w-full accent-[#D96B27]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>安全避障缓冲</span>
                    <span className="font-mono font-semibold text-sky-500">
                      {safeObstacleBufferM} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={15}
                    step={0.5}
                    value={safeObstacleBufferM}
                    onChange={e => setSafeObstacleBufferM(Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>巡航速度</span>
                    <span className="font-mono font-semibold">{flightSpeedMs.toFixed(1)} m/s</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={8}
                    step={0.5}
                    value={flightSpeedMs}
                    onChange={e => setFlightSpeedMs(Number(e.target.value))}
                    className="w-full accent-[#D96B27]"
                  />
                </div>
                <div>
                  <label className="text-[11px] block mb-1">航点采样密度</label>
                  <select
                    value={sampleDensity}
                    onChange={e =>
                      setSampleDensity(e.target.value as "standard" | "high" | "ultra")
                    }
                    className={`w-full px-2 py-1 rounded text-xs border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F5F7F9] border-[#DCE3EC]"
                    }`}
                  >
                    <option value="standard">标准效率 (75%)</option>
                    <option value="high">高清精细 (80%)</option>
                    <option value="ultra">超密精拍 (85%)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] block mb-1">香港 CAD 飞行许可 / 备注编号</label>
                <input
                  type="text"
                  value={cadRef}
                  onChange={e => setCadRef(e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded text-xs font-mono border ${
                    isStandalone
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-[#F5F7F9] border-[#DCE3EC]"
                  }`}
                />
              </div>
            </div>

            {/* Live Computed Route KPIs */}
            {previewStats && (
              <div
                className={`p-2.5 rounded-md border grid grid-cols-3 gap-2 text-center ${
                  isStandalone
                    ? "bg-slate-900/90 border-slate-700"
                    : "bg-[#F5F7F9] border-[#DCE3EC]"
                }`}
              >
                <div>
                  <div className="text-[10px] opacity-65">自动航点数</div>
                  <div className="font-mono text-sm font-semibold">{previewWaypoints.length}</div>
                </div>
                <div>
                  <div className="text-[10px] opacity-65">平均 GSD</div>
                  <div className="font-mono text-sm font-semibold text-emerald-500">
                    {previewStats.avgGsdCmPx} cm/px
                  </div>
                </div>
                <div>
                  <div className="text-[10px] opacity-65">预计耗时 / 耗电</div>
                  <div className="font-mono text-sm font-semibold">
                    {previewStats.estimatedDurationMin}m · {previewStats.estimatedBatteryPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] opacity-65">三维航程</div>
                  <div className="font-mono text-xs font-semibold">
                    {previewStats.totalPathLengthM} m
                  </div>
                </div>
                <div>
                  <div className="text-[10px] opacity-65">最小贴坡距</div>
                  <div className="font-mono text-xs font-semibold text-sky-500">
                    {previewStats.minClearanceM} m
                  </div>
                </div>
                <div>
                  <div className="text-[10px] opacity-65">避障校核</div>
                  <div className="font-mono text-xs font-semibold text-emerald-500">
                    {previewStats.clearanceChecked ? "PASS" : "WARN"}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={generateMissionMutation.isPending || previewWaypoints.length === 0}
              onClick={() =>
                generateMissionMutation.mutate({
                  slopeId: slope.id,
                  name: `${slope.slopeNo} 三维矢量自动法向航线`,
                  droneModel,
                  payloadModel: payloadModel || selectedDrone.payloads[0]?.id || "m4e_wide_tele",
                  standoffDistM,
                  sampleDensity,
                  safeObstacleBufferM,
                  flightSpeedMs,
                  cadPermissionRef: cadRef,
                })
              }
              className="w-full py-2 px-3 rounded-md bg-[#0D7A7A] hover:bg-[#096464] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {generateMissionMutation.isPending
                ? "正在生成 WPML 航线..."
                : "保存为大疆三维航线并生成 WPML .kmz"}
            </button>

            {activeMissionId && (
              <div className="flex items-center gap-2">
                <a
                  href={`/api/missions/${activeMissionId}/kmz`}
                  className="flex-1 py-2 px-3 rounded-md bg-[#D96B27] hover:bg-[#c35d1e] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载大疆 Pilot 2 (.kmz)
                </a>
                <button
                  type="button"
                  onClick={() => setActiveTab("control")}
                  className="py-2 px-3 rounded-md border border-sky-500/40 bg-sky-500/10 text-sky-500 text-xs font-semibold hover:bg-sky-500/20"
                >
                  去执飞 →
                </button>
              </div>
            )}
          </>
        )}

        {/* TAB 3: DJI Field Flight Control & Cloud API v2 Protocol */}
        {activeTab === "control" && (
          <>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] block mb-1">飞控接入通道</label>
                  <select
                    value={gatewayType}
                    onChange={e => setGatewayType(e.target.value as GatewayType)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F5F7F9] border-[#DCE3EC]"
                    }`}
                  >
                    <option value="dji_msdk_v5_app">Recon Pilot App (MSDK v5)</option>
                    <option value="dji_pilot2_cloud_api">DJI Pilot 2 Cloud API v2</option>
                    <option value="dji_flighthub2">DJI FlightHub 2 / 机场 2/3</option>
                    <option value="field_simulator">现场三维仿真演练</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] block mb-1">执飞操作员</label>
                  <input
                    type="text"
                    value={operatorName}
                    onChange={e => setOperatorName(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F5F7F9] border-[#DCE3EC]"
                    }`}
                  />
                </div>
              </div>

              {/* Command Buttons Grid */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleFlightCommand("PREFLIGHT_CHECK")}
                  className="py-2 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  1. 起飞前自检
                </button>
                <button
                  type="button"
                  onClick={() => handleFlightCommand("FLIGHTTASK_PREPARE")}
                  className="py-2 px-2.5 rounded bg-sky-700 hover:bg-sky-600 text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  2. 下发航线任务
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleFlightCommand(
                      flightStatus === "PAUSED" ? "MISSION_RESUME" : "FLIGHTTASK_EXECUTE"
                    )
                  }
                  className="py-2.5 px-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 col-span-2"
                >
                  <Play className="w-4 h-4" />
                  {flightStatus === "PAUSED" ? "恢复断点续飞" : "3. 启动三维自动执飞"}
                </button>
                <button
                  type="button"
                  disabled={flightStatus !== "FLYING"}
                  onClick={() => handleFlightCommand("MISSION_PAUSE")}
                  className="py-2 px-2.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Pause className="w-3.5 h-3.5" />
                  悬停暂停
                </button>
                <button
                  type="button"
                  onClick={() => handleFlightCommand("RTH_TRIGGERED")}
                  className="py-2 px-2.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Home className="w-3.5 h-3.5" />
                  一键返航 RTH
                </button>
                <button
                  type="button"
                  onClick={() => handleFlightCommand("MANUAL_TAKEOVER")}
                  className="py-1.5 px-2.5 rounded border border-amber-500/50 text-amber-500 hover:bg-amber-500/10 text-xs font-medium flex items-center justify-center gap-1.5 col-span-2"
                >
                  <Hand className="w-3.5 h-3.5" />
                  遥控器手动接管 (VLOS Override)
                </button>
              </div>
            </div>

            {/* DJI Cloud API v2 MQTT Payload Inspector */}
            {cloudApiQuery.data && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold flex items-center gap-1">
                    <FileCode2 className="w-3.5 h-3.5 text-sky-500" />
                    DJI Cloud API v2 MQTT 下发报文
                  </span>
                  <span className="font-mono text-[10px] opacity-70">
                    {cloudApiQuery.data.protocol}
                  </span>
                </div>
                <pre className="p-2.5 rounded bg-[#09131F] text-sky-200 border border-slate-700/80 text-[10px] font-mono overflow-x-auto max-h-40 leading-relaxed">
                  {JSON.stringify(
                    {
                      topic: cloudApiQuery.data.mqttTopic,
                      prepare: cloudApiQuery.data.flighttask_prepare,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
            )}

            {/* Recent Flight Control Audit Logs */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold">最近飞控指令与遥测日志</div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {(workspace.flightLogs ?? []).slice(0, 8).map(log => (
                  <div
                    key={log.id}
                    className={`px-2 py-1.5 rounded border text-[10px] font-mono flex items-center justify-between gap-2 ${
                      isStandalone
                        ? "bg-slate-900/70 border-slate-800 text-slate-300"
                        : "bg-slate-50 border-[#DCE3EC] text-[#334155]"
                    }`}
                  >
                    <span className="truncate">
                      <strong className="text-[#D96B27]">{log.command}</strong> · {log.gatewayType}
                    </span>
                    <span className="shrink-0 opacity-70">
                      WP{log.telemetryJson?.waypointIdx ?? 0} · {log.telemetryJson?.batteryPct ?? 95}%
                    </span>
                  </div>
                ))}
                {(workspace.flightLogs ?? []).length === 0 && (
                  <div className="text-[11px] opacity-60 py-2 text-center">
                    暂无飞控记录，点击上方按钮执行自检与下发。
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* TAB 4: Standalone Field Pilot Terminal + DJI MSDK v5 Android App Companion */}
        {activeTab === "mobile" && (
          <div className="space-y-3 text-xs">
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                isStandalone
                  ? "bg-slate-900/80 border-sky-500/40"
                  : "bg-[#F0F7FA] border-sky-200"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <ExternalLink className="w-4 h-4 text-sky-500" />
                <span>1. 独立访问飞控终端 (Web / PWA)</span>
              </div>
              <p className="text-[11px] opacity-80 leading-relaxed">
                支持脱离门户侧边栏独立全屏访问，适配 <strong>iPad / Android 平板 / DJI RC Plus 遥控器浏览器</strong>，支持「添加到主屏幕」作为离线壳 PWA 使用。
              </p>
              <div className="font-mono text-[10px] px-2 py-1.5 rounded bg-slate-950 text-sky-300 break-all">
                {standaloneUrl}
              </div>
              {!isStandalone && (
                <Link
                  href="/field-pilot"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0E1B2A] hover:bg-[#172A40] text-white text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#F4A261]" />
                  立即进入独立全屏飞控端 (/field-pilot)
                </Link>
              )}
            </div>

            <div
              className={`p-3 rounded-lg border space-y-2 ${
                isStandalone
                  ? "bg-slate-900/80 border-orange-500/40"
                  : "bg-[#FFF8F3] border-orange-200"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <Smartphone className="w-4 h-4 text-[#D96B27]" />
                <span>2. 配套原生 Android App 端 (DJI MSDK v5)</span>
              </div>
              <p className="text-[11px] opacity-80 leading-relaxed">
                已同步构建完整的 <strong>Kotlin + Jetpack Compose + DJI Mobile SDK v5</strong> 移动端飞控 App 工程源码（直连 DJI RC Plus / Matrice 4E / M350 RTK 遥控器，拉取本平台生成的 WPML <code className="font-mono">.kmz</code> 与 3D GeoJSON 矢量，执行起飞自检、航线上传、实时遥测回传与一键接管/返航）。
              </p>
              <div className="space-y-1 font-mono text-[10px] p-2 rounded bg-slate-950 text-emerald-300">
                <div>📁 mobile-pilot-app/</div>
                <div className="pl-3">├── settings.gradle.kts &amp; app/build.gradle.kts (MSDK 5.10)</div>
                <div className="pl-3">├── data/ReconAiApiClient.kt (拉取斜坡/3D矢量/KMZ/上报遥测)</div>
                <div className="pl-3">├── dji/DjiWaypointMissionManager.kt (KMZ推送+RTK+避障)</div>
                <div className="pl-3">├── ui/FieldTelemetryViewModel.kt (实时飞控状态机)</div>
                <div className="pl-3">└── ui/FieldPilotScreen.kt (RC Plus 横屏触控 HUD)</div>
              </div>
              <div className="text-[11px] opacity-75">
                API 对接基址（移动端 App 配置项）：
                <span className="font-mono block text-[10px] mt-0.5 text-sky-500">
                  GET /api/slopes/{"{id}"}/vectors/geojson · GET /api/missions/{"{id}"}/kmz · POST /api/trpc/flightControl.dispatchCommand
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // =========================================================================
  // STANDALONE FULL-SCREEN FIELD PILOT TERMINAL LAYOUT (/field-pilot)
  // =========================================================================
  if (isStandalone) {
    return (
      <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#09131F] text-slate-100 select-none">
        {/* Top Outdoor High-Contrast Flight Telemetry HUD */}
        <header className="h-14 shrink-0 px-3 sm:px-4 bg-[#0E1B2A] border-b border-slate-700/80 flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/flight-control"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
              title="返回 Recon AI 完整门户"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">门户</span>
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm tracking-tight text-white">
                  RECON FIELD PILOT
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#D96B27]/25 text-[#F4A261] border border-[#D96B27]/50">
                  CESIUM 3D · MSDK v5
                </span>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                    flightStatus === "FLYING"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 animate-pulse"
                      : flightStatus === "RTH"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/50"
                        : "bg-slate-800 text-slate-300 border border-slate-600"
                  }`}
                >
                  {flightStatus}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                {slope.slopeNo} · {slope.name} · {selectedDrone.name}
              </div>
            </div>
          </div>

          {/* Real-time Telemetry Badges */}
          <div className="hidden lg:flex items-center gap-3 font-mono text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-emerald-500/40 text-emerald-300">
              <Satellite className="w-3.5 h-3.5" /> RTK FIX · 24
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-sky-300">
              <Compass className="w-3.5 h-3.5" /> ALT{" "}
              {currentWp ? `${currentWp.wgs.altM.toFixed(1)}m` : "--"}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-amber-300">
              <Navigation className="w-3.5 h-3.5" /> 贴坡距{" "}
              {currentWp ? `${currentWp.standoffActualM}m` : `${standoffDistM}m`}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-300">
              <BatteryCharging className="w-3.5 h-3.5" /> {Math.round(batteryPct)}%
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200">
              <Activity className="w-3.5 h-3.5 text-[#F4A261]" /> WP{" "}
              {previewWaypoints.length > 0 ? activeWaypointIdx + 1 : 0}/{previewWaypoints.length} ·{" "}
              {photosCaptured} 张
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(v => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#F4A261]" />
            {drawerOpen ? "收起规划面板" : "展开规划面板"}
          </button>
        </header>

        {/* Full-Bleed CesiumJS 3D Viewport + Collapsible Right Control Drawer */}
        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 min-w-0 p-2">
            <SlopeCesiumScene
              spec={workspace.geometrySpec}
              slopeNo={slope.slopeNo}
              slopeName={slope.name}
              latitude={slope.latitude}
              longitude={slope.longitude}
              vectors={vectors}
              waypoints={previewWaypoints}
              activeWaypointIdx={activeWaypointIdx}
              flightProgress={flightProgress}
              isFlying={flightStatus === "FLYING" || flightStatus === "RTH"}
              safeBufferM={safeObstacleBufferM}
              theme="field"
              className="h-full"
              onCustomMeshLoaded={label => {
                setMeshSourceName(label);
                toast.success(`已挂载实景三维模型：${label}`);
              }}
            />
          </div>

          {drawerOpen && (
            <aside className="w-[360px] max-w-[92vw] shrink-0 h-full overflow-hidden">
              {renderControlPanel()}
            </aside>
          )}
        </div>

        {/* Bottom Touch-Friendly RC Plus / Tablet Command Bar */}
        <footer className="shrink-0 px-3 sm:px-5 py-2.5 bg-[#0E1B2A] border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <span>进度 {Math.round(flightProgress * 100)}%</span>
            <div className="w-28 sm:w-44 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D96B27] to-emerald-400 transition-all"
                style={{ width: `${Math.round(flightProgress * 100)}%` }}
              />
            </div>
            {currentWp && (
              <span className="hidden md:inline text-sky-300">
                目标: {currentWp.vectorCode} · 俯仰 {currentWp.wgs.gimbalPitch}° · GSD{" "}
                {currentWp.gsdCmPx}cm/px
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleFlightCommand("PREFLIGHT_CHECK")}
              className="px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> 自检
            </button>
            <button
              type="button"
              onClick={() => handleFlightCommand("FLIGHTTASK_PREPARE")}
              className="px-3 py-2 rounded-md bg-sky-700 hover:bg-sky-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Wifi className="w-4 h-4" /> 下发任务
            </button>
            <button
              type="button"
              onClick={() =>
                handleFlightCommand(
                  flightStatus === "FLYING"
                    ? "MISSION_PAUSE"
                    : flightStatus === "PAUSED"
                      ? "MISSION_RESUME"
                      : "FLIGHTTASK_EXECUTE"
                )
              }
              className={`px-4 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                flightStatus === "FLYING"
                  ? "bg-amber-600 hover:bg-amber-500"
                  : "bg-emerald-600 hover:bg-emerald-500"
              }`}
            >
              {flightStatus === "FLYING" ? (
                <>
                  <Pause className="w-4 h-4" /> 暂停悬停
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> {flightStatus === "PAUSED" ? "断点续飞" : "自动执飞"}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleFlightCommand("RTH_TRIGGERED")}
              className="px-3 py-2 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Home className="w-4 h-4" /> 一键返航
            </button>
            <button
              type="button"
              onClick={() => {
                setFlightProgress(0);
                setPhotosCaptured(0);
                setFlightStatus("STANDBY");
              }}
              className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
              title="复位仿真进度"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // PORTAL INTEGRATED MODE (/flight-control inside AppShell)
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* 4-Stage Pipeline Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            step: "01",
            title: "Cesium 实景三维模型",
            desc: "WGS84 地球 · 支持 CSDI 3D Tiles 与本地 GLB",
            metric: `${slope.slopeNo} (${slope.latitude.toFixed(4)}°N)`,
            icon: Cpu,
          },
          {
            step: "02",
            title: "三维排水目标自动识别",
            desc: "自动分割水渠/阶梯槽/集水井/孔口并导出矢量",
            metric: `${vectors.filter(v => v.enabled).length} 组启用 · GeoJSON/KML`,
            icon: Layers,
          },
          {
            step: "03",
            title: "法向偏置避障航线规划",
            desc: "沿三维表面法向量自动反算姿态、俯仰与 GSD",
            metric: `${previewWaypoints.length} 航点 · ${previewStats?.avgGsdCmPx ?? "--"} cm/px`,
            icon: Route,
          },
          {
            step: "04",
            title: "大疆实飞控制与 App 端",
            desc: "独立 Web/PWA 终端 + DJI MSDK v5 原生 App",
            metric: `${flightStatus} · ${Math.round(flightProgress * 100)}%`,
            icon: Radio,
          },
        ].map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.step}
              className="bg-white border border-[#DCE3EC] rounded-lg p-3.5 flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-md bg-[#0E1B2A] text-[#F4A261] flex items-center justify-center font-mono text-xs font-bold shrink-0">
                {card.step}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#0D7A7A] shrink-0" />
                  <div className="text-xs font-semibold text-[#0E1B2A] truncate">{card.title}</div>
                </div>
                <p className="text-[11px] text-[#526275] mt-0.5 line-clamp-1">{card.desc}</p>
                <div className="font-mono text-[11px] text-[#0D7A7A] font-medium mt-1 truncate">
                  {card.metric}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split: CesiumJS 3D Globe (Left 8 cols) + Control Panel (Right 4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="h-[580px]">
            <SlopeCesiumScene
              spec={workspace.geometrySpec}
              slopeNo={slope.slopeNo}
              slopeName={slope.name}
              latitude={slope.latitude}
              longitude={slope.longitude}
              vectors={vectors}
              waypoints={previewWaypoints}
              activeWaypointIdx={activeWaypointIdx}
              flightProgress={flightProgress}
              isFlying={flightStatus === "FLYING" || flightStatus === "RTH"}
              safeBufferM={safeObstacleBufferM}
              theme="portal"
              className="h-full"
              onCustomMeshLoaded={label => {
                setMeshSourceName(label);
                toast.success(`已挂载实景三维模型：${label}`);
              }}
            />
          </div>

          {/* Live Telemetry & Simulation Strip underneath Cesium Viewport */}
          <div className="bg-[#0E1B2A] text-slate-100 rounded-lg border border-[#1D324A] p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Satellite className="w-3.5 h-3.5" /> RTK FIX
              </span>
              <span className="text-slate-300">
                状态: <strong className="text-[#F4A261]">{flightStatus}</strong>
              </span>
              <span className="text-slate-300">
                航点: {previewWaypoints.length > 0 ? activeWaypointIdx + 1 : 0}/
                {previewWaypoints.length}
              </span>
              <span className="text-sky-300">
                云台: {currentWp ? `${currentWp.wgs.gimbalPitch}°` : "--"}
              </span>
              <span className="text-emerald-300">电量: {Math.round(batteryPct)}%</span>
              <span className="text-slate-300">已拍: {photosCaptured} 张</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleFlightCommand(
                    flightStatus === "FLYING"
                      ? "MISSION_PAUSE"
                      : flightStatus === "PAUSED"
                        ? "MISSION_RESUME"
                        : "FLIGHTTASK_EXECUTE"
                  )
                }
                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                {flightStatus === "FLYING" ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> 暂停
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> 仿真执飞
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleFlightCommand("RTH_TRIGGERED")}
                className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Home className="w-3.5 h-3.5" /> 返航
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlightProgress(0);
                  setPhotosCaptured(0);
                  setFlightStatus("STANDBY");
                }}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="复位"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="xl:col-span-4 h-[648px]">{renderControlPanel()}</div>
      </div>
    </div>
  );
};
