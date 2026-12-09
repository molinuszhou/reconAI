import type { DefectCategoryKey } from "../../shared/reconai";

export const CV_DETECTOR_URL = (
  process.env.CV_DETECTOR_URL || "http://127.0.0.1:8100"
).replace(/\/+$/, "");

export interface Stage1Health {
  online: boolean;
  url: string;
  engine: string;
  modelName: string;
  weightsLoaded: boolean;
  weightsPath: string;
  classes: string[];
  totalInferences: number;
  lastInferenceMs: number;
  error?: string;
}

export interface Stage1Candidate {
  category: Exclude<DefectCategoryKey, "not_observable">;
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
  drainage_element: "u_channel" | "stepped_channel" | "catchpit" | "weephole" | "berm_drain";
  pixel_signal: string;
}

export interface Stage1DetectResult {
  engine: string;
  model_name: string;
  inference_ms: number;
  image_width: number;
  image_height: number;
  quality_flag: "pass" | "warn_blur" | "warn_exposure" | "warn_occlusion";
  blur_score: number;
  exposure_status: "ok" | "underexposed" | "overexposed";
  detections: Stage1Candidate[];
}

export async function getStage1Health(): Promise<Stage1Health> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(`${CV_DETECTOR_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as {
      engine?: string;
      model_name?: string;
      weights_loaded?: boolean;
      weights_path?: string;
      classes?: string[];
      total_inferences?: number;
      last_inference_ms?: number;
    };
    return {
      online: true,
      url: CV_DETECTOR_URL,
      engine: data.engine ?? "opencv_multispectral_v1",
      modelName: data.model_name ?? "ReconCV Stage-1",
      weightsLoaded: Boolean(data.weights_loaded),
      weightsPath: data.weights_path ?? "weights/recon_drainage_yolo11.pt",
      classes: data.classes ?? [],
      totalInferences: data.total_inferences ?? 0,
      lastInferenceMs: data.last_inference_ms ?? 0,
    };
  } catch (err) {
    return {
      online: false,
      url: CV_DETECTOR_URL,
      engine: "offline_vlm_fallback",
      modelName: "Stage-1 Python 微服务未启动（已自动回退至纯 VLM 推理）",
      weightsLoaded: false,
      weightsPath: "weights/recon_drainage_yolo11.pt",
      classes: [],
      totalInferences: 0,
      lastInferenceMs: 0,
      error: err instanceof Error ? err.message : "connection refused",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runStage1Detect(params: {
  imageUrl?: string;
  imageBase64?: string;
  confThreshold?: number;
  maxDetections?: number;
  fastFrame?: boolean;
  engineOverride?: string;
}): Promise<Stage1DetectResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.fastFrame ? 4000 : 12000);
  try {
    const endpoint = params.fastFrame ? "/detect/frame" : "/detect";
    const resp = await fetch(`${CV_DETECTOR_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        image_url: params.imageUrl,
        image_base64: params.imageBase64,
        conf_threshold: params.confThreshold ?? 0.38,
        max_detections: params.maxDetections ?? 6,
        engine_override: params.engineOverride,
      }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as Stage1DetectResult;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
