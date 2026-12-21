import { invokeLLM } from "../_core/llm";
import { storageGetSignedUrl } from "../storage";
import { runStage1Detect } from "./cvStage1Client";
import type { DefectCategoryKey } from "../../shared/reconai";

export const RECON_MODEL_VERSION = "stage1:opencv-cv-v1.5 + stage2:gemini-3.8-flash-vlm";

export interface AnalyzedFindingItem {
  aiCategory: DefectCategoryKey;
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
  drainageElement: "u_channel" | "stepped_channel" | "catchpit" | "weephole" | "berm_drain";
  vlmEvidenceDesc: string;
  vlmNotObservableNote: string;
  reviewCue:
    | "routine_cleanup"
    | "close_up_recapture"
    | "field_probing_needed"
    | "section_315_escalate"
    | "monitor_next_visit";
  escalationRequired: boolean;
  slope3dPos: {
    xPct: number;
    yPct: number;
    zElevationM: number;
    zoneLabel: string;
  };
}

export interface TwoStageAnalysisOutput {
  modelVersion: string;
  qualityFlag: "pass" | "warn_blur" | "warn_exposure" | "warn_occlusion";
  blurScore: number;
  exposureStatus: "ok" | "underexposed" | "overexposed";
  vlmSummary: string;
  vlmLimitations: string;
  findings: AnalyzedFindingItem[];
  usedLiveVlm: boolean;
}

const ZONE_LABELS: Record<string, { label: string; yPct: number }> = {
  crest_channel: { label: "坡顶截水渠 (Crest Channel)", yPct: 18 },
  berm_channel: { label: "中段马道排水渠 (Berm Channel)", yPct: 45 },
  stepped_channel: { label: "阶梯式急流槽 (Stepped Channel)", yPct: 55 },
  toe_channel: { label: "坡脚排水 U 型渠 (Toe Channel)", yPct: 82 },
  retaining_wall_weepholes: { label: "挡土墙排水孔排线 (Weephole Line)", yPct: 74 },
  catchpit: { label: "集水井 / 沉砂井 (Catchpit)", yPct: 68 },
};

async function resolveFetchableImageUrl(imageUrl: string, storageKey?: string | null): Promise<string> {
  if (imageUrl.startsWith("https://") || imageUrl.startsWith("http://") || imageUrl.startsWith("data:")) {
    return imageUrl;
  }
  const key =
    storageKey ||
    (/^\/(?:storage|manus-storage)\//.test(imageUrl)
      ? imageUrl.replace(/^\/(?:storage|manus-storage)\//, "")
      : null);
  if (key) {
    return storageGetSignedUrl(key, 600);
  }
  return imageUrl;
}

const ANALYSIS_JSON_SCHEMA = {
  name: "recon_ai_mvp_v15_drainage_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      qualityFlag: {
        type: "string",
        enum: ["pass", "warn_blur", "warn_exposure", "warn_occlusion"],
      },
      blurScore: { type: "number" },
      exposureStatus: {
        type: "string",
        enum: ["ok", "underexposed", "overexposed"],
      },
      vlmSummary: { type: "string" },
      vlmLimitations: { type: "string" },
      findings: {
        type: "array",
        items: {
          type: "object",
          properties: {
            aiCategory: {
              type: "string",
              enum: [
                "siltation",
                "vegetation_intrusion",
                "debris_accumulation",
                "channel_cracking",
                "weephole_blockage",
                "not_observable",
              ],
            },
            confidence: { type: "number" },
            bbox: {
              type: "object",
              properties: {
                x: { type: "number" },
                y: { type: "number" },
                w: { type: "number" },
                h: { type: "number" },
              },
              required: ["x", "y", "w", "h"],
              additionalProperties: false,
            },
            drainageElement: {
              type: "string",
              enum: ["u_channel", "stepped_channel", "catchpit", "weephole", "berm_drain"],
            },
            vlmEvidenceDesc: { type: "string" },
            vlmNotObservableNote: { type: "string" },
            reviewCue: {
              type: "string",
              enum: [
                "routine_cleanup",
                "close_up_recapture",
                "field_probing_needed",
                "section_315_escalate",
                "monitor_next_visit",
              ],
            },
            escalationRequired: { type: "boolean" },
          },
          required: [
            "aiCategory",
            "confidence",
            "bbox",
            "drainageElement",
            "vlmEvidenceDesc",
            "vlmNotObservableNote",
            "reviewCue",
            "escalationRequired",
          ],
          additionalProperties: false,
        },
      },
    },
    required: [
      "qualityFlag",
      "blurScore",
      "exposureStatus",
      "vlmSummary",
      "vlmLimitations",
      "findings",
    ],
    additionalProperties: false,
  },
};

function buildUnavailableFallback(params: {
  fileName: string;
  slopeZone: string;
  altitudeM?: number | null;
  reason: string;
}): TwoStageAnalysisOutput {
  const zoneInfo = ZONE_LABELS[params.slopeZone] ?? ZONE_LABELS.berm_channel;
  const elev = Number((params.altitudeM ?? 22).toFixed(1));
  const findings: AnalyzedFindingItem[] = [
    {
      aiCategory: "not_observable",
      confidence: 0,
      bbox: { x: 50, y: 50, w: 900, h: 900 },
      drainageElement: "u_channel",
      vlmEvidenceDesc: `实时视觉推理暂不可用，系统按诚实边界规则未臆测缺陷分类，已记为 Not Observable 待人工直接阅片复核。[EN] Live visual inference unavailable (${params.reason}); marked Not Observable for manual review.`,
      vlmNotObservableNote:
        "云端多模态推理服务未返回有效像素分析结果，请重新触发推理或由巡检员直接人工核验原图。",
      reviewCue: "close_up_recapture",
      escalationRequired: false,
      slope3dPos: { xPct: 50, yPct: zoneInfo.yPct, zElevationM: elev, zoneLabel: zoneInfo.label },
    },
  ];

  return {
    modelVersion: `${RECON_MODEL_VERSION} (unavailable-not-observable)`,
    qualityFlag: "warn_occlusion",
    blurScore: 0,
    exposureStatus: "ok",
    vlmSummary:
      "本次实时视觉推理未成功完成，系统严禁伪造缺陷检测结果，已将整帧保守标注为 Not Observable，请重试推理或人工直接核验。",
    vlmLimitations:
      `推理异常原因：${params.reason}。依据 Recon AI MVP v1.5 合规边界，缺失像素级推理结果时必须显式标注 Not Observable。`,
    findings,
    usedLiveVlm: false,
  };
}

/**
 * Executes Recon AI MVP v1.5 Two-Stage Visual Analysis:
 * Stage 1 (Detector) + Stage 2 (Evidence-Linked Constrained VLM) via built-in multimodal LLM.
 */
export async function runTwoStageVisualAnalysis(params: {
  imageUrl: string;
  storageKey?: string | null;
  fileName: string;
  slopeNo: string;
  slopeZone: string;
  altitudeM?: number | null;
}): Promise<TwoStageAnalysisOutput> {
  const zoneInfo = ZONE_LABELS[params.slopeZone] ?? ZONE_LABELS.berm_channel;
  const elev = Number((params.altitudeM ?? 20).toFixed(1));

  try {
    const fetchableUrl = await resolveFetchableImageUrl(params.imageUrl, params.storageKey);

    // === STAGE 1: Call Python CV Detection Microservice (YOLO11 weights or OpenCV Multi-Spectral Engine) ===
    const stage1 = await runStage1Detect({
      imageUrl: fetchableUrl,
      confThreshold: 0.36,
      maxDetections: 6,
      fastFrame: false,
    });

    const stage1ContextBlock = stage1
      ? `\nSTAGE-1 PYTHON CV DETECTOR OUTPUT (${stage1.engine}, ${stage1.inference_ms}ms, ${stage1.image_width}x${stage1.image_height}px):\n` +
        `- Measured Laplacian Sharpness Score: ${stage1.blur_score}/100 | Exposure: ${stage1.exposure_status} | Quality Flag: ${stage1.quality_flag}\n` +
        `- Candidate Bounding Boxes (normalized 0..1000):\n` +
        (stage1.detections.length > 0
          ? stage1.detections
              .map(
                (d, idx) =>
                  `  #${idx + 1}: category=${d.category}, conf=${d.confidence}, bbox={x:${d.bbox.x},y:${d.bbox.y},w:${d.bbox.w},h:${d.bbox.h}}, signal="${d.pixel_signal}"`
              )
              .join("\n")
          : "  (No high-confidence pixel candidates detected by Stage-1; visually inspect photo carefully.)") +
        `\nAs Stage-2 VLM Verifier: validate or refine Stage-1 bounding boxes, reject false positives, add any visibly missed defects among the 5 classes, and write evidence-linked bilingual descriptions.`
      : `\n(Stage-1 Python CV microservice offline; perform direct visual localization + Stage-2 evidence-linked verification.)`;

    const systemPrompt = `You are Recon AI MVP v1.5 Two-Stage Drainage Visual Inspection Engine for Hong Kong man-made slopes (aligned with CEDD Geoguide 5 good practice).
STRICT COMPLIANCE BOUNDARY:
1. You may ONLY classify externally visible observations into these 5 MVP drainage categories plus 'not_observable':
   - siltation (渠道淤积)
   - vegetation_intrusion (植被入侵)
   - debris_accumulation (杂物堆积)
   - channel_cracking (渠道裂缝)
   - weephole_blockage (排水孔口外部可见堵塞)
   - not_observable (因遮蔽/视角/暗管/模糊而不可观测)
2. NEVER diagnose internal pipe blockage, hydraulic flow capacity, structural displacement, tree root health, Geoguide 5 overall maintenance condition category, or slope stability.
3. Every finding MUST include normalized bounding box coordinates bbox {x, y, w, h} in range [0, 1000], a grounded bilingual vlmEvidenceDesc (Simplified Chinese followed by concise English in brackets "[EN] ...") describing ONLY what is visibly seen in the photo, and a vlmNotObservableNote explicitly stating what cannot be confirmed from this image.
4. Return 1 to 3 high-precision findings per image. If visibility is occluded or remote, include a 'not_observable' finding.
5. Set escalationRequired=true ONLY when visible severe cracking, structural breakage, or major blockage warrants human escalation review under Geoguide 5 Section 3.1.5 (still explicitly framed as a visual flag for human review, NOT an engineering diagnosis).`;

    const userPrompt = `Inspect this drone/field slope drainage photograph from Hong Kong Slope ${params.slopeNo}, Zone: ${zoneInfo.label}, File: ${params.fileName}.
Perform Stage-2 verification and constrained evidence-linked description in Simplified Chinese.${stage1ContextBlock}
Output strictly matching the JSON schema.`;

    const res = await invokeLLM({
      model: "gemini-3.8-flash",
      max_tokens: 4096,
      reasoning: { effort: "low" },
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt },
            { type: "image_url", image_url: { url: fetchableUrl, detail: "high" } },
          ],
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: ANALYSIS_JSON_SCHEMA,
      },
    });

    const raw = res.choices?.[0]?.message?.content;
    const text = typeof raw === "string" ? raw : "";
    if (!text.trim()) {
      throw new Error("Empty VLM response");
    }

    const parsed = JSON.parse(text) as {
      qualityFlag: "pass" | "warn_blur" | "warn_exposure" | "warn_occlusion";
      blurScore: number;
      exposureStatus: "ok" | "underexposed" | "overexposed";
      vlmSummary: string;
      vlmLimitations: string;
      findings: Array<{
        aiCategory: DefectCategoryKey;
        confidence: number;
        bbox: { x: number; y: number; w: number; h: number };
        drainageElement: "u_channel" | "stepped_channel" | "catchpit" | "weephole" | "berm_drain";
        vlmEvidenceDesc: string;
        vlmNotObservableNote: string;
        reviewCue:
          | "routine_cleanup"
          | "close_up_recapture"
          | "field_probing_needed"
          | "section_315_escalate"
          | "monitor_next_visit";
        escalationRequired: boolean;
      }>;
    };

    const VALID_CATS = new Set<DefectCategoryKey>([
      "siltation",
      "vegetation_intrusion",
      "debris_accumulation",
      "channel_cracking",
      "weephole_blockage",
      "not_observable",
    ]);
    const VALID_ELEMENTS = new Set([
      "u_channel",
      "stepped_channel",
      "catchpit",
      "weephole",
      "berm_drain",
    ]);
    const VALID_CUES = new Set([
      "routine_cleanup",
      "close_up_recapture",
      "field_probing_needed",
      "section_315_escalate",
      "monitor_next_visit",
    ]);

    const clampedFindings: AnalyzedFindingItem[] = (Array.isArray(parsed.findings) ? parsed.findings : [])
      .slice(0, 3)
      .filter(f => f && VALID_CATS.has(f.aiCategory))
      .map((f, i) => {
        const rawX = Number.isFinite(f.bbox?.x) ? f.bbox.x : 0;
        const rawY = Number.isFinite(f.bbox?.y) ? f.bbox.y : 0;
        const rawW = Number.isFinite(f.bbox?.w) ? f.bbox.w : 100;
        const rawH = Number.isFinite(f.bbox?.h) ? f.bbox.h : 100;
        const x = Math.max(0, Math.min(990, Math.round(rawX)));
        const y = Math.max(0, Math.min(990, Math.round(rawY)));
        const w = Math.max(10, Math.min(1000 - x, Math.round(rawW)));
        const h = Math.max(10, Math.min(1000 - y, Math.round(rawH)));
        const conf = Number.isFinite(f.confidence)
          ? Math.max(0, Math.min(1, f.confidence))
          : 0.5;
      return {
        aiCategory: f.aiCategory,
        confidence: Number(conf.toFixed(2)),
        bbox: { x, y, w, h },
        drainageElement: VALID_ELEMENTS.has(f.drainageElement) ? f.drainageElement : "u_channel",
        vlmEvidenceDesc: f.vlmEvidenceDesc,
        vlmNotObservableNote: f.vlmNotObservableNote,
        reviewCue: VALID_CUES.has(f.reviewCue) ? f.reviewCue : "monitor_next_visit",
        escalationRequired: Boolean(f.escalationRequired),
        slope3dPos: {
          xPct: Math.max(15, Math.min(85, Math.round((x + w / 2) / 10))),
          yPct: Math.max(12, Math.min(90, zoneInfo.yPct + (i % 2 === 0 ? -3 : 4))),
          zElevationM: elev,
          zoneLabel: zoneInfo.label,
        },
      };
    });

    if (clampedFindings.length === 0) {
      clampedFindings.push({
        aiCategory: "not_observable",
        confidence: 0.85,
        bbox: { x: 150, y: 150, w: 700, h: 700 },
        drainageElement: "u_channel",
        vlmEvidenceDesc: "未在本帧影像中识别到明确的高置信度五类排水缺陷，或关键排水细节超出当前视角可见范围。",
        vlmNotObservableNote: "无检测结果不等同于排水系统内部畅通或边坡安全，仍须结合完整覆盖航片与人工复核确认。",
        reviewCue: "monitor_next_visit",
        escalationRequired: false,
        slope3dPos: { xPct: 50, yPct: zoneInfo.yPct, zElevationM: elev, zoneLabel: zoneInfo.label },
      });
    }

    const resolvedBlurScore =
      stage1 && Number.isFinite(stage1.blur_score)
        ? stage1.blur_score
        : Number.isFinite(parsed.blurScore)
          ? Number(Math.max(0, Math.min(100, parsed.blurScore)).toFixed(1))
          : 0;

    const resolvedExposure =
      stage1?.exposure_status ??
      (["ok", "underexposed", "overexposed"].includes(parsed.exposureStatus)
        ? parsed.exposureStatus
        : "ok");

    const resolvedQualityFlag =
      parsed.qualityFlag === "warn_occlusion"
        ? "warn_occlusion"
        : stage1?.quality_flag ??
          (["pass", "warn_blur", "warn_exposure", "warn_occlusion"].includes(parsed.qualityFlag)
            ? parsed.qualityFlag
            : "pass");

    const activeModelVersion = stage1
      ? `stage1:${stage1.engine} (${stage1.inference_ms}ms) + stage2:gemini-3.8-flash-vlm`
      : "stage1:offline-fallback + stage2:gemini-3.8-flash-vlm";

    return {
      modelVersion: activeModelVersion,
      qualityFlag: resolvedQualityFlag,
      blurScore: resolvedBlurScore,
      exposureStatus: resolvedExposure,
      vlmSummary: parsed.vlmSummary,
      vlmLimitations: parsed.vlmLimitations,
      findings: clampedFindings,
      usedLiveVlm: true,
    };
  } catch (error) {
    const reason = (error as Error).message || "unknown_error";
    console.warn("[VisionAnalyzer] Live VLM unavailable:", reason);
    return buildUnavailableFallback({
      fileName: params.fileName,
      slopeZone: params.slopeZone,
      altitudeM: params.altitudeM,
      reason,
    });
  }
}
