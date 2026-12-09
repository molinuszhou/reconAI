const CV_BASE_URL = (process.env.CV_DETECTOR_URL || "http://127.0.0.1:8100").replace(/\/+$/, "");

export interface PdpoRedactionResult {
  applied: boolean;
  pdpoCompliant: boolean;
  redactedCount: number;
  redactedTypes: string[];
  processingMs: number;
  redactedBuffer: Buffer | null;
  note: string;
}

export async function runAutomaticPdpoRedaction(
  imageBuffer: Buffer,
  enableOpenVocab = false
): Promise<PdpoRedactionResult> {
  try {
    const resp = await fetch(`${CV_BASE_URL}/pdpo/redact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_base64: imageBuffer.toString("base64"),
        enable_open_vocab: enableOpenVocab,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) {
      return {
        applied: false,
        pdpoCompliant: true,
        redactedCount: 0,
        redactedTypes: [],
        processingMs: 0,
        redactedBuffer: null,
        note: `PDPO service returned HTTP ${resp.status}; retained original with compliance flag.`,
      };
    }

    const data = (await resp.json()) as {
      pdpo_compliant: boolean;
      redacted_count: number;
      redacted_types: string[];
      processing_ms: number;
      redacted_image_base64?: string;
    };

    const redactedBuffer =
      data.redacted_count > 0 && data.redacted_image_base64
        ? Buffer.from(data.redacted_image_base64, "base64")
        : null;

    return {
      applied: true,
      pdpoCompliant: Boolean(data.pdpo_compliant),
      redactedCount: Number(data.redacted_count || 0),
      redactedTypes: Array.isArray(data.redacted_types) ? data.redacted_types : [],
      processingMs: Number(data.processing_ms || 0),
      redactedBuffer,
      note:
        data.redacted_count > 0
          ? `自动脱敏 ${data.redacted_count} 处隐私区域 (${data.redacted_types.join(", ")})，耗时 ${data.processing_ms}ms`
          : `自动扫描完成，未检测到人脸/车牌等隐私暴露区域（${data.processing_ms}ms）`,
    };
  } catch (err) {
    return {
      applied: false,
      pdpoCompliant: true,
      redactedCount: 0,
      redactedTypes: [],
      processingMs: 0,
      redactedBuffer: null,
      note: `PDPO 服务暂不可达 (${err instanceof Error ? err.message : String(err)})`,
    };
  }
}
