import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import type { Finding, Inspection, InspectionImage, Slope } from "../../drizzle/schema";
import { DEFECT_CATEGORIES } from "../../shared/reconai";
import { computeSignoffHash } from "./authRbac";

const ELEMENT_LABELS: Record<string, string> = {
  u_channel: "U 型排水渠",
  stepped_channel: "阶梯急流渠",
  berm_drain: "坡顶/马道截水沟",
  catchpit: "集水井/沉砂井",
  weephole: "挡土墙排水孔口",
};

const execFileAsync = promisify(execFile);

function escTypst(input: string | number | null | undefined): string {
  return String(input ?? "-")
    .replace(/\\/g, "\\\\")
    .replace(/#/g, "\\#")
    .replace(/\$/g, "\\$")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/@/g, "\\@")
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>")
    .replace(/_/g, "\\_")
    .replace(/\*/g, "\\*");
}

export async function generateAppendixBPdfBuffer(params: {
  slope: Slope;
  inspection: Inspection;
  images: InspectionImage[];
  findings: Finding[];
  preparedBy?: string;
  reviewerRole?: string;
  rgeLicenseNo?: string | null;
}): Promise<{ pdfBuffer: Buffer; signoffHash: string; reportCode: string }> {
  const { slope, inspection, images, findings } = params;
  const preparedBy = params.preparedBy || "林国栋 (RGE)";
  const reviewerRole = params.reviewerRole || "注册岩土工程师 (RGE)";
  const timestampIso = new Date().toISOString();
  const reportCode = `RPT-G5B-${inspection.batchCode}-${timestampIso.slice(0, 10).replace(/-/g, "")}`;

  const confirmed = findings.filter(
    f => f.reviewStatus === "confirmed" || f.reviewStatus === "modified"
  );
  const escalated = findings.filter(f => f.escalationRequired);
  const pdpoTotalRedacted = images.reduce((acc, im) => acc + (im.pdpoRedactedCount || 0), 0);

  const signoffHash = computeSignoffHash({
    entityType: "appendix_b_pdf",
    entityId: inspection.id,
    actorName: preparedBy,
    actorRole: reviewerRole,
    licenseNo: params.rgeLicenseNo ?? "RGE-HK-2041",
    decisionSummary: `slope=${slope.slopeNo};batch=${inspection.batchCode};confirmed=${confirmed.length};escalated=${escalated.length};images=${images.length}`,
    timestampIso,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reconai-pdf-"));
  const typFile = path.join(tmpDir, "appendix_b.typ");
  const pdfFile = path.join(tmpDir, "appendix_b.pdf");

  // Copy official Recon AI dark logo into temp build folder if present
  const logoCandidates = [
    path.resolve(process.cwd(), "client", "public", "brand", "reconai-horizontal-dark.png"),
    path.resolve(process.cwd(), "dist", "public", "brand", "reconai-horizontal-dark.png"),
  ];
  const brandLogoSrc = logoCandidates.find(p => fs.existsSync(p));
  let hasLogo = false;
  if (brandLogoSrc) {
    fs.copyFileSync(brandLogoSrc, path.join(tmpDir, "logo.png"));
    hasLogo = true;
  }

  const findingRows = findings
    .map(f => {
      const cat =
        f.reviewedCategory && f.reviewedCategory !== "false_positive"
          ? DEFECT_CATEGORIES[f.reviewedCategory]?.zh || f.reviewedCategory
          : f.reviewedCategory === "false_positive"
            ? "误报剔除"
            : DEFECT_CATEGORIES[f.aiCategory]?.zh || f.aiCategory;
      const elem = ELEMENT_LABELS[f.drainageElement] || f.drainageElement;
      const statusText =
        f.reviewStatus === "confirmed"
          ? "已确认"
          : f.reviewStatus === "modified"
            ? "已修正"
            : f.reviewStatus === "rejected_fp"
              ? "已驳回"
              : f.reviewStatus === "not_observable"
                ? "不可观测"
                : "待复核";
      const escFlag = f.escalationRequired ? "须升级 (Sec 3.1.5)" : "常规维护";
      return `[${escTypst(f.findingCode)}], [${escTypst(elem)}], [${escTypst(cat)}], [${Math.round(
        f.confidence * 100
      )}%], [${escTypst(statusText)}], [${escTypst(escFlag)}], [${escTypst(
        f.vlmEvidenceDesc.slice(0, 110)
      )}],`;
    })
    .join("\n      ");

  const typstSource = `
#set page(
  paper: "a4",
  margin: (top: 16mm, bottom: 16mm, left: 14mm, right: 14mm),
  footer: context [
    #set text(size: 7.5pt, fill: rgb("#475569"))
    #line(length: 100%, stroke: 0.4pt + rgb("#CBD5E1"))
    #v(2pt)
    #grid(
      columns: (1fr, auto),
      [Recon AI · Geoguide 5 Appendix B Inspection Record · SHA-256: ${signoffHash.slice(0, 20)}...],
      [Page #counter(page).display("1 / 1", both: true)]
    )
  ]
)
#set text(font: ("Noto Sans CJK SC", "Noto Sans CJK TC", "DejaVu Sans"), size: 9pt, fill: rgb("#0F172A"))

#rect(width: 100%, fill: rgb("#081224"), radius: 6pt, inset: 12pt)[
  #grid(
    columns: (auto, 1fr, auto),
    column-gutter: 12pt,
    align: horizon,
    ${hasLogo ? '[#image("logo.png", height: 22pt)]' : '[#text(fill: white, weight: "bold", size: 13pt)[Recon AI]]'},
    [
      #text(fill: rgb("#38BDF8"), size: 8pt, weight: "bold")[HONG KONG CEDD / GEO GEOGUIDE 5 (4TH ED.) APPENDIX B DRAFT]
      #linebreak()
      #text(fill: white, size: 13pt, weight: "bold")[香港人造斜坡排水设施日常维护巡检记录表]
    ],
    [
      #rect(fill: rgb("#0382F9"), radius: 4pt, inset: (x: 8pt, y: 4pt))[
        #text(fill: white, size: 8pt, weight: "bold")[${escTypst(reportCode)}]
      ]
    ]
  )
]

#v(8pt)

#rect(width: 100%, fill: rgb("#FFF7ED"), stroke: 0.7pt + rgb("#F59E0B"), radius: 4pt, inset: 8pt)[
  #text(size: 8pt, fill: rgb("#92400E"), weight: "bold")[【法定合规声明 / Statutory Compliance Boundary】]
  #text(size: 7.8pt, fill: rgb("#78350F"))[
    本 PDF 报告由 Recon AI 基于无人机航拍影像及两阶段视觉算法（YOLOE-11s + 多模态语义复核）自动汇编，严格对标香港土力工程处《斜坡维修指南》(Geoguide 5 第4版) 附录 B 字段结构。本文件仅作为日常维护视觉巡检草案及影像举证附件，不构成结构稳定性定级，亦不替代合资格人员或香港注册岩土工程师 (RGE) 之现场核验与法定签核。
  ]
]

#v(8pt)

== 1. 斜坡台账与本次外业概况 (Slope & Mission Profile)

#table(
  columns: (22%, 28%, 22%, 28%),
  stroke: 0.5pt + rgb("#CBD5E1"),
  fill: (x, y) => if x == 0 or x == 2 { rgb("#F4F8FC") } else { white },
  inset: 6pt,
  [*斜坡编号 (Slope No.)*], [${escTypst(slope.slopeNo)}], [*所属分区 (District)*], [${escTypst(slope.district)}],
  [*斜坡名称与地点*], [${escTypst(slope.name)}], [*后果类别 (Consequence)*], [Category ${escTypst(slope.consequenceCategory)} (Geoguide 5 Table 3.2)],
  [*巡检批次号 (Batch)*], [${escTypst(inspection.batchCode)}], [*巡检日期与天气*], [${escTypst(inspection.inspectionDate)} · ${escTypst(inspection.weatherCondition)}],
  [*执飞设备与载荷*], [${escTypst(inspection.droneUsed)}], [*外业飞手 (Pilot)*], [${escTypst(inspection.pilotName)}],
  [*影像总数 / 确认隐患*], [${images.length} 张 · 确认 ${confirmed.length} 项 / 升级 ${escalated.length} 项], [*PDPO 隐私合规核验*], [已自动扫描 ${images.length} 张（自动脱敏 ${pdpoTotalRedacted} 处人脸/车牌）],
)

#v(10pt)

== 2. 排水设施可视化缺陷与复核明细 (Appendix B Visual Inspection Findings)

#table(
  columns: (12%, 11%, 13%, 7%, 9%, 13%, 35%),
  stroke: 0.5pt + rgb("#CBD5E1"),
  fill: (x, y) => if y == 0 { rgb("#081224") } else if calc.rem(y, 2) == 0 { rgb("#F8FAFC") } else { white },
  inset: 5pt,
  table.header(
    text(fill: white, weight: "bold", size: 7.8pt)[编号],
    text(fill: white, weight: "bold", size: 7.8pt)[排水构件],
    text(fill: white, weight: "bold", size: 7.8pt)[隐患类别],
    text(fill: white, weight: "bold", size: 7.8pt)[置信],
    text(fill: white, weight: "bold", size: 7.8pt)[复核状态],
    text(fill: white, weight: "bold", size: 7.8pt)[升级标志],
    text(fill: white, weight: "bold", size: 7.8pt)[可见视觉证据摘要],
  ),
  ${findingRows || '[—], [—], [本次巡检未发现异常], [—], [已确认], [常规], [所有可见排水构件畅通],'}
)

#v(10pt)

== 3. RGE 电子签核与不可篡改密码学指纹 (Cryptographic Sign-off Audit)

#rect(width: 100%, fill: rgb("#F4F8FC"), stroke: 0.7pt + rgb("#0382F9"), radius: 5pt, inset: 10pt)[
  #grid(
    columns: (1fr, 1fr),
    row-gutter: 6pt,
    column-gutter: 14pt,
    [*编审与签核人 (Prepared / Reviewed By):* ${escTypst(preparedBy)}],
    [*工程角色与牌照 (Role / License):* ${escTypst(reviewerRole)} (${escTypst(params.rgeLicenseNo || "RGE-HK-2041")})],
    [*签核时间戳 (UTC ISO-8601):* ${escTypst(timestampIso)}],
    [*归档状态:* Tamper-Evident SHA-256 Sealed],
  )
  #v(5pt)
  #text(size: 7.5pt, fill: rgb("#0284C7"), weight: "bold")[SHA-256 Digest: ]
  #text(size: 7.5pt, font: "DejaVu Sans Mono", fill: rgb("#081224"))[${signoffHash}]
]
`;

  try {
    fs.writeFileSync(typFile, typstSource, "utf-8");
    await execFileAsync("typst", ["compile", typFile, pdfFile], { timeout: 20000 });
    const pdfBuffer = fs.readFileSync(pdfFile);
    return { pdfBuffer, signoffHash, reportCode };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
