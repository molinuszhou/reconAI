#!/usr/bin/env python3
"""
Generate two branded, print-ready & editable bilingual (Traditional Chinese + English)
PoC Commercial Proposals & Quotations (.docx) for Recon AI (Joyelle Asia Limited, HKSTP Incubatee):
  1. ReconAI_PoC_Proposal_Property_Management_TC_EN.docx
  2. ReconAI_PoC_Proposal_Geotech_Consultancy_TC_EN.docx

Brand palette aligned to official Recon AI identity:
  - Midnight Navy: #081224
  - Elevated Navy: #102342
  - Electric Blue: #0382F9
  - Cool Ice:      #F4F8FC
  - Cool Border:   #D8E4F2
  - Slate Text:    #334155
"""

import os
import docx
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

BRAND_LOGO_DARK = "/home/ubuntu/reconai/client/public/brand/reconai-horizontal-dark.png"
BRAND_LOGO_LIGHT = "/home/ubuntu/reconai/client/public/brand/reconai-horizontal-light.png"
SHOWCASE_DIR = "/home/ubuntu/reconai/client/public/showcase"
OUT_DIR = "/home/ubuntu/reconai/commercial"

HEX_NAVY = "081224"
HEX_NAVY_ALT = "102342"
HEX_BLUE = "0382F9"
HEX_ICE = "F4F8FC"
HEX_BORDER = "D8E4F2"
HEX_SLATE = "334155"
HEX_MUTED = "64748B"
HEX_WHITE = "FFFFFF"
HEX_TINT = "EAF3FF"

RGB_NAVY = RGBColor(0x08, 0x12, 0x24)
RGB_BLUE = RGBColor(0x03, 0x82, 0xF9)
RGB_SLATE = RGBColor(0x33, 0x41, 0x55)
RGB_MUTED = RGBColor(0x64, 0x74, 0x8B)
RGB_WHITE = RGBColor(0xFF, 0xFF, 0xFF)


def set_cell_shading(cell, hex_color):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=110, bottom=110, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, border_color=HEX_BORDER):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="6" w:space="0" w:color="{HEX_NAVY}"/>'
        f'<w:bottom w:val="single" w:sz="8" w:space="0" w:color="{HEX_NAVY}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:insideV w:val="none"/>'
        f'<w:left w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def set_box_borders(table, border_color=HEX_BLUE):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'<w:left w:val="single" w:sz="18" w:space="0" w:color="{border_color}"/>'
        f'<w:right w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def set_run_font(run, size_pt=9.5, bold=False, italic=False, color=RGB_SLATE, font_name="Noto Sans CJK TC"):
    run.font.name = "Calibri"
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), "Calibri")
    rFonts.set(qn("w:hAnsi"), "Calibri")
    rFonts.set(qn("w:eastAsia"), font_name)


def init_doc(doc_ref_code):
    doc = Document()
    for s in doc.sections:
        s.page_width = Cm(21.0)
        s.page_height = Cm(29.7)
        s.top_margin = Cm(1.5)
        s.bottom_margin = Cm(1.5)
        s.left_margin = Cm(1.8)
        s.right_margin = Cm(1.8)
        s.different_first_page_header_footer = True

        # Running header on pages 2+
        hdr = s.header
        hp = hdr.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        r1 = hp.add_run(f"Recon AI  |  Joyelle Asia Limited (HKSTP Incubatee)  |  Ref: {doc_ref_code}")
        set_run_font(r1, size_pt=8, color=RGB_MUTED)

        # Running footer on pages 2+
        ftr = s.footer
        fp = ftr.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r2 = fp.add_run("Confidential Commercial Proposal  •  Joyelle Asia Limited, Hong Kong Science Park  •  www.joyelleasia.com  •  +852 5779 6652")
        set_run_font(r2, size_pt=8, color=RGB_MUTED)

    # Set default Normal style spacing
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(9.5)
    style.paragraph_format.space_before = Pt(0)
    style.paragraph_format.space_after = Pt(4)
    style.paragraph_format.line_spacing = 1.14
    return doc


def add_cover_banner(doc, title_tc, title_en, subtitle_tc, subtitle_en, ref_no, audience_tc, audience_en):
    # Top navy header block with white horizontal logo
    tbl = doc.add_table(rows=2, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Cm(17.2)

    c0 = tbl.cell(0, 0)
    set_cell_shading(c0, HEX_NAVY)
    set_cell_margins(c0, top=180, bottom=140, left=220, right=220)
    p_logo = c0.paragraphs[0]
    p_logo.paragraph_format.space_after = Pt(6)
    run_img = p_logo.add_run()
    run_img.add_picture(BRAND_LOGO_DARK, width=Cm(4.8))

    p_badge = c0.add_paragraph()
    p_badge.paragraph_format.space_after = Pt(6)
    rb = p_badge.add_run("HKSTP INCUBATION PROGRAMME INCUBATEE  |  香港科技園公司孵化計劃培育企業  |  COMMERCIAL POC PROPOSAL & QUOTATION")
    set_run_font(rb, size_pt=8, bold=True, color=RGBColor(0x38, 0xBD, 0xF8))

    p_t1 = c0.add_paragraph()
    p_t1.paragraph_format.space_after = Pt(3)
    rt1 = p_t1.add_run(title_tc)
    set_run_font(rt1, size_pt=15.5, bold=True, color=RGB_WHITE)

    p_t2 = c0.add_paragraph()
    p_t2.paragraph_format.space_after = Pt(8)
    rt2 = p_t2.add_run(title_en)
    set_run_font(rt2, size_pt=12.5, bold=True, color=RGBColor(0xD8, 0xE4, 0xF2))

    p_sub = c0.add_paragraph()
    p_sub.paragraph_format.space_after = Pt(0)
    rs1 = p_sub.add_run(subtitle_tc + "\n" + subtitle_en)
    set_run_font(rs1, size_pt=9, color=RGBColor(0xCB, 0xD5, 0xE1))

    # Metadata bar row 2
    c1 = tbl.cell(1, 0)
    set_cell_shading(c1, HEX_ICE)
    set_cell_margins(c1, top=120, bottom=120, left=240, right=240)
    p_meta = c1.paragraphs[0]
    p_meta.paragraph_format.space_after = Pt(0)
    meta_lines = [
        ("提案編號 / Proposal Ref: ", f"{ref_no}    |    "),
        ("報價有效期 / Validity: ", "60 Calendar Days (60日有效)    |    "),
        ("貨幣 / Currency: ", "Hong Kong Dollars (HKD)\n"),
        ("適用對象 / Prepared For: ", f"{audience_tc} ({audience_en})\n"),
        ("提交機構 / Submitted By: ", "Joyelle Asia Limited (Recon AI) — Hong Kong Science Park  |  Contact: Zhou Miaolin (+852 5779 6652 / molinus@joyelleasia.com)"),
    ]
    for lbl, val in meta_lines:
        rl = p_meta.add_run(lbl)
        set_run_font(rl, size_pt=8.5, bold=True, color=RGB_NAVY)
        rv = p_meta.add_run(val)
        set_run_font(rv, size_pt=8.5, color=RGB_SLATE)

    p_sp = doc.add_paragraph()
    p_sp.paragraph_format.space_after = Pt(4)


def add_section_heading(doc, num, title_tc, title_en):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    # Bottom accent border under heading
    pPr = p._p.get_or_add_pPr()
    pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="10" w:space="3" w:color="{HEX_BLUE}"/></w:pBdr>')
    pPr.append(pBdr)
    r_num = p.add_run(f"{num}  ")
    set_run_font(r_num, size_pt=12, bold=True, color=RGB_BLUE)
    r_tc = p.add_run(title_tc + "  ")
    set_run_font(r_tc, size_pt=11.5, bold=True, color=RGB_NAVY)
    r_en = p.add_run(f"/ {title_en}")
    set_run_font(r_en, size_pt=10, bold=True, color=RGB_MUTED)


def add_bilingual_para(doc, tc_text, en_text, keep_with_next=False):
    p1 = doc.add_paragraph()
    p1.paragraph_format.space_after = Pt(1.5)
    if keep_with_next:
        p1.paragraph_format.keep_with_next = True
    r1 = p1.add_run(tc_text)
    set_run_font(r1, size_pt=9.2, color=RGB_NAVY)

    p2 = doc.add_paragraph()
    p2.paragraph_format.space_after = Pt(4.5)
    if keep_with_next:
        p2.paragraph_format.keep_with_next = True
    r2 = p2.add_run(en_text)
    set_run_font(r2, size_pt=8.4, color=RGB_SLATE)


def add_callout_box(doc, title_tc, title_en, body_tc, body_en, accent=HEX_BLUE):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Cm(17.2)
    set_box_borders(tbl, border_color=accent)
    tbl.rows[0]._tr.get_or_add_trPr().append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
    c = tbl.cell(0, 0)
    set_cell_shading(c, HEX_ICE)
    set_cell_margins(c, top=95, bottom=95, left=160, right=140)
    p0 = c.paragraphs[0]
    p0.paragraph_format.space_after = Pt(2)
    rt = p0.add_run(f"{title_tc}  |  {title_en}")
    set_run_font(rt, size_pt=9.2, bold=True, color=RGB_NAVY)
    p1 = c.add_paragraph()
    p1.paragraph_format.space_after = Pt(1.5)
    r1 = p1.add_run(body_tc)
    set_run_font(r1, size_pt=8.4, color=RGB_NAVY)
    p2 = c.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    r2 = p2.add_run(body_en)
    set_run_font(r2, size_pt=8.1, color=RGB_SLATE)
    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(2)


def add_styled_table(doc, headers, rows, col_widths_cm, highlight_row_idx=None, right_align_cols=None):
    right_align_cols = right_align_cols or set()
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl)

    # Header row
    hdr_row = tbl.rows[0]
    trPr = hdr_row._tr.get_or_add_trPr()
    trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))
    for j, h in enumerate(headers):
        cell = hdr_row.cells[j]
        cell.width = Cm(col_widths_cm[j])
        set_cell_shading(cell, HEX_NAVY)
        set_cell_margins(cell, top=100, bottom=100, left=110, right=110)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_align_cols else WD_ALIGN_PARAGRAPH.LEFT
        r = p.add_run(h)
        set_run_font(r, size_pt=8.5, bold=True, color=RGB_WHITE)

    # Body rows
    for i, row_vals in enumerate(rows):
        row = tbl.rows[i + 1]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        is_hl = (highlight_row_idx is not None and i == highlight_row_idx)
        bg = HEX_TINT if is_hl else (HEX_ICE if i % 2 == 1 else HEX_WHITE)
        for j, val in enumerate(row_vals):
            cell = row.cells[j]
            cell.width = Cm(col_widths_cm[j])
            set_cell_shading(cell, bg)
            set_cell_margins(cell, top=68, bottom=68, left=100, right=100)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_align_cols else WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(val)
            set_run_font(r, size_pt=8.2, bold=(is_hl or j == 0), color=RGB_NAVY if (is_hl or j == 0) else RGB_SLATE)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(2)


def add_screenshot_pair(doc, img1_path, cap1_tc, cap1_en, img2_path, cap2_tc, cap2_en):
    tbl = doc.add_table(rows=2, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    widths = [8.4, 8.4]
    imgs = [img1_path, img2_path]
    caps = [(cap1_tc, cap1_en), (cap2_tc, cap2_en)]
    for j in range(2):
        c_img = tbl.cell(0, j)
        c_img.width = Cm(widths[j])
        set_cell_margins(c_img, top=40, bottom=30, left=50, right=50)
        p = c_img.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(0)
        p.add_run().add_picture(imgs[j], width=Cm(7.6))

        c_cap = tbl.cell(1, j)
        c_cap.width = Cm(widths[j])
        set_cell_shading(c_cap, HEX_ICE)
        set_cell_margins(c_cap, top=40, bottom=45, left=70, right=70)
        pc = c_cap.paragraphs[0]
        pc.paragraph_format.space_after = Pt(0)
        r1 = pc.add_run(caps[j][0] + "\n")
        set_run_font(r1, size_pt=8, bold=True, color=RGB_NAVY)
        r2 = pc.add_run(caps[j][1])
        set_run_font(r2, size_pt=7.5, color=RGB_MUTED)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(2)


def add_signature_block(doc, client_role_tc, client_role_en):
    add_section_heading(doc, "07", "客戶確認及接納簽署", "Client Acceptance & Authorization")
    add_bilingual_para(
        doc,
        "請勾選閣下擬採納之試點方案（選項 A / B / C），並由獲授權代表簽署及蓋章後電郵至 molinus@joyelleasia.com。本公司將於收到簽妥確認書後 3 個工作天內安排開案會議、斜坡登記編號核對及香港民航處空域合規檢查。",
        "Please select your preferred pilot option (Option A / B / C) and return a signed and stamped copy to molinus@joyelleasia.com. Joyelle Asia Limited will schedule the kick-off meeting, CEDD slope registration check, and HK CAD airspace verification within 3 working days of receipt.",
        keep_with_next=True
    )
    tbl = doc.add_table(rows=5, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl)
    col_w = [8.6, 8.6]
    sig_rows = [
        ("客戶機構確認 / Accepted by Client", "服務供應商 / Submitted by Recon AI"),
        (f"機構名稱 / Organisation: ___________________________", "Joyelle Asia Limited (HKSTP Incubatee)"),
        (f"選用方案 / Selected Option:  [  ] A   [  ] B   [  ] C", "授權代表 / Representative: Zhou Miaolin (CEO)"),
        (f"簽署及蓋章 / Signature & Chop ({client_role_tc} / {client_role_en}):", "聯絡電話及電郵 / Contact: +852 5779 6652 | molinus@joyelleasia.com"),
        ("姓名、職銜及日期 / Name, Title & Date: _______________", "簽署及日期 / Signature & Date: _______________________"),
    ]
    for i, (left_t, right_t) in enumerate(sig_rows):
        row = tbl.rows[i]
        row._tr.get_or_add_trPr().append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        for j, txt in enumerate([left_t, right_t]):
            c = row.cells[j]
            c.width = Cm(col_w[j])
            set_cell_shading(c, HEX_NAVY if i == 0 else (HEX_ICE if i % 2 == 0 else HEX_WHITE))
            set_cell_margins(c, top=85 if i > 0 else 75, bottom=85 if i > 0 else 75, left=110, right=110)
            p = c.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            if i < len(sig_rows) - 1:
                p.paragraph_format.keep_with_next = True
            r = p.add_run(txt)
            set_run_font(r, size_pt=8.5, bold=(i == 0), color=RGB_WHITE if i == 0 else RGB_NAVY)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(4)
    add_callout_box(
        doc,
        "一般商業條款及合規聲明",
        "Standard Commercial Terms & Compliance Notice",
        "1. 所有報價以港幣（HKD）結算，有效期 60 日；試點費用可於簽約年度 SaaS 合約時按條款全額或部分折抵。2. 外業採集嚴格遵守香港《小型無人機令》（第 448G 章）及《個人資料（私隱）條例》（第 486 章），影像自動脫敏並為客戶保留完整知識產權及原始數據控制權。3. 本公司已購買第三者責任保險，並可按屋苑或工程顧問要求提供保單副本及公司商業登記證。",
        "1. All fees are quoted in HKD and valid for 60 calendar days; pilot fees may be credited toward annual SaaS subscription upon conversion. 2. Field operations comply strictly with HK Small Unmanned Aircraft Order (Cap. 448G) and PDPO (Cap. 486) with automated privacy redaction; clients retain full ownership of raw imagery and inspection records. 3. Public liability insurance certificates and HK Business Registration copies are available upon request."
    )


# =============================================================================
# DOCUMENT 1: Property Management Companies & Owners' Corporations (PMC)
# =============================================================================
def build_pmc_proposal():
    doc = init_doc("RECON-POC-PMC-2026-01")
    add_cover_banner(
        doc,
        "Recon AI 斜坡排水設施智能無人機巡檢試點提案及報價單",
        "AI-Assisted Drone Slope Drainage Inspection — Paid Pilot Proposal & Quotation",
        "專為香港物業管理公司及業主立案法團而設｜對標土力工程處《岩土指南第五冊》及物監局良好作業指南",
        "Tailored for Hong Kong Property Management Companies & Owners' Corporations | Aligned with GEO Geoguide 5 & PMSA Best Practice Guide",
        "RECON-POC-PMC-2026-01",
        "香港註冊物業管理公司 / 屋苑業主立案法團",
        "Hong Kong Licensed Property Management Companies & Owners' Corporations",
    )

    add_section_heading(doc, "01", "項目背景與物業管理斜坡痛點", "Executive Context & Estate Slope Maintenance Challenges")
    add_bilingual_para(
        doc,
        "全港《斜坡紀錄冊》涵蓋約 61,000 個人造斜坡及擋土牆，其中約 22,000 個涉及私人及混合維修責任。根據土力工程處《岩土指南第五冊：斜坡維修指南》（Geoguide 5）及物業管理業監管局（PMSA）《斜坡管理工作 — 良好作業指南》，屋苑管理團隊須為轄下私人斜坡安排每年至少一次「例行維修檢查」（Routine Maintenance Inspection, RMI），並在暴雨後適時檢視表面排水渠有否淤塞或損毀。",
        "Hong Kong's Catalogue of Slopes registers approximately 61,000 man-made slopes and retaining walls, of which roughly 22,000 carry private or mixed maintenance responsibility. Under GEO Geoguide 5 and the Property Management Services Authority (PMSA) Best Practice Guide on Slope Management Works, estate teams must arrange Routine Maintenance Inspections (RMI) at least once annually and verify surface drainage condition before and after heavy rainstorms."
    )
    add_bilingual_para(
        doc,
        "半山、薄扶林、大潭、愉景灣及新界山坡屋苑長期面對三大難題：高陡邊坡及高位 U 形渠難以靠人工近距離檢查，搭棚或繩索高空作業成本高且安全風險大；傳統外判報告周期長、相片缺乏三維定位，業主委員會（法團）難以核對歷年維修前後變化；一旦忽略輕微淤塞或排水孔堵塞，暴雨期間容易引發溢流及高昂緊急復修開支。",
        "Hillside estates across Mid-Levels, Pok Fu Lam, Tai Tam, Discovery Bay, and the New Territories face three recurring constraints: steep high-level U-channels are hazardous and expensive to inspect via scaffolding or rope access; conventional photo folders lack 3D spatial traceability for Owners' Corporation (OC) review; and unaddressed minor siltation or blocked weepholes escalate into costly emergency repairs during typhoon seasons."
    )

    add_callout_box(
        doc,
        "Recon AI 核心試點價值",
        "Core Pilot Value Proposition for Estate Managers",
        "• 對比同類外判人工斜坡視覺檢查範圍，目標節省 20%–40% 綜合巡檢成本（無須為初檢搭棚）\n"
        "• 收齊合格航拍影像後 48 小時內交付經人工複核之 Geoguide 5 附錄 B 風格初檢紀錄草稿及三維位置標註\n"
        "• 內置香港《個人資料（私隱）條例》（PDPO）自動人臉及車牌脫敏引擎，保障屋苑住戶私隱合規",
        "• Target 20%–40% total cost reduction versus equivalent external manual visual inspection scopes (zero scaffolding required for visual screening)\n"
        "• Preliminary human-reviewed Geoguide 5 Appendix B draft inspection record with 3D defect pins delivered within 48 hours of usable imagery capture\n"
        "• Built-in Hong Kong PDPO automatic face and licence-plate redaction prior to storage to protect estate resident privacy",
    )

    add_section_heading(doc, "02", "試點技術範圍與五大可視排水缺陷", "Pilot Technical Scope & 5 Visible Drainage Categories")
    add_bilingual_para(
        doc,
        "Recon AI 結合大疆行業級無人機（DJI Matrice 4E / M350 RTK）、快速實景三維建模、針對排水渠法向偏置的自動航線規劃、兩階段視覺識別（YOLOE 目標初檢 + 視覺大模型語義輔助描述）及人工複核雲端台賬。試點階段專注於五類清晰可驗證之表面排水設施缺陷：",
        "Recon AI integrates DJI Enterprise drones (Matrice 4E / M350 RTK), rapid 3D photogrammetry, drainage-targeted normal-offset waypoint planning, two-stage visual analysis (YOLOE detector + evidence-linked VLM drafting), and a shared human-reviewed SaaS archive. The pilot scope focuses strictly on five externally visible drainage defect categories:"
    )

    add_styled_table(
        doc,
        ["編號 / ID", "可視排水缺陷類別 / Defect Category", "屋苑巡檢關注點 / Estate Inspection Focus", "系統交付證據 / Platform Evidence Output"],
        [
            ("D-01", "排水渠淤積\nChannel Siltation", "U 形渠、梯級渠及截水溝泥沙淤泥堆積，縮減排洪斷面", "高清特寫截圖、三維座標標記、覆蓋比例估算及清淤優先級建議"),
            ("D-02", "植物入侵與根系干擾\nVegetation Intrusion", "雜草、藤蔓或灌木侵入渠道及伸縮縫，阻礙排水並加劇開裂", "AI 框選定位、渠段編號對應、歷史期次前後對比卷簾"),
            ("D-03", "雜物及枯葉堆積\nDebris Accumulation", "集水井（Catchpit）格柵及渠口遭落葉、塑膠袋或石塊堵塞", "暴雨前高風險堵點清單，方便清潔承辦商按點清理並拍照銷項"),
            ("D-04", "混凝土渠壁裂縫\nChannel Cracking", "渠道表面可見裂縫、接縫張開或混凝土剝落引致滲水風險", "裂縫影像存證、附錄 B 草稿標註，及時提示轉介註冊岩土工程師（RGE）"),
            ("D-05", "排水孔口堵塞\nWeephole-Mouth Blockage", "擋土牆或護坡面排水孔口被青苔、泥垢或異物封堵", "孔口矩陣逐點標記及狀態台賬，追蹤疏通前後狀態"),
        ],
        [1.7, 3.8, 5.8, 5.9],
    )

    add_screenshot_pair(
        doc,
        os.path.join(SHOWCASE_DIR, "screen_flight.png"),
        "圖 1：實景三維模型與水渠法向偏置自動航線（CesiumJS + HK CAD 空域核查）",
        "Fig 1. 3D Reality Mesh & Normal-Offset Drainage Flight Route (CesiumJS + HK CAD Airspace Check)",
        os.path.join(SHOWCASE_DIR, "screen_review.png"),
        "圖 2：兩階段 AI 初檢與人工複核工作台（證據影像、三維定位與 PDPO 脫敏）",
        "Fig 2. Two-Stage AI Pre-Screening & Human Review Workbench (Evidence Pinning & PDPO Redaction)",
    )

    add_section_heading(doc, "03", "合規護欄與責任邊界聲明", "Compliance Guardrails & Responsibility Boundary")
    add_bilingual_para(
        doc,
        "本試點方案嚴格遵循香港法例及業界指引，清晰界定智能輔助工具與法定專業工程服務之間的責任邊界：",
        "This pilot strictly adheres to Hong Kong statutory regulations and industry practice, drawing an explicit boundary between AI-assisted visual records and statutory professional engineering services:"
    )
    add_styled_table(
        doc,
        ["合規維度 / Dimension", "Recon AI 執行標準 / Recon AI Operational Safeguard"],
        [
            ("《岩土指南第五冊》\nGEO Geoguide 5 & PMSA", "輸出對標附錄 B 欄位之非結構性可視排水初檢紀錄，協助物管團隊履行 RMI 例行巡檢及紀錄保存要求。本服務屬非強制法定視覺輔助紀錄，並不取代註冊岩土工程師（RGE）之法定「工程師維修檢查」（EI）、結構穩定評估或最終專業簽核。"),
            ("香港民航處《小型無人機令》\nHK CAD Cap. 448G (SUA)", "所有外業飛行均於取得業主／物管書面場地許可後方可執行，優先採用視距內（VLOS）受控飛行，由持證飛手按《小型無人機令》90 米限高及民航處限制飛行區（RFZ）規定操作，並附備第三者責任保險。"),
            ("《個人資料（私隱）條例》\nHK PDPO Privacy Compliance", "航拍聚焦斜坡及排水構築物，避免拍攝住戶窗戶。所有影像落盤雲端台賬前均自動經過 PDPO 脫敏引擎處理，對意外入鏡之人臉及車牌執行不可逆模糊並留存脫敏審計紀錄。"),
            ("業主數據主權與加密存證\nData Ownership & SHA-256", "試點產生之全部原始影像、三維模型及報告歸客戶所有。每份 PDF 報告均內嵌 SHA-256 防篡改指紋，方便業主立案法團（OC）及物業管理委員會存檔備查。"),
        ],
        [4.5, 12.7],
    )

    add_section_heading(doc, "04", "試點方案與報價明細（港幣 HKD）", "Pilot Packages & Commercial Quotation (HKD)")
    add_bilingual_para(
        doc,
        "為配合不同規模屋苑及物管組合的審批預算，本公司提供三級彈性試點方案。所有報價均已包含事前香港民航處空域核查、現場視距內無人機採集（或支援客戶自有合資格大疆飛手數據接入）、AI 初檢與人工複核、以及雲端台賬開通。",
        "Three modular pilot tiers are structured to fit Owners' Corporation and property management procurement thresholds. All quotations include pre-flight HK CAD airspace clearance checks, supervised VLOS drone acquisition (or ingestion from client's own CAD-qualified DJI crew), AI + human review, and SaaS portal onboarding."
    )

    add_styled_table(
        doc,
        ["方案選項\nPackage Option", "涵蓋斜坡規模\nSlope Scope", "核心交付成果\nKey Deliverables Included", "參考外判傳統成本\nRef. External TCO", "Recon AI 試點報價\nPilot Fee (HKD)"],
        [
            (
                "選項 A：單一屋苑快試版\nOption A: Single-Estate PoC",
                "1–3 個登記斜坡\n(1–3 Registered Slopes)",
                "• 首次快速三維建模及排水渠標記\n• 1 輪無人機視覺巡檢及 5 類缺陷 AI+人工複核\n• 48 小時內交付附錄 B 風格 PDF（含 SHA-256 封條）\n• 免費試用基礎版雲端台賬 3 個月（最多 3 帳號）",
                "HK$40,000\n(節省約 30%)",
                "HK$28,000"
            ),
            (
                "選項 B：多斜坡組合付費試點（推薦）\nOption B: Multi-Slope Paid Pilot\n[Recommended]",
                "最多 5 個登記斜坡\n(Up to 5 Slopes)",
                "• 全部 5 個斜坡快速三維建模＋法向偏置自動航線庫\n• 1 輪完整無人機巡檢、5 類缺陷檢測及 PDPO 脫敏\n• 48 小時交付各斜坡獨立附錄 B 報告＋屋苑總覽清單\n• 6 個月基礎版 SaaS 雲端平台（物管＋法團分權查閱）\n• 轉簽年度合約可全額抵扣 HK$15,000 訂閱費",
                "HK$75,000\n(節省約 33%)",
                "HK$50,000"
            ),
            (
                "選項 C：屋苑年度例行巡檢套餐\nOption C: Annual Estate Bundle",
                "8–10 個登記斜坡\n(8–10 Slopes / Yr)",
                "• 涵蓋雨季前及雨季後視覺對比（前後卷簾追蹤變化）\n• 全套三維模型更新、10 個斜坡年度附錄 B 紀錄歸檔\n• 12 個月基礎版雲端 SaaS 訂閱＋到期自動提醒\n• 1 次屋苑工程部／物管團隊平台操作培訓",
                "HK$150,000\n(節省約 35%)",
                "HK$98,000 / 年"
            ),
        ],
        [3.7, 2.4, 6.2, 2.4, 2.5],
        highlight_row_idx=1,
        right_align_cols={3, 4},
    )

    add_bilingual_para(
        doc,
        "付款條款：選項 A / B 採兩期結算 — 簽妥確認書及開案後支付 50% 按金，於交付全部經人工複核之附錄 B 視覺巡檢報告及開通雲端平台後 14 天內結清餘款 50%。報價不含如需額外聘請獨立註冊岩土工程師（RGE）進行法定 EI 簽核或高危清淤修補工程之費用（如有需要，本公司可協助對接合作 RGE 顧問報價）。",
        "Payment Terms: Options A and B are invoiced in two milestones — 50% deposit upon confirmation and kick-off, and 50% within 14 days of delivering all human-reviewed Appendix B visual records and SaaS portal credentials. Statutory RGE Engineer Inspection sign-off or physical repair works are excluded and separately scoped if required."
    )

    add_section_heading(doc, "05", "四星期試點實施進度與驗收標準", "4-Week Pilot Execution Schedule & Acceptance Criteria")
    add_styled_table(
        doc,
        ["週次 / Week", "工作階段 / Milestone Phase", "Recon AI 團隊執行事項 / Recon AI Actions", "客戶配合事項 / Client Support"],
        [
            ("第 1 週\nWeek 1", "開案與合規準備\nKick-off & Clearance", "匯入 CEDD 斜坡編號清單、執行 HK CAD SUA 空域核查、擬定飛行安全計劃及 PDPO 告示範本", "提供斜坡編號、業主／物管書面飛行許可及聯絡人"),
            ("第 2 週\nWeek 2", "外業採集與三維建模\nField Capture & 3D Mesh", "視距內受控飛行採集高解析影像、生成快速實景三維模型及水渠法向偏置複飛航線", "安排屋苑保安及起降點協調（每個斜坡約 30–60 分鐘）"),
            ("第 3 週\nWeek 3", "AI 分析、複核與報告\nAI Review & 48h Report", "PDPO 自動脫敏、5 類排水缺陷兩階段分析＋人工逐項複核、於採集完成後 48 小時內輸出附錄 B PDF", "屋苑技術經理登入平台檢視三維標註與缺陷清單"),
            ("第 4 週\nWeek 4", "成果匯報與轉化評估\nDebrief & Handover", "向物管高層及業主委員會作簡報演示，交付全部原始影像與台賬，檢視年度組合推廣方案", "確認驗收交付物，商討多屋苑年度 SaaS 合作"),
        ],
        [2.0, 3.2, 7.2, 4.8],
    )

    add_section_heading(doc, "06", "關於 Recon AI 與香港科技園培育背景", "About Recon AI (Joyelle Asia Limited — HKSTP Incubatee)")
    add_bilingual_para(
        doc,
        "Recon AI 由紮根香港的科技企業 Joyelle Asia Limited 獨立營運及持續研發，現為香港科技園公司孵化計劃培育企業（HKSTP Incubatee）。核心團隊匯聚無人機飛控、電腦視覺及政企數字化實戰專家，包括行政總裁周妙林（Zhou Miaolin）、首席技術官蘇俊龍（Su Junlong）、營運及知識產權負責人辛鑫（Xin Xin）及軟件開發負責人王盟（Wang Meng），並獲江聰世教授及曾德偉先生擔任顧問。目前 Recon AI v2.0 商業平台已全面就緒，隨時可安排現場或線上實機演示。",
        "Recon AI is independently developed and operated in Hong Kong by Joyelle Asia Limited, an admitted Incubatee of the Hong Kong Science and Technology Parks (HKSTP) Incubation Programme. Led by CEO Zhou Miaolin, CTO Su Junlong, Operations & IP Lead Xin Xin, and Software Dev Lead Wang Meng (advised by Prof. Jiang Congshi and Mr. Zeng Dewei), Recon AI v2.0 is live and ready for immediate on-site or online demonstration."
    )

    add_screenshot_pair(
        doc,
        os.path.join(SHOWCASE_DIR, "screen_dashboard.png"),
        "圖 3：屋苑斜坡組合總覽儀表板（全港多底圖切換與巡檢台賬）",
        "Fig 3. Estate Slope Portfolio Dashboard (Multi-Basemap HK CSDI & Asset Ledger)",
        os.path.join(SHOWCASE_DIR, "screen_reports.png"),
        "圖 4：對標 Geoguide 5 附錄 B 之 PDF 報告中心（含 SHA-256 防篡改印章）",
        "Fig 4. Geoguide 5 Appendix B PDF Report Centre (with SHA-256 Integrity Seal)",
    )

    add_signature_block(doc, "物業管理公司／法團授權代表", "Authorised PMC / OC Representative")

    out_path = os.path.join(OUT_DIR, "ReconAI_PoC_Proposal_Property_Management_TC_EN.docx")
    doc.save(out_path)
    print("Saved PMC Proposal:", out_path)


# =============================================================================
# DOCUMENT 2: Geotechnical Engineering Consultancies (RPE(G) / RGE)
# =============================================================================
def build_geotech_proposal():
    doc = init_doc("RECON-POC-GEO-2026-01")
    add_cover_banner(
        doc,
        "Recon AI 岩土工程顧問協同巡檢與三維數碼化試點提案及報價單",
        "Drone 3D Vectorization & AI-Assisted Slope Drainage Pre-Screening — Consultancy Pilot Proposal",
        "專為香港註冊岩土工程師（RGE / RPE(G)）及工程顧問公司設計｜賦能高危邊坡安全採集與數碼台賬交付",
        "Purpose-Built for Hong Kong Registered Geotechnical Engineers (RGE) & Engineering Consultancies | Safer Steep-Slope Capture & Digital Review",
        "RECON-POC-GEO-2026-01",
        "香港註冊岩土工程顧問公司（RPE(G) / RGE 事務所）",
        "Hong Kong Geotechnical Engineering Consultancies & LPMitP / RMI / EI Practices",
    )

    add_section_heading(doc, "01", "定位聲明：註冊岩土工程師的數碼協作副駕", "Positioning: A Digital Force-Multiplier for RGE Practices")
    add_bilingual_para(
        doc,
        "香港岩土工程顧問團隊同時承擔大量私人斜坡例行維修檢查（RMI）、五年一度工程師維修檢查（EI）、屋宇署危險斜坡修葺令（DH Order）跟進，以及土力工程處長遠防治山泥傾瀉計劃（LPMitP）項目。然而，工程師團隊在現場普遍耗費大量工時於高陡坡面攀爬、高位截水溝取證、零散照片人工編號與對照舊圖，以及重覆整理《岩土指南第五冊》（Geoguide 5）附錄 B 草稿表單。",
        "Hong Kong geotechnical consultancies manage heavy workloads across private Routine Maintenance Inspections (RMI), five-yearly Engineer Inspections for Maintenance (EI), Buildings Department Dangerous Hillside (DH) Order follow-ups, and GEO LPMitP commissions. Senior engineers and field teams routinely lose billable hours to steep-slope access logistics, manual photo indexing, cross-checking prior surveys, and drafting Geoguide 5 Appendix B records."
    )
    add_bilingual_para(
        doc,
        "Recon AI 的定位非常明確：我們是岩土顧問的技術協作與數碼化交付工具，絕不取代專業工程師的結構穩定評估或法定簽核。平台將外業高危採集、實景三維水渠矢量化、AI 視覺初篩及附錄 B 草稿編制自動化，讓貴司 RGE 與資深工程師將寶貴時間專注於核心岩土判斷與客戶顧問服務。",
        "Recon AI is positioned strictly as a technical workflow accelerator for consulting engineers — never a replacement for professional geotechnical judgment or statutory RGE sign-off. By automating steep-slope drone routing, 3D channel vectorization, AI visual pre-screening, and structured Appendix B drafting, Recon AI allows your RGEs to focus on engineering diagnosis and high-value advisory."
    )

    add_callout_box(
        doc,
        "專為香港岩土顧問打造的四大工程級能力",
        "Four Engineering-Grade Capabilities Built for Hong Kong RGE Workflows",
        "• 香港本土空間基準整合：原生支援 HK1980 網格座標、香港政府 CSDI / 地政總署多源底圖切換、SatRef-RTK 厘米級定位與 CAD SUA 90 米限高電子圍欄\n"
        "• 實景三維水渠識別與大疆飛控對接：無三維底圖時可一鍵快速建模，自動識別 U 形渠／集水井／排水孔並輸出法向偏置 DJI Pilot 2 KMZ 航線及離線外業 PWA\n"
        "• 兩階段 AI 初篩＋人工複核閉環：YOLOE 檢測五類表面排水缺陷＋視覺大模型生成證據鏈描述，所有結論必須經貴司工程師於工作台確認修改\n"
        "• 歷史卷簾對比與防篡改簽核：內置多期同視角卷簾對比（Before/After）及附錄 B 風格 PDF 導出（預留 RGE 牌照編號與 SHA-256 電子防篡改指紋）",
        "• Native Hong Kong Spatial Stack: HK1980 Grid support, HK CSDI / LandsD multi-basemap switching, SatRef-RTK centimeter positioning, and automatic HK CAD Cap. 448G RFZ geofencing\n"
        "• 3D Channel Vectorization & DJI Flight Control: Built-in rapid 3D modeling (plus NodeODM high-precision tier), normal-offset drainage waypoints exported as DJI Pilot 2 KMZ, and offline-first field PWA\n"
        "• Two-Stage AI Pre-Screening + RGE Review Loop: YOLOE 5-category drainage pre-screening paired with evidence-linked VLM notes; every finding remains editable and gated by your engineers\n"
        "• Multi-Period Comparison & Tamper-Evident Sign-Off: Interactive Before/After curtain slider and Geoguide 5 Appendix B draft PDFs featuring RGE licence fields and SHA-256 cryptographic seals",
    )

    add_section_heading(doc, "02", "端到端技術架構與現場協作模式", "End-to-End Workflow & Flexible Co-Delivery Modes")
    add_bilingual_para(
        doc,
        "考慮到部分岩土顧問已持有大疆行業級無人機（如 Matrice 4E / M30T / M350 RTK）及民航處註冊飛手，而部分項目需要全流程外業採集支援，Recon AI 同時支援兩種彈性合作模式：",
        "Recognizing that some consultancies already operate in-house DJI Enterprise fleets and CAD-certified pilots while others prefer turnkey aerial capture, Recon AI supports two flexible delivery modes:"
    )

    add_styled_table(
        doc,
        ["合作模式 / Mode", "外業採集責任 / Field Capture", "雲端分析與台賬 / Cloud AI & Archive", "適用顧問場景 / Best-Fit Consultancy Use Case"],
        [
            ("模式 1：顧問飛手自飛＋SaaS 協同\nMode 1: Client-Flown + Recon AI SaaS", "貴司飛手使用 Recon AI 輸出之 DJI KMZ 航線及離線 PWA 執飛並直傳原圖（自動解析 DJI EXIF/XMP RTK 參數）", "Recon AI 執行 PDPO 脫敏、快速三維建模、5 類排水缺陷初檢及附錄 B 草稿輸出", "適合已自建無人機小隊、希望標準化航線及大幅縮短內業出圖時間之中大型岩土顧問"),
            ("模式 2：聯合交付（Recon AI 外業＋RGE 複核）\nMode 2: Co-Delivery Turnkey Pilot", "Recon AI 協助執行 CAD 空域檢查與視距內受控外業採集（可安排貴司工程師現場監督）", "48 小時內於多角色 RBAC 工作台呈現三維缺陷清單，交由貴司 RGE 複核、補充岩土意見及簽核", "適合接獲屋苑／業主陡峭斜坡檢查委託、希望快速零門檻驗證無人機＋AI 提效之 RGE 事務所"),
        ],
        [3.8, 4.8, 4.6, 4.0],
    )

    add_screenshot_pair(
        doc,
        os.path.join(SHOWCASE_DIR, "screen_modeling.png"),
        "圖 1：雙檔實景三維快速建模（無底圖斜坡一鍵生成建模航線與三維網格）",
        "Fig 1. Dual-Tier Rapid 3D Modeling (Automated Survey Grid & 3D Mesh Generation)",
        os.path.join(SHOWCASE_DIR, "screen_compare.png"),
        "圖 2：多期次歷史巡檢卷簾對比（Before/After 變化追蹤與 RGE 複核）",
        "Fig 2. Multi-Period Before/After Curtain Comparison for Repeat Inspection Tracking",
    )

    add_section_heading(doc, "03", "顧問試點方案與商業報價（港幣 HKD）", "Consultancy Pilot Packages & Commercial Quotation (HKD)")
    add_bilingual_para(
        doc,
        "以下報價專為香港岩土顧問於 M4–M15 期間進行真實工程項目驗證而設，支援獨立項目按次計費（計入客戶可報銷項目支出）或年度團隊 SaaS 訂閱。所有方案均嚴格支援多租戶組織隔離與 5 角色工程權限管理（機構管理員 / RGE / 巡檢複核員 / 外業飛手 / 業主只讀）。",
        "The following tiers are structured for real Hong Kong engineering commissions, supporting project-recoverable billing or annual multi-seat SaaS licensing. All options include strict multi-tenant organization isolation and 5-role engineering RBAC (Admin / RGE / Inspector / Pilot / Client Viewer)."
    )

    add_styled_table(
        doc,
        ["方案選項\nPackage Option", "適用規模\nPilot Scope", "核心技術交付與軟件權限\nTechnical Deliverables & SaaS Entitlements", "對比傳統高空檢查\nRef. External TCO", "Recon AI 報價\nPilot Fee (HKD)"],
        [
            (
                "選項 A：RGE 工作流驗證試點\nOption A: RGE Workflow Validation PoC",
                "2 個高陡／難達斜坡\n(2 Steep/Complex Slopes)",
                "• 2 個斜坡實景三維建模＋水渠中心線三維矢量導出\n• 支援模式 1（原圖接入）或模式 2（2 架次受控航拍）\n• 5 類排水缺陷兩階段 AI 初檢＋附錄 B 可編輯草稿\n• 3 個月團隊工作台試用（3 帳號，含 RGE 簽核印章）",
                "HK$36,000\n(節省約 31%)",
                "HK$25,000"
            ),
            (
                "選項 B：多斜坡聯合交付付費試點（推薦）\nOption B: Multi-Site Co-Delivery Paid Pilot\n[Recommended]",
                "5 個登記斜坡\n(5 Registered Slopes)",
                "• 5 個斜坡雙檔三維重建（含 NodeODM 高精度選項）\n• 輸出可重複執飛之 DJI Pilot 2 KMZ 航線庫＋離線 PWA\n• 全量影像 PDPO 脫敏、5 類 AI 初篩及 48h 內預檢報告\n• 6 個月 5 帳號 RBAC 工作台（支援業主只讀分享連結）\n• 開放 CSV / JSON / PDF 導出對接貴司自有報告範本\n• 升級年度 Pro SaaS 可全額抵扣 HK$20,000",
                "HK$78,000\n(節省約 36%)",
                "HK$50,000"
            ),
            (
                "選項 C：顧問團隊專業版年度 SaaS\nOption C: Consultancy Pro SaaS (Annual)",
                "每年最多 30 個斜坡\n(Up to 30 Slopes / Yr)",
                "• 10 帳號 5 角色工程 RBAC＋多客戶屋苑分組隔離\n• 無限次歷史影像歸檔、CEDD 批量匯入與前後卷簾對比\n• 專屬 DJI Cloud API v2 / MQTT 飛控接入與模板定制\n• 優先技術支援與 AWS 香港區域獨立數據存儲（可選私有化部署）",
                "HK$280,000\n(節省約 36%)",
                "HK$180,000 / 年"
            ),
        ],
        [3.7, 2.4, 6.2, 2.4, 2.5],
        highlight_row_idx=1,
        right_align_cols={3, 4},
    )

    add_section_heading(doc, "04", "工程責任邊界、知識產權與數據保密承諾", "Engineering Boundary, IP Ownership & Data Confidentiality")
    add_styled_table(
        doc,
        ["條款類別 / Clause", "明確約定 / Contractual Commitment"],
        [
            ("專業責任與法定簽核\nProfessional Liability & RGE Sign-Off", "Recon AI 僅提供影像採集輔助、三維幾何處理、五類表面排水缺陷之 AI 視覺初篩及數碼紀錄編排。所有岩土穩定分析、風險評級、修補建議及根據《建築物條例》或 Geoguide 5 出具之專業報告均由貴司註冊岩土工程師（RGE / RPE(G)）獨立審核並承擔專業責任。"),
            ("客戶與項目數據保密\nStrict Client Data Sovereignty", "貴司上傳或於試點中採集之所有航拍影像、三維點雲／模型及工程複核紀錄均屬貴司或其終端業主專有，存放於受加密保護之獨立租戶空間。未經貴司書面授權，Joyelle Asia Limited 絕不將項目數據用於跨客戶模型訓練或向任何第三方披露。"),
            ("香港本地合規標準\nHK CAD & PDPO Compliance", "所有外業飛行遵循《小型無人機令》（Cap. 448G）及民航處 RFZ 空域限制，系統於影像入庫前自動完成香港 PDPO 人臉與車牌脫敏並保存合規審計日誌。"),
            ("聯合市場拓展（可選）\nOptional Co-Selling Partnership", "試點成功驗收後，雙方可另行簽署非排他性商業合作備忘錄，由貴司作為專業工程主承辦方並整合 Recon AI 作為數碼巡檢子系統，共同參與大型私人屋苑、港鐵物業及公營機構斜坡巡檢標書。"),
        ],
        [4.5, 12.7],
    )

    add_section_heading(doc, "05", "四星期技術驗證流程與成功驗收指標（KPIs）", "4-Week Technical Validation Plan & Pilot KPIs")
    add_styled_table(
        doc,
        ["階段 / Stage", "時間 / Timeline", "關鍵動作與驗證指標 / Key Actions & Measurable KPIs"],
        [
            ("1. 技術對接與斜坡選定\nScope & Site Selection", "第 1 週\nWeek 1", "選定 2–5 個具代表性之登記斜坡（建議含高位 U 形渠或遮擋坡面），簽署雙方保密協議（NDA），開通貴司 5 角色測試租戶，核實 CAD 空域與場地許可。"),
            ("2. 三維建模與航線驗證\n3D Mesh & Route Check", "第 2 週\nWeek 2", "完成快速實景三維重建並核對 HK1980 座標精度，驗證自動生成之法向偏置 DJI Pilot 2 KMZ 航線淨空包絡與覆蓋率（目標排水渠可視覆蓋率 >= 90%）。"),
            ("3. AI 初檢與 RGE 複核評測\nAI Pre-Screening & RGE Audit", "第 3 週\nWeek 3", "在 48 小時內交付 PDPO 脫敏影像、5 類缺陷初篩結果與附錄 B 草稿；由貴司 RGE 評測人工複核耗時節省幅度與報告欄位匹配度。"),
            ("4. 成果總結與商業轉化\nValidation Review", "第 4 週\nWeek 4", "出具試點效能評測摘要（對比傳統現場工時與出圖周期），確定年度專業版 SaaS 訂閱或項目聯合投標模式。"),
        ],
        [3.6, 2.2, 11.4],
    )

    add_section_heading(doc, "06", "平台實機界面與團隊背景", "Live Platform Preview & HKSTP Incubatee Profile")
    add_bilingual_para(
        doc,
        "Recon AI 由香港科技園孵化計劃培育企業 Joyelle Asia Limited 獨立研發。核心團隊（CEO 周妙林、CTO 蘇俊龍、營運及知識產權負責人辛鑫、軟件開發負責人王盟；顧問江聰世教授及曾德偉先生）深耕大疆行業無人機飛控、實景三維及多模態視覺檢測領域。平台現已支持自建 AWS 香港區域 Docker 集群部署及大疆司空 2 / Cloud API v2 接入，歡迎預約香港科學園或貴司辦公室現場演示。",
        "Recon AI is developed in Hong Kong by Joyelle Asia Limited, an HKSTP Incubation Programme Incubatee (CEO Zhou Miaolin, CTO Su Junlong, Operations & IP Lead Xin Xin, Software Dev Lead Wang Meng; Advisors Prof. Jiang Congshi and Mr. Zeng Dewei). Recon AI v2.0 supports AWS Hong Kong Docker deployment and DJI Cloud API v2 integration, ready for live technical evaluation at Hong Kong Science Park or your office."
    )

    add_screenshot_pair(
        doc,
        os.path.join(SHOWCASE_DIR, "screen_field_pilot.png"),
        "圖 3：離線優先外業飛手 PWA（山坡無公網信號環境下之航線與遙測同步）",
        "Fig 3. Offline-First Field Pilot PWA (Zero-Signal Hillside Route & Telemetry Sync)",
        os.path.join(SHOWCASE_DIR, "screen_reports.png"),
        "圖 4：預留 RGE 牌照編號與 SHA-256 電子防篡改指紋之附錄 B 報告導出",
        "Fig 4. Appendix B Draft PDF Export with RGE Licence Field & SHA-256 Integrity Seal",
    )

    add_signature_block(doc, "顧問公司授權董事／RGE", "Authorised Director / RGE")

    out_path = os.path.join(OUT_DIR, "ReconAI_PoC_Proposal_Geotech_Consultancy_TC_EN.docx")
    doc.save(out_path)
    print("Saved Geotech Consultancy Proposal:", out_path)


if __name__ == "__main__":
    build_pmc_proposal()
    build_geotech_proposal()
