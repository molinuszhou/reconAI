import JSZip from "jszip";
import * as db from "../db";
import { storageGetSignedUrl } from "../storage";
import type { DefectCategoryKey } from "../../shared/reconai";

export const TRAINABLE_CLASSES: Array<{
  id: number;
  key: Exclude<DefectCategoryKey, "not_observable">;
  zh: string;
  en: string;
}> = [
  { id: 0, key: "siltation", zh: "渠道淤积", en: "Siltation" },
  { id: 1, key: "vegetation_intrusion", zh: "植被入侵", en: "Vegetation Intrusion" },
  { id: 2, key: "debris_accumulation", zh: "杂物堆积", en: "Debris Accumulation" },
  { id: 3, key: "channel_cracking", zh: "渠道裂缝", en: "Channel Cracking" },
  { id: 4, key: "weephole_blockage", zh: "排水孔口堵塞", en: "Weephole Blockage" },
];

const CLASS_ID_MAP = new Map<string, number>(TRAINABLE_CLASSES.map(c => [c.key, c.id]));

export type ExportScope = "human_verified_only" | "include_pending_ai";

export interface TrainingCorpusStats {
  totalImages: number;
  annotatedImagesHuman: number;
  annotatedImagesAll: number;
  totalFindings: number;
  humanVerifiedBoxes: number;
  pendingAiBoxes: number;
  hardNegativeCount: number;
  notObservableExcluded: number;
  classDistributionHuman: Record<string, number>;
  classDistributionAll: Record<string, number>;
  readinessLevel: "ready_pilot_finetune" | "collecting_samples";
}

function resolveEffectiveCategory(f: {
  aiCategory: string;
  reviewedCategory: string | null;
  reviewStatus: string;
}): string | null {
  if (f.reviewStatus === "rejected_fp" || f.reviewedCategory === "false_positive") {
    return "false_positive";
  }
  if (f.reviewStatus === "not_observable") {
    return null;
  }
  const cat = f.reviewedCategory || f.aiCategory;
  if (cat === "not_observable") return null;
  return CLASS_ID_MAP.has(cat) ? cat : null;
}

export async function getTrainingCorpusStats(): Promise<TrainingCorpusStats> {
  const [allFindings, allInspections] = await Promise.all([
    db.listFindings(),
    db.listInspections(),
  ]);

  const imageListNested = await Promise.all(
    allInspections.map(insp => db.listImagesByInspection(insp.id))
  );
  const allImages = imageListNested.flat();

  const classDistributionHuman: Record<string, number> = {};
  const classDistributionAll: Record<string, number> = {};
  for (const c of TRAINABLE_CLASSES) {
    classDistributionHuman[c.key] = 0;
    classDistributionAll[c.key] = 0;
  }

  let humanVerifiedBoxes = 0;
  let pendingAiBoxes = 0;
  let hardNegativeCount = 0;
  let notObservableExcluded = 0;

  const humanImageIds = new Set<number>();
  const allImageIds = new Set<number>();

  for (const f of allFindings) {
    const eff = resolveEffectiveCategory(f);
    if (eff === "false_positive") {
      hardNegativeCount += 1;
      continue;
    }
    if (!eff) {
      notObservableExcluded += 1;
      continue;
    }

    const isHuman = f.reviewStatus === "confirmed" || f.reviewStatus === "modified";
    classDistributionAll[eff] = (classDistributionAll[eff] ?? 0) + 1;
    allImageIds.add(f.imageId);

    if (isHuman) {
      humanVerifiedBoxes += 1;
      classDistributionHuman[eff] = (classDistributionHuman[eff] ?? 0) + 1;
      humanImageIds.add(f.imageId);
    } else {
      pendingAiBoxes += 1;
    }
  }

  return {
    totalImages: allImages.length,
    annotatedImagesHuman: humanImageIds.size,
    annotatedImagesAll: allImageIds.size,
    totalFindings: allFindings.length,
    humanVerifiedBoxes,
    pendingAiBoxes,
    hardNegativeCount,
    notObservableExcluded,
    classDistributionHuman,
    classDistributionAll,
    readinessLevel: humanVerifiedBoxes >= 10 ? "ready_pilot_finetune" : "collecting_samples",
  };
}

interface ExportImageRecord {
  imageId: number;
  slopeNo: string;
  batchCode: string;
  fileName: string;
  safeStem: string;
  imageUrl: string;
  storageKey: string | null;
  width: number;
  height: number;
  boxes: Array<{
    findingId: number;
    findingCode: string;
    classId: number;
    classKey: string;
    reviewStatus: string;
    reviewerName: string | null;
    confidence: number;
    bbox: { x: number; y: number; w: number; h: number }; // [0..1000]
  }>;
  isHardNegativeOnly: boolean;
}

async function collectExportRecords(
  scope: ExportScope,
  includeHardNegatives: boolean
): Promise<ExportImageRecord[]> {
  const [allFindings, allInspections, allSlopes] = await Promise.all([
    db.listFindings(),
    db.listInspections(),
    db.listSlopes(),
  ]);

  const slopeMap = new Map(allSlopes.map(s => [s.id, s]));
  const inspMap = new Map(allInspections.map(i => [i.id, i]));
  const imagesNested = await Promise.all(
    allInspections.map(insp => db.listImagesByInspection(insp.id))
  );
  const allImages = imagesNested.flat();

  const findingsByImg = new Map<number, typeof allFindings>();
  for (const f of allFindings) {
    const arr = findingsByImg.get(f.imageId) ?? [];
    arr.push(f);
    findingsByImg.set(f.imageId, arr);
  }

  const records: ExportImageRecord[] = [];
  for (const img of allImages) {
    const imgFindings = findingsByImg.get(img.id) ?? [];
    const slope = slopeMap.get(img.slopeId);
    const insp = inspMap.get(img.inspectionId);

    const validBoxes: ExportImageRecord["boxes"] = [];
    let hasHardNeg = false;

    for (const f of imgFindings) {
      const isHuman = f.reviewStatus === "confirmed" || f.reviewStatus === "modified";
      const eff = resolveEffectiveCategory(f);
      if (eff === "false_positive") {
        hasHardNeg = true;
        continue;
      }
      if (!eff) continue;
      if (scope === "human_verified_only" && !isHuman) continue;

      const classId = CLASS_ID_MAP.get(eff);
      if (classId === undefined) continue;

      const b = f.bboxJson ?? { x: 100, y: 100, w: 300, h: 300 };
      validBoxes.push({
        findingId: f.id,
        findingCode: f.findingCode,
        classId,
        classKey: eff,
        reviewStatus: f.reviewStatus,
        reviewerName: f.reviewerName ?? null,
        confidence: f.confidence,
        bbox: {
          x: Math.max(0, Math.min(999, Number(b.x) || 0)),
          y: Math.max(0, Math.min(999, Number(b.y) || 0)),
          w: Math.max(4, Math.min(1000, Number(b.w) || 100)),
          h: Math.max(4, Math.min(1000, Number(b.h) || 100)),
        },
      });
    }

    if (validBoxes.length === 0 && !(includeHardNegatives && hasHardNeg)) {
      continue;
    }

    const baseName = img.fileName.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "_");
    records.push({
      imageId: img.id,
      slopeNo: slope?.slopeNo ?? `SLOPE_${img.slopeId}`,
      batchCode: insp?.batchCode ?? `INSP_${img.inspectionId}`,
      fileName: img.fileName,
      safeStem: `img_${img.id}_${baseName}`.slice(0, 64),
      imageUrl: img.imageUrl,
      storageKey: img.storageKey ?? null,
      width: 1920,
      height: 1080,
      boxes: validBoxes,
      isHardNegativeOnly: validBoxes.length === 0 && hasHardNeg,
    });
  }

  return records;
}

async function fetchImageBytesSafe(rec: ExportImageRecord): Promise<Buffer | null> {
  try {
    let url = rec.imageUrl;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      const key =
        rec.storageKey ||
        (/^\/(?:storage|manus-storage)\//.test(url)
          ? url.replace(/^\/(?:storage|manus-storage)\//, "")
          : null);
      if (!key) return null;
      url = await storageGetSignedUrl(key, 300);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) return null;
      const ab = await resp.arrayBuffer();
      return Buffer.from(ab);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/**
 * Generate MS COCO 1.0 JSON Annotation Dataset from Recon AI reviewed findings.
 */
export async function buildCocoDatasetJson(params: {
  scope: ExportScope;
  includeHardNegatives: boolean;
}) {
  const records = await collectExportRecords(params.scope, params.includeHardNegatives);
  const images: Array<Record<string, unknown>> = [];
  const annotations: Array<Record<string, unknown>> = [];

  let annId = 1;
  for (const rec of records) {
    images.push({
      id: rec.imageId,
      file_name: `${rec.safeStem}.jpg`,
      original_file_name: rec.fileName,
      width: rec.width,
      height: rec.height,
      slope_no: rec.slopeNo,
      batch_code: rec.batchCode,
      source_url: rec.imageUrl,
      hard_negative_only: rec.isHardNegativeOnly,
    });

    for (const box of rec.boxes) {
      const px = Number(((box.bbox.x / 1000) * rec.width).toFixed(2));
      const py = Number(((box.bbox.y / 1000) * rec.height).toFixed(2));
      const pw = Number(((box.bbox.w / 1000) * rec.width).toFixed(2));
      const ph = Number(((box.bbox.h / 1000) * rec.height).toFixed(2));
      annotations.push({
        id: annId++,
        image_id: rec.imageId,
        category_id: box.classId + 1, // COCO convention: 1-indexed
        bbox: [px, py, pw, ph],
        area: Number((pw * ph).toFixed(2)),
        iscrowd: 0,
        reconai_meta: {
          finding_code: box.findingCode,
          review_status: box.reviewStatus,
          reviewer_name: box.reviewerName,
          ai_confidence: box.confidence,
        },
      });
    }
  }

  return {
    info: {
      description: "Recon AI — Hong Kong Slope Drainage Visual Inspection Training Dataset (COCO 1.0)",
      version: "1.5",
      year: new Date().getFullYear(),
      contributor: "Recon AI Human-in-the-Loop Review Workbench (Geoguide 5 Aligned)",
      date_created: new Date().toISOString(),
      export_scope: params.scope,
      include_hard_negatives: params.includeHardNegatives,
    },
    licenses: [
      {
        id: 1,
        name: "Internal Engineering Pilot / Proprietary Review Dataset",
        url: "",
      },
    ],
    categories: TRAINABLE_CLASSES.map(c => ({
      id: c.id + 1,
      name: c.key,
      supercategory: "slope_drainage_defect",
      zh_label: c.zh,
    })),
    images,
    annotations,
  };
}

/**
 * Generate a complete Ultralytics YOLO11 / YOLOv8 `.zip` training package:
 * - data.yaml
 * - images/train/*.jpg + images/val/*.jpg
 * - labels/train/*.txt + labels/val/*.txt (including empty .txt hard-negatives if enabled)
 * - train_yolo11.py
 * - export_summary.json
 */
export async function buildYolo11ZipBuffer(params: {
  scope: ExportScope;
  includeHardNegatives: boolean;
  valSplitRatio?: number;
  bundleImages?: boolean;
}): Promise<{ buffer: Buffer; summary: Record<string, unknown> }> {
  const valRatio = Math.max(0.1, Math.min(0.4, params.valSplitRatio ?? 0.2));
  const records = await collectExportRecords(params.scope, params.includeHardNegatives);

  const zip = new JSZip();

  // Deterministic train/val split (at least 1 val sample when >= 2 records)
  const valCount = records.length >= 2 ? Math.max(1, Math.round(records.length * valRatio)) : 0;
  const trainCount = records.length - valCount;

  const classCounts: Record<string, number> = {};
  for (const c of TRAINABLE_CLASSES) classCounts[c.key] = 0;

  let bundledImageCount = 0;
  const manifest: Array<Record<string, unknown>> = [];

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const split = i < trainCount ? "train" : "val";

    // Build YOLO format lines: `class_id cx cy w h` normalized in [0..1]
    const labelLines = rec.boxes.map(box => {
      classCounts[box.classKey] = (classCounts[box.classKey] ?? 0) + 1;
      const wNorm = Math.max(0.004, Math.min(1, box.bbox.w / 1000));
      const hNorm = Math.max(0.004, Math.min(1, box.bbox.h / 1000));
      const cx = Math.max(0, Math.min(1, box.bbox.x / 1000 + wNorm / 2));
      const cy = Math.max(0, Math.min(1, box.bbox.y / 1000 + hNorm / 2));
      return `${box.classId} ${cx.toFixed(6)} ${cy.toFixed(6)} ${wNorm.toFixed(6)} ${hNorm.toFixed(6)}`;
    });

    zip.file(`labels/${split}/${rec.safeStem}.txt`, labelLines.join("\n") + (labelLines.length ? "\n" : ""));

    let imgBundled = false;
    if (params.bundleImages !== false) {
      const bytes = await fetchImageBytesSafe(rec);
      if (bytes && bytes.byteLength > 200) {
        zip.file(`images/${split}/${rec.safeStem}.jpg`, bytes);
        bundledImageCount += 1;
        imgBundled = true;
      }
    }

    manifest.push({
      split,
      stem: rec.safeStem,
      originalFileName: rec.fileName,
      slopeNo: rec.slopeNo,
      batchCode: rec.batchCode,
      boxCount: rec.boxes.length,
      hardNegative: rec.isHardNegativeOnly,
      imageBundled: imgBundled,
      sourceUrl: rec.imageUrl,
    });
  }

  const dataYaml = [
    "# Recon AI — Hong Kong Slope Drainage Defect Detection Dataset (Ultralytics YOLO11 / YOLOv8)",
    `# Exported at: ${new Date().toISOString()}`,
    `# Scope: ${params.scope} | Hard Negatives Included: ${params.includeHardNegatives}`,
    "path: .",
    "train: images/train",
    "val: images/val",
    "",
    `nc: ${TRAINABLE_CLASSES.length}`,
    "names:",
    ...TRAINABLE_CLASSES.map(c => `  ${c.id}: ${c.key}  # ${c.zh}`),
    "",
  ].join("\n");

  zip.file("data.yaml", dataYaml);

  const quickTrainScript = `#!/usr/bin/env python3
"""Quick-start Ultralytics YOLO11 fine-tuning script for this exported Recon AI dataset."""
from ultralytics import YOLO

if __name__ == "__main__":
    model = YOLO("yolo11s.pt")
    model.train(
        data="data.yaml",
        epochs=80,
        imgsz=1024,
        batch=16,
        project="runs/detect",
        name="reconai_drainage_yolo11",
        exist_ok=True,
    )
`;
  zip.file("train_yolo11.py", quickTrainScript);

  const summary = {
    schema: "reconai.yolo11.export.v1.5",
    exportedAt: new Date().toISOString(),
    scope: params.scope,
    includeHardNegatives: params.includeHardNegatives,
    totalImages: records.length,
    trainImages: trainCount,
    valImages: valCount,
    bundledImageFiles: bundledImageCount,
    totalBoxes: Object.values(classCounts).reduce((a, b) => a + b, 0),
    classCounts,
    classes: TRAINABLE_CLASSES,
    nextStep:
      "解压后运行 `python3 train_yolo11.py`，将产出的 best.pt 放入 cv-detector-service/weights/recon_drainage_yolo11.pt 并调用 POST /reload-weights 即可上线自研神经网络推理。",
  };

  zip.file("export_summary.json", JSON.stringify({ ...summary, manifest }, null, 2));

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return { buffer, summary };
}
