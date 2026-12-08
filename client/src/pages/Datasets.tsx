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
  Cpu,
  Download,
  FileArchive,
  FileJson,
  Play,
  CheckCircle2,
  AlertCircle,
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
  const { data, isLoading, refetch } = trpc.datasets.overview.useQuery();
  const [catFilter, setCatFilter] = useState<string>("all");
  const [targetInspectionId, setTargetInspectionId] = useState<number>(0);
  const [runningSampleId, setRunningSampleId] = useState<string | null>(null);
  const [exportScope, setExportScope] = useState<"human_verified_only" | "include_pending_ai">(
    "human_verified_only"
  );
  const [includeHardNeg, setIncludeHardNeg] = useState<boolean>(true);
  const [bundleImages, setBundleImages] = useState<boolean>(true);
  const [valRatio, setValRatio] = useState<number>(0.2);
  const [stage1SampleId, setStage1SampleId] = useState<string>("");
  const [stage1TestOutput, setStage1TestOutput] = useState<{
    sampleTitle: string;
    inferenceMs: number;
    engine: string;
    blurScore: number;
    exposureStatus: string;
    detections: Array<{
      category: string;
      confidence: number;
      bbox: { x: number; y: number; w: number; h: number };
      pixel_signal: string;
    }>;
  } | null>(null);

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

  const testStage1 = trpc.datasets.testStage1Sample.useMutation({
    onSuccess: res => {
      setStage1TestOutput({
        sampleTitle: res.sampleTitle,
        inferenceMs: res.result.inference_ms,
        engine: res.result.engine,
        blurScore: res.result.blur_score,
        exposureStatus: res.result.exposure_status,
        detections: res.result.detections,
      });
      toast.success(
        `Stage-1 实测完成：耗时 ${res.result.inference_ms}ms，检出 ${res.result.detections.length} 个像素候选框`
      );
      refetch();
    },
    onError: err => {
      toast.error(`Stage-1 实测失败：${err.message}`);
    },
  });

  const yoloExportUrl = `/api/datasets/export/yolo11.zip?scope=${exportScope}&hardNegatives=${
    includeHardNeg ? "1" : "0"
  }&bundleImages=${bundleImages ? "1" : "0"}&valRatio=${valRatio}`;
  const cocoExportUrl = `/api/datasets/export/coco.json?scope=${exportScope}&hardNegatives=${
    includeHardNeg ? "1" : "0"
  }`;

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
          {/* Section 0: Stage-1 Python CV Microservice & One-Click YOLO11 / COCO Training Loop */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left: Stage-1 Python CV Detection Microservice Console */}
            <div className="xl:col-span-5 bg-white border border-[#DCE3EC] rounded-lg overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#0D7A7A]" />
                  <h2 className="text-sm font-semibold text-[#0E1B2A]">
                    Stage-1 Python 视觉检测推理引擎
                  </h2>
                </div>
                {data.stage1Health.online ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                    <CheckCircle2 className="w-3 h-3" /> 服务在线
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">
                    <AlertCircle className="w-3 h-3" /> 离线（已自动回退 VLM）
                  </span>
                )}
              </div>

              <div className="p-4 space-y-3.5 text-xs flex-1 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#526275]">当前激活后端</span>
                      <span className="font-mono font-semibold text-[#0E1B2A]">
                        {data.stage1Health.engine}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#526275] shrink-0">推理模型</span>
                      <span className="font-mono text-[11px] text-[#0D7A7A] truncate">
                        {data.stage1Health.modelName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#526275]">推理服务地址</span>
                      <span className="font-mono text-[11px] text-[#334155]">
                        {data.stage1Health.url}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#526275]">累计推理 / 最近耗时</span>
                      <span className="font-mono text-[#0E1B2A]">
                        {data.stage1Health.totalInferences} 次 ·{" "}
                        {data.stage1Health.lastInferenceMs.toFixed(1)} ms
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    两阶段流水线已接通：上传影像或开启飞控实时图传时，先由 Python 微服务执行毫秒级像素检测与拉普拉斯清晰度质检，再交由
                    Stage-2 受限 VLM 核验框选并撰写 Geoguide 5 合规证据。将自训{" "}
                    <code className="px-1 py-0.5 rounded bg-slate-100 text-[10px]">
                      recon_drainage_yolo11.pt
                    </code>{" "}
                    放入 <code className="px-1 py-0.5 rounded bg-slate-100 text-[10px]">weights/</code>{" "}
                    目录即可零代码热切换为自研 YOLO11 神经网络。
                  </p>

                  {/* Quick live Stage-1 benchmark */}
                  <div className="flex items-center gap-2 pt-1">
                    <select
                      value={stage1SampleId || data.curatedSamples[0]?.id || ""}
                      onChange={e => setStage1SampleId(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white text-[11px] min-w-0"
                    >
                      {data.curatedSamples.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={testStage1.isPending || !data.stage1Health.online}
                      onClick={() =>
                        testStage1.mutate({
                          sampleId: stage1SampleId || data.curatedSamples[0]?.id,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0D7A7A] text-white font-medium hover:bg-[#0A6363] disabled:opacity-50 shrink-0"
                    >
                      {testStage1.isPending ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      实测 Stage-1
                    </button>
                  </div>

                  {stage1TestOutput && (
                    <div className="p-2.5 rounded-md bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between font-mono text-emerald-900">
                        <span>
                          实测完成 · {stage1TestOutput.inferenceMs} ms · 清晰度{" "}
                          {stage1TestOutput.blurScore}/100
                        </span>
                        <span>曝光 {stage1TestOutput.exposureStatus}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {stage1TestOutput.detections.length === 0 ? (
                          <span className="text-slate-600">未检出高于阈值候选框</span>
                        ) : (
                          stage1TestOutput.detections.map((d, i) => (
                            <span
                              key={i}
                              className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 font-mono text-[10px] text-slate-800"
                            >
                              {d.category} ({(d.confidence * 100).toFixed(0)}%) [{d.bbox.x},
                              {d.bbox.y},{d.bbox.w},{d.bbox.h}]
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Human-in-the-Loop YOLO11 / COCO Training Dataset Export Center */}
            <div className="xl:col-span-7 bg-white border border-[#DCE3EC] rounded-lg overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[#DCE3EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#D96B27]" />
                  <h2 className="text-sm font-semibold text-[#0E1B2A]">
                    复核数据回流：一键导出标准 YOLO11 / COCO 训练集
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-[#0D7A7A]">
                  自动生成 data.yaml + labels/ + Hard Negatives + train_yolo11.py
                </span>
              </div>

              <div className="p-4 space-y-4 text-xs flex-1 flex flex-col justify-between">
                {/* Corpus KPI strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                    <div className="text-[10px] text-[#526275]">人工复核有效框</div>
                    <div className="text-lg font-bold font-mono text-[#0D7A7A]">
                      {data.trainingStats.humanVerifiedBoxes}
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      覆盖 {data.trainingStats.annotatedImagesHuman} 张影像
                    </div>
                  </div>
                  <div className="p-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                    <div className="text-[10px] text-[#526275]">待复核 AI 候选框</div>
                    <div className="text-lg font-bold font-mono text-[#0E1B2A]">
                      {data.trainingStats.pendingAiBoxes}
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      总覆盖 {data.trainingStats.annotatedImagesAll} 张影像
                    </div>
                  </div>
                  <div className="p-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                    <div className="text-[10px] text-[#526275]">误报困难负样本</div>
                    <div className="text-lg font-bold font-mono text-[#D96B27]">
                      {data.trainingStats.hardNegativeCount}
                    </div>
                    <div className="text-[10px] text-[#64748B]">导出为空白 .txt 降误报</div>
                  </div>
                  <div className="p-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                    <div className="text-[10px] text-[#526275]">已剔除不可观测</div>
                    <div className="text-lg font-bold font-mono text-slate-600">
                      {data.trainingStats.notObservableExcluded}
                    </div>
                    <div className="text-[10px] text-[#64748B]">不污染监督训练集</div>
                  </div>
                </div>

                {/* 5-class distribution bars */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#526275]">
                    <span>五类排水缺陷样本均衡度（括号内为人工复核确认数 / 总标注数）</span>
                    <span className="font-mono">nc = 5</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    {data.trainableClasses.map(cls => {
                      const humanCnt = data.trainingStats.classDistributionHuman[cls.key] ?? 0;
                      const allCnt = data.trainingStats.classDistributionAll[cls.key] ?? 0;
                      const shown = exportScope === "human_verified_only" ? humanCnt : allCnt;
                      const maxVal = Math.max(
                        1,
                        ...Object.values(
                          exportScope === "human_verified_only"
                            ? data.trainingStats.classDistributionHuman
                            : data.trainingStats.classDistributionAll
                        )
                      );
                      const pct = Math.round((shown / maxVal) * 100);
                      return (
                        <div
                          key={cls.key}
                          className="p-2 rounded border border-[#E2E8F0] bg-white space-y-1"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-mono text-[#64748B]">#{cls.id}</span>
                            <span className="font-mono font-bold text-[#0E1B2A]">
                              {humanCnt}/{allCnt}
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-[#1E293B] truncate">
                            {cls.zh}
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#0D7A7A] rounded-full transition-all"
                              style={{ width: `${Math.max(8, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Export Options + Download Buttons */}
                <div className="pt-2 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#334155]">
                    <label className="inline-flex items-center gap-1.5">
                      <span>样本范围：</span>
                      <select
                        value={exportScope}
                        onChange={e =>
                          setExportScope(
                            e.target.value as "human_verified_only" | "include_pending_ai"
                          )
                        }
                        className="px-2 py-1 rounded border border-[#CFD8E3] bg-white"
                      >
                        <option value="human_verified_only">
                          仅人工复核确认/修正（高精度推荐）
                        </option>
                        <option value="include_pending_ai">
                          包含待复核 AI 候选框（扩充冷启动样本）
                        </option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5">
                      <span>验证集比例：</span>
                      <select
                        value={valRatio}
                        onChange={e => setValRatio(Number(e.target.value))}
                        className="px-2 py-1 rounded border border-[#CFD8E3] bg-white font-mono"
                      >
                        <option value={0.15}>85% / 15%</option>
                        <option value={0.2}>80% / 20%</option>
                        <option value={0.3}>70% / 30%</option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeHardNeg}
                        onChange={e => setIncludeHardNeg(e.target.checked)}
                      />
                      含误报负样本
                    </label>

                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bundleImages}
                        onChange={e => setBundleImages(e.target.checked)}
                      />
                      ZIP 内嵌原图
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={yoloExportUrl}
                      download
                      onClick={() => toast.success("正在打包并下载标准 YOLO11 训练数据集 (.zip)...")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0E1B2A] text-white font-medium hover:bg-[#1B314C]"
                    >
                      <FileArchive className="w-4 h-4 text-[#F4A261]" />
                      一键导出 YOLO11 训练集 (.zip)
                    </a>
                    <a
                      href={cocoExportUrl}
                      download
                      onClick={() => toast.success("正在导出标准 MS COCO 1.0 标注文件 (.json)...")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#0D7A7A] text-[#0D7A7A] bg-[#EFF7F7] font-medium hover:bg-[#E0F2F2]"
                    >
                      <FileJson className="w-4 h-4" />
                      导出 MS COCO 1.0 (.json)
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>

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
