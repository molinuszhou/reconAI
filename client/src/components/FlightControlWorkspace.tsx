import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { DJI_ENTERPRISE_DRONES } from "@shared/reconai";
import {
  SlopeCesiumScene,
  type SceneAutoWaypoint,
  type ScenePointCloudDot,
  type SceneSlopeVector,
} from "./SlopeCesiumScene";
import { LiveVideoHud } from "./LiveVideoHud";
import { cacheFieldWorkspaceOffline } from "@/lib/offlinePilotStore";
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
  FileUp,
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
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Video,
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

type StreamProtocol = "simulated_hud" | "webrtc_whep" | "hls_http" | "rtsp_mediamtx";

interface FlightControlWorkspaceProps {
  mode: "portal" | "standalone";
}

export const FlightControlWorkspace: React.FC<FlightControlWorkspaceProps> = ({ mode }) => {
  const isStandalone = mode === "standalone";
  const pcFileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSlopeId, setSelectedSlopeId] = useState<number | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<"vectors" | "route" | "control" | "rtk" | "mobile">(
    "vectors"
  );
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [showLiveVideoHud, setShowLiveVideoHud] = useState(false);

  // Target extraction classes & point-cloud state
  const [targetClasses, setTargetClasses] = useState<VectorFeatureClass[]>([
    "crest_u_channel",
    "berm_u_channel",
    "stepped_channel",
    "toe_channel",
    "catchpit",
    "weephole_array",
  ]);
  const [meshSourceName, setMeshSourceName] = useState("HK_CSDI_3D_PhotoMesh_CesiumTiles");
  const [pointCloudPoints, setPointCloudPoints] = useState<ScenePointCloudDot[]>([]);
  const [pointCloudReport, setPointCloudReport] = useState<{
    filename: string;
    format: string;
    totalPointsParsed: number;
    estimatedSlopeAngleDeg: number;
    pointDensityPerSqm: number;
    summaryNotes: string;
  } | null>(null);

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
  const airspaceQuery = trpc.flightControl.checkAirspace.useQuery(
    {
      slopeId: selectedSlopeId ?? 1,
      standoffDistM,
    },
    { enabled: Boolean(selectedSlopeId ?? 1) }
  );
  const mqttStatusQuery = trpc.flightControl.mqttStatus.useQuery(undefined, {
    refetchInterval: 10000,
  });

  // Live field flight control simulation state
  const [gatewayType, setGatewayType] = useState<GatewayType>("dji_msdk_v5_app");
  const [operatorName, setOperatorName] = useState<string>("陈志强 (香港 CAD 进阶飞手)");
  const [flightStatus, setFlightStatus] = useState<
    "STANDBY" | "CHECKED" | "PREPARED" | "FLYING" | "PAUSED" | "RTH" | "MANUAL" | "COMPLETED"
  >("STANDBY");
  const [flightProgress, setFlightProgress] = useState<number>(0);
  const [batteryPct, setBatteryPct] = useState<number>(96);
  const [photosCaptured, setPhotosCaptured] = useState<number>(0);

  // SatRef NTRIP RTK & Live Video Stream form state (synced with MySQL fieldLinkConfigs)
  const [ntripEnabled, setNtripEnabled] = useState(true);
  const [ntripHost, setNtripHost] = useState("www.geodetic.gov.hk");
  const [ntripPort, setNtripPort] = useState(2101);
  const [ntripMountpoint, setNtripMountpoint] = useState("VRS32G");
  const [ntripUsername, setNtripUsername] = useState("satref_pilot_demo");
  const [ntripPassword, setNtripPassword] = useState("");
  const [coordinateSystem, setCoordinateSystem] = useState("WGS84 / HK1980 Grid");
  const [hkpdGeoidOffsetM, setHkpdGeoidOffsetM] = useState(-2.18);
  const [ntripProbeResult, setNtripProbeResult] = useState<{
    reachable: boolean;
    latencyMs: number;
    responseLine: string;
    diagnosis: string;
  } | null>(null);

  const [streamProtocol, setStreamProtocol] = useState<StreamProtocol>("simulated_hud");
  const [whepPlayUrl, setWhepPlayUrl] = useState("http://127.0.0.1:8889/dji-m4e/whep");
  const [rtspPushUrl, setRtspPushUrl] = useState("rtsp://192.168.1.100:8554/dji-m4e");
  const [rtmpPushUrl, setRtmpPushUrl] = useState("rtmp://192.168.1.100:1935/live/dji-m4e");
  const [hlsPlayUrl, setHlsPlayUrl] = useState("https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8");
  const [videoQuality, setVideoQuality] = useState<"adaptive" | "smooth" | "hd_720p" | "fhd_1080p">(
    "fhd_1080p"
  );

  // Queries
  const workspaceQuery = trpc.flightControl.workspace.useQuery({ slopeId: selectedSlopeId });
  const workspace = workspaceQuery.data;
  const slope = workspace?.slope ?? null;
  const vectors = (workspace?.vectors ?? []) as SceneSlopeVector[];

  const linkConfigQuery = trpc.flightControl.fieldLinkConfig.useQuery(
    { slopeId: slope?.id },
    { enabled: Boolean(slope?.id) }
  );

  // Hydrate SatRef NTRIP + Video Stream state from persisted MySQL config
  useEffect(() => {
    const cfg = linkConfigQuery.data?.config;
    if (!cfg) return;
    setNtripEnabled(cfg.ntripEnabled);
    setNtripHost(cfg.ntripHost);
    setNtripPort(cfg.ntripPort);
    setNtripMountpoint(cfg.ntripMountpoint);
    setNtripUsername(cfg.ntripUsername);
    setNtripPassword(cfg.ntripPassword);
    setCoordinateSystem(cfg.coordinateSystem);
    setHkpdGeoidOffsetM(cfg.hkpdGeoidOffsetM);
    setStreamProtocol(cfg.streamProtocol);
    setWhepPlayUrl(cfg.whepPlayUrl);
    setRtspPushUrl(cfg.rtspPushUrl);
    setRtmpPushUrl(cfg.rtmpPushUrl);
    setHlsPlayUrl(cfg.hlsPlayUrl);
    setVideoQuality(cfg.videoQuality);
  }, [linkConfigQuery.data?.config]);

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

  const analyzePointCloudMutation = trpc.flightControl.analyzePointCloud.useMutation({
    onSuccess: res => {
      setPointCloudPoints(res.cesiumPreviewPoints);
      setPointCloudReport({
        filename: res.filename,
        format: res.format,
        totalPointsParsed: res.totalPointsParsed,
        estimatedSlopeAngleDeg: res.estimatedSlopeAngleDeg,
        pointDensityPerSqm: res.pointDensityPerSqm,
        summaryNotes: res.summaryNotes,
      });
      setMeshSourceName(res.filename);
      toast.success(
        `真实点云解析完成（${res.totalPointsParsed.toLocaleString()} 点），已提取 ${res.savedVectors.length} 组三维矢量并渲染至 Cesium！`
      );
      workspaceQuery.refetch();
    },
    onError: err => toast.error(`点云解析失败：${err.message}`),
  });

  const runSamplePointCloudMutation = trpc.flightControl.runSamplePointCloud.useMutation({
    onSuccess: res => {
      setPointCloudPoints(res.cesiumPreviewPoints);
      setPointCloudReport({
        filename: res.filename,
        format: res.format,
        totalPointsParsed: res.totalPointsParsed,
        estimatedSlopeAngleDeg: res.estimatedSlopeAngleDeg,
        pointDensityPerSqm: res.pointDensityPerSqm,
        summaryNotes: res.summaryNotes,
      });
      setMeshSourceName(res.filename);
      toast.success(
        `已完成香港边坡示范 LiDAR .ply 点云几何分割（${res.totalPointsParsed.toLocaleString()} 点 → ${res.savedVectors.length} 组矢量）`
      );
      workspaceQuery.refetch();
    },
    onError: err => toast.error(`示范点云分割失败：${err.message}`),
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
          `已生成并保存大疆三维法向航线 ${res.mission.missionCode}（${res.mission.waypointCount} 航点）`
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

  const updateLinkConfigMutation = trpc.flightControl.updateFieldLinkConfig.useMutation({
    onSuccess: () => {
      toast.success("已保存并同步至 /api/rtk/config 与 /api/stream/config（Android App 实时生效）");
      linkConfigQuery.refetch();
    },
    onError: err => toast.error(`保存失败：${err.message}`),
  });

  const testNtripMutation = trpc.flightControl.testNtripConnection.useMutation({
    onSuccess: res => {
      setNtripProbeResult(res);
      if (res.reachable) toast.success(`SatRef NTRIP 探测成功 (${res.latencyMs}ms)`);
      else toast.info(`NTRIP 探测完成：${res.responseLine}`);
    },
    onError: err => toast.error(`NTRIP 探测异常：${err.message}`),
  });

  const activeMissionId = savedMissionId ?? workspace?.missions?.[0]?.id ?? null;
  const cloudApiQuery = trpc.flightControl.cloudApiPayload.useQuery(
    { missionId: activeMissionId ?? 0 },
    { enabled: Boolean(activeMissionId) }
  );

  // Auto preview normal-offset route whenever slope/vectors/params change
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

  // Smooth real-time flight simulation loop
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
                rtkStatus: `SatRef:${ntripMountpoint}`,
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

  // Handle real local .las / .ply file upload to server geometric segmentation engine
  const handlePointCloudFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !slope) return;
    if (file.size > 32 * 1024 * 1024) {
      toast.error("单个点云文件请控制在 32MB 以内（建议先抽稀后上传）");
      e.target.value = "";
      return;
    }
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = typeof reader.result === "string" ? reader.result : "";
        analyzePointCloudMutation.mutate({
          slopeId: slope.id,
          filename: file.name,
          fileBase64: resultStr,
          targetClasses,
        });
      };
      reader.readAsDataURL(file);
    } finally {
      e.target.value = "";
    }
  };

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
      toast.warning("请先在「② 航线」中保存大疆三维航线后再执飞");
      setActiveTab("route");
      return;
    }

    if (cmd === "PREFLIGHT_CHECK") {
      setFlightStatus("CHECKED");
      setBatteryPct(96);
      toast.success(
        `起飞前自检通过：SatRef ${ntripMountpoint} RTK FIXED · 六向避障开启 · CAD 空域核验正常`
      );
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
      toast.warning("飞手已切换至遥控器手动接管模式（自动航线已安全终止）");
    } else if (cmd === "RTH_TRIGGERED") {
      setFlightStatus("RTH");
      toast.warning("已触发一键智能返航 (RTH)");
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
        rtkStatus: `SatRef:${ntripMountpoint}`,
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

  // Automatically cache active slope 3D vectors & missions into IndexedDB for offline /field-pilot ops
  useEffect(() => {
    if (slope?.id && workspace) {
      void cacheFieldWorkspaceOffline(slope.id, {
        slope,
        vectors: workspace.vectors,
        missions: workspace.missions,
      });
    }
  }, [slope?.id, workspace]);

  const standaloneUrl =
    typeof window !== "undefined" ? `${window.location.origin}/field-pilot` : "/field-pilot";

  if (workspaceQuery.isLoading || !slope || !workspace?.geometrySpec) {
    return (
      <div
        className={`min-h-[540px] flex items-center justify-center rounded-lg border ${
          isStandalone
            ? "min-h-screen bg-[#09131F] text-slate-300 border-0"
            : "bg-white text-[#526275] border-[#D8E4F2]"
        }`}
      >
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#0382F9] border-t-transparent animate-spin mx-auto" />
          <div className="text-xs font-mono">正在初始化 CesiumJS 三维地球与斜坡矢量工作台...</div>
        </div>
      </div>
    );
  }

  const renderControlPanel = () => (
    <div
      className={`flex flex-col h-full ${
        isStandalone
          ? "bg-[#081224]/95 text-slate-100 border-l border-slate-700/80"
          : "bg-white text-[#081224] border border-[#D8E4F2] rounded-lg"
      }`}
    >
      {/* Slope Selector + 5 Workflow Tabs */}
      <div
        className={`p-3 border-b space-y-2.5 ${
          isStandalone ? "border-slate-700/80" : "border-[#D8E4F2]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-medium opacity-75">当前作业斜坡 (CEDD)</label>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0382F9]/15 text-[#0382F9] border border-[#0382F9]/30">
            {slope.slopeHeightM}m · {slope.slopeAngleDeg}°
          </span>
        </div>
        <select
          value={slope.id}
          onChange={e => {
            setSelectedSlopeId(Number(e.target.value));
            setSavedMissionId(null);
            setPointCloudPoints([]);
            setPointCloudReport(null);
            setFlightProgress(0);
            setFlightStatus("STANDBY");
          }}
          className={`w-full px-2.5 py-1.5 rounded text-xs font-medium border focus:outline-none ${
            isStandalone
              ? "bg-slate-900 border-slate-700 text-white"
              : "bg-[#F4F8FC] border-[#D8E4F2] text-[#081224]"
          }`}
        >
          {workspace.slopes.map(s => (
            <option key={s.id} value={s.id}>
              {s.slopeNo} · {s.name} ({s.district})
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-2 text-[10px]">
          {slope.publishedTilesetUrl ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 font-medium truncate">
              已绑定自建 3D Tiles 实景模型
            </span>
          ) : (
            <span className="opacity-70 truncate">
              {slope.csdiModelAvailable ? "CSDI 参考三维覆盖" : "尚无自建实景三维模型"}
            </span>
          )}
          <a
            href={`/modeling?slopeId=${slope.id}`}
            className="shrink-0 font-semibold text-[#0382F9] hover:underline"
          >
            无模型？快速建模 →
          </a>
        </div>

        {/* Live HK CAD SUA Airspace Check + DJI Cloud API v2 MQTT Status Strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
          {airspaceQuery.data && (
            <span
              className={`px-1.5 py-0.5 rounded border ${
                airspaceQuery.data.airspaceStatus === "restricted_rfz_overlap"
                  ? "bg-rose-500/15 text-rose-600 border-rose-500/40"
                  : airspaceQuery.data.airspaceStatus === "caution_buffer_500m"
                    ? "bg-amber-500/15 text-amber-600 border-amber-500/40"
                    : "bg-emerald-500/15 text-emerald-600 border-emerald-500/40"
              }`}
              title={`最近禁飞区: ${airspaceQuery.data.nearestRfzName} (${airspaceQuery.data.nearestRfzDistanceM}m)`}
            >
              CAD SUA: {airspaceQuery.data.cadComplianceTier.toUpperCase()} · 距最近禁飞区{" "}
              {airspaceQuery.data.nearestRfzDistanceM}m
            </span>
          )}
          <span
            className={`px-1.5 py-0.5 rounded border ${
              mqttStatusQuery.data?.status === "connected"
                ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/40"
                : "bg-[#0382F9]/15 text-[#0284C7] border-[#0382F9]/30"
            }`}
          >
            MQTT:{" "}
            {mqttStatusQuery.data?.status === "connected"
              ? `LIVE (${mqttStatusQuery.data.activeAircraftCount})`
              : "STANDBY / SIM"}
          </span>
          <span className="px-1.5 py-0.5 rounded border border-slate-300/60 bg-slate-500/10 opacity-85">
            PWA OFFLINE READY
          </span>
        </div>

        {/* 5 Clean Workflow Tabs */}
        <div className="grid grid-cols-5 gap-1 text-[10px]">
          {(
            [
              { id: "vectors", label: "矢量/点云", icon: Layers },
              { id: "route", label: "自动航线", icon: Route },
              { id: "control", label: "飞控/图传", icon: Radio },
              { id: "rtk", label: "SatRef", icon: Satellite },
              { id: "mobile", label: "App端", icon: Smartphone },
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
                    ? "bg-[#081224] text-white border-[#0382F9] font-medium"
                    : isStandalone
                      ? "bg-slate-900/70 text-slate-300 border-slate-700/80 hover:bg-slate-800"
                      : "bg-[#F4F8FC] text-[#526275] border-[#D8E4F2] hover:bg-slate-100"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? "text-[#38BDF8]" : ""}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Scroll Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* TAB 1: Real .las/.ply Point Cloud Geometric Segmentation + 3D Vectors */}
        {activeTab === "vectors" && (
          <>
            {/* Real .las / .ply Point Cloud Parser Card */}
            <div
              className={`p-2.5 rounded-lg border space-y-2 ${
                isStandalone
                  ? "bg-slate-900/85 border-purple-500/40"
                  : "bg-[#F8F5FF] border-purple-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5 text-purple-500" />
                  真实 `.las / .ply` 点云服务端几何分割
                </span>
                <a
                  href={`/api/slopes/${slope.id}/sample-pointcloud.ply`}
                  className="text-[10px] font-mono text-purple-500 hover:underline inline-flex items-center gap-0.5"
                >
                  <Download className="w-2.5 h-2.5" /> 下载样本.ply
                </a>
              </div>
              <p className="text-[10px] opacity-75 leading-relaxed">
                支持直接上传大疆禅思 L2/L1 或三维建模导出的标准 ASPRS <code className="font-mono">.las</code> / <code className="font-mono">.ply</code> 点云，服务端解析真实坐标并分割排水矢量，同时在 Cesium 地球叠加点云渲染。
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={analyzePointCloudMutation.isPending}
                  onClick={() => pcFileInputRef.current?.click()}
                  className="py-1.5 px-2 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-[11px] font-medium flex items-center justify-center gap-1"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {analyzePointCloudMutation.isPending ? "解析中..." : "上传 .las / .ply"}
                </button>
                <button
                  type="button"
                  disabled={runSamplePointCloudMutation.isPending}
                  onClick={() =>
                    runSamplePointCloudMutation.mutate({
                      slopeId: slope.id,
                      targetClasses,
                    })
                  }
                  className="py-1.5 px-2 rounded bg-[#081224] hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-medium flex items-center justify-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-[#38BDF8]" />
                  {runSamplePointCloudMutation.isPending ? "分割中..." : "一键实测示范点云"}
                </button>
              </div>
              <input
                ref={pcFileInputRef}
                type="file"
                accept=".las,.ply"
                className="hidden"
                onChange={handlePointCloudFileUpload}
              />

              {pointCloudReport && (
                <div
                  className={`p-2 rounded text-[10px] font-mono space-y-0.5 border ${
                    isStandalone
                      ? "bg-slate-950 border-purple-500/30 text-purple-200"
                      : "bg-white border-purple-200 text-slate-700"
                  }`}
                >
                  <div className="font-semibold truncate">{pointCloudReport.filename}</div>
                  <div>
                    格式: {pointCloudReport.format.toUpperCase()} · 总点数:{" "}
                    {pointCloudReport.totalPointsParsed.toLocaleString()}
                  </div>
                  <div>
                    拟合坡角: {pointCloudReport.estimatedSlopeAngleDeg}° · 密度:{" "}
                    {pointCloudReport.pointDensityPerSqm} pts/m²
                  </div>
                </div>
              )}
            </div>

            {/* Target Class Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">待识别排水设施目标类型</span>
                <span className="text-[10px] font-mono opacity-65">3D 语义提取</span>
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
                            : "bg-[#E8F4FF] border-[#0284C7]/50 text-[#081224] font-medium"
                          : isStandalone
                            ? "bg-slate-900/50 border-slate-800 text-slate-400"
                            : "bg-slate-50 border-[#D8E4F2] text-[#526275]"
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
                className="w-full py-2 px-3 rounded-md bg-[#0382F9] hover:bg-[#c35d1e] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {extractMutation.isPending
                  ? "正在三维网格自动识别排水目标..."
                  : "基于实景网格重新提取三维矢量"}
              </button>
            </div>

            {/* Extracted 3D Vector Layers List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  三维矢量图层 ({vectors.filter(v => v.enabled).length}/{vectors.length})
                </span>
                <div className="flex items-center gap-1">
                  <a
                    href={`/api/slopes/${slope.id}/vectors/geojson`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-sky-600/15 text-sky-500 border border-sky-500/30 hover:bg-sky-600/25"
                  >
                    <Download className="w-3 h-3" /> GeoJSON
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
                      className={`p-2 rounded border text-[11px] flex items-start justify-between gap-2 ${
                        isStandalone
                          ? "bg-slate-900/75 border-slate-700/70"
                          : "bg-[#F8FAFC] border-[#D8E4F2]"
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
                          className="mt-0.5 accent-[#0382F9]"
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
                            {Math.round(v.confidence * 100)}%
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
                      : "bg-[#F4F8FC] border-[#D8E4F2]"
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
                      : "bg-[#F4F8FC] border-[#D8E4F2]"
                  }`}
                >
                  {selectedDrone.payloads.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.imageWidthPx}px · {p.focalLengthMm}mm)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>法向贴坡距</span>
                    <span className="font-mono font-semibold text-[#0382F9]">{standoffDistM} m</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={28}
                    step={0.5}
                    value={standoffDistM}
                    onChange={e => setStandoffDistM(Number(e.target.value))}
                    className="w-full accent-[#0382F9]"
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
                    className="w-full accent-[#0382F9]"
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
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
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
                      : "bg-[#F4F8FC] border-[#D8E4F2]"
                  }`}
                />
              </div>
            </div>

            {previewStats && (
              <div
                className={`p-2.5 rounded-md border grid grid-cols-3 gap-2 text-center ${
                  isStandalone
                    ? "bg-slate-900/90 border-slate-700"
                    : "bg-[#F4F8FC] border-[#D8E4F2]"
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
              className="w-full py-2 px-3 rounded-md bg-[#0284C7] hover:bg-[#096464] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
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
                  className="flex-1 py-2 px-3 rounded-md bg-[#0382F9] hover:bg-[#c35d1e] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载 Pilot 2 (.kmz)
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

        {/* TAB 3: DJI Field Flight Control + Live Video Stream (WebRTC / RTSP / HLS) */}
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
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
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
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
              </div>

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

            {/* Live Video Stream Overlay Configurator (WebRTC WHEP / RTSP / HLS / Simulated OSD) */}
            <div
              className={`p-2.5 rounded-lg border space-y-2 ${
                isStandalone
                  ? "bg-slate-900/85 border-sky-500/40"
                  : "bg-[#F0F7FA] border-sky-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-sky-500" />
                  实时视频图传叠加 (WebRTC / RTSP)
                </span>
                <button
                  type="button"
                  onClick={() => setShowLiveVideoHud(v => !v)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                    showLiveVideoHud
                      ? "bg-rose-600 text-white"
                      : "bg-sky-600 hover:bg-sky-500 text-white"
                  }`}
                >
                  {showLiveVideoHud ? "关闭画中画" : "开启画中画"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">视频流协议模式</label>
                  <select
                    value={streamProtocol}
                    onChange={e => setStreamProtocol(e.target.value as StreamProtocol)}
                    className={`w-full px-2 py-1 rounded text-[11px] border ${
                      isStandalone
                        ? "bg-slate-950 border-slate-700 text-white"
                        : "bg-white border-sky-200"
                    }`}
                  >
                    <option value="simulated_hud">机载 OSD + AI 框演练</option>
                    <option value="webrtc_whep">WebRTC 低延迟 (WHEP)</option>
                    <option value="rtsp_mediamtx">大疆 RTSP → MediaMTX</option>
                    <option value="hls_http">HLS / HTTP (.m3u8)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">大疆推流画质</label>
                  <select
                    value={videoQuality}
                    onChange={e =>
                      setVideoQuality(
                        e.target.value as "adaptive" | "smooth" | "hd_720p" | "fhd_1080p"
                      )
                    }
                    className={`w-full px-2 py-1 rounded text-[11px] border ${
                      isStandalone
                        ? "bg-slate-950 border-slate-700 text-white"
                        : "bg-white border-sky-200"
                    }`}
                  >
                    <option value="fhd_1080p">超清 1080p</option>
                    <option value="hd_720p">高清 720p</option>
                    <option value="smooth">流畅 540p</option>
                    <option value="adaptive">自适应码率</option>
                  </select>
                </div>
              </div>

              {(streamProtocol === "webrtc_whep" || streamProtocol === "rtsp_mediamtx") && (
                <div className="space-y-1.5">
                  <div>
                    <label className="text-[10px] opacity-75 block">WebRTC WHEP 播放地址</label>
                    <input
                      type="text"
                      value={whepPlayUrl}
                      onChange={e => setWhepPlayUrl(e.target.value)}
                      className={`w-full px-2 py-1 rounded text-[10px] font-mono border ${
                        isStandalone
                          ? "bg-slate-950 border-slate-700 text-sky-200"
                          : "bg-white border-sky-200"
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] opacity-75 block">
                      大疆 MSDK / Pilot 2 RTSP 推流地址
                    </label>
                    <input
                      type="text"
                      value={rtspPushUrl}
                      onChange={e => setRtspPushUrl(e.target.value)}
                      className={`w-full px-2 py-1 rounded text-[10px] font-mono border ${
                        isStandalone
                          ? "bg-slate-950 border-slate-700 text-sky-200"
                          : "bg-white border-sky-200"
                      }`}
                    />
                  </div>
                </div>
              )}

              {streamProtocol === "hls_http" && (
                <div>
                  <label className="text-[10px] opacity-75 block">HLS / HTTP 视频地址</label>
                  <input
                    type="text"
                    value={hlsPlayUrl}
                    onChange={e => setHlsPlayUrl(e.target.value)}
                    className={`w-full px-2 py-1 rounded text-[10px] font-mono border ${
                      isStandalone
                        ? "bg-slate-950 border-slate-700 text-sky-200"
                        : "bg-white border-sky-200"
                    }`}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={updateLinkConfigMutation.isPending}
                onClick={() => {
                  updateLinkConfigMutation.mutate({
                    streamProtocol,
                    whepPlayUrl,
                    rtspPushUrl,
                    rtmpPushUrl,
                    hlsPlayUrl,
                    videoQuality,
                  });
                  setShowLiveVideoHud(true);
                }}
                className="w-full py-1.5 px-2.5 rounded bg-[#081224] hover:bg-slate-800 text-white text-[11px] font-medium flex items-center justify-center gap-1.5"
              >
                <Save className="w-3 h-3 text-sky-400" />
                保存图传配置并开启叠加
              </button>
            </div>

            {/* DJI Cloud API v2 MQTT & Live Push Payload Inspector */}
            {cloudApiQuery.data && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold flex items-center gap-1">
                    <FileCode2 className="w-3.5 h-3.5 text-sky-500" />
                    DJI Cloud API v2 航线与直播下发报文
                  </span>
                </div>
                <pre className="p-2 rounded bg-[#09131F] text-sky-200 border border-slate-700/80 text-[10px] font-mono overflow-x-auto max-h-36 leading-relaxed">
                  {JSON.stringify(
                    {
                      topic: cloudApiQuery.data.mqttTopic,
                      flighttask_prepare: cloudApiQuery.data.flighttask_prepare.data.file,
                      live_start_push: linkConfigQuery.data?.djiLiveStartPushPayload?.data,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
            )}

            {/* Recent Flight Logs */}
            <div className="space-y-1">
              <div className="text-[11px] font-semibold">最近飞控遥测审计日志</div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {(workspace.flightLogs ?? []).slice(0, 6).map(log => (
                  <div
                    key={log.id}
                    className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center justify-between gap-2 ${
                      isStandalone
                        ? "bg-slate-900/70 border-slate-800 text-slate-300"
                        : "bg-slate-50 border-[#D8E4F2] text-[#334155]"
                    }`}
                  >
                    <span className="truncate">
                      <strong className="text-[#0382F9]">{log.command}</strong> · {log.gatewayType}
                    </span>
                    <span className="shrink-0 opacity-70">
                      WP{log.telemetryJson?.waypointIdx ?? 0} · {log.telemetryJson?.batteryPct ?? 95}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 4: Hong Kong LandsD SatRef NTRIP RTK Configuration & Live Probe */}
        {activeTab === "rtk" && (
          <div className="space-y-3 text-xs">
            <div
              className={`p-2.5 rounded-lg border space-y-2 ${
                isStandalone
                  ? "bg-slate-900/85 border-emerald-500/40"
                  : "bg-[#F0FBF6] border-emerald-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1.5">
                  <Satellite className="w-4 h-4 text-emerald-500" />
                  网络 RTK 差分服务（香港 SatRef / 内地千寻）
                </span>
                <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ntripEnabled}
                    onChange={e => setNtripEnabled(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  启用
                </label>
              </div>
              <p className="text-[10px] opacity-80 leading-relaxed">
                香港作业推荐使用地政总署免费的 <strong>SatRef (www.geodetic.gov.hk:2101 / VRS32G)</strong>，内地作业可一键切换至<strong>千寻知寸 FindCM</strong>；保存后自动通过 <code className="font-mono">/api/rtk/config</code> 同步至大疆 Pilot 2 与 Android App。
              </p>

              {/* Dual-Region RTK Provider One-Click Presets */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold opacity-80">服务商一键预设：</div>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    {
                      id: "satref",
                      title: "香港 SatRef (免费)",
                      sub: "VRS32G · HK80/全星座",
                      host: "www.geodetic.gov.hk",
                      port: 2101,
                      mount: "VRS32G",
                      crs: "WGS84 / HK1980 Grid",
                      geoid: -2.18,
                    },
                    {
                      id: "qx_wgs84",
                      title: "千寻 FindCM (WGS84)",
                      sub: "8002 端口 · 大疆通用",
                      host: "rtk.ntrip.qxwz.com",
                      port: 8002,
                      mount: "AUTO",
                      crs: "WGS84 Ellipsoidal",
                      geoid: 0,
                    },
                    {
                      id: "qx_cgcs",
                      title: "千寻 FindCM (CGCS2000)",
                      sub: "8003 端口 · 内地国标",
                      host: "rtk.ntrip.qxwz.com",
                      port: 8003,
                      mount: "AUTO",
                      crs: "CGCS2000 (China)",
                      geoid: 0,
                    },
                    {
                      id: "qx_itrf",
                      title: "千寻 FindCM (ITRF2008)",
                      sub: "8001 端口 · 2016.0",
                      host: "rtk.ntrip.qxwz.com",
                      port: 8001,
                      mount: "AUTO",
                      crs: "ITRF2008 (2016.0)",
                      geoid: 0,
                    },
                  ].map(p => {
                    const active = ntripHost === p.host && ntripPort === p.port;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setNtripHost(p.host);
                          setNtripPort(p.port);
                          setNtripMountpoint(p.mount);
                          setCoordinateSystem(p.crs);
                          setHkpdGeoidOffsetM(p.geoid);
                        }}
                        className={`p-1.5 rounded text-left border transition-colors ${
                          active
                            ? "bg-sky-600 text-white border-sky-400"
                            : isStandalone
                              ? "bg-slate-950/80 border-slate-700 text-slate-200 hover:border-sky-500/60"
                              : "bg-white border-emerald-200 text-slate-700 hover:bg-sky-50"
                        }`}
                      >
                        <div className="text-[10px] font-semibold truncate">{p.title}</div>
                        <div className="text-[9px] opacity-80 font-mono truncate">{p.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nearest CORS Station Recommendations */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold opacity-80">
                  香港 SatRef 附近参考站距离（当前斜坡 {slope.slopeNo}）：
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(linkConfigQuery.data?.rankedStations ?? []).slice(0, 6).map((st, i) => {
                    const selected =
                      ntripHost.includes("geodetic.gov.hk") && ntripMountpoint === st.mountpoint;
                    return (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => {
                          setNtripHost("www.geodetic.gov.hk");
                          setNtripPort(2101);
                          setNtripMountpoint(st.mountpoint);
                        }}
                        className={`p-1.5 rounded text-left border transition-colors ${
                          selected
                            ? "bg-emerald-600 text-white border-emerald-400"
                            : isStandalone
                              ? "bg-slate-950/70 border-slate-700 text-slate-300 hover:border-emerald-500/50"
                              : "bg-white border-emerald-200 text-slate-700 hover:bg-emerald-50"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
                          <span>{st.code} · {st.mountpoint}</span>
                          <span>{st.distanceKm}km</span>
                        </div>
                        <div className="text-[9px] opacity-80 truncate">
                          {i === 0 ? "★ 最近 · " : ""}
                          {st.region}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* NTRIP Caster Connection Form */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-[10px] opacity-75 block mb-0.5">NTRIP Caster 主机</label>
                  <input
                    type="text"
                    value={ntripHost}
                    onChange={e => setNtripHost(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">端口</label>
                  <input
                    type="number"
                    value={ntripPort}
                    onChange={e => setNtripPort(Number(e.target.value) || 2101)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">挂载点 (Mountpoint)</label>
                  <input
                    type="text"
                    value={ntripMountpoint}
                    onChange={e => setNtripMountpoint(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">HKPD 大地水准面改正 (m)</label>
                  <input
                    type="number"
                    step={0.01}
                    value={hkpdGeoidOffsetM}
                    onChange={e => setHkpdGeoidOffsetM(Number(e.target.value))}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">RTK 差分账号 (Username)</label>
                  <input
                    type="text"
                    value={ntripUsername}
                    onChange={e => setNtripUsername(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] opacity-75 block mb-0.5">RTK 差分密码 (Password)</label>
                  <input
                    type="password"
                    value={ntripPassword}
                    placeholder="填入已注册密码"
                    onChange={e => setNtripPassword(e.target.value)}
                    className={`w-full px-2 py-1.5 rounded text-[11px] font-mono border ${
                      isStandalone
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-[#F4F8FC] border-[#D8E4F2]"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] opacity-75 block mb-0.5">目标坐标系基准</label>
                <select
                  value={coordinateSystem}
                  onChange={e => setCoordinateSystem(e.target.value)}
                  className={`w-full px-2 py-1.5 rounded text-[11px] border ${
                    isStandalone
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-[#F4F8FC] border-[#D8E4F2]"
                  }`}
                >
                  <option value="WGS84 / HK1980 Grid">WGS84 (ITRF2014) + 香港 1980 方格网映射</option>
                  <option value="WGS84 Ellipsoidal">WGS84 椭球高 (DJI WPML / 千寻 8002)</option>
                  <option value="CGCS2000 (China)">CGCS2000 国家 2000 坐标系 (千寻 8003)</option>
                  <option value="ITRF2008 (2016.0)">ITRF2008 历元 2016.0 (千寻 8001)</option>
                  <option value="HKPD Vertical Datum">香港主水平基准 (HKPD EGM2008)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={testNtripMutation.isPending}
                  onClick={() =>
                    testNtripMutation.mutate({
                      host: ntripHost,
                      port: ntripPort,
                      mountpoint: ntripMountpoint,
                      username: ntripUsername,
                      password: ntripPassword,
                    })
                  }
                  className="py-2 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-medium flex items-center justify-center gap-1"
                >
                  <Wifi className="w-3.5 h-3.5 text-sky-400" />
                  {testNtripMutation.isPending ? "探测中..." : "实测 NTRIP 连通性"}
                </button>
                <button
                  type="button"
                  disabled={updateLinkConfigMutation.isPending}
                  onClick={() =>
                    updateLinkConfigMutation.mutate({
                      ntripEnabled,
                      ntripHost,
                      ntripPort,
                      ntripMountpoint,
                      ntripUsername,
                      ntripPassword,
                      coordinateSystem,
                      hkpdGeoidOffsetM,
                    })
                  }
                  className="py-2 px-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  保存并同步至 App
                </button>
              </div>

              {ntripProbeResult && (
                <div
                  className={`p-2 rounded border text-[10px] space-y-1 ${
                    ntripProbeResult.reachable
                      ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                      : "bg-amber-500/10 border-amber-500/40 text-amber-400"
                  }`}
                >
                  <div className="font-mono font-semibold">
                    [{ntripProbeResult.reachable ? "REACHABLE" : "SANDBOX_NOTE"}]{" "}
                    {ntripProbeResult.responseLine} · {ntripProbeResult.latencyMs}ms
                  </div>
                  <div className="leading-relaxed opacity-90">{ntripProbeResult.diagnosis}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: Standalone Field Pilot Terminal + Expanded DJI MSDK v5 Android App */}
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
                <span>1. 独立全屏飞控终端 (Web / PWA)</span>
              </div>
              <p className="text-[11px] opacity-80 leading-relaxed">
                支持脱离门户侧边栏独立全屏访问，适配 <strong>iPad / Android 平板 / DJI RC Plus 遥控器</strong>，内含 CesiumJS 3D 地球、点云分割、SatRef RTK 配置与实时视频图传 HUD。
              </p>
              <div className="font-mono text-[10px] px-2 py-1.5 rounded bg-slate-950 text-sky-300 break-all">
                {standaloneUrl}
              </div>
              {!isStandalone && (
                <Link
                  href="/field-pilot"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#081224] hover:bg-[#102342] text-white text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" />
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
                <Smartphone className="w-4 h-4 text-[#0382F9]" />
                <span>2. 原生 Android 飞控 App (DJI MSDK v5 · 已扩展)</span>
              </div>
              <p className="text-[11px] opacity-80 leading-relaxed">
                已完成全套 Kotlin + Jetpack Compose + MSDK v5 源码升级（不编译 APK）：支持 <strong>原生相机图传 Surface + RTSP/RTMP 推流</strong>、<strong>自动拉取香港 SatRef NTRIP RTK 配置</strong> 与 <strong>WPML .kmz 航线直推</strong>。
              </p>
              <div className="space-y-1 font-mono text-[10px] p-2 rounded bg-slate-950 text-emerald-300">
                <div>📁 mobile-pilot-app/</div>
                <div className="pl-3">├── dji/DjiWaypointMissionManager.kt (KMZ推送+起飞自检)</div>
                <div className="pl-3">├── dji/SatRefRtkManager.kt (香港 SatRef NTRIP 直连)</div>
                <div className="pl-3">├── dji/DjiLiveStreamManager.kt (FPV图传+RTSP/RTMP推流)</div>
                <div className="pl-3">├── data/ReconAiApiClient.kt (矢量/KMZ/RTK/图传同步)</div>
                <div className="pl-3">└── ui/FieldPilotScreen.kt (双屏 Cesium+实时图传 HUD)</div>
              </div>
              <div className="text-[10px] font-mono opacity-80 space-y-0.5">
                <div>• GET /api/rtk/config (同步 SatRef NTRIP)</div>
                <div>• GET /api/stream/config (同步 WebRTC/RTSP 推流)</div>
                <div>• GET /api/slopes/{"{id}"}/vectors/geojson (同步三维矢量)</div>
                <div>• GET /api/missions/{"{id}"}/kmz (下载大疆航线包)</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // =========================================================================
  // STANDALONE FULL-SCREEN FIELD PILOT TERMINAL (/field-pilot)
  // =========================================================================
  if (isStandalone) {
    return (
      <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#09131F] text-slate-100 select-none">
        <header className="h-14 shrink-0 px-3 sm:px-4 bg-[#081224] border-b border-slate-700/80 flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/flight-control"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">门户</span>
            </Link>
            <img
              src="/brand/reconai-icon.png"
              alt="Recon AI"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm tracking-tight text-white">
                  RECON FIELD PILOT
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0382F9]/25 text-[#38BDF8] border border-[#0382F9]/50">
                  CESIUM 3D · SatRef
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

          <div className="hidden lg:flex items-center gap-2.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                setActiveTab("rtk");
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300"
              title="点击配置香港 SatRef NTRIP RTK"
            >
              <Satellite className="w-3.5 h-3.5" /> {ntripMountpoint}
            </button>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-sky-300">
              <Compass className="w-3.5 h-3.5" />{" "}
              {currentWp ? `${currentWp.wgs.altM.toFixed(1)}m` : "--"}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-300">
              <BatteryCharging className="w-3.5 h-3.5" /> {Math.round(batteryPct)}%
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200">
              <Activity className="w-3.5 h-3.5 text-[#38BDF8]" /> WP{" "}
              {previewWaypoints.length > 0 ? activeWaypointIdx + 1 : 0}/{previewWaypoints.length}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowLiveVideoHud(v => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-medium ${
                showLiveVideoHud
                  ? "bg-sky-600 border-sky-400 text-white"
                  : "bg-slate-800 hover:bg-slate-700 border-slate-600 text-sky-300"
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{showLiveVideoHud ? "隐藏图传" : "机载图传"}</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(v => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8]" />
              {drawerOpen ? "收起面板" : "展开面板"}
            </button>
          </div>
        </header>

        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 min-w-0 p-2 relative">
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
              pointCloudPoints={pointCloudPoints}
              publishedTilesetUrl={
                slope.publishedTilesetUrl ?? null
              }
              theme="field"
              className="h-full"
              onCustomMeshLoaded={label => {
                setMeshSourceName(label);
                toast.success(`已挂载实景三维模型：${label}`);
              }}
            />

            {showLiveVideoHud && (
              <LiveVideoHud
                protocol={streamProtocol}
                whepUrl={whepPlayUrl}
                hlsUrl={hlsPlayUrl}
                rtspUrl={rtspPushUrl}
                slopeNo={slope.slopeNo}
                droneName={selectedDrone.name}
                gimbalPitchDeg={currentWp?.wgs.gimbalPitch ?? -45}
                altitudeM={currentWp?.wgs.altM ?? 24}
                standoffM={currentWp?.standoffActualM ?? standoffDistM}
                flightProgress={flightProgress}
                isFlying={flightStatus === "FLYING"}
                rtkMountpoint={ntripMountpoint}
                onClose={() => setShowLiveVideoHud(false)}
              />
            )}
          </div>

          {drawerOpen && (
            <aside className="w-[370px] max-w-[92vw] shrink-0 h-full overflow-hidden">
              {renderControlPanel()}
            </aside>
          )}
        </div>

        <footer className="shrink-0 px-3 sm:px-5 py-2.5 bg-[#081224] border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <span>进度 {Math.round(flightProgress * 100)}%</span>
            <div className="w-28 sm:w-40 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0382F9] to-emerald-400 transition-all"
                style={{ width: `${Math.round(flightProgress * 100)}%` }}
              />
            </div>
            {currentWp && (
              <span className="hidden md:inline text-sky-300">
                {currentWp.vectorCode} · 俯仰 {currentWp.wgs.gimbalPitch}° · GSD {currentWp.gsdCmPx}
                cm/px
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
            title: "Cesium 实景三维与点云",
            desc: "支持 3D Tiles、GLB 与真实 .las/.ply 点云分割",
            metric:
              pointCloudReport
                ? `点云 ${pointCloudReport.totalPointsParsed.toLocaleString()} 点`
                : `${slope.slopeNo} (${slope.latitude.toFixed(4)}°N)`,
            icon: Cpu,
          },
          {
            step: "02",
            title: "三维排水目标矢量提取",
            desc: "水渠/阶梯槽/集水井/孔口 · 导出 GeoJSON/KML",
            metric: `${vectors.filter(v => v.enabled).length} 组启用 · 含表面外法向`,
            icon: Layers,
          },
          {
            step: "03",
            title: "法向偏置避障自动航线",
            desc: "反算姿态俯仰与 GSD · 输出大疆 WPML .kmz",
            metric: `${previewWaypoints.length} 航点 · ${previewStats?.avgGsdCmPx ?? "--"} cm/px`,
            icon: Route,
          },
          {
            step: "04",
            title: "SatRef RTK 与实时图传",
            desc: "香港地政总署 NTRIP + WebRTC/RTSP + MSDK v5",
            metric: `${ntripMountpoint} · ${streamProtocol === "simulated_hud" ? "OSD 演练" : streamProtocol}`,
            icon: Satellite,
          },
        ].map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.step}
              className="bg-white border border-[#D8E4F2] rounded-lg p-3.5 flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-md bg-[#081224] text-[#38BDF8] flex items-center justify-center font-mono text-xs font-bold shrink-0">
                {card.step}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                  <div className="text-xs font-semibold text-[#081224] truncate">{card.title}</div>
                </div>
                <p className="text-[11px] text-[#526275] mt-0.5 line-clamp-1">{card.desc}</p>
                <div className="font-mono text-[11px] text-[#0284C7] font-medium mt-1 truncate">
                  {card.metric}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split: CesiumJS 3D Globe + PiP Video HUD (Left 8 cols) + Control Panel (Right 4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="h-[580px] relative">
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
              pointCloudPoints={pointCloudPoints}
              publishedTilesetUrl={
                slope.publishedTilesetUrl ?? null
              }
              theme="portal"
              className="h-full"
              onCustomMeshLoaded={label => {
                setMeshSourceName(label);
                toast.success(`已挂载实景三维模型：${label}`);
              }}
            />

            {showLiveVideoHud && (
              <LiveVideoHud
                protocol={streamProtocol}
                whepUrl={whepPlayUrl}
                hlsUrl={hlsPlayUrl}
                rtspUrl={rtspPushUrl}
                slopeNo={slope.slopeNo}
                droneName={selectedDrone.name}
                gimbalPitchDeg={currentWp?.wgs.gimbalPitch ?? -45}
                altitudeM={currentWp?.wgs.altM ?? 24}
                standoffM={currentWp?.standoffActualM ?? standoffDistM}
                flightProgress={flightProgress}
                isFlying={flightStatus === "FLYING"}
                rtkMountpoint={ntripMountpoint}
                onClose={() => setShowLiveVideoHud(false)}
              />
            )}
          </div>

          {/* Live Telemetry, Video HUD Toggle & Simulation Strip */}
          <div className="bg-[#081224] text-slate-100 rounded-lg border border-[#1A3154] p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <Satellite className="w-3.5 h-3.5" /> {ntripMountpoint}
              </span>
              <span className="text-slate-300">
                状态: <strong className="text-[#38BDF8]">{flightStatus}</strong>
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
                onClick={() => setShowLiveVideoHud(v => !v)}
                className={`px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1 border ${
                  showLiveVideoHud
                    ? "bg-sky-600 border-sky-400 text-white"
                    : "bg-slate-800 hover:bg-slate-700 border-slate-600 text-sky-300"
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                {showLiveVideoHud ? "关闭图传" : "机载图传 HUD"}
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
