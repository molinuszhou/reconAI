import React, { useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { BboxAnnotator } from "@/components/BboxAnnotator";
import { Slope3DViewer } from "@/components/Slope3DViewer";
import {
  DefectCategoryBadge,
  DRAINAGE_ELEMENT_LABELS,
  REVIEW_STATUS_LABELS,
  SLOPE_ZONE_LABELS,
} from "@/components/DefectBadge";
import { CURATED_SAMPLE_IMAGES } from "@shared/reconai";
import { toast } from "sonner";
import {
  ArrowLeft,
  Upload,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  FileSpreadsheet,
  Database,
  ClipboardCheck,
  X,
} from "lucide-react";

export default function InspectionDetail() {
  const params = useParams<{ id: string }>();
  const inspectionId = Number(params.id);
  const utils = trpc.useUtils();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data, isLoading } = trpc.inspections.getDetail.useQuery(
    { id: inspectionId },
    { enabled: Number.isFinite(inspectionId) && inspectionId > 0 }
  );

  const [selectedImageId, setSelectedImageId] = useState<number | null>(null);
  const [activeFindingId, setActiveFindingId] = useState<number | null>(null);
  const [uploadZone, setUploadZone] = useState<
    | "crest_channel"
    | "berm_channel"
    | "stepped_channel"
    | "toe_channel"
    | "retaining_wall_weepholes"
    | "catchpit"
  >("toe_channel");
  const [showSamplePicker, setShowSamplePicker] = useState(false);

  const images = data?.images ?? [];
  const findings = data?.findings ?? [];

  const activeImage = useMemo(() => {
    if (images.length === 0) return null;
    return images.find(i => i.id === selectedImageId) ?? images[0];
  }, [images, selectedImageId]);

  const activeImageFindings = useMemo(
    () => findings.filter(f => f.imageId === activeImage?.id),
    [findings, activeImage]
  );

  const uploadMutation = trpc.inspections.uploadImage.useMutation({
    onSuccess: img => {
      toast.success(`影像 ${img?.fileName ?? ""} 已入库并完成两阶段 AI 视觉分析`);
      utils.inspections.getDetail.invalidate({ id: inspectionId });
      if (img?.id) setSelectedImageId(img.id);
    },
    onError: err => toast.error(`上传或分析失败：${err.message}`),
  });

  const importSampleMutation = trpc.inspections.importSampleImage.useMutation({
    onSuccess: res => {
      toast.success(`样本影像已入库并完成实时两阶段 AI 视觉分析`);
      utils.inspections.getDetail.invalidate({ id: inspectionId });
      setShowSamplePicker(false);
      if (res.image?.id) setSelectedImageId(res.image.id);
    },
    onError: err => toast.error(`导入失败：${err.message}`),
  });

  const analyzeMutation = trpc.inspections.analyzeImage.useMutation({
    onSuccess: res => {
      toast.success(`实时两阶段视觉模型已完成推理（检出 ${res.findings.length} 项）`);
      utils.inspections.getDetail.invalidate({ id: inspectionId });
    },
    onError: err => toast.error(`AI 推理失败：${err.message}`),
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    for (const file of files) {
      if (file.size > 14 * 1024 * 1024) {
        toast.error(`${file.name} 超过 14 MB 上限，已跳过`);
        continue;
      }
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("读取失败"));
        reader.readAsDataURL(file);
      });
      await uploadMutation.mutateAsync({
        inspectionId,
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
        base64Data,
        slopeZone: uploadZone,
        altitudeM: 14,
        gimbalPitchDeg: -55,
        autoAnalyze: true,
      });
    }
  };

  const slope3dPins = useMemo(
    () =>
      findings.map(f => ({
        id: f.id,
        code: f.findingCode,
        category:
          f.reviewedCategory && f.reviewedCategory !== "false_positive"
            ? f.reviewedCategory
            : f.aiCategory,
        x: (f.slope3dPosJson?.xPct ?? 50) / 100,
        y: (f.slope3dPosJson?.yPct ?? 50) / 100,
        zoneLabel: f.slope3dPosJson?.zoneLabel,
      })),
    [findings]
  );

  return (
    <AppShell
      title={data?.inspection ? `${data.slope?.slopeNo ?? ""} · ${data.inspection.title}` : "巡检批次详情"}
      subtitle={
        data?.inspection
          ? `批次 ${data.inspection.batchCode} · 执飞 ${data.inspection.droneUsed} · 飞手 ${data.inspection.pilotName} · 日期 ${data.inspection.inspectionDate}`
          : "加载巡检影像与两阶段 AI 分析结果"
      }
      badge={data?.inspection?.escalationFlag ? "Sec 3.1.5 需上报" : "两阶段视觉筛查"}
      actions={
        <>
          <Link
            href="/inspections"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D8E4F2] bg-white text-xs text-[#081224] hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回批次列表
          </Link>
          <Link
            href="/review"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#081224] text-white text-xs font-medium hover:bg-[#1B314C]"
          >
            <ClipboardCheck className="w-3.5 h-3.5" /> 人工复核队列
          </Link>
          <Link
            href={`/reports?inspectionId=${inspectionId}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0382F9] text-white text-xs font-medium hover:bg-[#C25C1E]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> 生成附录 B 草案
          </Link>
        </>
      }
    >
      {isLoading || !data?.inspection ? (
        <div className="p-8 bg-white border border-[#D8E4F2] rounded-lg text-center text-xs text-[#526275]">
          正在加载巡检批次详情...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Upload & Quality Pre-check Toolbar */}
          <div className="bg-white border border-[#D8E4F2] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#EFF7F7] text-[#0284C7] border border-[#0284C7]/20 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                质量预检：{images.length} 张入库 · 模糊警示{" "}
                {data.inspection.qualitySummary?.blurFlagged ?? 0} · PDPO 隐私遮蔽{" "}
                {data.inspection.qualitySummary?.privacyMasked ?? 0}
              </span>
              {(data.inspection.qualitySummary?.coverageGaps?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  盲区提示：{data.inspection.qualitySummary?.coverageGaps.length} 处 Not Observable
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={uploadZone}
                onChange={e => setUploadZone(e.target.value as typeof uploadZone)}
                className="px-2.5 py-1.5 rounded border border-[#CFD8E3] bg-white text-xs"
              >
                {Object.entries(SLOPE_ZONE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    拍摄区域：{v.split(" (")[0]}
                  </option>
                ))}
              </select>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#081224] text-white font-medium hover:bg-[#1B314C] disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadMutation.isPending ? "上传并 AI 分析中..." : "上传本地无人机影像"}
              </button>

              <button
                type="button"
                onClick={() => setShowSamplePicker(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#0284C7] text-[#0284C7] bg-[#EFF7F7] hover:bg-[#E0F2F2] font-medium"
              >
                <Database className="w-3.5 h-3.5" />
                导入开源实景样本并实时推理
              </button>
            </div>
          </div>

          {/* Main Visual Analysis Workspace */}
          {images.length === 0 ? (
            <div className="bg-white border border-[#D8E4F2] rounded-lg p-12 text-center space-y-3">
              <p className="text-sm font-medium text-[#081224]">
                当前巡检批次暂无影像，请上传大疆航拍照片或导入开源实景样本进行实时两阶段 AI 分析。
              </p>
              <button
                type="button"
                onClick={() => setShowSamplePicker(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0382F9] text-white text-xs font-medium hover:bg-[#C25C1E]"
              >
                <Database className="w-4 h-4" /> 从开源实景样本库导入测试
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Left Thumbnail Rail */}
              <div className="xl:col-span-3 bg-white border border-[#D8E4F2] rounded-lg overflow-hidden flex flex-col max-h-[760px]">
                <div className="px-3.5 py-2.5 border-b border-[#D8E4F2] bg-[#FAFBFD] text-xs font-semibold text-[#081224]">
                  批次影像队列 ({images.length})
                </div>
                <div className="divide-y divide-[#EDF1F6] overflow-y-auto flex-1">
                  {images.map(img => {
                    const imgFindings = findings.filter(f => f.imageId === img.id);
                    const isSelected = activeImage?.id === img.id;
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => {
                          setSelectedImageId(img.id);
                          setActiveFindingId(null);
                        }}
                        className={`w-full text-left p-2.5 flex gap-2.5 items-start transition-colors ${
                          isSelected ? "bg-[#EFF7F7]" : "hover:bg-[#FAFBFD]"
                        }`}
                      >
                        <img
                          src={img.imageUrl}
                          alt={img.fileName}
                          className="w-16 h-14 object-cover rounded border border-[#D8E4F2] shrink-0 bg-slate-900"
                        />
                        <div className="min-w-0 flex-1 text-xs">
                          <div className="font-mono text-[11px] font-semibold text-[#081224] truncate">
                            {img.fileName}
                          </div>
                          <div className="text-[10px] text-[#526275] mt-0.5 truncate">
                            {SLOPE_ZONE_LABELS[img.slopeZone]?.split(" (")[0] ?? img.slopeZone}
                          </div>
                          <div className="flex items-center justify-between mt-1.5 text-[10px]">
                            <span className="font-mono text-[#0284C7]">
                              清晰度 {Math.round(img.blurScore)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#081224] font-mono">
                              {imgFindings.length} 检出
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Center: Annotated Image + VLM Structured Evidence */}
              <div className="xl:col-span-5 space-y-4">
                {activeImage && (
                  <>
                    <BboxAnnotator
                      imageUrl={activeImage.imageUrl}
                      fileName={activeImage.fileName}
                      findings={activeImageFindings}
                      activeFindingId={activeFindingId}
                      onSelectFinding={setActiveFindingId}
                    />

                    {/* Telemetry & Live Re-run Bar */}
                    <div className="bg-white border border-[#D8E4F2] rounded-lg p-3.5 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono text-[11px] text-[#526275] space-x-3">
                          <span>高度 {activeImage.altitudeM}m</span>
                          <span>云台 {activeImage.gimbalPitchDeg}°</span>
                          <span>清晰度 {activeImage.blurScore}</span>
                          <span>曝光 {activeImage.exposureStatus}</span>
                        </div>
                        <button
                          type="button"
                          disabled={analyzeMutation.isPending}
                          onClick={() => analyzeMutation.mutate({ imageId: activeImage.id })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0284C7] text-white text-[11px] font-medium hover:bg-[#0A6363] disabled:opacity-50"
                        >
                          {analyzeMutation.isPending ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {analyzeMutation.isPending
                            ? "实时调用 VLM 推理中..."
                            : "重新运行两阶段 AI 推理"}
                        </button>
                      </div>

                      {activeImage.vlmSummary && (
                        <div className="p-2.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">
                          <div className="text-[11px] font-semibold text-[#081224] mb-0.5">
                            Stage 2 受限 VLM 影像客观描述（{activeImage.modelVersion ?? "ReconAI"}）
                          </div>
                          <p className="text-[#334155] leading-relaxed">{activeImage.vlmSummary}</p>
                        </div>
                      )}

                      {activeImage.vlmLimitations && (
                        <div className="p-2.5 rounded bg-amber-50/70 border border-amber-200 text-amber-900">
                          <div className="text-[11px] font-semibold mb-0.5">
                            Not Observable 视觉观测边界声明
                          </div>
                          <p className="text-[11px] leading-relaxed">{activeImage.vlmLimitations}</p>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Right: 3D Slope Context + Findings List */}
              <div className="xl:col-span-4 space-y-4">
                {data.slope && (
                  <Slope3DViewer
                    slopeNo={data.slope.slopeNo}
                    slopeHeightM={data.slope.slopeHeightM}
                    slopeAngleDeg={data.slope.slopeAngleDeg}
                    mode="findings"
                    pins={slope3dPins}
                    activePinId={activeFindingId}
                    onSelectPin={id => {
                      setActiveFindingId(id);
                      const f = findings.find(item => item.id === id);
                      if (f) setSelectedImageId(f.imageId);
                    }}
                    accessPathNote={data.slope.accessPathNotes}
                  />
                )}

                <div className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#081224]">
                      当前影像检出项 ({activeImageFindings.length})
                    </span>
                    <Link href="/review" className="text-[11px] text-[#0284C7] hover:underline">
                      去人工复核 →
                    </Link>
                  </div>
                  <div className="divide-y divide-[#EDF1F6] max-h-[340px] overflow-y-auto">
                    {activeImageFindings.length === 0 ? (
                      <div className="p-5 text-center text-xs text-[#526275]">
                        当前影像暂无检出项，可点击“重新运行两阶段 AI 推理”。
                      </div>
                    ) : (
                      activeImageFindings.map(f => {
                        const statusMeta = REVIEW_STATUS_LABELS[f.reviewStatus];
                        return (
                          <div
                            key={f.id}
                            onClick={() => setActiveFindingId(f.id)}
                            className={`p-3 text-xs cursor-pointer transition-colors ${
                              activeFindingId === f.id ? "bg-[#EFF7F7]" : "hover:bg-[#FAFBFD]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <DefectCategoryBadge
                                category={f.reviewedCategory || f.aiCategory}
                              />
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] ${
                                  statusMeta?.cls ?? ""
                                }`}
                              >
                                {statusMeta?.zh ?? f.reviewStatus}
                              </span>
                            </div>
                            <div className="flex items-center justify-between mt-1.5 font-mono text-[10px] text-[#526275]">
                              <span>
                                {f.findingCode} ·{" "}
                                {DRAINAGE_ELEMENT_LABELS[f.drainageElement] ?? f.drainageElement}
                              </span>
                              <span>置信度 {Math.round(f.confidence * 100)}%</span>
                            </div>
                            <p className="text-[#334155] mt-1.5 leading-snug">
                              {f.vlmEvidenceDesc}
                            </p>
                            {f.vlmNotObservableNote && (
                              <p className="text-[11px] text-amber-800 bg-amber-50 px-2 py-1 rounded mt-1.5">
                                不可观测边界：{f.vlmNotObservableNote}
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Curated Open-Source Sample Picker Modal */}
      {showSamplePicker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#D8E4F2] w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#081224]">
                  从开源实景样本库一键导入并运行实时两阶段 AI 推理
                </h3>
                <p className="text-[11px] text-[#526275]">
                  选择任意真实边坡/排水渠影像导入本巡检批次，系统将实时调用内置视觉大模型输出检测框与受限 VLM 描述
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSamplePicker(false)}
                className="p-1 text-[#526275] hover:text-[#081224]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto">
              {CURATED_SAMPLE_IMAGES.map(sample => (
                <div
                  key={sample.id}
                  className="border border-[#D8E4F2] rounded-lg overflow-hidden flex flex-col bg-white"
                >
                  <img
                    src={sample.imageUrl}
                    alt={sample.title}
                    className="w-full h-32 object-cover bg-slate-900"
                  />
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2 text-xs">
                    <div>
                      <DefectCategoryBadge category={sample.primaryCategory} />
                      <div className="font-semibold text-[#081224] mt-1.5">{sample.title}</div>
                      <p className="text-[11px] text-[#526275] mt-1 leading-snug">
                        {sample.expectedNote}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={importSampleMutation.isPending}
                      onClick={() =>
                        importSampleMutation.mutate({
                          inspectionId,
                          sampleId: sample.id,
                          autoAnalyze: true,
                        })
                      }
                      className="w-full py-1.5 rounded bg-[#081224] text-white text-[11px] font-medium hover:bg-[#1B314C] disabled:opacity-50"
                    >
                      {importSampleMutation.isPending ? "实时 AI 分析中..." : "导入并运行两阶段推理"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
