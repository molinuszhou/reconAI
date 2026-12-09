import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Box,
  CheckCircle2,
  CloudUpload,
  Compass,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  Layers,
  Loader2,
  Mountain,
  Plane,
  Play,
  Radar,
  RefreshCw,
  Rocket,
  Sparkles,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  SlopeCesiumScene,
  type SceneAutoWaypoint,
} from "@/components/SlopeCesiumScene";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

type CapturePattern =
  | "oblique_5dir_grid"
  | "facade_oblique_strip"
  | "rapid_perimeter_orbit";

interface UploadedPhotoItem {
  name: string;
  imageBase64: string;
  previewUrl: string;
}

const STATUS_BADGE: Record<
  string,
  { label: string; cls: string }
> = {
  mission_planned: {
    label: "航线已生成",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
  },
  processing: {
    label: "服务端重建中",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  completed: {
    label: "模型待发布",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  published: {
    label: "已发布 3D Tiles",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  failed: {
    label: "重建失败",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export default function RapidModeling() {
  const [, setLocation] = useLocation();
  const initialSlopeParam = useMemo(() => {
    const sp = new URLSearchParams(window.location.search);
    const raw = sp.get("slopeId");
    return raw ? Number(raw) : undefined;
  }, []);

  const [selectedSlopeId, setSelectedSlopeId] = useState<number | undefined>(
    initialSlopeParam
  );
  const [pattern, setPattern] = useState<CapturePattern>("oblique_5dir_grid");
  const [droneModel, setDroneModel] = useState<string>("DJI Matrice 4E");
  const [overlapFrontPct, setOverlapFrontPct] = useState<number>(80);
  const [overlapSidePct, setOverlapSidePct] = useState<number>(70);
  const [altAboveCrestM, setAltAboveCrestM] = useState<number>(28);
  const [flightSpeedMs, setFlightSpeedMs] = useState<number>(4.5);

  const [activeJobId, setActiveJobId] = useState<number | null>(null);
  const [previewWaypoints, setPreviewWaypoints] = useState<SceneAutoWaypoint[]>(
    []
  );
  const [previewTilesetUrl, setPreviewTilesetUrl] = useState<string | null>(
    null
  );
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhotoItem[]>([]);
  const [autoExtractOnPublish, setAutoExtractOnPublish] =
    useState<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const utils = trpc.useUtils();
  const overviewQuery = trpc.modeling.overview.useQuery(
    selectedSlopeId ? { slopeId: selectedSlopeId } : undefined
  );
  const engineStatusQuery = trpc.modeling.engineStatus.useQuery();

  const slopes = overviewQuery.data?.slopes ?? [];
  const activeSlope = overviewQuery.data?.activeSlope ?? slopes[0] ?? null;
  const spec = overviewQuery.data?.spec ?? {
    spanM: 60,
    heightM: 28,
    angleDeg: 45,
    runM: 28,
    baseAltM: 52,
  };
  const jobs = overviewQuery.data?.jobs ?? [];
  const patterns = overviewQuery.data?.patterns;
  const drones = overviewQuery.data?.drones ?? [];

  useEffect(() => {
    if (!selectedSlopeId && activeSlope?.id) {
      setSelectedSlopeId(activeSlope.id);
    }
  }, [activeSlope?.id, selectedSlopeId]);

  const activeJob = useMemo(() => {
    if (activeJobId) {
      const found = jobs.find(j => j.id === activeJobId);
      if (found) return found;
    }
    return jobs[0] ?? null;
  }, [jobs, activeJobId]);

  // Sync Cesium preview URL whenever the selected job or slope changes
  useEffect(() => {
    if (activeJob?.tilesetUrl) {
      setPreviewTilesetUrl(activeJob.tilesetUrl);
    } else if (activeSlope?.publishedTilesetUrl) {
      setPreviewTilesetUrl(activeSlope.publishedTilesetUrl);
    } else {
      setPreviewTilesetUrl(null);
    }
  }, [activeJob?.id, activeJob?.tilesetUrl, activeSlope?.id, activeSlope?.publishedTilesetUrl]);

  const planFlightMutation = trpc.modeling.planFlight.useMutation({
    onSuccess: data => {
      if (data.job) setActiveJobId(data.job.id);
      setPreviewWaypoints(data.plan.waypoints3d as SceneAutoWaypoint[]);
      setPreviewTilesetUrl(null);
      utils.modeling.overview.invalidate();
      toast.success(
        `已为 ${activeSlope?.slopeNo} 生成 ${data.plan.waypoints.length} 航点快速建模航线（可导出 DJI WPML .kmz）`
      );
    },
    onError: err => toast.error(`航线规划失败：${err.message}`),
  });

  const reconstructMutation = trpc.modeling.reconstruct.useMutation({
    onSuccess: data => {
      if (data.job) {
        setActiveJobId(data.job.id);
        if (data.job.tilesetUrl) setPreviewTilesetUrl(data.job.tilesetUrl);
      }
      utils.modeling.overview.invalidate();
      toast.success(
        `服务端快速三维建模完成！生成 ${data.reconstruction.mesh_triangles} 个三角面片与 OGC 3D Tiles 1.1 服务`
      );
    },
    onError: err => toast.error(`服务端三维重建失败：${err.message}`),
  });

  const publishMutation = trpc.modeling.publishToSlope.useMutation({
    onSuccess: data => {
      if (data.job?.tilesetUrl) setPreviewTilesetUrl(data.job.tilesetUrl);
      utils.modeling.overview.invalidate();
      utils.slopes.list.invalidate();
      toast.success(
        `已发布 3D Tiles 并绑定至 ${activeSlope?.slopeNo}${
          data.extractedVectorCount > 0
            ? `，自动提取 ${data.extractedVectorCount} 组三维排水目标矢量！`
            : "！"
        }`
      );
    },
    onError: err => toast.error(`发布失败：${err.message}`),
  });

  const handlePatternChange = (next: CapturePattern) => {
    setPattern(next);
    const meta = patterns?.[next];
    if (meta) {
      setOverlapFrontPct(meta.defaultOverlapFront);
      setOverlapSidePct(meta.defaultOverlapSide);
      setAltAboveCrestM(meta.defaultAltAboveCrestM);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 12);
    if (files.length === 0) return;
    const loaded: UploadedPhotoItem[] = [];
    for (const f of files) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Read failed"));
        reader.readAsDataURL(f);
      });
      loaded.push({
        name: f.name,
        imageBase64: dataUrl,
        previewUrl: dataUrl,
      });
    }
    setUploadedPhotos(loaded);
    toast.success(`已载入 ${loaded.length} 张无人机实拍倾斜影像`);
    e.target.value = "";
  };

  const copyAbsoluteUrl = (relUrl: string) => {
    const abs = `${window.location.origin}${relUrl}`;
    navigator.clipboard.writeText(abs);
    toast.success(`已复制 OGC 3D Tiles 1.1 服务地址：${abs}`);
  };

  const hasPublishedModel = Boolean(
    activeSlope?.publishedTilesetUrl ||
      activeJob?.status === "published"
  );

  const step1Done = Boolean(activeJob);
  const step2Done = Boolean(
    activeJob && (activeJob.status === "completed" || activeJob.status === "published")
  );
  const step3Done = Boolean(activeJob && activeJob.status === "published");

  return (
    <AppShell
      title="首次快速实景三维建模与发布"
      subtitle="零三维底模首飞自动生成倾斜摄影航线 → 服务器端 SfM 快速实景重建 → OGC 3D Tiles 1.1 在线发布并驱动下游三维自动巡检"
      badge={
        engineStatusQuery.data?.webOdm.reachable
          ? "Dual-Tier: Fast SfM + WebODM GPU"
          : "Dual-Tier Ready · Fast SfM + WebODM Profile"
      }
      actions={
        <div className="flex items-center gap-2">
          <select
            value={activeSlope?.id ?? ""}
            onChange={e => {
              setSelectedSlopeId(Number(e.target.value));
              setActiveJobId(null);
              setPreviewWaypoints([]);
            }}
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-[#081224] shadow-xs"
          >
            {slopes.map(s => (
              <option key={s.id} value={s.id}>
                {s.slopeNo} · {s.name}{" "}
                {s.publishedTilesetUrl
                  ? "[已有自建 3D]"
                  : s.csdiModelAvailable
                    ? "[CSDI 覆盖]"
                    : "[无 3D 底模]"}
              </option>
            ))}
          </select>
          <Link
            href="/flight-control"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[#081224] hover:bg-[#102342] text-white text-xs font-medium transition-colors"
          >
            <Radar className="w-3.5 h-3.5 text-[#38BDF8]" />
            前往三维自动飞控
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Dual-Tier Photogrammetry Engine Status Banner */}
        <div className="rounded-lg border border-[#D8E4F2] bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#0382F9]" />
            <span className="font-semibold text-[#081224]">双档实景三维重建引擎状态：</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[11px]">
              Tier-1 内置 Fast SfM (3–5s) · {engineStatusQuery.data?.fastSfm.online ? "ONLINE" : "READY"}
            </span>
            <span
              className={`px-2 py-0.5 rounded border font-mono text-[11px] ${
                engineStatusQuery.data?.webOdm.reachable
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-[#E8F4FF] text-[#0284C7] border-[#0382F9]/30"
              }`}
            >
              Tier-2 WebODM / NodeODM 高精度 ·{" "}
              {engineStatusQuery.data?.webOdm.reachable ? "GPU ONLINE" : "STANDBY (Docker Profile)"}
            </span>
          </div>
          <span className="text-[11px] text-[#526275]">
            {engineStatusQuery.data?.webOdm.note || "已就绪，支持 RTK POS 高精度建图扩展"}
          </span>
        </div>
        {/* Top 3-Step Pipeline Status Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              step: "STEP 01",
              title: "无三维底模 · 自动生成建模航线",
              desc: "仅凭 CEDD 斜坡几何台账自动规划五向倾斜/仿坡面贴近航线，导出 DJI Pilot 2 WPML .kmz",
              done: step1Done,
              active: !step1Done,
            },
            {
              step: "STEP 02",
              title: "服务器端 · 快速实景三维重建",
              desc: "多视角 ORB+RANSAC 空三匹配 + 真实照片纹理烘焙 + 生成 glTF 2.0 (.glb) 与密集点云 (.ply)",
              done: step2Done,
              active: step1Done && !step2Done,
            },
            {
              step: "STEP 03",
              title: "发布 OGC 3D Tiles 1.1 并自动矢量化",
              desc: "在线发布 tileset.json 绑定至斜坡资产，自动分割提取水渠/出水口矢量，无缝进入巡检飞控",
              done: step3Done,
              active: step2Done && !step3Done,
            },
          ].map((item, i) => (
            <div
              key={item.step}
              className={`rounded-lg border p-3.5 bg-white transition-all ${
                item.done
                  ? "border-emerald-300 bg-emerald-50/40"
                  : item.active
                    ? "border-[#0382F9] ring-1 ring-[#0382F9]/20"
                    : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[11px] font-semibold tracking-wider text-[#0382F9]">
                  {item.step}
                </span>
                {item.done ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 已完成
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {i === 0 ? "待规划" : i === 1 ? "待重建" : "待发布"}
                  </span>
                )}
              </div>
              <div className="text-sm font-semibold text-[#081224]">
                {item.title}
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Main Split Workspace: Left 5-Col Control Deck + Right 7-Col Live CesiumJS Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: 3-Step Interactive Control Panel */}
          <div className="xl:col-span-5 space-y-4">
            {/* Step 1 Card: Zero-Model Oblique Photogrammetry Flight Planner */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-[#081224] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#38BDF8]" />
                  <span className="text-sm font-semibold">
                    ① 零底模自动建模航线规划
                  </span>
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-slate-200">
                  {activeSlope?.slopeNo ?? "--"}
                </span>
              </div>
              <div className="p-4 space-y-3.5">
                {activeSlope && (
                  <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#081224]">
                      <Mountain className="w-3.5 h-3.5 text-[#0382F9]" />
                      <span className="font-medium">{activeSlope.name}</span>
                      <span className="font-mono text-slate-500">
                        H={activeSlope.slopeHeightM}m · {activeSlope.slopeAngleDeg}°
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                        hasPublishedModel
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {hasPublishedModel
                        ? "已绑定自建 3D Tiles"
                        : "首次到访 · 无现成实景三维模型"}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    选择建模航摄模式（自动按坡高与坡角计算航线）
                  </label>
                  <div className="space-y-1.5">
                    {(
                      [
                        "oblique_5dir_grid",
                        "facade_oblique_strip",
                        "rapid_perimeter_orbit",
                      ] as CapturePattern[]
                    ).map(key => {
                      const meta = patterns?.[key];
                      const active = pattern === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handlePatternChange(key)}
                          className={`w-full text-left px-3 py-2 rounded-md border transition-colors ${
                            active
                              ? "border-[#0382F9] bg-orange-50/60"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#081224]">
                              {meta?.zh ?? key}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {meta?.defaultOverlapFront ?? 80}%/{meta?.defaultOverlapSide ?? 70}%
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                            {meta?.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      测绘机型（DJI Enterprise）
                    </label>
                    <select
                      value={droneModel}
                      onChange={e => setDroneModel(e.target.value)}
                      className="w-full h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                    >
                      {drones.map(d => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      坡顶相对航高 (m)
                    </label>
                    <input
                      type="number"
                      min={12}
                      max={75}
                      value={altAboveCrestM}
                      onChange={e => setAltAboveCrestM(Number(e.target.value))}
                      className="w-full h-8 rounded border border-slate-300 px-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      航向 / 旁向重叠率 (%)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={65}
                        max={90}
                        value={overlapFrontPct}
                        onChange={e => setOverlapFrontPct(Number(e.target.value))}
                        className="w-1/2 h-8 rounded border border-slate-300 px-2 text-xs font-mono"
                      />
                      <input
                        type="number"
                        min={60}
                        max={85}
                        value={overlapSidePct}
                        onChange={e => setOverlapSidePct(Number(e.target.value))}
                        className="w-1/2 h-8 rounded border border-slate-300 px-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      巡航速度 (m/s)
                    </label>
                    <input
                      type="number"
                      step={0.5}
                      min={2}
                      max={8}
                      value={flightSpeedMs}
                      onChange={e => setFlightSpeedMs(Number(e.target.value))}
                      className="w-full h-8 rounded border border-slate-300 px-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!activeSlope || planFlightMutation.isPending}
                    onClick={() => {
                      if (!activeSlope) return;
                      planFlightMutation.mutate({
                        slopeId: activeSlope.id,
                        pattern,
                        droneModel,
                        overlapFrontPct,
                        overlapSidePct,
                        altAboveCrestM,
                        flightSpeedMs,
                      });
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md bg-[#0382F9] hover:bg-[#C25B1D] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                  >
                    {planFlightMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plane className="w-3.5 h-3.5" />
                    )}
                    自动生成首次建模航线
                  </button>
                  {activeJob?.missionId && (
                    <a
                      href={`/api/missions/${activeJob.missionId}/kmz`}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-[#081224]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0382F9]" />
                      导出 WPML .kmz
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2 Card: Server-Side Rapid 3D Reconstruction */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-[#0E1E38] text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-400" />
                  <span className="text-sm font-semibold">
                    ② 服务器端快速实景三维建模
                  </span>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/30">
                  SfM + glTF 2.0 + 3D Tiles 1.1
                </span>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  无人机执飞回传多视角照片后，可在此直接上传实拍 JPG/PNG 照片，或一键调用香港边坡多视角示范航拍集，由服务端 Python 摄影测量引擎实时完成
                  <strong className="text-[#081224]">
                    {" "}
                    ORB+RANSAC 特征空三 → UV 实景纹理烘焙 → 二进制 .glb & OGC 3D Tiles 1.1 & .ply
                  </strong>
                  重建。
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                  >
                    <Upload className="w-3.5 h-3.5 text-sky-600" />
                    上传多视角实拍图 ({uploadedPhotos.length})
                  </button>
                  {uploadedPhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUploadedPhotos([])}
                      className="text-xs text-slate-500 hover:text-rose-600 underline"
                    >
                      清空已选（改用香港边坡示范航拍集）
                    </button>
                  )}
                </div>

                {uploadedPhotos.length > 0 && (
                  <div className="grid grid-cols-6 gap-1.5">
                    {uploadedPhotos.slice(0, 6).map((p, idx) => (
                      <img
                        key={idx}
                        src={p.previewUrl}
                        alt={p.name}
                        title={p.name}
                        className="w-full h-11 object-cover rounded border border-slate-200"
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!activeJob || reconstructMutation.isPending}
                  onClick={() => {
                    if (!activeJob) {
                      toast.error("请先完成步骤 ① 生成建模航线任务");
                      return;
                    }
                    reconstructMutation.mutate({
                      jobId: activeJob.id,
                      useSampleObliqueSet: uploadedPhotos.length === 0,
                      uploadedPhotos:
                        uploadedPhotos.length > 0
                          ? uploadedPhotos.map(p => ({
                              name: p.name,
                              imageBase64: p.imageBase64,
                            }))
                          : undefined,
                    });
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 h-9 px-4 rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                >
                  {reconstructMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      服务端正在执行 SfM 特征空三与 3D Tiles 烘焙...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      {uploadedPhotos.length > 0
                        ? `使用 ${uploadedPhotos.length} 张实拍图启动服务端快速建模`
                        : "使用香港斜坡示范航拍集启动服务端快速建模"}
                    </>
                  )}
                </button>

                {/* Live Server Reconstruction Telemetry */}
                {activeJob && (activeJob.meshTriangles ?? 0) > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded bg-slate-50 border border-slate-200 p-2">
                      <div className="text-[10px] text-slate-500">空三特征 / 匹配对</div>
                      <div className="font-mono text-xs font-bold text-[#081224]">
                        {activeJob.keypointsCount?.toLocaleString()} /{" "}
                        {activeJob.matchedPairsCount?.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded bg-slate-50 border border-slate-200 p-2">
                      <div className="text-[10px] text-slate-500">实景三角面片</div>
                      <div className="font-mono text-xs font-bold text-sky-700">
                        {activeJob.meshTriangles?.toLocaleString()} tris
                      </div>
                    </div>
                    <div className="rounded bg-slate-50 border border-slate-200 p-2">
                      <div className="text-[10px] text-slate-500">服务端耗时 / GSD</div>
                      <div className="font-mono text-xs font-bold text-emerald-700">
                        {activeJob.processingSeconds}s · {activeJob.gsdCm}cm
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 3 Card: Publish 3D Model to Slope & Trigger Auto-Vectorization */}
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-emerald-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-emerald-300" />
                  <span className="text-sm font-semibold">
                    ③ 发布实景三维模型并接入巡检飞控
                  </span>
                </div>
                {activeJob && (
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/15">
                    {activeJob.jobCode}
                  </span>
                )}
              </div>
              <div className="p-4 space-y-3">
                {activeJob?.tilesetUrl ? (
                  <>
                    <div className="rounded-md bg-emerald-50/70 border border-emerald-200 p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-emerald-900">
                          OGC 3D Tiles 1.1 实时发布地址
                        </span>
                        <button
                          type="button"
                          onClick={() => copyAbsoluteUrl(activeJob.tilesetUrl!)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                        >
                          <Copy className="w-3 h-3" /> 复制地址
                        </button>
                      </div>
                      <div className="font-mono text-[11px] text-emerald-950 bg-white/80 rounded px-2 py-1 border border-emerald-200/80 break-all">
                        {activeJob.tilesetUrl}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {activeJob.glbUrl && (
                          <a
                            href={activeJob.glbUrl}
                            download={`${activeJob.jobCode}.glb`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
                          >
                            <Box className="w-3 h-3 text-sky-600" />
                            下载 .glb 实景模型
                          </a>
                        )}
                        {activeJob.plyUrl && (
                          <a
                            href={activeJob.plyUrl}
                            download={`${activeJob.jobCode}.ply`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
                          >
                            <FileCode2 className="w-3 h-3 text-purple-600" />
                            下载 .ply 密集点云
                          </a>
                        )}
                      </div>
                    </div>

                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoExtractOnPublish}
                        onChange={e => setAutoExtractOnPublish(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>
                        发布时同步运行<strong>真实点云几何分割</strong>，自动从新建{" "}
                        <code className="font-mono text-[11px]">cloud.ply</code>{" "}
                        中识别坡顶渠、马道渠、跌水渠与泄水孔三维矢量
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={publishMutation.isPending}
                        onClick={() =>
                          publishMutation.mutate({
                            jobId: activeJob.id,
                            autoExtractVectors: autoExtractOnPublish,
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                      >
                        {publishMutation.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CloudUpload className="w-3.5 h-3.5" />
                        )}
                        {activeJob.status === "published"
                          ? "重新发布并刷新三维矢量"
                          : "一键发布至斜坡资产并自动矢量化"}
                      </button>
                      {activeJob.status === "published" && (
                        <button
                          type="button"
                          onClick={() => setLocation("/flight-control")}
                          className="inline-flex items-center gap-1 h-9 px-3 rounded-md bg-[#081224] hover:bg-[#102342] text-white text-xs font-medium"
                        >
                          进入三维飞控
                          <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    完成步骤 ② 服务器端三维重建后，将自动生成可公开访问的 OGC 3D Tiles 1.1 服务地址与 .glb / .ply 资产供预览与一键发布。
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Live CesiumJS 3D Preview + Pipeline Stage Logs */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#0382F9]" />
                  <span className="text-xs font-semibold text-[#081224]">
                    CesiumJS 实时预览：
                    {previewTilesetUrl
                      ? "已重建 OGC 3D Tiles 1.1 实景三维网格"
                      : previewWaypoints.length > 0
                        ? `首次建模倾斜摄影航线（${previewWaypoints.length} 航点）`
                        : "斜坡地理底图（待规划首飞建模航线）"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {previewTilesetUrl && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <Sparkles className="w-3 h-3" /> LIVE 3D TILES
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => overviewQuery.refetch()}
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#081224]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> 刷新
                  </button>
                </div>
              </div>

              <div className="h-[520px] w-full bg-[#09131F]">
                {activeSlope && (
                  <SlopeCesiumScene
                    spec={spec}
                    slopeNo={activeSlope.slopeNo}
                    slopeName={activeSlope.name}
                    latitude={activeSlope.latitude}
                    longitude={activeSlope.longitude}
                    vectors={[]}
                    waypoints={previewWaypoints}
                    activeWaypointIdx={-1}
                    flightProgress={0}
                    isFlying={false}
                    safeBufferM={8}
                    publishedTilesetUrl={previewTilesetUrl}
                    theme="portal"
                    className="h-full w-full"
                  />
                )}
              </div>
            </div>

            {/* Server Photogrammetry Pipeline Logs */}
            {activeJob &&
              Array.isArray(activeJob.logsJson) &&
              activeJob.logsJson.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-[#081224] text-slate-200 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#38BDF8] font-mono">
                      SERVER PHOTOGRAMMETRY PIPELINE LOGS · {activeJob.jobCode}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {activeJob.engine}
                    </span>
                  </div>
                  <div className="space-y-1.5 font-mono text-[11px]">
                    {activeJob.logsJson.map((log, idx) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="text-slate-500 shrink-0">[{log.ts}]</span>
                        <span className="text-sky-400 shrink-0 w-36 truncate">
                          {log.stage}
                        </span>
                        <span className="text-slate-200 leading-relaxed">
                          {log.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        </div>

        {/* Bottom Table: All Rapid 3D Modeling & Publishing Jobs */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#081224]">
                快速建模任务与已发布 3D Tiles 资产目录
              </h3>
              <p className="text-xs text-slate-500">
                点击任意记录可在上方 CesiumJS 场景中实时预览已发布的 OGC 3D Tiles 1.1 实景模型或下载 .kmz / .glb / .ply
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              共 {jobs.length} 条记录
            </span>
          </div>

          {jobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              当前斜坡尚未执行首次快速建模，请在上方步骤 ① 点击「自动生成首次建模航线」开启全流程。
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-semibold">任务编号</th>
                    <th className="text-left py-2.5 px-3 font-semibold">航摄模式 / 机型</th>
                    <th className="text-left py-2.5 px-3 font-semibold">照片 / 空三匹配</th>
                    <th className="text-left py-2.5 px-3 font-semibold">实景网格面片</th>
                    <th className="text-left py-2.5 px-3 font-semibold">状态</th>
                    <th className="text-right py-2.5 px-4 font-semibold">操作与产物</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map(j => {
                    const badge = STATUS_BADGE[j.status] ?? STATUS_BADGE.mission_planned;
                    const isSelected = activeJob?.id === j.id;
                    return (
                      <tr
                        key={j.id}
                        onClick={() => setActiveJobId(j.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-orange-50/50" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#081224]">
                          {j.jobCode}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-800">
                            {patterns?.[j.capturePattern as CapturePattern]?.zh ??
                              j.capturePattern}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {j.currentStage} · GSD {j.gsdCm}cm
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {j.photoCount > 0
                            ? `${j.photoCount} 张 · ${j.matchedPairsCount ?? 0} 匹配`
                            : "待采图回传"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {(j.meshTriangles ?? 0) > 0
                            ? `${j.meshTriangles?.toLocaleString()} tris (${j.processingSeconds}s)`
                            : "--"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td
                          className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap"
                          onClick={e => e.stopPropagation()}
                        >
                          {j.missionId && (
                            <a
                              href={`/api/missions/${j.missionId}/kmz`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Download className="w-3 h-3" /> .kmz
                            </a>
                          )}
                          {j.tilesetUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveJobId(j.id);
                                setPreviewTilesetUrl(j.tilesetUrl!);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700"
                            >
                              3D 预览
                            </button>
                          )}
                          {j.glbUrl && (
                            <a
                              href={j.glbUrl}
                              download={`${j.jobCode}.glb`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              .glb
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
