import React, { useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { AppShell } from "@/components/AppShell";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Cpu,
  HardDrive,
  CheckCircle2,
  Zap,
  RefreshCw,
  Upload,
  Layers,
  ShieldCheck,
  Radio,
  BarChart3,
  Play,
  ArrowUpRight,
  Terminal,
  Sparkles,
  WifiOff,
  Server,
} from "lucide-react";

type ConsoleTab = "registry" | "benchmark" | "sandbox" | "edge";

const ENGINE_LABELS: Record<string, string> = {
  yolo11_onnx_fp32: "YOLO11n ONNX FP32 (Edge/Cloud 生产)",
  yolo11_onnx_int8: "YOLO11n ONNX INT8 (机载量化超轻)",
  hybrid_yolo11_yoloe: "Hybrid 融合引擎 (YOLO11n + YOLOE-11s)",
  yolo11_ultralytics: "YOLO11n PyTorch (.pt 基准权重)",
  yoloe_11s_open_vocab: "YOLOE-11s 开放词表 (零样本基线)",
};

const CATEGORY_ZH: Record<string, string> = {
  siltation: "泥沙淤积 (Siltation)",
  vegetation_intrusion: "植被入侵 (Vegetation)",
  debris_accumulation: "杂物堵塞 (Debris)",
  channel_cracking: "混凝土裂缝 (Cracking)",
  weephole_blockage: "排水孔堵塞 (Weephole)",
};

const CATEGORY_COLORS: Record<string, string> = {
  siltation: "#F59E0B",
  vegetation_intrusion: "#10B981",
  debris_accumulation: "#EC4899",
  channel_cracking: "#EF4444",
  weephole_blockage: "#38BDF8",
};

export default function AiEdgeConsole() {
  const [activeTab, setActiveTab] = useState<ConsoleTab>("registry");
  const [sandboxImageB64, setSandboxImageB64] = useState<string>("");
  const [sandboxPreviewUrl, setSandboxPreviewUrl] = useState<string>("/showcase/channel_crack_8df7c3fc.jpg");
  const [sandboxEngine, setSandboxEngine] = useState<
    "hybrid_yolo11_yoloe" | "yolo11_onnx_fp32" | "yolo11_onnx_int8" | "yolo11_ultralytics" | "yoloe_11s_open_vocab"
  >("yolo11_onnx_fp32");
  const [sandboxConf, setSandboxConf] = useState<number>(0.22);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const utils = trpc.useUtils();
  const mlQuery = trpc.mlOps.overview.useQuery(undefined, { refetchInterval: 20_000 });
  const edgeQuery = trpc.edge.fleetOverview.useQuery(undefined, { refetchInterval: 15_000 });
  const sentinelQuery = trpc.edge.sentinelAlerts.useQuery({ limit: 12 }, { refetchInterval: 15_000 });

  const syncMut = trpc.mlOps.syncArtifacts.useMutation({
    onSuccess: res => {
      toast.success(`已从磁盘权重与评测产物同步 ${res.count} 个模型版本`);
      utils.mlOps.overview.invalidate();
      utils.edge.fleetOverview.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const promoteMut = trpc.mlOps.promoteModel.useMutation({
    onSuccess: res => {
      toast.success(`已切换生产视觉模型：${res.model?.name}（${res.cvMessage}）`);
      utils.mlOps.overview.invalidate();
      utils.edge.fleetOverview.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const sandboxMut = trpc.mlOps.liveSandboxDetect.useMutation({
    onSuccess: res => {
      toast.success(`实测完成：${res.engine} 检出 ${res.detections.length} 处缺陷（${res.inference_ms} ms）`);
    },
    onError: err => toast.error(err.message),
  });

  const otaMut = trpc.edge.dispatchOtaTarget.useMutation({
    onSuccess: node => {
      toast.success(`已向边缘节点 ${node?.deviceUid} 下发 OTA 目标模型：${node?.targetModelCode}`);
      utils.edge.fleetOverview.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const benchResyncMut = trpc.edge.triggerBenchResync.useMutation({
    onSuccess: res => {
      toast.success(
        res.idempotentReplay
          ? `幂等去重命中：批次 ${res.batchUuid} 已存在`
          : `断网回传成功：批次 ${res.batchUuid} 入库 ${res.ingestedFrames} 帧 / ${res.ingestedFindings} 项缺陷`
      );
      utils.edge.fleetOverview.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const sentinelSimMut = trpc.edge.simulateSentinelTrigger.useMutation({
    onSuccess: res => {
      toast.success(`Sentinel-D 触发 ${res.alert.severity.toUpperCase()}：${res.alert.reason}`);
      utils.edge.sentinelAlerts.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const models = mlQuery.data?.models ?? [];
  const cvHealth = mlQuery.data?.cvHealth;
  const benchmark = mlQuery.data?.benchmark as {
    evaluated_at_utc?: string;
    test_image_count?: number;
    imgsz?: number;
    hardware?: string;
    numerical_parity?: {
      pytorch_vs_onnx_fp32_map50_delta: number;
      pytorch_vs_onnx_int8_map50_delta: number;
      onnx_fp32_speedup_vs_pytorch: number;
      onnx_int8_compression_ratio: number;
    };
    engines?: Array<{
      engine_id: string;
      display_name: string;
      format: string;
      artifact_size_mb: number;
      latency_ms: { mean: number; p50: number; p95: number; p99: number; fps_p50: number };
      metrics: {
        mAP50: number;
        mAP50_95: number;
        micro_precision: number;
        micro_recall: number;
        micro_f1: number;
        negative_image_fpr: number;
        per_class: Record<
          string,
          { gt_boxes: number; pred_boxes: number; precision: number; recall: number; f1: number; ap50: number }
        >;
      };
    }>;
  } | null;

  const activeModel = useMemo(() => models.find(m => m.status === "active") ?? models[0], [models]);
  const nodes = edgeQuery.data?.nodes ?? [];
  const batches = edgeQuery.data?.batches ?? [];
  const sentinelAlerts = sentinelQuery.data ?? [];
  const primaryPerClass = useMemo(() => {
    const engines = benchmark?.engines ?? [];
    const target = engines.find(e => e.engine_id === "yolo11n_onnx_fp32") ?? engines[0];
    return target?.metrics.per_class ?? null;
  }, [benchmark]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setSandboxImageB64(dataUrl);
      setSandboxPreviewUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleRunSandbox = () => {
    if (sandboxImageB64) {
      sandboxMut.mutate({
        imageBase64: sandboxImageB64,
        confThreshold: sandboxConf,
        engineOverride: sandboxEngine,
      });
    } else {
      const fullUrl = `${window.location.origin}${sandboxPreviewUrl}`;
      sandboxMut.mutate({
        imageUrl: fullUrl,
        confThreshold: sandboxConf,
        engineOverride: sandboxEngine,
      });
    }
  };

  return (
    <AppShell
      title="专属视觉模型与机载边缘台架"
      subtitle="YOLO11 Custom Weights · ONNX FP32/INT8 Quantization · Jetson Orin NX TensorRT · Offline SQLite Resync"
      badge="M10–M27 Core Vision & Edge"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => syncMut.mutate()}
            disabled={syncMut.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-[#D8E4F2] text-xs font-medium text-[#081224] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0382F9] ${syncMut.isPending ? "animate-spin" : ""}`} />
            <span>同步磁盘实训产物</span>
          </button>
        </div>
      }
    >
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
          <div className="flex items-center justify-between text-xs text-[#526275] mb-1">
            <span>Stage-1 生产推理引擎</span>
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                cvHealth?.online
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {cvHealth?.online ? "ONLINE · 8100" : "OFFLINE"}
            </span>
          </div>
          <div className="text-sm font-bold text-[#081224] truncate">
            {cvHealth?.engine ?? activeModel?.engineMode ?? "yolo11_onnx_fp32"}
          </div>
          <div className="text-[11px] text-[#526275] mt-1 font-mono truncate">
            {activeModel?.metricsJson
              ? `mAP@50 ${(activeModel.metricsJson.mAP50 * 100).toFixed(1)}% · p50 ${activeModel.metricsJson.latencyP50Ms} ms`
              : "等待评测指标同步"}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
          <div className="flex items-center justify-between text-xs text-[#526275] mb-1">
            <span>ONNX vs PyTorch 加速比</span>
            <Zap className="w-4 h-4 text-[#0382F9]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#081224]">
            {benchmark?.numerical_parity
              ? `${benchmark.numerical_parity.onnx_fp32_speedup_vs_pytorch}×`
              : "—"}
          </div>
          <div className="text-[11px] text-[#526275] mt-1">
            {benchmark?.numerical_parity
              ? `FP32 精度漂移 ΔmAP = ${(benchmark.numerical_parity.pytorch_vs_onnx_fp32_map50_delta * 100).toFixed(2)}%`
              : "纯 ONNX Runtime 无 PyTorch 依赖"}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
          <div className="flex items-center justify-between text-xs text-[#526275] mb-1">
            <span>已注册机载 / 离线边缘节点</span>
            <Cpu className="w-4 h-4 text-[#0382F9]" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#081224]">
            {nodes.filter(n => n.status === "online").length} / {nodes.length}
          </div>
          <div className="text-[11px] text-[#526275] mt-1">
            累计断网回传 {nodes.reduce((acc, n) => acc + n.totalSyncedFrames, 0)} 帧 · WAL 零丢帧
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
          <div className="flex items-center justify-between text-xs text-[#526275] mb-1">
            <span>商业合规训练数据基座</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-[#081224]">CC BY 4.0</div>
          <div className="text-[11px] text-[#526275] mt-1">
            DamCrack DJI M3E + 香港 5 类精标 + 难负样本
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 mb-5 border-b border-[#D8E4F2] pb-2">
        {[
          { id: "registry" as const, label: "模型仓库与热切换", icon: Layers },
          { id: "benchmark" as const, label: "实训评测基准", icon: BarChart3 },
          { id: "sandbox" as const, label: "多引擎在线实测沙盒", icon: Play },
          { id: "edge" as const, label: "机载边缘节点与断网回传台架", icon: Radio },
        ].map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
                active
                  ? "bg-[#081224] text-white shadow-sm"
                  : "bg-white text-[#526275] hover:text-[#081224] border border-[#D8E4F2]"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? "text-[#38BDF8]" : "text-[#0382F9]"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Model Registry & Hot-Swap */}
      {activeTab === "registry" && (
        <div className="space-y-4">
          <div className="bg-[#081224] text-white rounded-lg p-4 border border-[#1A3154] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono text-[#38BDF8] uppercase tracking-wider">
                Active Production Stage-1 Engine · Signed SHA-256 Registry
              </div>
              <div className="text-base font-bold mt-0.5">
                {activeModel?.name ?? "Recon AI YOLO11n ONNX FP32"}
              </div>
              <div className="text-xs text-slate-300 mt-1 font-mono">
                SHA-256: {activeModel?.sha256 ? `${activeModel.sha256.slice(0, 32)}...` : "—"} · Input{" "}
                {activeModel?.inputSize ?? 416}×{activeModel?.inputSize ?? 416} · Format {activeModel?.format}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded bg-[#0382F9]/20 border border-[#0382F9]/40 text-[#38BDF8] font-mono text-xs">
                CV 8100: {cvHealth?.online ? cvHealth.engine : "Standby"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {models.map(m => {
              const isAct = m.status === "active";
              const met = m.metricsJson;
              return (
                <div
                  key={m.id}
                  className={`bg-white rounded-lg border p-4 transition-all ${
                    isAct ? "border-[#0382F9] ring-1 ring-[#0382F9]/30" : "border-[#D8E4F2]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#081224] truncate">{m.name}</span>
                        {isAct && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> 生产运行中
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#526275] mt-0.5">
                        {m.modelCode} · {m.architecture} · {m.fileSizeMb.toFixed(1)} MB
                      </div>
                    </div>
                    {!isAct && (
                      <button
                        onClick={() => promoteMut.mutate({ modelCode: m.modelCode })}
                        disabled={promoteMut.isPending}
                        className="px-3 py-1.5 rounded-md bg-[#0382F9] hover:bg-[#026BD0] text-white text-xs font-medium shrink-0 transition-colors"
                      >
                        热切换上线
                      </button>
                    )}
                  </div>

                  {met ? (
                    <div className="grid grid-cols-4 gap-2 my-3 bg-[#F4F8FC] rounded-md p-2.5 border border-[#E2ECF7]">
                      <div>
                        <div className="text-[10px] text-[#526275]">mAP@50</div>
                        <div className="text-sm font-bold font-mono text-[#081224]">
                          {(met.mAP50 * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#526275]">Recall</div>
                        <div className="text-sm font-bold font-mono text-emerald-700">
                          {(met.recall * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#526275]">p50 延迟</div>
                        <div className="text-sm font-bold font-mono text-[#0382F9]">
                          {met.latencyP50Ms.toFixed(1)} ms
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#526275]">吞吐量</div>
                        <div className="text-sm font-bold font-mono text-[#081224]">
                          {met.fpsP50.toFixed(1)} FPS
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="my-3 text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                      正在等待离线测试集评测指标写入...
                    </div>
                  )}

                  <div className="text-xs text-[#526275] leading-relaxed">{m.notes}</div>
                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>SHA-256: {m.sha256.slice(0, 20)}...</span>
                    <span>Neg FPR: {met ? `${(met.negativeFpr * 100).toFixed(1)}%` : "—"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Training & Benchmark Report */}
      {activeTab === "benchmark" && (
        <div className="space-y-5">
          {benchmark ? (
            <>
              <div className="bg-white rounded-lg border border-[#D8E4F2] overflow-hidden">
                <div className="px-4 py-3 bg-[#081224] text-white flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">五引擎独立测试集实测对照表（Held-Out Test Split）</div>
                    <div className="text-[11px] text-slate-300 font-mono">
                      测试集 {benchmark.test_image_count} 张零泄漏影像 · 输入分辨率 {benchmark.imgsz}×{benchmark.imgsz} ·{" "}
                      {benchmark.hardware}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#38BDF8]">
                    INT8 体积压缩 {benchmark.numerical_parity?.onnx_int8_compression_ratio}×
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F4F8FC] text-[#526275] border-b border-[#D8E4F2]">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold">引擎 / 格式</th>
                        <th className="text-right px-3 py-2.5 font-semibold">mAP@50</th>
                        <th className="text-right px-3 py-2.5 font-semibold">mAP@50:95</th>
                        <th className="text-right px-3 py-2.5 font-semibold">Precision</th>
                        <th className="text-right px-3 py-2.5 font-semibold">Recall</th>
                        <th className="text-right px-3 py-2.5 font-semibold">负样本误报率</th>
                        <th className="text-right px-3 py-2.5 font-semibold">p50 / p95 (ms)</th>
                        <th className="text-right px-3 py-2.5 font-semibold">FPS</th>
                        <th className="text-right px-4 py-2.5 font-semibold">模型体积</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(benchmark.engines ?? []).map(eng => (
                        <tr key={eng.engine_id} className="hover:bg-[#F8FBFF]">
                          <td className="px-4 py-2.5 font-medium text-[#081224]">
                            <div>{eng.display_name}</div>
                            <div className="text-[10px] font-mono text-slate-500">{eng.engine_id}</div>
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono font-bold text-[#0382F9]">
                            {(eng.metrics.mAP50 * 100).toFixed(1)}%
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono">
                            {(eng.metrics.mAP50_95 * 100).toFixed(1)}%
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono">
                            {(eng.metrics.micro_precision * 100).toFixed(1)}%
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono font-semibold text-emerald-700">
                            {(eng.metrics.micro_recall * 100).toFixed(1)}%
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono">
                            {(eng.metrics.negative_image_fpr * 100).toFixed(1)}%
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono">
                            {eng.latency_ms.p50.toFixed(1)} / {eng.latency_ms.p95.toFixed(1)}
                          </td>
                          <td className="text-right px-3 py-2.5 font-mono font-semibold">
                            {eng.latency_ms.fps_p50.toFixed(1)}
                          </td>
                          <td className="text-right px-4 py-2.5 font-mono">{eng.artifact_size_mb.toFixed(1)} MB</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Real Matplotlib Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
                  <div className="text-xs font-bold text-[#081224] mb-2">
                    多引擎精度与延迟实测对比图（Benchmark Comparison）
                  </div>
                  <img
                    src="/mlops/benchmark_comparison.png"
                    alt="Multi-engine accuracy and latency benchmark"
                    className="w-full rounded border border-slate-100"
                  />
                </div>
                <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
                  <div className="text-xs font-bold text-[#081224] mb-2">
                    YOLO11n 训练损失与验证集 mAP 收敛曲线（Training Telemetry）
                  </div>
                  <img
                    src="/mlops/training_curves.png"
                    alt="YOLO11n training convergence curves"
                    className="w-full rounded border border-slate-100"
                  />
                </div>
              </div>
              <div className="bg-white rounded-lg border border-[#D8E4F2] p-4">
                <div className="text-xs font-bold text-[#081224] mb-2">
                  香港斜坡五大类缺陷分项 AP@50（ONNX Edge vs Hybrid Ensemble）
                </div>
                <img
                  src="/mlops/per_class_metrics.png"
                  alt="Per-class AP50 across 5 HK slope drainage classes"
                  className="w-full max-w-4xl mx-auto rounded border border-slate-100"
                />
              </div>

              {/* 5-Class Long-Tail Data Readiness & Active-Learning Loop */}
              <div className="bg-white rounded-lg border border-[#D8E4F2] overflow-hidden">
                <div className="px-4 py-3 bg-[#0D1C34] text-white flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">5 类缺陷长尾样本就绪度与主动学习闭环（M10–M27）</div>
                    <div className="text-[11px] text-slate-300 font-mono">
                      生产目标：每类真实无人机样本 ≥ 500 张 · 少样本类别（Test GT &lt; 20 框）已高亮提示
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/api/datasets/export/yolo11.zip?scope=human_verified_only&hardNegatives=1"
                      className="px-2.5 py-1.5 rounded bg-[#0382F9] hover:bg-[#026BD0] text-white text-[11px] font-semibold"
                    >
                      导出 YOLO11 复核包 (.zip)
                    </a>
                    <a
                      href="/api/datasets/export/coco.json?scope=human_verified_only&hardNegatives=1"
                      className="px-2.5 py-1.5 rounded bg-[#102342] hover:bg-[#193561] border border-[#244474] text-[#38BDF8] text-[11px] font-semibold"
                    >
                      导出 COCO JSON
                    </a>
                  </div>
                </div>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                    {Object.entries(CATEGORY_ZH).map(([key, label]) => {
                      const stat = primaryPerClass?.[key];
                      const gtBoxes = stat?.gt_boxes ?? 0;
                      const ap50 = stat ? stat.ap50 * 100 : 0;
                      const isLongTail = gtBoxes < 20;
                      return (
                        <div
                          key={key}
                          className={`rounded-lg border p-3 ${
                            isLongTail
                              ? "border-amber-300 bg-amber-50/60"
                              : "border-emerald-200 bg-emerald-50/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-[#081224] truncate">{label}</span>
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                                isLongTail
                                  ? "bg-amber-200/80 text-amber-900"
                                  : "bg-emerald-200/80 text-emerald-900"
                              }`}
                            >
                              {isLongTail ? "长尾待补" : "基准较足"}
                            </span>
                          </div>
                          <div className="mt-2 flex items-baseline justify-between font-mono">
                            <span className="text-lg font-bold text-[#081224]">{gtBoxes} 框</span>
                            <span className="text-xs text-[#0382F9] font-semibold">AP@50 {ap50.toFixed(1)}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-white/80 overflow-hidden">
                            <div
                              className={isLongTail ? "h-full bg-amber-500" : "h-full bg-emerald-600"}
                              style={{ width: `${Math.min(100, Math.max(4, (gtBoxes / 100) * 100))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <pre className="text-[11px] font-mono bg-[#050C18] text-slate-200 p-3 rounded border border-[#1A3154] overflow-x-auto leading-relaxed">
{`# 1. 合并真机人工复核导出包 + 训练集平衡过采样（自动输出 dataset_readiness_report.json）
python cv-detector-service/mlops/dataset_builder.py --ingest-export reconai_export_hk_verified.zip --commercial-only --min-class-train-boxes 150

# 2. GPU 生产级 YOLO11s 训练 + mAP@50 回归门禁保护
python cv-detector-service/mlops/train_and_export.py --data cv-detector-service/datasets/reconai_5class_v2/data.yaml --profile prod-gpu-v2 --version recon_drainage_yolo11s_v2 --min-map50-gate 0.35`}
                  </pre>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-lg border border-[#D8E4F2] p-8 text-center text-sm text-[#526275]">
              评测基准产物尚未生成或正在实训中，完成后请点击右上角「同步磁盘实训产物」。
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Live Vision Inference Sandbox */}
      {activeTab === "sandbox" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white rounded-lg border border-[#D8E4F2] p-4 space-y-4">
            <div>
              <div className="text-sm font-bold text-[#081224] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#0382F9]" />
                <span>多引擎实测控制台</span>
              </div>
              <p className="text-xs text-[#526275] mt-1">
                上传任意大疆实拍或斜坡排水影像，实时对比不同引擎（ONNX FP32 / INT8 / Hybrid / YOLOE）的检测框与毫秒级延迟。
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#081224] mb-1">选择推理引擎</label>
              <select
                value={sandboxEngine}
                onChange={e => setSandboxEngine(e.target.value as typeof sandboxEngine)}
                className="w-full px-3 py-2 text-xs border border-[#D8E4F2] rounded-md bg-white text-[#081224]"
              >
                {Object.entries(ENGINE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-semibold text-[#081224] mb-1">
                <span>置信度阈值 (Confidence)</span>
                <span className="font-mono text-[#0382F9]">{sandboxConf.toFixed(2)}</span>
              </label>
              <input
                type="range"
                min={0.08}
                max={0.75}
                step={0.02}
                value={sandboxConf}
                onChange={e => setSandboxConf(Number(e.target.value))}
                className="w-full accent-[#0382F9]"
              />
            </div>

            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-dashed border-[#0382F9] bg-[#F4F8FC] hover:bg-[#EAF3FF] text-xs font-medium text-[#081224]"
              >
                <Upload className="w-3.5 h-3.5 text-[#0382F9]" />
                <span>上传本地无人机/斜坡照片</span>
              </button>
              <button
                onClick={handleRunSandbox}
                disabled={sandboxMut.isPending}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#0382F9] hover:bg-[#026BD0] text-white text-xs font-semibold transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{sandboxMut.isPending ? "实时推理中..." : "立即执行 Stage-1 推理"}</span>
              </button>
            </div>

            {sandboxMut.data && (
              <div className="p-3 rounded-md bg-[#081224] text-white text-xs space-y-1.5 font-mono">
                <div className="text-[#38BDF8] font-bold">{sandboxMut.data.model_name}</div>
                <div>耗时: {sandboxMut.data.inference_ms} ms</div>
                <div>
                  画质质检: {sandboxMut.data.quality_flag.toUpperCase()} (清晰度 {sandboxMut.data.blur_score})
                </div>
                <div>检出候选: {sandboxMut.data.detections.length} 处</div>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-lg border border-[#D8E4F2] p-4">
            <div className="text-xs font-semibold text-[#081224] mb-2">实时检测框可视化画布（归一化 0–1000 坐标叠加）</div>
            <div className="relative w-full rounded-md overflow-hidden bg-[#081224] border border-[#1A3154]">
              <img src={sandboxPreviewUrl} alt="Sandbox target" className="w-full max-h-[460px] object-contain mx-auto" />
              {(sandboxMut.data?.detections ?? []).map((det, idx) => {
                const color = CATEGORY_COLORS[det.category] ?? "#38BDF8";
                return (
                  <div
                    key={idx}
                    style={{
                      left: `${det.bbox.x / 10}%`,
                      top: `${det.bbox.y / 10}%`,
                      width: `${det.bbox.w / 10}%`,
                      height: `${det.bbox.h / 10}%`,
                      borderColor: color,
                    }}
                    className="absolute border-2 pointer-events-none"
                  >
                    <span
                      style={{ backgroundColor: color }}
                      className="inline-block text-[10px] font-mono font-bold text-white px-1.5 py-0.5 leading-none"
                    >
                      {det.category} {(det.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>

            {sandboxMut.data && sandboxMut.data.detections.length > 0 && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sandboxMut.data.detections.map((d, i) => (
                  <div key={i} className="p-2.5 rounded border border-[#E2ECF7] bg-[#F4F8FC] text-xs">
                    <div className="font-semibold text-[#081224]">
                      {CATEGORY_ZH[d.category] ?? d.category} · {(d.confidence * 100).toFixed(1)}%
                    </div>
                    <div className="text-[11px] font-mono text-[#526275] mt-0.5">{d.pixel_signal}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Edge Fleet & Offline Resync */}
      {activeTab === "edge" && (
        <div className="space-y-5">
          {/* Edge Node Fleet Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {nodes.map(node => (
              <div key={node.id} className="bg-white rounded-lg border border-[#D8E4F2] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Server className="w-4 h-4 text-[#0382F9]" />
                      <span className="font-bold text-sm text-[#081224]">{node.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[#526275] mt-0.5">
                      UID: {node.deviceUid} · {node.hardwareProfile}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {node.status.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 bg-[#F4F8FC] rounded p-2.5 border border-[#E2ECF7] text-xs">
                  <div>
                    <div className="text-[10px] text-[#526275]">已同步帧数</div>
                    <div className="font-mono font-bold text-[#081224]">{node.totalSyncedFrames}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#526275]">待回传队列</div>
                    <div className="font-mono font-bold text-[#0382F9]">{node.pendingQueueCount}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#526275]">核心温度</div>
                    <div className="font-mono font-bold text-[#081224]">
                      {node.telemetryJson?.tempC ?? 43.0}°C
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#526275]">剩余存储</div>
                    <div className="font-mono font-bold text-[#081224]">
                      {node.telemetryJson?.diskFreeGb ?? 120} GB
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <div className="font-mono text-[11px] text-[#526275]">
                    运行模型: <span className="text-[#081224] font-semibold">{node.activeModelCode}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        otaMut.mutate({
                          deviceUid: node.deviceUid,
                          targetModelCode: activeModel?.modelCode ?? "recon_drainage_yolo11n_v1_onnx_int8",
                        })
                      }
                      disabled={otaMut.isPending}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D8E4F2] hover:bg-slate-50 text-[11px] font-medium text-[#081224]"
                    >
                      <ArrowUpRight className="w-3 h-3 text-[#0382F9]" />
                      <span>下发 OTA 模型</span>
                    </button>
                    <button
                      onClick={() => benchResyncMut.mutate({ deviceUid: node.deviceUid, slopeNo: "11SW-A/C142" })}
                      disabled={benchResyncMut.isPending}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0382F9] hover:bg-[#026BD0] text-white text-[11px] font-medium"
                    >
                      <WifiOff className="w-3 h-3" />
                      <span>触发台架断网回传</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Jetson TensorRT & Docker Edge Quickstart */}
          <div className="bg-[#081224] text-slate-200 rounded-lg border border-[#1A3154] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8] mb-2">
              <Terminal className="w-4 h-4" />
              <span>NVIDIA Jetson Orin NX / DJI Manifold 3 机载部署与 TensorRT 加速指令</span>
            </div>
            <pre className="text-[11px] font-mono bg-[#050C18] p-3 rounded border border-[#1A3154] overflow-x-auto leading-relaxed text-slate-200">
{`# 1. 在 Jetson Orin NX (JetPack 6 / TensorRT 10) 构建 FP16 / INT8 加速引擎
./cv-detector-service/artifacts/build_tensorrt_jetson.sh ./recon_drainage_yolo11n_v1_fp32.onnx fp16

# 2. 启动无 PyTorch 机载边缘容器（SQLite WAL 断网缓存 + 端侧 PDPO 脱敏 + 幂等回传）
docker compose -f edge-runtime/docker-compose.edge.yml up -d`}
            </pre>
          </div>

          {/* Recon Sentinel-D 60GHz Radar -> Drone Dispatch Integration */}
          <div className="bg-white rounded-lg border border-[#D8E4F2] overflow-hidden">
            <div className="px-4 py-3 bg-[#0D1C34] text-white flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Radio className="w-4 h-4 text-[#38BDF8]" />
                  <span>Recon Sentinel-D 空地联动哨兵告警（60 GHz 毫米波水位雷达 · 免打孔夹具）</span>
                </div>
                <div className="text-[11px] text-slate-300 font-mono mt-0.5">
                  POST /api/sentinel/telemetry (X-ReconAI-Edge-Key) · 联动香港天文台雨量抑制单传感器误报，严重壅水自动推荐无人机复核
                </div>
              </div>
              <button
                onClick={() => sentinelSimMut.mutate({})}
                disabled={sentinelSimMut.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{sentinelSimMut.isPending ? "模拟上报中..." : "模拟暴雨堵塞触发复核"}</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F8FC] text-[#526275] border-b border-[#D8E4F2]">
                  <tr>
                    <th className="text-left px-4 py-2.5">节点 / 斜坡点位</th>
                    <th className="text-right px-3 py-2.5">水位 (mm)</th>
                    <th className="text-right px-3 py-2.5">淤积 (mm)</th>
                    <th className="text-right px-3 py-2.5">同期雨量</th>
                    <th className="text-left px-3 py-2.5">分级判定</th>
                    <th className="text-left px-3 py-2.5">原因与联动建议</th>
                    <th className="text-right px-4 py-2.5">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sentinelAlerts.map(a => (
                    <tr key={a.alertId} className="hover:bg-[#F8FBFF]">
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-semibold text-[#081224]">{a.nodeUid}</div>
                        <div className="text-[11px] text-[#526275]">
                          {a.slopeNo} · {a.drainagePoint}
                        </div>
                      </td>
                      <td className="text-right px-3 py-2.5 font-mono font-semibold">{a.waterLevelMm}</td>
                      <td className="text-right px-3 py-2.5 font-mono">{a.siltDepthMm}</td>
                      <td className="text-right px-3 py-2.5 font-mono text-[#0284C7]">{a.rainfallMmHr} mm/h</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                            a.severity === "critical_blockage"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : a.severity === "watch"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {a.severity}
                          {a.falseAlarmSuppressed ? " · 误报已抑制" : ""}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-[#334155] max-w-sm">{a.reason}</td>
                      <td className="text-right px-4 py-2.5">
                        {a.recommendedAction === "dispatch_drone_verification" ? (
                          <Link
                            href="/flight-control"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0382F9] hover:bg-[#026BD0] text-white text-[11px] font-medium"
                          >
                            <span>派飞复核</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-[11px] text-slate-400">值守中</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Offline-to-Cloud Sync Ledger */}
          <div className="bg-white rounded-lg border border-[#D8E4F2] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8E4F2] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#081224]">
                <HardDrive className="w-4 h-4 text-[#0382F9]" />
                <span>断网采集与云端幂等回传审计台账（SQLite WAL → Cloud MySQL）</span>
              </div>
              <span className="text-xs font-mono text-[#526275]">共 {batches.length} 条同步批次</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F8FC] text-[#526275] border-b border-[#D8E4F2]">
                  <tr>
                    <th className="text-left px-4 py-2.5">批次幂等键 (Batch UUID)</th>
                    <th className="text-left px-3 py-2.5">边缘节点</th>
                    <th className="text-left px-3 py-2.5">斜坡 / 任务</th>
                    <th className="text-right px-3 py-2.5">回传帧数</th>
                    <th className="text-right px-3 py-2.5">检出候选</th>
                    <th className="text-right px-3 py-2.5">端侧 PDPO 脱敏</th>
                    <th className="text-left px-3 py-2.5">状态</th>
                    <th className="text-left px-4 py-2.5">核验说明</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-[#526275]">
                        暂无离线回传批次记录，可点击上方「触发台架断网回传」或运行 edge_agent.py 实测端云同步。
                      </td>
                    </tr>
                  ) : (
                    batches.map(b => (
                      <tr key={b.id} className="hover:bg-[#F8FBFF]">
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#081224]">{b.batchUuid}</td>
                        <td className="px-3 py-2.5 font-mono text-[#526275]">{b.deviceUid}</td>
                        <td className="px-3 py-2.5">
                          <span className="font-mono font-medium text-[#081224]">{b.slopeNo}</span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="text-[#526275]">{b.missionCode}</span>
                        </td>
                        <td className="text-right px-3 py-2.5 font-mono font-semibold">{b.frameCount}</td>
                        <td className="text-right px-3 py-2.5 font-mono text-[#0382F9] font-semibold">
                          {b.detectionsCount}
                        </td>
                        <td className="text-right px-3 py-2.5 font-mono text-emerald-700">{b.pdpoRedactedCount}</td>
                        <td className="px-3 py-2.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-[#526275] max-w-xs truncate">
                          {b.reconciliationNotes}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
