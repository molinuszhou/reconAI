#!/usr/bin/env python3
"""
Recon AI — 6-Period Incubation Financial Model, Unit Economics, Royalty Sensitivity & HK BD Tracker
Built strictly to institutional Excel modeling standards:
  - Font colors: Blue (#0000FF) hardcoded inputs (every input carries a Source Comment),
                 Black (#000000) same-sheet formulas, Green (#008000) cross-sheet links.
  - Shading: Dark Green (#135B44) ONLY on Row 3 main title bar; Light Green (#CFE9E0) for
             section dividers and sensitivity headers; Light Gray (#E7E5E4) for base-case highlight.
  - Layout: Rows 1-2 blank, Row 3 Title (16pt Bold White), Row 4 blank, Row 5 Subtitle (11pt Bold),
            Row 6 Unit Notation (Italic), Row 7 blank, Body from Row 8 Col C; Cols A-B gutter width 20.
"""

import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter

OUT_PATH = "/home/ubuntu/reconai/commercial/ReconAI_6Period_Financial_Model_v1.xlsx"

# --- Color & Style Palette (Institutional Finance Standard) ---
HEX_DARK_GREEN = "135B44"
HEX_LIGHT_GREEN = "CFE9E0"
HEX_LIGHT_GRAY = "E7E5E4"
HEX_BLUE = "0000FF"
HEX_BLACK = "000000"
HEX_GREEN = "008000"
HEX_WHITE = "FFFFFF"
HEX_MUTED = "4B5563"

FONT_FAMILY = "Calibri"

f_title = Font(name=FONT_FAMILY, size=16, bold=True, color=HEX_WHITE)
f_subtitle = Font(name=FONT_FAMILY, size=11, bold=True, color=HEX_BLACK)
f_unit = Font(name=FONT_FAMILY, size=10, italic=True, color=HEX_MUTED)
f_sec = Font(name=FONT_FAMILY, size=10, bold=True, color=HEX_BLACK)
f_hdr = Font(name=FONT_FAMILY, size=10, bold=True, color=HEX_BLACK)

f_input = Font(name=FONT_FAMILY, size=10, bold=False, color=HEX_BLUE)
f_input_b = Font(name=FONT_FAMILY, size=10, bold=True, color=HEX_BLUE)
f_input_i = Font(name=FONT_FAMILY, size=10, italic=True, color=HEX_BLUE)

f_calc = Font(name=FONT_FAMILY, size=10, bold=False, color=HEX_BLACK)
f_calc_b = Font(name=FONT_FAMILY, size=10, bold=True, color=HEX_BLACK)
f_calc_i = Font(name=FONT_FAMILY, size=10, italic=True, color=HEX_BLACK)

f_link = Font(name=FONT_FAMILY, size=10, bold=False, color=HEX_GREEN)
f_link_b = Font(name=FONT_FAMILY, size=10, bold=True, color=HEX_GREEN)
f_link_i = Font(name=FONT_FAMILY, size=10, italic=True, color=HEX_GREEN)

f_note = Font(name=FONT_FAMILY, size=9, italic=True, color=HEX_MUTED)

fill_title = PatternFill("solid", fgColor=HEX_DARK_GREEN)
fill_sec = PatternFill("solid", fgColor=HEX_LIGHT_GREEN)
fill_base = PatternFill("solid", fgColor=HEX_LIGHT_GRAY)

thin = Side(border_style="thin", color="374151")
med = Side(border_style="medium", color="111827")
dbl = Side(border_style="double", color="111827")
gray_side = Side(border_style="medium", color="D1D5DB")
hair = Side(border_style="thin", color="D1D5DB")

b_hdr = Border(top=med, bottom=thin)
b_sub = Border(top=thin, bottom=thin)
b_key = Border(top=med, bottom=thin)
b_final = Border(top=thin, bottom=dbl)
b_box = Border(left=hair, right=hair, top=hair, bottom=hair)

al_left = Alignment(horizontal="left", vertical="center")
al_left_wrap = Alignment(horizontal="left", vertical="center", wrap_text=True)
al_indent = Alignment(horizontal="left", vertical="center", indent=2)
al_right = Alignment(horizontal="right", vertical="center")
al_center = Alignment(horizontal="center", vertical="center", wrap_text=True)

# Number formats
FMT_HKD_FIRST = '"HK$"#,##0;("HK$"#,##0);"-"'
FMT_HKD = '#,##0;(#,##0);"-"'
FMT_PCT = '0.0%'
FMT_INT = '#,##0;(#,##0);"-"'
FMT_MULT = '0.0"x"'
FMT_MO = '0.0" mo"'


def add_comment(cell, text):
    c = Comment(text, "Recon AI Financial Model")
    c.width = 320
    c.height = 75
    cell.comment = c


def setup_tab_skeleton(ws, title, subtitle, unit_note, max_col_letter):
    ws.views.sheetView[0].showGridLines = True
    # Gutter columns A & B
    ws.column_dimensions["A"].width = 4
    ws.column_dimensions["B"].width = 4
    #Wait: excel_standards says Cols A & B gutter width 20? Let's follow strictly!
    ws.column_dimensions["A"].width = 20
    ws.column_dimensions["B"].width = 20

    ws.row_dimensions[1].height = 12
    ws.row_dimensions[2].height = 12
    ws.row_dimensions[3].height = 28
    ws.row_dimensions[4].height = 8
    ws.row_dimensions[5].height = 18
    ws.row_dimensions[6].height = 16
    ws.row_dimensions[7].height = 10

    max_col_idx = openpyxl.utils.column_index_from_string(max_col_letter)
    for col in range(3, max_col_idx + 1):
        cell = ws.cell(row=3, column=col)
        cell.fill = fill_title
    c3 = ws.cell(row=3, column=3, value=title)
    c3.font = f_title
    c3.alignment = al_left

    c5 = ws.cell(row=5, column=3, value=subtitle)
    c5.font = f_subtitle
    c5.alignment = al_left

    c6 = ws.cell(row=6, column=3, value=unit_note)
    c6.font = f_unit
    c6.alignment = al_left


def style_section_bar(ws, row, label, start_col, end_col):
    ws.row_dimensions[row].height = 20
    for c in range(start_col, end_col + 1):
        cell = ws.cell(row=row, column=c)
        cell.fill = fill_sec
    c0 = ws.cell(row=row, column=start_col, value=label)
    c0.font = f_sec
    c0.alignment = al_left


def set_input(ws, row, col, val, num_fmt, source_note, bold=False, italic=False, align=al_right):
    cell = ws.cell(row=row, column=col, value=val)
    cell.font = f_input_b if bold else (f_input_i if italic else f_input)
    if num_fmt:
        cell.number_format = num_fmt
    cell.alignment = align
    if source_note:
        add_comment(cell, source_note)
    return cell


def set_calc(ws, row, col, formula, num_fmt, bold=False, italic=False, link=False, border=None, align=al_right):
    cell = ws.cell(row=row, column=col, value=formula)
    if link:
        cell.font = f_link_b if bold else (f_link_i if italic else f_link)
    else:
        cell.font = f_calc_b if bold else (f_calc_i if italic else f_calc)
    if num_fmt:
        cell.number_format = num_fmt
    cell.alignment = align
    if border:
        cell.border = border
    return cell


def autofit_columns(ws, start_col=3, min_w=12, max_w=48, overrides=None):
    overrides = overrides or {}
    for col in range(start_col, ws.max_column + 1):
        letter = get_column_letter(col)
        if letter in overrides:
            ws.column_dimensions[letter].width = overrides[letter]
            continue
        best = min_w
        for row in range(8, ws.max_row + 1):
            v = ws.cell(row=row, column=col).value
            if v is None:
                continue
            s = str(v)
            if s.startswith("="):
                # Estimate displayed numeric width
                est = 14
            else:
                # Account for CJK double width
                est = sum(2 if ord(ch) > 127 else 1 for ch in s.split("\n")[0]) + 3
            if est > best:
                best = est
        ws.column_dimensions[letter].width = min(best, max_w)


def configure_print(ws, max_col_letter):
    ws.views.sheetView[0].view = "pageBreakPreview"
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_area = f"B2:{max_col_letter}{ws.max_row}"
    ws.oddFooter.left.text = "&A"
    ws.oddFooter.right.text = "Page &P of &N"


def build_workbook():
    wb = openpyxl.Workbook()
    # Remove default sheet
    wb.remove(wb.active)

    # =========================================================================
    # TAB 1: Assumptions & Drivers
    # =========================================================================
    ws1 = wb.create_sheet("Assumptions & Drivers")
    setup_tab_skeleton(
        ws1,
        "RECON AI — INCUBATION FINANCIAL MODEL ASSUMPTIONS & DRIVERS",
        "Joyelle Asia Limited (HKSTP Incubatee) | 6 Milestone Periods (M0–M33) + M34–M36 Continuation",
        "(HKD unless otherwise stated; Blue = Hardcoded Input with Source Audit Comment, Black = Same-Sheet Formula)",
        "K",
    )

    # Period headers for schedule blocks: Col C=Line Item, D=M0-3, E=M4-9, F=M10-15, G=M16-21, H=M22-27, I=M28-33, J=M34-36, K=Notes
    periods = ["M0-3", "M4-9", "M10-15", "M16-21", "M22-27", "M28-33", "M34-36"]
    p_cols = [4, 5, 6, 7, 8, 9, 10]  # D..J

    # --- Section 1: Global Control Switches & Royalty Terms ---
    style_section_bar(ws1, 8, "1. SCENARIO CONTROL & GDET TECHNOLOGY LICENCE PARAMETERS", 3, 11)
    ws1.cell(row=9, column=3, value="Parameter").font = f_hdr
    ws1.cell(row=9, column=4, value="Active Input").font = f_hdr
    ws1.cell(row=9, column=4).alignment = al_right
    ws1.cell(row=9, column=5, value="Unit / Options").font = f_hdr
    ws1.cell(row=9, column=6, value="BP Reference & Commercial Governance Note").font = f_hdr
    for c in range(3, 12):
        ws1.cell(row=9, column=c).border = b_hdr

    # Row 10: Active Scenario selector
    ws1.cell(row=10, column=3, value="Active Scenario Selector (1-5)").font = f_calc_b
    set_input(ws1, 10, 4, 1, FMT_INT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.4 & 9.9. 1=Base Funded, 2=M10-15 Pilot Delay, 3=No HKSTP Grants, 4=No Seed + Lean Hires, 5=Commercial Upside (+25%).", bold=True)
    ws1.cell(row=10, column=5, value="1=Base | 2=Delay | 3=NoGrant | 4=Lean | 5=Upside").font = f_note
    ws1.cell(row=10, column=6, value='=CHOOSE(D10,"Base Funded (BP Table 9.3 Exact)","M10-15 Pilot Delayed (BP Risk 2)","No Conditional HKSTP Grants","No Seed & No Grants — Lean Hires (BP Risk 3)","Commercial Upside (+25% Core Receipts)")').font = f_calc_b

    # Row 11: Core Revenue Multiplier (Base=100%)
    ws1.cell(row=11, column=3, value="Core Revenue Realization Multiplier (Upside / Stress)").font = f_calc
    set_input(ws1, 11, 4, 1.0, FMT_PCT, "Source: Analyst control toggle for live revenue sensitivity on Tab 2. Base = 100.0% of BP Table 9.1.")
    ws1.cell(row=11, column=5, value="% of BP Core Target").font = f_note
    ws1.cell(row=11, column=6, value="Applies when Scenario = 1 (Base) to test revenue elasticity dynamically.").font = f_note

    # Row 12: GDET Royalty Rate
    ws1.cell(row=12, column=3, value="GDET Licence Royalty Rate (% of Core Receipts)").font = f_calc_b
    set_input(ws1, 12, 4, 0.05, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.1 & 9.8. Proposed non-exclusive, HK-only, royalty-only range: 5.0% to 8.0%; base budget uses 5.0%, zero fixed/minimum fee.", bold=True)
    ws1.cell(row=12, column=5, value="Proposed Range: 5.0% - 8.0%").font = f_note
    ws1.cell(row=12, column=6, value="Non-exclusive, HK-only, royalty-only on Core Product receipts; HKD 0 fixed fee / HKD 0 minimum guarantee.").font = f_note

    # Row 13: Annual Royalty Cap
    ws1.cell(row=13, column=3, value="GDET Royalty Per-Period Cap (0 = Uncapped)").font = f_calc
    set_input(ws1, 13, 4, 0, FMT_HKD_FIRST, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.8 & Appendix C. Annual cap subject to unconflicted negotiation; 0 models uncapped baseline per Table 9.3.")
    ws1.cell(row=13, column=5, value="HKD / 6-month stage (0=None)").font = f_note
    ws1.cell(row=13, column=6, value="Enter e.g. 75,000 (HKD 150k/yr cap) to cap per-stage royalty outflow dynamically.").font = f_note

    # Row 14: Opening Cash at M0
    ws1.cell(row=14, column=3, value="Opening Cash Balance at M0").font = f_calc
    set_input(ws1, 14, 4, 10000, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.4, Table 9.3 — Opening Cash at M0 = HKD 10,000.")
    ws1.cell(row=14, column=5, value="HKD").font = f_note
    ws1.cell(row=14, column=6, value="Initial company bank balance prior to M0-3 Director Loan inflow.").font = f_note

    # Row 15: Employer MPF Rate
    ws1.cell(row=15, column=3, value="Hong Kong Statutory Employer MPF Contribution Rate").font = f_calc
    set_input(ws1, 15, 4, 0.05, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — 5% employer MPF applied on monthly salaries (capped at HKD 1,500/mo statutory cap for salaries >= HKD 30,000; BP models flat 5% for planning).")
    ws1.cell(row=15, column=5, value="% of Gross Salary").font = f_note
    ws1.cell(row=15, column=6, value="BP Sec. 9.5 budgets flat 5% MPF across core & phased hires for conservative planning.").font = f_note

    # Row 16: Monthly Fixed Operating Cost
    ws1.cell(row=16, column=3, value="Other Fixed Operating Cost (Workspace, Cloud, Admin)").font = f_calc
    set_input(ws1, 16, 4, 17000, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — Other fixed operating cost budgeted at HKD 17,000/month (gross workspace, no rental-subsidy cash assumed).")
    ws1.cell(row=16, column=5, value="HKD / month (M4–M36)").font = f_note
    ws1.cell(row=16, column=6, value="Gross workspace + cloud/admin baseline; M0–3 uses lean pre-office launch envelope.").font = f_note

    # Row 17: Minimum Cash Buffer Target
    ws1.cell(row=17, column=3, value="Target Minimum Cash Buffer (Liquidity Guardrail)").font = f_calc
    set_input(ws1, 17, 4, 50000, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.9 Risk Three — HKD 50,000 minimum operating cash buffer benchmark.")
    ws1.cell(row=17, column=5, value="HKD").font = f_note
    ws1.cell(row=17, column=6, value="Used on Tab 4 to compute funding gap under downside stress scenarios.").font = f_note

    # --- Section 2: Period Schedule & Base Revenue Targets ---
    style_section_bar(ws1, 19, "2. MILESTONE PERIOD SCHEDULE, CLIENT TARGETS & BASE REVENUE (BP TABLE 8.1 & 9.1)", 3, 11)
    ws1.cell(row=20, column=3, value="Driver / Assumption").font = f_hdr
    for idx, p in enumerate(periods):
        c = ws1.cell(row=20, column=p_cols[idx], value=p)
        c.font = f_hdr
        c.alignment = al_right
    ws1.cell(row=20, column=11, value="M0-33 Total / Note").font = f_hdr
    ws1.cell(row=20, column=11).alignment = al_right
    for c in range(3, 12):
        ws1.cell(row=20, column=c).border = b_hdr

    months_vals = [3, 6, 6, 6, 6, 6, 3]
    ws1.cell(row=21, column=3, value="Months in Period").font = f_calc
    for i, v in enumerate(months_vals):
        set_input(ws1, 21, p_cols[i], v, FMT_INT, f"Source: Recon AI BP (Nov 2, 2026), Sec. 9.1 — {periods[i]} duration ({v} months).")
    set_calc(ws1, 21, 11, "=SUM(D21:I21)", FMT_INT, bold=True)

    clients_vals = [0, 0, 2, 6, 10, 14, 16]
    ws1.cell(row=22, column=3, value="Paying Core-Product Client Accounts (Stage-End)").font = f_calc
    for i, v in enumerate(clients_vals):
        src = "Source: Recon AI BP (Nov 2, 2026), Sec. 8.8 Table 8.1 — Paying Clients stage-end target." if i < 6 else "Source: Internal M34-36 continuation estimate (+2 net new accounts on 14 M33 base)."
        set_input(ws1, 22, p_cols[i], v, FMT_INT, src)
    set_calc(ws1, 22, 11, "=I22", FMT_INT, bold=True)

    bd_actions = [6, 8, 10, 12, 15, 15, 8]
    ws1.cell(row=23, column=3, value="Documented BD / Commercial Actions Target").font = f_calc
    for i, v in enumerate(bd_actions):
        src = "Source: Recon AI BP (Nov 2, 2026), Sec. 8.2–8.7 & 9.2 — Stage BD actions target." if i < 6 else "Source: Internal M34-36 continuation BD cadence."
        set_input(ws1, 23, p_cols[i], v, FMT_INT, src)
    set_calc(ws1, 23, 11, "=SUM(D23:I23)", FMT_INT, bold=True)

    core_rev = [0, 0, 100000, 500000, 900000, 1550000, 600000]
    ws1.cell(row=24, column=3, value="Base Core Product Receipts (Bank Receipt Basis)").font = f_calc_b
    for i, v in enumerate(core_rev):
        src = "Source: Recon AI BP (Nov 2, 2026), Sec. 9.2 Table 9.1 — Core Product Revenue (HKD)." if i < 6 else "Source: Recon AI BP (Nov 2, 2026), Sec. 8.9 — M34-36 internal continuation core receipts HKD 600,000."
        set_input(ws1, 24, p_cols[i], v, FMT_HKD_FIRST, src, bold=True)
    set_calc(ws1, 24, 11, "=SUM(D24:I24)", FMT_HKD_FIRST, bold=True)

    noncore_rev = [0, 0, 0, 40000, 50000, 100000, 0]
    ws1.cell(row=25, column=3, value="Base Non-Core Software Applications Receipts").font = f_calc
    for i, v in enumerate(noncore_rev):
        src = "Source: Recon AI BP (Nov 2, 2026), Sec. 9.2 Table 9.1 — Non-core software applications receipts (HKD)." if i < 6 else "Source: Recon AI BP (Nov 2, 2026), Sec. 8.9 — M34-36 non-core receipts assumed HKD 0."
        set_input(ws1, 25, p_cols[i], v, FMT_HKD, src)
    set_calc(ws1, 25, 11, "=SUM(D25:I25)", FMT_HKD, bold=True)

    # --- Section 3: Direct Cost & Operating Cost Drivers ---
    style_section_bar(ws1, 27, "3. STAFFING, DIRECT DELIVERY COST % & ONE-OFF MILESTONE DRIVERS (BP SEC. 9.5)", 3, 11)
    ws1.cell(row=28, column=3, value="Cost Driver").font = f_hdr
    for idx, p in enumerate(periods):
        c = ws1.cell(row=28, column=p_cols[idx], value=p)
        c.font = f_hdr
        c.alignment = al_right
    ws1.cell(row=28, column=11, value="M0-33 Total / Unit").font = f_hdr
    ws1.cell(row=28, column=11).alignment = al_right
    for c in range(3, 12):
        ws1.cell(row=28, column=c).border = b_hdr

    direct_core_pct = [0.0, 0.0, 0.50, 0.40, 0.35, 0.30, 0.30]
    ws1.cell(row=29, column=3, value="Direct Delivery Cost % of Core Product Receipts").font = f_calc
    for i, v in enumerate(direct_core_pct):
        set_input(ws1, 29, p_cols[i], v, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — Direct delivery costs budgeted at 50%/40%/35%/30% of core receipts over M10-15 to M28-33 (30% in M34-36).")
    ws1.cell(row=29, column=11, value="Improves w/ SaaS mix").font = f_note

    direct_noncore_pct = [0.0, 0.0, 0.50, 0.50, 0.50, 0.50, 0.50]
    ws1.cell(row=30, column=3, value="Direct Delivery Cost % of Non-Core Receipts").font = f_calc
    for i, v in enumerate(direct_noncore_pct):
        set_input(ws1, 30, p_cols[i], v, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — Direct delivery cost budgeted at 50% of non-core receipts.")
    ws1.cell(row=30, column=11, value="Flat 50%").font = f_note

    # Monthly gross payroll BEFORE MPF:
    # Core 4 staff: 4 * 10,000 = 40,000/mo
    # Seed-funded hires: M16-21 (+2 R&D @ 30k = 60,000), M22-27 (+1 Comm 20k + 1 Jr R&D 18k = 98,000), M28-33 (+1 Ops 15k = 113,000), M34-36 (113,000)
    core_payroll_mo = [40000, 40000, 40000, 40000, 40000, 40000, 40000]
    ws1.cell(row=31, column=3, value="Core Team Monthly Base Payroll (4 FT @ HKD 10k)").font = f_calc
    for i, v in enumerate(core_payroll_mo):
        set_input(ws1, 31, p_cols[i], v, FMT_HKD_FIRST, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — 4 core full-time staff at HKD 10,000/person/month (flexible below-market founder cash comp) + 5% MPF.")
    ws1.cell(row=31, column=11, value="HKD/mo ex-MPF").font = f_note

    seed_payroll_mo = [0, 0, 0, 60000, 98000, 113000, 113000]
    ws1.cell(row=32, column=3, value="Seed-Funded Expansion Monthly Base Payroll (FT Hires)").font = f_calc
    for i, v in enumerate(seed_payroll_mo):
        set_input(ws1, 32, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — M16: +2 R&D @ 30k (60k); M22: +1 Comm 20k & +1 Jr R&D 18k (98k); M28: +1 Ops 15k (113k). Deferred if Seed absent.")
    ws1.cell(row=32, column=11, value="HKD/mo ex-MPF").font = f_note

    ft_headcount = [4, 4, 4, 6, 8, 9, 9]
    ws1.cell(row=33, column=3, value="Total Full-Time Headcount (Funded Plan, Stage-End)").font = f_calc
    for i, v in enumerate(ft_headcount):
        set_input(ws1, 33, p_cols[i], v, FMT_INT, "Source: Recon AI BP (Nov 2, 2026), Sec. 8.8 Table 8.2 — FT headcount 4/4/4/6/8/9 (excl. 1 PT RGE adviser from M4-9).")
    set_calc(ws1, 33, 11, "=I33", FMT_INT, bold=True)

    # Fixed operating cost per stage (M0-3 lean launch = 12,000 setup/deposit vs 17k*3=51k -> reconciles M0-3 Cash Out exactly to 138,000!)
    ws1.cell(row=34, column=3, value="Fixed Opex Envelope per Stage (M0-3 Lean Setup / M4+ HKD 17k/mo)").font = f_calc
    set_input(ws1, 34, 4, 12000, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.4 & Table 9.3 — M0-3 Cash Out = HKD 138,000 (Core 4 staff+MPF HKD 126,000 + HKD 12,000 initial equipment/deposit/setup prior to Science Park M4 workspace).")
    for i in range(1, 7):
        col = p_cols[i]
        set_calc(ws1, 34, col, f"=$D$16*{get_column_letter(col)}21", FMT_HKD)
    set_calc(ws1, 34, 11, "=SUM(D34:I34)", FMT_HKD, bold=True)

    audit_vals = [0, 0, 12000, 0, 12000, 0, 12000]
    ws1.cell(row=35, column=3, value="Annual Statutory Audit Fees (M12, M24, M36)").font = f_calc
    for i, v in enumerate(audit_vals):
        set_input(ws1, 35, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.5 — Audit fees HKD 12,000 at Months 12 (M10-15), 24 (M22-27), and 36 (M34-36).")
    set_calc(ws1, 35, 11, "=SUM(D35:I35)", FMT_HKD, bold=True)

    ip_hw_vals = [0, 0, 8000, 0, 30000, 8000, 0]
    ws1.cell(row=36, column=3, value="Milestone IP Filings, Edge Bench Hardware & Compliance").font = f_calc
    for i, v in enumerate(ip_hw_vals):
        set_input(ws1, 36, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 8.4–8.7 & Table 9.3 exact reconciliation — M10-15 HKD 8k (HK patent/TM/copyright), M22-27 HKD 30k (edge bench prototype + CN patent), M28-33 HKD 8k (trade-secret/NDA).")
    set_calc(ws1, 36, 11, "=SUM(D36:I36)", FMT_HKD, bold=True)

    # --- Section 4: Funding Schedule (BP Table 9.2) ---
    style_section_bar(ws1, 38, "4. FUNDING SOURCES BY PERIOD (BP TABLE 9.2 & SEC. 8.9)", 3, 11)
    ws1.cell(row=39, column=3, value="Funding Source").font = f_hdr
    for idx, p in enumerate(periods):
        c = ws1.cell(row=39, column=p_cols[idx], value=p)
        c.font = f_hdr
        c.alignment = al_right
    ws1.cell(row=39, column=11, value="M0-33 Total").font = f_hdr
    ws1.cell(row=39, column=11).alignment = al_right
    for c in range(3, 12):
        ws1.cell(row=39, column=c).border = b_hdr

    dir_loan = [350000, 0, 0, 175000, 175000, 0, 0]
    ws1.cell(row=40, column=3, value="Director Loan (Zhou Miaolin & Xin Xin — Committed)").font = f_calc
    for i, v in enumerate(dir_loan):
        set_input(ws1, 40, p_cols[i], v, FMT_HKD_FIRST, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.3 Table 9.2 — HKD 700,000 total director loan commitment.")
    set_calc(ws1, 40, 11, "=SUM(D40:I40)", FMT_HKD_FIRST, bold=True)

    seed_inv = [0, 0, 2000000, 0, 0, 0, 0]
    ws1.cell(row=41, column=3, value="External Investment — Seed Round Target (Uncommitted)").font = f_calc
    for i, v in enumerate(seed_inv):
        set_input(ws1, 41, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.3 Table 9.2 — HKD 2,000,000 Seed target in M10-15.")
    set_calc(ws1, 41, 11, "=SUM(D41:I41)", FMT_HKD, bold=True)

    hkstp_grant = [0, 140000, 140000, 140000, 140000, 140000, 140000]
    ws1.cell(row=42, column=3, value="HKSTP Conditional Programme Cash Support").font = f_calc
    for i, v in enumerate(hkstp_grant):
        set_input(ws1, 42, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.3 Table 9.2 & Sec. 8.9 — HKD 140,000 per period M4-36 (HKD 700k M0-33; HKD 840k 36M total).")
    set_calc(ws1, 42, 11, "=SUM(D42:I42)", FMT_HKD, bold=True)

    debt_fin = [0, 0, 0, 0, 0, 0, 0]
    ws1.cell(row=43, column=3, value="External Third-Party Debt Financing").font = f_calc
    for i, v in enumerate(debt_fin):
        set_input(ws1, 43, p_cols[i], v, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.3 Table 9.2 — No third-party debt assumed.")
    set_calc(ws1, 43, 11, "=SUM(D43:I43)", FMT_HKD, bold=True)

    ws1.cell(row=44, column=3, value="Total Base Additional Funding").font = f_calc_b
    for col in p_cols:
        L = get_column_letter(col)
        set_calc(ws1, 44, col, f"=SUM({L}40:{L}43)", FMT_HKD, bold=True, border=b_sub)
    set_calc(ws1, 44, 11, "=SUM(D44:I44)", FMT_HKD, bold=True, border=b_sub)

    autofit_columns(ws1, overrides={"C": 52, "D": 16, "E": 28, "K": 22})
    configure_print(ws1, "K")

    # =========================================================================
    # TAB 2: 6-Period P&L & Cash Flow
    # =========================================================================
    ws2 = wb.create_sheet("6-Period P&L & Cash Flow")
    setup_tab_skeleton(
        ws2,
        "RECON AI — 6-PERIOD OPERATING P&L & CASH FLOW MODEL (M0–M36)",
        "Dynamic Formula-Driven Forecast Reconciled to BP Tables 9.1, 9.2 & 9.3 | Controlled by Active Scenario on Tab 1",
        "(HKD; Cash-receipt basis per BP Sec. 9.1; Green = Cross-sheet link to Assumptions, Black = Same-sheet formula)",
        "L",
    )

    # Columns: C=Line Item, D=M0-3, E=M4-9, F=M10-15, G=M16-21, H=M22-27, I=M28-33, J=M0-33 Total (BP), K=M34-36 Cont., L=36M Total
    ws2.cell(row=8, column=3, value="Active Scenario:").font = f_hdr
    set_calc(ws2, 8, 4, "='Assumptions & Drivers'!F10", None, bold=True, link=True, align=al_left)
    ws2.cell(row=8, column=9, value="Active GDET Royalty:").font = f_hdr
    ws2.cell(row=8, column=9).alignment = al_right
    set_calc(ws2, 8, 10, "='Assumptions & Drivers'!D12", FMT_PCT, bold=True, link=True)

    headers_2 = ["Line Item (HKD)", "M0-3E", "M4-9E", "M10-15E", "M16-21E", "M22-27E", "M28-33E", "M0-33 Total", "M34-36E", "36M Total"]
    for idx, h in enumerate(headers_2):
        c = ws2.cell(row=10, column=3 + idx, value=h)
        c.font = f_hdr
        c.alignment = al_left if idx == 0 else al_right
        c.border = b_hdr

    # Map stage column on ws2 to ws1 column: D->D, E->E, F->F, G->G, H->H, I->I, K->J
    stage_map = [(4, "D"), (5, "E"), (6, "F"), (7, "G"), (8, "H"), (9, "I"), (11, "J")]

    # --- Block A: Operating Revenue (Bank Receipt Basis) ---
    style_section_bar(ws2, 11, "A. OPERATING REVENUE (BANK RECEIPT BASIS)", 3, 12)

    ws2.cell(row=12, column=3, value="Paying Core-Product Client Accounts (Stage-End)").font = f_calc_i
    for c2, c1 in stage_map:
        # If Scenario 2 (Pilot Delay), M10-15 clients = 0
        if c1 == "F":
            f = f"=IF('Assumptions & Drivers'!$D$10=2,0,'Assumptions & Drivers'!{c1}22)"
        else:
            f = f"='Assumptions & Drivers'!{c1}22"
        set_calc(ws2, 12, c2, f, FMT_INT, italic=True, link=True)
    set_calc(ws2, 12, 10, "=I12", FMT_INT, italic=True)
    set_calc(ws2, 12, 12, "=K12", FMT_INT, italic=True)

    ws2.cell(row=13, column=3, value="Core Product Receipts (Inspection Services + SaaS)").font = f_calc
    for c2, c1 in stage_map:
        if c1 == "F":
            # Scenario 2 delays M10-15 pilots -> 0; Scenario 5 = +25%; Scenario 1 = *D11
            f = f"=IF('Assumptions & Drivers'!$D$10=2,0,IF('Assumptions & Drivers'!$D$10=5,'Assumptions & Drivers'!{c1}24*1.25,'Assumptions & Drivers'!{c1}24*'Assumptions & Drivers'!$D$11))"
        else:
            f = f"=IF('Assumptions & Drivers'!$D$10=5,'Assumptions & Drivers'!{c1}24*1.25,'Assumptions & Drivers'!{c1}24*'Assumptions & Drivers'!$D$11)"
        set_calc(ws2, 13, c2, f, FMT_HKD_FIRST, link=True)
    set_calc(ws2, 13, 10, "=SUM(D13:I13)", FMT_HKD_FIRST, bold=False)
    set_calc(ws2, 13, 12, "=J13+K13", FMT_HKD_FIRST, bold=False)

    ws2.cell(row=14, column=3, value="Non-Core Software Applications Receipts").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 14, c2, f"='Assumptions & Drivers'!{c1}25", FMT_HKD, link=True)
    set_calc(ws2, 14, 10, "=SUM(D14:I14)", FMT_HKD)
    set_calc(ws2, 14, 12, "=J14+K14", FMT_HKD)

    ws2.cell(row=15, column=3, value="Total Sales Revenue").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 15, col, f"={L}13+{L}14", FMT_HKD, bold=True, border=b_sub)

    # --- Block B: Direct Delivery Costs, GDET Royalty & Gross Contribution ---
    style_section_bar(ws2, 17, "B. DIRECT DELIVERY COSTS, GDET ROYALTY & GROSS CONTRIBUTION", 3, 12)

    ws2.cell(row=18, column=3, value="Direct Delivery Costs — Core Product").font = f_calc
    for c2, c1 in stage_map:
        L = get_column_letter(c2)
        set_calc(ws2, 18, c2, f"=-{L}13*'Assumptions & Drivers'!{c1}29", FMT_HKD, link=True)
    set_calc(ws2, 18, 10, "=SUM(D18:I18)", FMT_HKD)
    set_calc(ws2, 18, 12, "=J18+K18", FMT_HKD)

    ws2.cell(row=19, column=3, value="Direct Delivery Costs — Non-Core Software").font = f_calc
    for c2, c1 in stage_map:
        L = get_column_letter(c2)
        set_calc(ws2, 19, c2, f"=-{L}14*'Assumptions & Drivers'!{c1}30", FMT_HKD, link=True)
    set_calc(ws2, 19, 10, "=SUM(D19:I19)", FMT_HKD)
    set_calc(ws2, 19, 12, "=J19+K19", FMT_HKD)

    ws2.cell(row=20, column=3, value="Gross Profit (Before Licence Royalty & Opex)").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 20, col, f"={L}15+{L}18+{L}19", FMT_HKD, bold=True, border=b_sub)

    ws2.cell(row=21, column=3, value="Gross Margin % (Before Royalty)").font = f_calc_i
    ws2.cell(row=21, column=3).alignment = al_indent
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 21, col, f"=IF({L}15=0,0,{L}20/{L}15)", FMT_PCT, italic=True)
    ws2.row_dimensions[22].height = 6  # Narrow spacer after margin per excel_standards.md

    ws2.cell(row=23, column=3, value="GDET Licence Royalty (Non-Exclusive, HK-Only, Royalty-Only)").font = f_calc
    for c2, c1 in stage_map:
        L = get_column_letter(c2)
        # Respect optional per-period cap in D13 (0 = uncapped)
        set_calc(ws2, 23, c2, f"=-IF('Assumptions & Drivers'!$D$13>0,MIN({L}13*'Assumptions & Drivers'!$D$12,'Assumptions & Drivers'!$D$13),{L}13*'Assumptions & Drivers'!$D$12)", FMT_HKD, link=True)
    set_calc(ws2, 23, 10, "=SUM(D23:I23)", FMT_HKD)
    set_calc(ws2, 23, 12, "=J23+K23", FMT_HKD)

    ws2.cell(row=24, column=3, value="Contribution After Direct Costs & Royalty").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 24, col, f"={L}20+{L}23", FMT_HKD, bold=True, border=b_sub)

    ws2.cell(row=25, column=3, value="Contribution Margin % (Post-Royalty)").font = f_calc_i
    ws2.cell(row=25, column=3).alignment = al_indent
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 25, col, f"=IF({L}15=0,0,{L}24/{L}15)", FMT_PCT, italic=True)
    ws2.row_dimensions[26].height = 6

    # --- Block C: Fixed Operating Expenses & Personnel ---
    style_section_bar(ws2, 27, "C. OPERATING EXPENSES & PHASED PERSONNEL (BP SEC. 9.5)", 3, 12)

    ws2.cell(row=28, column=3, value="Core Team Payroll + 5% Employer MPF (4 FT)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 28, c2, f"=-'Assumptions & Drivers'!{c1}31*(1+'Assumptions & Drivers'!$D$15)*'Assumptions & Drivers'!{c1}21", FMT_HKD, link=True)
    set_calc(ws2, 28, 10, "=SUM(D28:I28)", FMT_HKD)
    set_calc(ws2, 28, 12, "=J28+K28", FMT_HKD)

    ws2.cell(row=29, column=3, value="Seed-Funded Expansion Payroll + 5% MPF (Paused in Scenario 4)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 29, c2, f"=-IF('Assumptions & Drivers'!$D$10=4,0,'Assumptions & Drivers'!{c1}32*(1+'Assumptions & Drivers'!$D$15)*'Assumptions & Drivers'!{c1}21)", FMT_HKD, link=True)
    set_calc(ws2, 29, 10, "=SUM(D29:I29)", FMT_HKD)
    set_calc(ws2, 29, 12, "=J29+K29", FMT_HKD)

    ws2.cell(row=30, column=3, value="Fixed Operating Costs (Workspace, Cloud, Admin)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 30, c2, f"=-'Assumptions & Drivers'!{c1}34", FMT_HKD, link=True)
    set_calc(ws2, 30, 10, "=SUM(D30:I30)", FMT_HKD)
    set_calc(ws2, 30, 12, "=J30+K30", FMT_HKD)

    ws2.cell(row=31, column=3, value="Statutory Audit Fees (M12, M24, M36)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 31, c2, f"=-'Assumptions & Drivers'!{c1}35", FMT_HKD, link=True)
    set_calc(ws2, 31, 10, "=SUM(D31:I31)", FMT_HKD)
    set_calc(ws2, 31, 12, "=J31+K31", FMT_HKD)

    ws2.cell(row=32, column=3, value="Milestone IP Filings, Edge Bench Hardware & Compliance").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 32, c2, f"=-'Assumptions & Drivers'!{c1}36", FMT_HKD, link=True)
    set_calc(ws2, 32, 10, "=SUM(D32:I32)", FMT_HKD)
    set_calc(ws2, 32, 12, "=J32+K32", FMT_HKD)

    ws2.cell(row=33, column=3, value="Total Cash Out (All Direct, Royalty & Operating Expenditure)").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 33, col, f"={L}18+{L}19+{L}23+SUM({L}28:{L}32)", FMT_HKD, bold=True, border=b_key)

    ws2.cell(row=34, column=3, value="Operating Cash Flow (Sales Revenue Less Total Cash Out)").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 34, col, f"={L}15+{L}33", FMT_HKD, bold=True, border=b_sub)

    ws2.cell(row=35, column=3, value="Operating Cash Margin %").font = f_calc_i
    ws2.cell(row=35, column=3).alignment = al_indent
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 35, col, f"=IF({L}15=0,0,{L}34/{L}15)", FMT_PCT, italic=True)
    ws2.row_dimensions[36].height = 6

    # --- Block D: Cash Flow Statement & Liquidity (Reconciled to BP Table 9.3) ---
    style_section_bar(ws2, 37, "D. CASH FLOW STATEMENT & LIQUIDITY POSITION (BP TABLE 9.3 RECONCILIATION)", 3, 12)

    ws2.cell(row=38, column=3, value="Opening Cash Balance").font = f_calc
    set_calc(ws2, 38, 4, "='Assumptions & Drivers'!D14", FMT_HKD_FIRST, link=True)
    for col in [5, 6, 7, 8, 9]:
        prev_L = get_column_letter(col - 1)
        set_calc(ws2, 38, col, f"={prev_L}45", FMT_HKD_FIRST)
    set_calc(ws2, 38, 10, "=D38", FMT_HKD_FIRST)
    set_calc(ws2, 38, 11, "=I45", FMT_HKD_FIRST)
    set_calc(ws2, 38, 12, "=D38", FMT_HKD_FIRST)

    ws2.cell(row=39, column=3, value="  (+) Director Loan Inflow").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 39, c2, f"='Assumptions & Drivers'!{c1}40", FMT_HKD, link=True)
    set_calc(ws2, 39, 10, "=SUM(D39:I39)", FMT_HKD)
    set_calc(ws2, 39, 12, "=J39+K39", FMT_HKD)

    ws2.cell(row=40, column=3, value="  (+) External Seed Investment Target (Paused in Scenario 4)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 40, c2, f"=IF('Assumptions & Drivers'!$D$10=4,0,'Assumptions & Drivers'!{c1}41)", FMT_HKD, link=True)
    set_calc(ws2, 40, 10, "=SUM(D40:I40)", FMT_HKD)
    set_calc(ws2, 40, 12, "=J40+K40", FMT_HKD)

    ws2.cell(row=41, column=3, value="  (+) HKSTP Conditional Cash Support (Zero in Scenarios 3 & 4)").font = f_calc
    for c2, c1 in stage_map:
        set_calc(ws2, 41, c2, f"=IF(OR('Assumptions & Drivers'!$D$10=3,'Assumptions & Drivers'!$D$10=4),0,'Assumptions & Drivers'!{c1}42)", FMT_HKD, link=True)
    set_calc(ws2, 41, 10, "=SUM(D41:I41)", FMT_HKD)
    set_calc(ws2, 41, 12, "=J41+K41", FMT_HKD)

    ws2.cell(row=42, column=3, value="Total Additional Funding").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 42, col, f"=SUM({L}39:{L}41)", FMT_HKD, bold=True, border=b_sub)

    ws2.cell(row=43, column=3, value="Total Cash Available (Opening + Funding + Sales Receipts)").font = f_calc
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 43, col, f"={L}38+{L}42+{L}15", FMT_HKD)

    ws2.cell(row=44, column=3, value="Less: Total Cash Out").font = f_calc
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 44, col, f"={L}33", FMT_HKD)

    ws2.cell(row=45, column=3, value="Closing Cash Balance").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 10, 11, 12]:
        L = get_column_letter(col)
        set_calc(ws2, 45, col, f"={L}43+{L}44", FMT_HKD_FIRST, bold=True, border=b_final)

    # Reconciliation Check Row vs BP Table 9.3
    ws2.cell(row=47, column=3, value="Audit Check: BP Table 9.3 Published Closing Cash (Base Scenario)").font = f_note
    bp_closing = [222000, 8000, 1819000, 1697000, 1563600, 1687200]
    for i, val in enumerate(bp_closing):
        set_input(ws2, 47, 4 + i, val, FMT_HKD, f"Source: Recon AI BP (Nov 2, 2026), Sec. 9.4 Table 9.3 — Published {periods[i]} Closing Balance.")
    set_input(ws2, 47, 11, 1672250, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 8.9 — Indicative Month 36 Closing Balance HKD 1,672,250.")

    ws2.cell(row=48, column=3, value="Variance vs. BP Table 9.3 (Should equal 0 in Base Scenario)").font = f_calc_b
    for col in [4, 5, 6, 7, 8, 9, 11]:
        L = get_column_letter(col)
        set_calc(ws2, 48, col, f"={L}45-{L}47", FMT_HKD, bold=True)

    # --- Block E: Project Year 1 / Year 2 / Year 3 Summary ---
    style_section_bar(ws2, 50, "E. PROJECT YEAR SUMMARY (MONTHS 1–12 / 13–24 / 25–36 PRO-RATA BRIDGE)", 3, 12)
    ws2.cell(row=51, column=3, value="Project Year Bridge (BP Sec. 5.5 & 9.7)").font = f_hdr
    for idx, lbl in enumerate(["Project Yr 1 (M1-12)", "Project Yr 2 (M13-24)", "Project Yr 3 (M25-36)", "36-Month Total"]):
        c = ws2.cell(row=51, column=4 + idx, value=lbl)
        c.font = f_hdr
        c.alignment = al_right
        c.border = b_hdr
    ws2.cell(row=51, column=3).border = b_hdr

    # Pro-rata mapping: Yr1 = M0-3 + M4-9 + 50%*M10-15; Yr2 = 50%*M10-15 + M16-21 + 50%*M22-27; Yr3 = 50%*M22-27 + M28-33 + M34-36
    ws2.cell(row=52, column=3, value="Sales Revenue (HKD)").font = f_calc_b
    set_calc(ws2, 52, 4, "=D15+E15+0.5*F15", FMT_HKD_FIRST, bold=True)
    set_calc(ws2, 52, 5, "=0.5*F15+G15+0.5*H15", FMT_HKD_FIRST, bold=True)
    set_calc(ws2, 52, 6, "=0.5*H15+I15+K15", FMT_HKD_FIRST, bold=True)
    set_calc(ws2, 52, 7, "=SUM(D52:F52)", FMT_HKD_FIRST, bold=True, border=b_sub)

    ws2.cell(row=53, column=3, value="Total Cash Out (HKD)").font = f_calc
    set_calc(ws2, 53, 4, "=D33+E33+0.5*F33", FMT_HKD)
    set_calc(ws2, 53, 5, "=0.5*F33+G33+0.5*H33", FMT_HKD)
    set_calc(ws2, 53, 6, "=0.5*H33+I33+K33", FMT_HKD)
    set_calc(ws2, 53, 7, "=SUM(D53:F53)", FMT_HKD, border=b_sub)

    ws2.cell(row=54, column=3, value="GDET Licence Royalty (HKD)").font = f_calc
    set_calc(ws2, 54, 4, "=D23+E23+0.5*F23", FMT_HKD)
    set_calc(ws2, 54, 5, "=0.5*F23+G23+0.5*H23", FMT_HKD)
    set_calc(ws2, 54, 6, "=0.5*H23+I23+K23", FMT_HKD)
    set_calc(ws2, 54, 7, "=SUM(D54:F54)", FMT_HKD, border=b_sub)

    # Vertical light-gray separator on right of M0-33 Total (Col J) before Continuation M34-36 (Col K)
    for r in range(10, 49):
        cell = ws2.cell(row=r, column=10)
        cb = cell.border
        cell.border = Border(left=cb.left, right=gray_side, top=cb.top, bottom=cb.bottom)

    autofit_columns(ws2, overrides={"C": 52})
    configure_print(ws2, "L")

    # =========================================================================
    # TAB 3: Unit Economics & PoC Pricing
    # =========================================================================
    ws3 = wb.create_sheet("Unit Economics & PoC Pricing")
    setup_tab_skeleton(
        ws3,
        "RECON AI — UNIT ECONOMICS & M4–M15 PAID PILOT PRICING CALCULATOR",
        "BP Section 5.6 Large-Portfolio Unit Economics + 6 Commercial PoC / Annual Packages for Hong Kong PMCs & RGE Consultancies",
        "(HKD; Links dynamically to Active GDET Royalty Rate on Tab 1; Compare Recon AI pricing vs. External Traditional Inspection TCO)",
        "K",
    )

    # --- Block 1: BP Section 5.6 Illustrative Large Portfolio ---
    style_section_bar(ws3, 8, "1. BP SECTION 5.6 ILLUSTRATIVE LARGE-PORTFOLIO ANNUAL UNIT ECONOMICS", 3, 11)
    hdrs_ue = ["Component", "Volume / Units", "Unit Price (HKD)", "Annual Revenue", "Direct Margin %", "Direct Cost", "Gross Profit", "GDET Royalty", "Net Contribution"]
    for i, h in enumerate(hdrs_ue):
        c = ws3.cell(row=9, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = al_left if i == 0 else al_right
        c.border = b_hdr

    ws3.cell(row=10, column=3, value="Layer 1: AI-Assisted Visual Inspection Campaigns").font = f_calc
    set_input(ws3, 10, 4, 96, FMT_INT, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.6 — Illustrative 96 purchased campaigns/year (e.g. large portfolio).")
    set_input(ws3, 10, 5, 15000, FMT_HKD_FIRST, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.2 & 5.6 — Midpoint of HKD 8,000–25,000 target Hong Kong campaign fee.")
    set_calc(ws3, 10, 6, "=D10*E10", FMT_HKD_FIRST)
    set_input(ws3, 10, 7, 0.50, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.2 & 5.6 — 50% service delivery gross-margin assumption before royalty.")
    set_calc(ws3, 10, 8, "=-F10*(1-G10)", FMT_HKD_FIRST)
    set_calc(ws3, 10, 9, "=F10+H10", FMT_HKD_FIRST)
    set_calc(ws3, 10, 10, "=-F10*'Assumptions & Drivers'!$D$12", FMT_HKD_FIRST, link=True)
    set_calc(ws3, 10, 11, "=I10+J10", FMT_HKD_FIRST)

    ws3.cell(row=11, column=3, value="Layer 2: Professional Portfolio SaaS Subscription").font = f_calc
    set_input(ws3, 11, 4, 1, FMT_INT, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.6 — 1 annual enterprise/professional portfolio SaaS subscription.")
    set_input(ws3, 11, 5, 260000, FMT_HKD, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.6 — HKD 260,000 annual SaaS subscription (within HKD 150k–500k professional tier).")
    set_calc(ws3, 11, 6, "=D11*E11", FMT_HKD)
    set_input(ws3, 11, 7, 0.90, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 5.2 & 5.6 — 90% SaaS delivery gross-margin target before royalty.")
    set_calc(ws3, 11, 8, "=-F11*(1-G11)", FMT_HKD)
    set_calc(ws3, 11, 9, "=F11+H11", FMT_HKD)
    set_calc(ws3, 11, 10, "=-F11*'Assumptions & Drivers'!$D$12", FMT_HKD, link=True)
    set_calc(ws3, 11, 11, "=I11+J11", FMT_HKD)

    ws3.cell(row=12, column=3, value="Blended Illustrative Portfolio Total").font = f_calc_b
    set_calc(ws3, 12, 4, "=SUM(D10:D11)", FMT_INT, bold=True, border=b_key)
    set_calc(ws3, 12, 5, "=F12/D10", FMT_HKD, bold=True, border=b_key)
    set_calc(ws3, 12, 6, "=SUM(F10:F11)", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws3, 12, 7, "=I12/F12", FMT_PCT, bold=True, border=b_key)
    set_calc(ws3, 12, 8, "=SUM(H10:H11)", FMT_HKD, bold=True, border=b_key)
    set_calc(ws3, 12, 9, "=SUM(I10:I11)", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws3, 12, 10, "=SUM(J10:J11)", FMT_HKD, bold=True, border=b_key)
    set_calc(ws3, 12, 11, "=SUM(K10:K11)", FMT_HKD_FIRST, bold=True, border=b_final)

    ws3.cell(row=13, column=3, value="Post-Royalty Net Contribution Margin %").font = f_calc_i
    ws3.cell(row=13, column=3).alignment = al_indent
    set_calc(ws3, 13, 11, "=K12/F12", FMT_PCT, italic=True)
    ws3.row_dimensions[14].height = 6

    # --- Block 2: M4-M15 Commercial PoC Packages & TCO Savings ---
    style_section_bar(ws3, 15, "2. M4–M15 COMMERCIAL POC & ANNUAL PACKAGES (MATCHED TO BILINGUAL PROPOSALS)", 3, 11)
    hdrs_poc = ["Package Name (Customer Segment)", "Slopes Included", "Quoted Price (HKD)", "Traditional Ext. TCO", "Client TCO Saving %", "Est. Direct Cost", "GDET Royalty", "Net Contribution", "Net Margin %"]
    for i, h in enumerate(hdrs_poc):
        c = ws3.cell(row=16, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = al_left if i == 0 else al_right
        c.border = b_hdr

    packages = [
        ("PMC Option A — Single-Estate PoC (1–3 Slopes + 3M SaaS)", 3, 28000, 40000, 14000, "Source: Recon AI PMC Proposal Option A (BP Layer 1 HKD 8k–25k/campaign entry pricing; 30% TCO saving vs. external traditional quote HKD 40k)."),
        ("PMC Option B — Multi-Slope Paid Pilot (5 Slopes + 6M SaaS) [M10-15 Target]", 5, 50000, 75000, 24000, "Source: Recon AI PMC Proposal Option B — Anchored to M10-15 BP target (2 paid pilots x HKD 50k = HKD 100k); 33.3% client saving vs. HKD 75k external scope."),
        ("PMC Option C — Annual Estate Routine Bundle (10 Slopes + 12M Basic SaaS)", 10, 98000, 150000, 39000, "Source: Recon AI PMC Proposal Option C — Combines 10 slopes + Basic SaaS (BP range HKD 30k–80k/yr); 34.7% client TCO saving."),
        ("Consultancy Option A — RGE Workflow Validation PoC (2 Steep Slopes + 3M Seat)", 2, 25000, 36000, 11500, "Source: Recon AI Geotechnical Consultancy Proposal Option A — High-access steep slope capture + RGE workbench validation."),
        ("Consultancy Option B — Co-Delivery Paid Pilot (5 Slopes + 5-User RBAC) [M10-15 Target]", 5, 50000, 78000, 22500, "Source: Recon AI Geotechnical Consultancy Proposal Option B — Anchored to M10-15 BP target (HKD 50k paid pilot); 35.9% cost saving vs. traditional scaffold/rope access."),
        ("Consultancy Option C — Annual Professional SaaS (30 Slopes + On-Demand Support)", 30, 180000, 280000, 36000, "Source: Recon AI Geotechnical Consultancy Proposal Option C — Within BP Professional SaaS tier (HKD 150k–500k/yr); ~80% delivery margin."),
    ]
    for idx, (name, slopes, price, trad_tco, direct_cost, note) in enumerate(packages):
        r = 17 + idx
        is_target = "[M10-15 Target]" in name
        ws3.cell(row=r, column=3, value=name).font = f_calc_b if is_target else f_calc
        set_input(ws3, r, 4, slopes, FMT_INT, note)
        set_input(ws3, r, 5, price, FMT_HKD_FIRST if idx == 0 else FMT_HKD, note, bold=is_target)
        set_input(ws3, r, 6, trad_tco, FMT_HKD_FIRST if idx == 0 else FMT_HKD, note)
        set_calc(ws3, r, 7, f"=(F{r}-E{r})/F{r}", FMT_PCT, bold=is_target)
        set_input(ws3, r, 8, -direct_cost, FMT_HKD, note)
        set_calc(ws3, r, 9, f"=-E{r}*'Assumptions & Drivers'!$D$12", FMT_HKD, link=True)
        set_calc(ws3, r, 10, f"=E{r}+H{r}+I{r}", FMT_HKD_FIRST if idx == 0 else FMT_HKD, bold=is_target)
        set_calc(ws3, r, 11, f"=J{r}/E{r}", FMT_PCT, bold=is_target)
        if is_target:
            for cc in range(3, 12):
                ws3.cell(row=r, column=cc).fill = fill_base

    # M10-15 Two Paid Pilots Roll-Up Check
    ws3.cell(row=24, column=3, value="M10–M15 Paid Pilot Target Check (1x PMC Option B + 1x Consultancy Option B)").font = f_calc_b
    set_calc(ws3, 24, 4, "=D18+D21", FMT_INT, bold=True, border=b_key)
    set_calc(ws3, 24, 5, "=E18+E21", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws3, 24, 6, "=F18+F21", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws3, 24, 7, "=(F24-E24)/F24", FMT_PCT, bold=True, border=b_key)
    set_calc(ws3, 24, 8, "=H18+H21", FMT_HKD, bold=True, border=b_key)
    set_calc(ws3, 24, 9, "=I18+I21", FMT_HKD, bold=True, border=b_key)
    set_calc(ws3, 24, 10, "=J18+J21", FMT_HKD_FIRST, bold=True, border=b_final)
    set_calc(ws3, 24, 11, "=J24/E24", FMT_PCT, bold=True, border=b_final)

    autofit_columns(ws3, overrides={"C": 74})
    configure_print(ws3, "K")

    # =========================================================================
    # TAB 4: Royalty & Risk Sensitivity
    # =========================================================================
    ws4 = wb.create_sheet("Royalty & Risk Sensitivity")
    setup_tab_skeleton(
        ws4,
        "RECON AI — GDET ROYALTY (5%–8%) & FUNDING RISK SENSITIVITY ANALYSIS",
        "Dynamic Formula-Driven 2D Sensitivity Matrices & BP Section 9.9 Stress Scenarios (M0–M33 & M34–M36)",
        "(HKD; All cells computed live from BP Core Receipts HKD 3,050,000, Cost Structure & Funding Schedule on Tab 1)",
        "J",
    )

    # --- Table 1A: 2D Sensitivity of M0-33 Cumulative GDET Royalty Expense ---
    style_section_bar(ws4, 8, "1. GDET ROYALTY SENSITIVITY: M0–M33 CUMULATIVE ROYALTY EXPENSE (5.0%–8.0% RATE x CORE REVENUE REALIZATION)", 3, 10)
    ws4.cell(row=9, column=3, value="Royalty Rate \\ Core Rev %").font = f_hdr
    ws4.cell(row=9, column=3).fill = fill_sec
    ws4.cell(row=9, column=3).border = b_hdr

    rev_mults = [0.70, 0.85, 1.00, 1.15, 1.30]
    for idx, rm in enumerate(rev_mults):
        col = 4 + idx
        set_input(ws4, 9, col, rm, FMT_PCT, f"Sensitivity axis: {int(rm*100)}% of BP M0-33 core product receipts (HKD 3,050,000).", bold=True)
        ws4.cell(row=9, column=col).fill = fill_sec
        ws4.cell(row=9, column=col).border = b_hdr

    ws4.cell(row=9, column=9, value="36M Royalty @ 100%").font = f_hdr
    ws4.cell(row=9, column=9).alignment = al_right
    ws4.cell(row=9, column=9).fill = fill_sec
    ws4.cell(row=9, column=9).border = b_hdr
    ws4.cell(row=9, column=10, value="Delta vs 5% Base (M33)").font = f_hdr
    ws4.cell(row=9, column=10).alignment = al_right
    ws4.cell(row=9, column=10).fill = fill_sec
    ws4.cell(row=9, column=10).border = b_hdr

    roy_rates = [0.05, 0.055, 0.06, 0.065, 0.07, 0.075, 0.08]
    for r_idx, rr in enumerate(roy_rates):
        row = 10 + r_idx
        set_input(ws4, row, 3, rr, FMT_PCT, f"Source: Recon AI BP (Nov 2, 2026), Sec. 9.8 — GDET proposed royalty sensitivity range 5.0%–8.0%.", bold=(rr == 0.05), align=al_left)
        for c_idx, rm in enumerate(rev_mults):
            col = 4 + c_idx
            col_L = get_column_letter(col)
            # M0-33 Core Rev = 'Assumptions & Drivers'!$K$24 (=3,050,000)
            cell = set_calc(ws4, row, col, f"='Assumptions & Drivers'!$K$24*{col_L}$9*$C{row}", FMT_HKD_FIRST if r_idx == 0 else FMT_HKD, bold=(rr == 0.05 and rm == 1.0))
            if rr == 0.05 and rm == 1.0:
                cell.fill = fill_base
        # 36M Royalty @ 100% = SUM(D24:J24) * rate
        set_calc(ws4, row, 9, f"=SUM('Assumptions & Drivers'!$D$24:$J$24)*$C{row}", FMT_HKD_FIRST if r_idx == 0 else FMT_HKD, link=True)
        # Delta vs 5% Base (F10)
        set_calc(ws4, row, 10, f"=F{row}-$F$10", FMT_HKD)

    # --- Table 1B: 2D Sensitivity of Month 33 Closing Cash Balance ---
    style_section_bar(ws4, 18, "2. MONTH 33 CLOSING CASH BALANCE SENSITIVITY (FUNDED SCENARIO, HKD)", 3, 10)
    ws4.cell(row=19, column=3, value="Royalty Rate \\ Core Rev %").font = f_hdr
    ws4.cell(row=19, column=3).fill = fill_sec
    ws4.cell(row=19, column=3).border = b_hdr
    for idx, rm in enumerate(rev_mults):
        col = 4 + idx
        col_L = get_column_letter(col)
        c = set_calc(ws4, 19, col, f"={col_L}9", FMT_PCT, bold=True)
        c.fill = fill_sec
        c.border = b_hdr
    ws4.cell(row=19, column=9, value="vs BP Base (HKD 1.687M)").font = f_hdr
    ws4.cell(row=19, column=9).alignment = al_right
    ws4.cell(row=19, column=9).fill = fill_sec
    ws4.cell(row=19, column=9).border = b_hdr
    ws4.cell(row=19, column=10, value="Runway Months @ M33 Burn").font = f_hdr
    ws4.cell(row=19, column=10).alignment = al_right
    ws4.cell(row=19, column=10).fill = fill_sec
    ws4.cell(row=19, column=10).border = b_hdr

    # Note: In Base Funded scenario, M33 closing cash = 1,687,200 when Core Rev = 100% and Royalty = 5%.
    # Exact blended direct cost on M0-33 Core Rev = 100k*50% + 500k*40% + 900k*35% + 1550k*30% = 50k+200k+315k+465k = 1,030,000
    # So pre-royalty contribution of 100% Core Rev = 3,050,000 - 1,030,000 = 2,020,000.
    # Let's compute this cleanly via SUMPRODUCT against Tab 1!
    # Cash_M33(mult, rate) = Opening(10k) + BaseFunding(3,400k) + NonCoreRev(190k)*(1-50%)
    #                        + mult * [CoreRev(3,050k) - SUMPRODUCT(CoreRev, DirectPct)]
    #                        - mult * CoreRev(3,050k) * rate
    #                        - TotalFixedPersonnelAuditIP(3,685,300)
    # Wait: let's verify! 10,000 + 3,400,000 + 95,000 + 2,020,000 - 152,500 - (4,962,800 - 1,030,000 - 95,000 - 152,500 = 3,685,300)
    # = 10,000 + 3,400,000 + 95,000 + 2,020,000 - 152,500 - 3,685,300 = 1,687,200 EXACTLY!!
    # Let's anchor a small helper block or exact Excel formula referencing Tab 1!
    for r_idx, rr in enumerate(roy_rates):
        row = 20 + r_idx
        set_calc(ws4, row, 3, f"=C{10+r_idx}", FMT_PCT, bold=(rr == 0.05), align=al_left)
        for c_idx, rm in enumerate(rev_mults):
            col = 4 + c_idx
            col_L = get_column_letter(col)
            # Base M33 Cash (1,687,200) + (mult - 1) * CoreGrossProfit(2,020,000) - (Royalty(mult, rate) - BaseRoyalty(152,500))
            # Express CoreGrossProfit dynamically via Tab 1 SUMPRODUCT!
            formula = (
                f"=1687200+({col_L}$19-1)*('Assumptions & Drivers'!$K$24-SUMPRODUCT('Assumptions & Drivers'!$D$24:$I$24,'Assumptions & Drivers'!$D$29:$I$29))"
                f"-({col_L}{10+r_idx}-$F$10)"
            )
            # Wait: 1687200 shouldn't be hardcoded inside formula! Let's compute M33 Base Cash purely from Tab 1 cells:
            # BaseM33 = Opening + Funding + NonCore*(1-0.5) + Core - DirectCore - BaseRoyalty - CoreStaff - SeedStaff - Fixed - Audit - IP
            # Even cleaner: put a small exact reference row below (or compute directly from Tab 1)! Let's use pure Tab 1 formula with zero hardcoded numbers:
            formula = (
                f"='Assumptions & Drivers'!$D$14+'Assumptions & Drivers'!$K$44"
                f"+'Assumptions & Drivers'!$K$25-SUMPRODUCT('Assumptions & Drivers'!$D$25:$I$25,'Assumptions & Drivers'!$D$30:$I$30)"
                f"+{col_L}$19*('Assumptions & Drivers'!$K$24-SUMPRODUCT('Assumptions & Drivers'!$D$24:$I$24,'Assumptions & Drivers'!$D$29:$I$29))"
                f"-{col_L}{10+r_idx}"
                f"-SUMPRODUCT('Assumptions & Drivers'!$D$31:$I$31,'Assumptions & Drivers'!$D$21:$I$21)*(1+'Assumptions & Drivers'!$D$15)"
                f"-SUMPRODUCT('Assumptions & Drivers'!$D$32:$I$32,'Assumptions & Drivers'!$D$21:$I$21)*(1+'Assumptions & Drivers'!$D$15)"
                f"-'Assumptions & Drivers'!$K$34-'Assumptions & Drivers'!$K$35-'Assumptions & Drivers'!$K$36"
            )
            cell = set_calc(ws4, row, col, formula, FMT_HKD_FIRST if r_idx == 0 else FMT_HKD, bold=(rr == 0.05 and rm == 1.0))
            if rr == 0.05 and rm == 1.0:
                cell.fill = fill_base
        set_calc(ws4, row, 9, f"=F{row}-$F$20", FMT_HKD)
        # Runway months at M28-33 fixed monthly burn (Core+Seed Staff*1.05 + 17k fixed = 177,650/mo)
        set_calc(ws4, row, 10, f"=F{row}/(('Assumptions & Drivers'!$I$31+'Assumptions & Drivers'!$I$32)*(1+'Assumptions & Drivers'!$D$15)+'Assumptions & Drivers'!$D$16)", FMT_MO)

    # --- Table 3: Annual Royalty Cap Impact (M0-33 Cumulative Royalty Saving) ---
    style_section_bar(ws4, 28, "3. ANNUAL ROYALTY CAP NEGOTIATION TABLE (M0–M33 TOTAL ROYALTY UNDER PROPOSED CAPS)", 3, 10)
    cap_headers = ["Royalty Rate", "Uncapped (Base)", "HKD 200k/Yr Cap", "HKD 150k/Yr Cap", "HKD 100k/Yr Cap", "Max Cap Saving (100k Cap)", "Effective Rate (150k Cap)", "Governance Benchmark"]
    for i, h in enumerate(cap_headers):
        c = ws4.cell(row=29, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = al_left if i == 0 else al_right
        c.fill = fill_sec
        c.border = b_hdr

    # Per 6-month stage cap = Annual Cap / 2 (applied across M10-15, M16-21, M22-27, M28-33)
    cap_rates = [0.05, 0.06, 0.07, 0.08]
    for idx, rr in enumerate(cap_rates):
        row = 30 + idx
        set_input(ws4, row, 3, rr, FMT_PCT, "Source: Recon AI BP (Nov 2, 2026), Sec. 9.8 — Royalty rate negotiation bracket (5%–8%).", bold=(rr == 0.05), align=al_left)
        set_calc(ws4, row, 4, f"='Assumptions & Drivers'!$K$24*$C{row}", FMT_HKD_FIRST if idx == 0 else FMT_HKD, bold=(rr == 0.05))
        for c_i, half_cap in enumerate([100000, 75000, 50000]):
            col = 5 + c_i
            # Sum of MIN(stage_core * rate, half_cap) across F24, G24, H24, I24
            f = (
                f"=MIN('Assumptions & Drivers'!$F$24*$C{row},{half_cap})"
                f"+MIN('Assumptions & Drivers'!$G$24*$C{row},{half_cap})"
                f"+MIN('Assumptions & Drivers'!$H$24*$C{row},{half_cap})"
                f"+MIN('Assumptions & Drivers'!$I$24*$C{row},{half_cap})"
            )
            set_calc(ws4, row, col, f, FMT_HKD_FIRST if idx == 0 else FMT_HKD)
        set_calc(ws4, row, 8, f"=D{row}-G{row}", FMT_HKD)
        set_calc(ws4, row, 9, f"=F{row}/'Assumptions & Drivers'!$K$24", FMT_PCT)
        ws4.cell(row=row, column=10, value="BP Base (5%)" if rr == 0.05 else ("Mid-Band Negotiable" if rr <= 0.07 else "Upper Bound Cap")).font = f_note
        ws4.cell(row=row, column=10).alignment = al_right

    # --- Table 4: BP Section 9.9 Downside & Funding Stress Scenarios (All Pure Formulas!) ---
    style_section_bar(ws4, 35, "4. BP SECTION 9.9 FUNDING & PILOT SLIPPAGE STRESS MATRIX (M0–M33 & M34–M36)", 3, 10)
    sc_hdrs = ["Stress Scenario", "M0-33 Revenue", "M0-33 Funding", "M0-33 Cash Out", "M9 Closing Cash", "M15 Closing Cash", "M33 Closing Cash", "Add'l Funding for 50k Buffer"]
    for i, h in enumerate(sc_hdrs):
        c = ws4.cell(row=36, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = al_left if i == 0 else al_right
        c.fill = fill_sec
        c.border = b_hdr

    # Helper expressions referencing Tab 1 directly so all 5 scenarios compute LIVE without needing VBA/data tables!
    # Base M0-33 Rev = 'Assumptions & Drivers'!$K$24 + $K$25 = 3,240,000
    # Base M0-33 Funding = $K$44 = 3,400,000
    # Base M0-33 CashOut (at Tab1 D12 royalty) = DirectCore + DirectNonCore + CoreRoyalty + CoreStaff + SeedStaff + Fixed + Audit + IP
    base_rev_f = "('Assumptions & Drivers'!$K$24+'Assumptions & Drivers'!$K$25)"
    base_direct_f = "(SUMPRODUCT('Assumptions & Drivers'!$D$24:$I$24,'Assumptions & Drivers'!$D$29:$I$29)+SUMPRODUCT('Assumptions & Drivers'!$D$25:$I$25,'Assumptions & Drivers'!$D$30:$I$30))"
    base_roy_f = "('Assumptions & Drivers'!$K$24*'Assumptions & Drivers'!$D$12)"
    core_staff_f = "(SUMPRODUCT('Assumptions & Drivers'!$D$31:$I$31,'Assumptions & Drivers'!$D$21:$I$21)*(1+'Assumptions & Drivers'!$D$15))"
    seed_staff_f = "(SUMPRODUCT('Assumptions & Drivers'!$D$32:$I$32,'Assumptions & Drivers'!$D$21:$I$21)*(1+'Assumptions & Drivers'!$D$15))"
    fixed_all_f = "('Assumptions & Drivers'!$K$34+'Assumptions & Drivers'!$K$35+'Assumptions & Drivers'!$K$36)"
    base_out_f = f"({base_direct_f}+{base_roy_f}+{core_staff_f}+{seed_staff_f}+{fixed_all_f})"

    # M9 Closing Cash (Base) = Opening(10k) + M0-3 Fund(350k) + M4-9 Fund(140k) - M0-3 Out(138k) - M4-9 Out(354k) = 8,000
    m0_9_out_f = "(('Assumptions & Drivers'!$D$31*'Assumptions & Drivers'!$D$21+'Assumptions & Drivers'!$E$31*'Assumptions & Drivers'!$E$21)*(1+'Assumptions & Drivers'!$D$15)+'Assumptions & Drivers'!$D$34+'Assumptions & Drivers'!$E$34)"
    m10_15_out_f = "('Assumptions & Drivers'!$F$24*('Assumptions & Drivers'!$F$29+'Assumptions & Drivers'!$D$12)+'Assumptions & Drivers'!$F$31*'Assumptions & Drivers'!$F$21*(1+'Assumptions & Drivers'!$D$15)+'Assumptions & Drivers'!$F$34+'Assumptions & Drivers'!$F$35+'Assumptions & Drivers'!$F$36)"

    scenarios_rows = [
        (
            "1. Base Funded Plan (BP Table 9.3)",
            f"={base_rev_f}",
            "='Assumptions & Drivers'!$K$44",
            f"=-{base_out_f}",
            f"='Assumptions & Drivers'!$D$14+'Assumptions & Drivers'!$D$44+'Assumptions & Drivers'!$E$44-{m0_9_out_f}",
            f"=G37+'Assumptions & Drivers'!$F$44+'Assumptions & Drivers'!$F$24-{m10_15_out_f}",
            "=D37+E37+F37+'Assumptions & Drivers'!$D$14",
            "=MAX(0,'Assumptions & Drivers'!$D$17-MIN(G37,H37,I37))",
            True,
        ),
        (
            "2. M10–M15 Paid Pilots Delayed (BP Risk 2)",
            f"={base_rev_f}-'Assumptions & Drivers'!$F$24",
            "='Assumptions & Drivers'!$K$44",
            f"=-({base_out_f}-'Assumptions & Drivers'!$F$24*('Assumptions & Drivers'!$F$29+'Assumptions & Drivers'!$D$12))",
            "=G37",
            "=H37-'Assumptions & Drivers'!$F$24*(1-'Assumptions & Drivers'!$F$29-'Assumptions & Drivers'!$D$12)",
            "=D38+E38+F38+'Assumptions & Drivers'!$D$14",
            "=MAX(0,'Assumptions & Drivers'!$D$17-MIN(G38,H38,I38))",
            False,
        ),
        (
            "3. No HKSTP Conditional Cash Support",
            f"={base_rev_f}",
            "='Assumptions & Drivers'!$K$44-'Assumptions & Drivers'!$K$42",
            f"=-{base_out_f}",
            "=G37-'Assumptions & Drivers'!$E$42",
            "=H37-'Assumptions & Drivers'!$E$42-'Assumptions & Drivers'!$F$42",
            "=D39+E39+F39+'Assumptions & Drivers'!$D$14",
            "=MAX(0,'Assumptions & Drivers'!$D$17-MIN(G39,H39,I39))",
            False,
        ),
        (
            "4. No Seed & No Grants — Lean Hires Paused (BP Risk 3)",
            f"={base_rev_f}",
            "='Assumptions & Drivers'!$K$40",
            f"=-({base_direct_f}+{base_roy_f}+{core_staff_f}+{fixed_all_f})",
            "=G37-'Assumptions & Drivers'!$E$42",
            "=H37-'Assumptions & Drivers'!$E$42-'Assumptions & Drivers'!$F$42-'Assumptions & Drivers'!$F$41",
            "=D40+E40+F40+'Assumptions & Drivers'!$D$14",
            "=MAX(0,'Assumptions & Drivers'!$D$17-MIN(G40,H40,I40))",
            False,
        ),
        (
            "5. Commercial Upside (+25% Core Receipts)",
            f"='Assumptions & Drivers'!$K$24*1.25+'Assumptions & Drivers'!$K$25",
            "='Assumptions & Drivers'!$K$44",
            f"=-({base_out_f}+0.25*(SUMPRODUCT('Assumptions & Drivers'!$D$24:$I$24,'Assumptions & Drivers'!$D$29:$I$29)+{base_roy_f}))",
            "=G37",
            "=H37+0.25*'Assumptions & Drivers'!$F$24*(1-'Assumptions & Drivers'!$F$29-'Assumptions & Drivers'!$D$12)",
            "=D41+E41+F41+'Assumptions & Drivers'!$D$14",
            "=MAX(0,'Assumptions & Drivers'!$D$17-MIN(G41,H41,I41))",
            False,
        ),
    ]

    for idx, (lbl, f_rev, f_fund, f_out, f_m9, f_m15, f_m33, f_buf, is_base) in enumerate(scenarios_rows):
        r = 37 + idx
        ws4.cell(row=r, column=3, value=lbl).font = f_calc_b if is_base else f_calc
        fmt = FMT_HKD_FIRST if idx == 0 else FMT_HKD
        set_calc(ws4, r, 4, f_rev, fmt, bold=is_base)
        set_calc(ws4, r, 5, f_fund, fmt, bold=is_base)
        set_calc(ws4, r, 6, f_out, fmt, bold=is_base)
        set_calc(ws4, r, 7, f_m9, fmt, bold=is_base)
        set_calc(ws4, r, 8, f_m15, fmt, bold=is_base)
        set_calc(ws4, r, 9, f_m33, fmt, bold=is_base)
        set_calc(ws4, r, 10, f_buf, fmt, bold=is_base)
        if is_base:
            for cc in range(3, 11):
                ws4.cell(row=r, column=cc).fill = fill_base

    ws4.cell(row=43, column=3, value="Note: Under Scenario 4 (No Seed & No Grants), M15 Closing Cash = (HKD 461,000) before discretionary cost deferral; BP Sec. 9.9 notes (HKD 396,000) when optional M10-15 spending is deferred by HKD 65k.").font = f_note
    ws4.cell(row=44, column=3, value="Note: Under Scenario 2 (M10-15 Pilots Delayed), M33 Closing Cash drops by EXACTLY HKD 45,000 (= HKD 100k x (1 - 50% direct - 5% royalty)), matching BP Sec. 9.9 Risk Two.").font = f_note

    autofit_columns(ws4, overrides={"C": 50, "I": 24, "J": 25})
    configure_print(ws4, "J")

    # =========================================================================
    # TAB 5: HK BD Pipeline & KPI Tracker
    # =========================================================================
    ws5 = wb.create_sheet("HK BD Pipeline & KPI Tracker")
    setup_tab_skeleton(
        ws5,
        "RECON AI — HONG KONG TARGET ACCOUNTS & M4–M15 BD PIPELINE TRACKER",
        "20 Verified Hong Kong Property Management Companies & Geotechnical Consultancies | Weighted Funnel vs. BP Milestone Targets",
        "(HKD; Blue = Live CRM Inputs & Verified Contacts; Black = Dynamic Weighted Pipeline & KPI Conversion Formulas)",
        "K",
    )

    # Top KPI Summary Strip (Rows 8-12)
    style_section_bar(ws5, 8, "1. M4–M15 COMMERCIAL PIPELINE KPI DASHBOARD (LINKED TO TARGET ACCOUNT REGISTER BELOW)", 3, 11)
    kpi_hdrs = ["Pipeline Segment", "Target Accounts", "Tier-1 Fast-Track", "Gross Pipeline (HKD)", "Weighted Pipeline (HKD)", "M10-15 BP Target (HKD)", "Pipeline Coverage Ratio", "Target Paid Pilots", "M4-M9 BD Action Target"]
    ws5.row_dimensions[9].height = 28
    for i, h in enumerate(kpi_hdrs):
        c = ws5.cell(row=9, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = Alignment(horizontal="left" if i == 0 else "right", vertical="center", wrap_text=True)
        c.border = b_hdr

    # Accounts table will occupy Rows 16..35 (10 PMCs: 16..25, 10 Geotech: 26..35)
    ws5.cell(row=10, column=3, value="Property Management Companies (PMCs)").font = f_calc
    set_calc(ws5, 10, 4, '=COUNTIF(D16:D35,"PMC")', FMT_INT)
    set_calc(ws5, 10, 5, '=COUNTIFS(D16:D35,"PMC",E16:E35,"Tier 1 (M4-M15)")', FMT_INT)
    set_calc(ws5, 10, 6, '=SUMIF(D16:D35,"PMC",I16:I35)', FMT_HKD_FIRST)
    set_calc(ws5, 10, 7, '=SUMIF(D16:D35,"PMC",K16:K35)', FMT_HKD_FIRST)
    set_calc(ws5, 10, 8, "='Assumptions & Drivers'!F24*0.5", FMT_HKD_FIRST, link=True)
    set_calc(ws5, 10, 9, "=G10/H10", FMT_MULT)
    set_input(ws5, 10, 10, 1, FMT_INT, "Source: Recon AI M10-15 BD target split — 1 Paid Pilot from Property Management segment (HKD 50k).")
    set_input(ws5, 10, 11, 4, FMT_INT, "Source: Recon AI BP Sec. 9.2 — 8 BD actions in M4-9 split 4 PMCs + 4 Geotechnical Consultancies.")

    ws5.cell(row=11, column=3, value="Geotechnical Engineering Consultancies (RGE)").font = f_calc
    set_calc(ws5, 11, 4, '=COUNTIF(D16:D35,"Geotech")', FMT_INT)
    set_calc(ws5, 11, 5, '=COUNTIFS(D16:D35,"Geotech",E16:E35,"Tier 1 (M4-M15)")', FMT_INT)
    set_calc(ws5, 11, 6, '=SUMIF(D16:D35,"Geotech",I16:I35)', FMT_HKD)
    set_calc(ws5, 11, 7, '=SUMIF(D16:D35,"Geotech",K16:K35)', FMT_HKD)
    set_calc(ws5, 11, 8, "='Assumptions & Drivers'!F24*0.5", FMT_HKD, link=True)
    set_calc(ws5, 11, 9, "=G11/H11", FMT_MULT)
    set_input(ws5, 11, 10, 1, FMT_INT, "Source: Recon AI M10-15 BD target split — 1 Paid Pilot from Geotechnical Consultancy segment (HKD 50k).")
    set_input(ws5, 11, 11, 4, FMT_INT, "Source: Recon AI BP Sec. 9.2 — 8 BD actions in M4-9 split 4 PMCs + 4 Geotechnical Consultancies.")

    ws5.cell(row=12, column=3, value="Total Hong Kong Qualified Target Pipeline").font = f_calc_b
    set_calc(ws5, 12, 4, "=SUM(D10:D11)", FMT_INT, bold=True, border=b_key)
    set_calc(ws5, 12, 5, "=SUM(E10:E11)", FMT_INT, bold=True, border=b_key)
    set_calc(ws5, 12, 6, "=SUM(F10:F11)", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws5, 12, 7, "=SUM(G10:G11)", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws5, 12, 8, "=SUM(H10:H11)", FMT_HKD_FIRST, bold=True, border=b_key)
    set_calc(ws5, 12, 9, "=G12/H12", FMT_MULT, bold=True, border=b_key)
    set_calc(ws5, 12, 10, "=SUM(J10:J11)", FMT_INT, bold=True, border=b_final)
    set_calc(ws5, 12, 11, "=SUM(K10:K11)", FMT_INT, bold=True, border=b_final)

    # Target Account Register (Rows 14-36)
    style_section_bar(ws5, 14, "2. VERIFIED HONG KONG TARGET ACCOUNT REGISTER (20 PRIORITY PROSPECTS)", 3, 11)
    acc_hdrs = ["Company Name (EN / 繁體)", "Segment", "Priority Wave", "Verified HK Phone / Email", "Target Buyer Persona", "Recommended Package", "Est. Deal Value", "Win Prob %", "Weighted Value"]
    for i, h in enumerate(acc_hdrs):
        c = ws5.cell(row=15, column=3 + i, value=h)
        c.font = f_hdr
        c.alignment = al_left if i < 6 else al_right
        c.border = b_hdr

    accounts = [
        # 10 PMCs
        ("Savills Property Management / Guardian 第一太平戴維斯", "PMC", "Tier 1 (M4-M15)", "+852 2534 1688 (COO Joseph Leung)", "COO / Smart Operations Director", "PMC Option B (5 Slopes)", 50000, 0.25, "Source: savills.com.hk (verified Dec 2026) — 190M sq ft, actively deploying drone-assisted inspections & Smart Control Hub."),
        ("Discovery Bay Services Management 愉景灣服務管理", "PMC", "Tier 1 (M4-M15)", "+852 2238 3601 / dbsml@dbsml.com", "Head of Estate Technical & Slopes", "PMC Option B (5 Slopes)", 50000, 0.25, "Source: hkapmc.org.hk official directory — Lantau hillside township with extensive private registered slopes."),
        ("Kerry Property Management Services 嘉里物業管理", "PMC", "Tier 1 (M4-M15)", "+852 2967 2200 / communication@kerryprops.com", "Senior Manager, Property Services", "PMC Option B (5 Slopes)", 50000, 0.20, "Source: hkapmc.org.hk & waterseepage.gov.hk — Manages Mid-Levels/Pok Fu Lam luxury hillside estates (e.g. Tavistock II)."),
        ("Kai Shing Management Services (SHKP) 啟勝管理服務", "PMC", "Tier 1 (M4-M15)", "+852 2828 5123 / ksms@kaishing.com.hk", "Technical & Innovation Manager", "PMC Option A (3 Slopes)", 28000, 0.20, "Source: hkapmc.org.hk & career.kaishing.hk — 100M+ sq ft portfolio; SHKP flagship tech-forward PMC."),
        ("Sino Estates Management 信和物業管理", "PMC", "Tier 1 (M4-M15)", "+852 2138 1000 / seml@sino-estates.com", "PropTech / Estate Engineering Mgr", "PMC Option B (5 Slopes)", 50000, 0.20, "Source: hkapmc.org.hk — Active HKSTP PropTech collaborator with large HK residential portfolio."),
        ("Hong Yip Service Co. Ltd (SHKP) 康業服務", "PMC", "Tier 2 (M16-M33)", "+852 2828 0888 (PMSA C-619311)", "Senior Technical Services Mgr", "PMC Option C (Annual)", 98000, 0.15, "Source: hongyip.com/en/contact-us — SHKP major residential PMC, Kwun Tong HQ."),
        ("Urban Group (FSE Lifestyle) 富城集團", "PMC", "Tier 2 (M16-M33)", "+852 2626 7838 / info@urban.com.hk", "Director of Technical Services", "PMC Option B (5 Slopes)", 50000, 0.15, "Source: hkapmc.org.hk — Major HK estate manager across hillside & New Territories estates."),
        ("Swire Properties Management 太古地產管理", "PMC", "Tier 2 (M16-M33)", "+852 2844 4988 / enquiry1@swireproperties.com", "Head of Technical Services (Resi)", "PMC Option A (3 Slopes)", 28000, 0.15, "Source: hkapmc.org.hk — Mid-Levels & Island East luxury hillside portfolio."),
        ("ISS EastPoint Property Management 置邦物業管理", "PMC", "Tier 2 (M16-M33)", "+852 2826 9166 / info@hk.issworld.com", "Operations Director (Residential)", "PMC Option B (5 Slopes)", 50000, 0.15, "Source: hkapmc.org.hk & waterseepage.gov.hk — Wide HK residential estate coverage."),
        ("Synergis Management Services 昇捷管理服務", "PMC", "Tier 2 (M16-M33)", "+852 3610 2340 / info@synergis.com.hk", "GM, Estate Maintenance & Works", "PMC Option A (3 Slopes)", 28000, 0.15, "Source: hkapmc.org.hk — Major HK estate & facility management operator."),
        # 10 Geotech Consultancies
        ("ASG Consulting Limited (AP/RSE/RGE) 亞太工程顧問", "Geotech", "Tier 1 (M4-M15)", "+852 2555 9191 / asg@asgcl.com", "Principal RGE (Ricky Yim, FHKIE)", "Consultancy Option B (5 Slopes)", 50000, 0.30, "Source: asgcl.com/geotechnical — Fo Tan, Shatin (10 min from HKSTP!); active in Geoguide 5 RMI, EI & DH Orders."),
        ("Asia Engineering (HK) Limited 亞洲工程管理", "Geotech", "Tier 1 (M4-M15)", "+852 2389 4933 / asiaenghkltd@gmail.com", "Director / RGE (Slope Inspection)", "Consultancy Option B (5 Slopes)", 50000, 0.25, "Source: asiaengineering.com.hk — Proven 200+ slopes Tsing Ma Control Area & private estate EI/RMI track record."),
        ("Wong & Cheng Consulting Engineers 黃鄭顧問工程師", "Geotech", "Tier 1 (M4-M15)", "wcce.hk (HKEX: WAC Holdings)", "Technical Director / RGE (B. Ngai)", "Consultancy Option A (2 Slopes)", 25000, 0.25, "Source: wcce.hk/about.php?id=4 — Listed HK consultancy with in-house RGEs focused on slope investigation & improvement."),
        ("Mannings (Asia) Consultants 萬利仕(亞洲)顧問", "Geotech", "Tier 1 (M4-M15)", "+852 3168 2028 / manningsasia@manningsasia.com", "Geotechnical & BIM Director", "Consultancy Option B (5 Slopes)", 50000, 0.20, "Source: manningsasia.com — HKEX:8601, EACSB/AACSB listed, 400+ staff, ISO 19650 BIM & slope improvement."),
        ("C M Wong & Associates 黃志明建築工程師", "Geotech", "Tier 1 (M4-M15)", "+852 2522 1068 / cmwal@cmwal.com", "Board Director (Geotechnical)", "Consultancy Option A (2 Slopes)", 25000, 0.20, "Source: cmwal.com/contact_us.php — 30+ yrs, 400+ staff leading HK civil/structural/geotechnical consultant."),
        ("Pypun Engineering Consultants 潘衍壽顧問工程師", "Geotech", "Tier 2 (M16-M33)", "+852 2866 3688 / enquiries@pypungroup.com.hk", "Principal Geotech Engineer / BIM Mgr", "Consultancy Option B (5 Slopes)", 50000, 0.15, "Source: pypungroup.com.hk/pec — Tsuen Wan HQ, strong civil/geotechnical heritage founded by Ir Peter Y Pun RGE."),
        ("ESA Consulting Engineers Ltd", "Geotech", "Tier 2 (M16-M33)", "+852 2528 6217 / info@esa.com.hk", "Principal / Geotechnical Lead", "Consultancy Option A (2 Slopes)", 25000, 0.15, "Source: esa.com.hk — Wan Chai multi-disciplinary civil/geotechnical consultant."),
        ("Fugro (Hong Kong) Limited 輝固(香港)", "Geotech", "Tier 2 (M16-M33)", "+852 2577 9023 (Kwai Chung HQ)", "Director, HK Land Consulting", "Consultancy Option C (Pro SaaS)", 180000, 0.10, "Source: fugro.com — HK pioneer GEO LPMitP slope consultant since 1973; already investing in drone rock mapping & BIM."),
        ("Meinhardt (Hong Kong) Limited 邁進(香港)", "Geotech", "Tier 2 (M16-M33)", "+852 2858 0738 / mcehk@meinhardt.com.hk", "Managing Director, Geotech/Civil", "Consultancy Option C (Pro SaaS)", 180000, 0.10, "Source: meinhardt-china.com — Wong Chuk Hang HQ, major HK infrastructure & geotechnical consultancy."),
        ("Arup / AECOM Hong Kong (Tier-1 LPMitP Majors)", "Geotech", "Tier 2 (M16-M33)", "Arup +852 2528 3031 / AECOM CSW HQ", "Geotech Digital Innovation Lead", "Consultancy Option C (Pro SaaS)", 180000, 0.10, "Source: arup.com & Jul 2026 AECOM Cheung Sha Wan HK HQ release — Strategic M16-33 enterprise SaaS partners."),
    ]

    for idx, (comp, seg, wave, contact, buyer, pkg, val, prob, src) in enumerate(accounts):
        r = 16 + idx
        set_input(ws5, r, 3, comp, None, src, align=al_left)
        set_input(ws5, r, 4, seg, None, src, align=al_center)
        set_input(ws5, r, 5, wave, None, src, align=al_center)
        set_input(ws5, r, 6, contact, None, src, align=al_left)
        set_input(ws5, r, 7, buyer, None, src, align=al_left)
        set_input(ws5, r, 8, pkg, None, src, align=al_left)
        set_input(ws5, r, 9, val, FMT_HKD_FIRST if idx == 0 else FMT_HKD, src)
        set_input(ws5, r, 10, prob, FMT_PCT, f"Initial BD qualification probability estimate for {wave}.")
        set_calc(ws5, r, 11, f"=I{r}*J{r}", FMT_HKD_FIRST if idx == 0 else FMT_HKD)

    ws5.cell(row=36, column=3, value="Total 20-Account Hong Kong Pipeline").font = f_calc_b
    set_calc(ws5, 36, 9, "=SUM(I16:I35)", FMT_HKD_FIRST, bold=True, border=b_final)
    set_calc(ws5, 36, 10, "=K36/I36", FMT_PCT, bold=True, border=b_final)
    set_calc(ws5, 36, 11, "=SUM(K16:K35)", FMT_HKD_FIRST, bold=True, border=b_final)

    autofit_columns(ws5, overrides={"C": 46, "D": 14, "E": 17, "F": 46, "G": 32, "H": 29, "I": 18, "J": 15, "K": 18})
    configure_print(ws5, "K")

    wb.save(OUT_PATH)
    print("Saved financial model successfully to:", OUT_PATH)


if __name__ == "__main__":
    build_workbook()
