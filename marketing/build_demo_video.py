#!/usr/bin/env python3
"""
Recon AI — 2-Minute Product Launch Demo Video Builder (1920x1080, 30fps, H.264 + AAC)
Combines real Recon AI v2.0 screenshots, official brand logos, curated HK slope defect photos,
7 Mandarin studio TTS narration clips, subtle corporate-tech BGM with voice-aware ducking,
smooth Ken Burns motion + crossfades, and crisp broadcast CJK subtitles.
"""

import math
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path("/home/ubuntu/reconai")
SHOWCASE = ROOT / "client/public/showcase"
BRAND = ROOT / "client/public/brand"
AUDIO_DIR = ROOT / "marketing/audio"
OUT_DIR = ROOT / "marketing"
PUBLIC_MEDIA = ROOT / "client/public/media"

OUT_MP4 = OUT_DIR / "ReconAI_Product_Demo_2min.mp4"
PUBLIC_MP4 = PUBLIC_MEDIA / "ReconAI_Product_Demo_2min.mp4"
OUT_SRT = OUT_DIR / "ReconAI_Product_Demo_2min.srt"
MASTER_WAV = AUDIO_DIR / "master_mix.wav"

W, H = 1920, 1080
FPS = 30

# Official Recon AI Brand Palette
NAVY = (8, 18, 36)
NAVY_ELEV = (16, 35, 66)
BLUE = (3, 130, 249)
CYAN = (56, 189, 248)
WHITE = (255, 255, 255)
SLATE_LIGHT = (203, 213, 225)
SLATE_MID = (148, 163, 184)
BORDER_NAVY = (29, 56, 96)
EMERALD = (16, 185, 129)

FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FONT_MED = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"
FONT_REG = "/usr/share/fonts/opentype/noto/NotoSansCJKsc-Light.otf"


def load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    path = FONT_BOLD if bold else FONT_MED
    try:
        # Index 2 is typically SC in NotoSansCJK TTC; fallback to 0 if needed
        return ImageFont.truetype(path, size=size, index=2)
    except Exception:
        try:
            return ImageFont.truetype(path, size=size, index=0)
        except Exception:
            return ImageFont.truetype(FONT_REG, size=size)


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def draw_rounded_rect(draw: ImageDraw.ImageDraw, xy, radius: int, fill=None, outline=None, width: int = 1):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def fit_cover(img: Image.Image, tw: int, th: int) -> Image.Image:
    iw, ih = img.size
    scale = max(tw / iw, th / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - tw) // 2
    y0 = (nh - th) // 2
    return resized.crop((x0, y0, x0 + tw, y0 + th))


def fit_contain(img: Image.Image, tw: int, th: int) -> Image.Image:
    iw, ih = img.size
    scale = min(tw / iw, th / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    return img.resize((nw, nh), Image.Resampling.LANCZOS)


def make_grid_bg() -> Image.Image:
    base = Image.new("RGB", (W, H), NAVY)
    draw = ImageDraw.Draw(base)
    # Subtle radial glow top-right & bottom-left
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    for r in range(620, 40, -35):
        alpha = int(14 * (1 - r / 650))
        gdraw.ellipse((W - 420 - r, -120 - r, W - 420 + r, -120 + r), fill=(3, 130, 249, alpha))
        gdraw.ellipse((240 - r, H + 80 - r, 240 + r, H + 80 + r), fill=(56, 189, 248, int(alpha * 0.7)))
    base = Image.alpha_composite(base.convert("RGBA"), glow).convert("RGB")
    draw = ImageDraw.Draw(base)
    # Fine engineering grid
    for x in range(0, W, 80):
        draw.line([(x, 0), (x, H)], fill=(14, 30, 56), width=1)
    for y in range(0, H, 80):
        draw.line([(0, y), (W, y)], fill=(14, 30, 56), width=1)
    return base


GRID_BG = make_grid_bg()
LOGO_DARK = Image.open(BRAND / "reconai-horizontal-dark.png").convert("RGBA")


def paste_logo(canvas: Image.Image, x: int, y: int, target_h: int):
    lw, lh = LOGO_DARK.size
    nw = int(round(lw * (target_h / lh)))
    logo_r = LOGO_DARK.resize((nw, target_h), Image.Resampling.LANCZOS)
    canvas.paste(logo_r, (x, y), logo_r)
    return nw


def make_dark_vignette(w: int, h: int, top_alpha: int = 165, bottom_alpha: int = 215) -> Image.Image:
    v = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(v)
    for y in range(h):
        if y < h * 0.35:
            a = int(top_alpha * (1.0 - y / (h * 0.35)))
        elif y > h * 0.55:
            a = int(bottom_alpha * ((y - h * 0.55) / (h * 0.45)))
        else:
            a = 38
        draw.line([(0, y), (w, y)], fill=(8, 18, 36, a))
    return v


VIGNETTE_1080 = make_dark_vignette(W, H)


def draw_header_bar(canvas: Image.Image, chapter_idx: int, total_chapters: int, section_tag: str):
    rgba = canvas.convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    # Subtle top bar pill
    draw_rounded_rect(od, (56, 34, 490, 94), radius=12, fill=(8, 18, 36, 195), outline=(29, 56, 96, 220), width=1)
    rgba = Image.alpha_composite(rgba, overlay)
    paste_logo(rgba, 74, 44, 40)

    # Right chapter chip
    overlay2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od2 = ImageDraw.Draw(overlay2)
    f_tag = load_font(22, bold=True)
    chip_text = f"0{chapter_idx} / 0{total_chapters}  ·  {section_tag}"
    tw = od2.textlength(chip_text, font=f_tag)
    x1 = W - 56
    x0 = int(x1 - tw - 48)
    draw_rounded_rect(od2, (x0, 38, x1, 88), radius=24, fill=(8, 18, 36, 205), outline=(56, 189, 248, 130), width=2)
    od2.text((x0 + 24, 48), chip_text, font=f_tag, fill=(56, 189, 248, 255))
    rgba = Image.alpha_composite(rgba, overlay2)
    return rgba.convert("RGB")


def build_ui_showcase_canvas(
    screenshot_path: Path,
    badge: str,
    title: str,
    bullets: list[str],
    route_label: str,
    chapter_idx: int,
    section_tag: str,
) -> tuple[Image.Image, Image.Image]:
    """
    Returns (bg_layer, screenshot_img_for_subtle_zoom) OR builds a crisp overscaled composite.
    We build an executive split layout: left side crisp UI bezel screenshot (64%), right side spec card (33%).
    """
    canvas = GRID_BG.copy()
    canvas = draw_header_bar(canvas, chapter_idx, 7, section_tag)
    draw = ImageDraw.Draw(canvas)

    # Left: Browser Window Frame (x: 56..1260, y: 122..905)
    fx0, fy0, fx1, fy1 = 56, 122, 1266, 906
    draw_rounded_rect(draw, (fx0, fy0, fx1, fy1), radius=18, fill=(11, 24, 46), outline=(38, 76, 128), width=2)
    # Top browser chrome bar
    draw_rounded_rect(draw, (fx0 + 2, fy0 + 2, fx1 - 2, fy0 + 44), radius=16, fill=(16, 35, 66))
    # Window dots
    for idx, col in enumerate([(239, 68, 68), (245, 158, 11), (16, 185, 129)]):
        cx = fx0 + 24 + idx * 20
        draw.ellipse((cx - 5, fy0 + 18, cx + 5, fy0 + 28), fill=col)
    f_mono = load_font(18, bold=False)
    draw.text((fx0 + 96, fy0 + 12), f"Recon AI v2.0  ·  {route_label}", font=f_mono, fill=SLATE_LIGHT)
    draw.text((fx1 - 190, fy0 + 12), "LIVE INTERFACE", font=load_font(17, bold=True), fill=CYAN)

    # Screenshot inside window
    shot = Image.open(screenshot_path).convert("RGB")
    box_w = (fx1 - fx0) - 24
    box_h = (fy1 - (fy0 + 48)) - 18
    fitted = fit_contain(shot, box_w, box_h)
    sx = fx0 + 12 + (box_w - fitted.size[0]) // 2
    sy = fy0 + 50 + (box_h - fitted.size[1]) // 2
    canvas.paste(fitted, (sx, sy))

    # Right: Engineering Spec Panel (x: 1300..1864, y: 122..906)
    rx0, ry0, rx1, ry1 = 1300, 122, 1864, 906
    draw_rounded_rect(draw, (rx0, ry0, rx1, ry1), radius=18, fill=(13, 28, 52), outline=(29, 56, 96), width=2)
    # Top cyan accent strip
    draw.rectangle((rx0 + 24, ry0 + 24, rx0 + 104, ry0 + 30), fill=BLUE)

    f_badge = load_font(21, bold=True)
    f_title = load_font(36, bold=True)
    f_bullet = load_font(24, bold=False)

    draw.text((rx0 + 28, ry0 + 48), badge, font=f_badge, fill=CYAN)

    # Wrap title cleanly
    y_cur = ry0 + 96
    for line in wrap_text(title, f_title, (rx1 - rx0) - 56):
        draw.text((rx0 + 28, y_cur), line, font=f_title, fill=WHITE)
        y_cur += 50

    y_cur += 22
    draw.line([(rx0 + 28, y_cur), (rx1 - 28, y_cur)], fill=BORDER_NAVY, width=2)
    y_cur += 32

    for b in bullets:
        draw.ellipse((rx0 + 30, y_cur + 11, rx0 + 42, y_cur + 23), fill=BLUE)
        lines = wrap_text(b, f_bullet, (rx1 - rx0) - 86)
        for ln in lines:
            draw.text((rx0 + 56, y_cur), ln, font=f_bullet, fill=SLATE_LIGHT)
            y_cur += 38
        y_cur += 20

    # Bottom compliance chip inside right panel
    draw_rounded_rect(draw, (rx0 + 28, ry1 - 88, rx1 - 28, ry1 - 28), radius=12, fill=(16, 35, 66), outline=(3, 130, 249), width=1)
    draw.text((rx0 + 48, ry1 - 71), "GEO Geoguide 5  ·  DJI Enterprise", font=load_font(20, bold=True), fill=CYAN)

    return canvas, shot


def wrap_text(text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    dummy = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    lines: list[str] = []
    cur = ""
    for ch in text:
        test = cur + ch
        if dummy.textlength(test, font=font) <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def build_hero_backdrop(img_path: Path, darken: float = 0.48) -> Image.Image:
    # Overscale 1.14x so Ken Burns zoom/pan stays razor sharp
    ow, oh = int(W * 1.14), int(H * 1.14)
    im = fit_cover(Image.open(img_path).convert("RGB"), ow, oh)
    dark = Image.new("RGB", (ow, oh), NAVY)
    return Image.blend(im, dark, darken)


def render_ken_burns_frame(overscaled: Image.Image, progress: float, zoom_start=1.0, zoom_end=1.10, pan_x=(0.0, 0.0), pan_y=(0.0, 0.0)) -> Image.Image:
    p = ease_in_out(progress)
    z = zoom_start + (zoom_end - zoom_start) * p
    ow, oh = overscaled.size
    cw = int(round(ow / z))
    ch = int(round(oh / z))
    # Keep 16:9 crop
    if cw / ch > W / H:
        cw = int(round(ch * W / H))
    else:
        ch = int(round(cw * H / W))
    max_dx = max(0, ow - cw)
    max_dy = max(0, oh - ch)
    px = pan_x[0] + (pan_x[1] - pan_x[0]) * p
    py = pan_y[0] + (pan_y[1] - pan_y[0]) * p
    x0 = int(round(max_dx * (0.5 + px)))
    y0 = int(round(max_dy * (0.5 + py)))
    x0 = max(0, min(max_dx, x0))
    y0 = max(0, min(max_dy, y0))
    crop = overscaled.crop((x0, y0, x0 + cw, y0 + ch))
    return crop.resize((W, H), Image.Resampling.BILINEAR)


def make_scene1a_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ov = Image.alpha_composite(ov, VIGNETTE_1080)
    d = ImageDraw.Draw(ov)

    # Top badge
    draw_rounded_rect(d, (88, 178, 700, 228), radius=24, fill=(3, 130, 249, 45), outline=(56, 189, 248, 190), width=2)
    d.text((116, 189), "HONG KONG SLOPE SAFETY  ·  GEOGUIDE 5 RMI", font=load_font(22, bold=True), fill=(56, 189, 248, 255))

    # Big headline
    d.text((88, 258), "香港人造斜坡排水系统", font=load_font(76, bold=True), fill=(255, 255, 255, 255))
    d.text((88, 354), "面临极端暴雨与高陡地形挑战", font=load_font(62, bold=True), fill=(56, 189, 248, 255))

    # 3 KPI Cards
    cards = [
        ("61,000+", "全港登记人造斜坡", "削土坡 / 填土坡 / 挡土墙"),
        ("~22,000", "私人与混合责任斜坡", "业主与物管承担日常巡检责任"),
        ("600+", "2023 暴雨山泥倾泻报告", "排水堵塞为关键可见诱因"),
    ]
    for i, (num, lbl, sub) in enumerate(cards):
        cx0 = 88 + i * 580
        cy0 = 510
        draw_rounded_rect(d, (cx0, cy0, cx0 + 540, cy0 + 230), radius=18, fill=(8, 18, 36, 215), outline=(56, 189, 248, 120), width=2)
        d.text((cx0 + 34, cy0 + 28), num, font=load_font(64, bold=True), fill=(56, 189, 248, 255))
        d.text((cx0 + 34, cy0 + 116), lbl, font=load_font(28, bold=True), fill=(255, 255, 255, 255))
        d.text((cx0 + 34, cy0 + 162), sub, font=load_font(21, bold=False), fill=(203, 213, 225, 255))

    return ov


def make_scene1b_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ov = Image.alpha_composite(ov, VIGNETTE_1080)
    d = ImageDraw.Draw(ov)

    draw_rounded_rect(d, (88, 210, 1140, 740), radius=22, fill=(8, 18, 36, 210), outline=(56, 189, 248, 110), width=2)
    d.text((132, 252), "传统人工攀爬巡检三大瓶颈", font=load_font(48, bold=True), fill=(255, 255, 255, 255))
    items = [
        ("01", "高陡斜坡安全风险", "暴雨后坡面湿滑陡峭，人工攀爬或搭架隐患突出"),
        ("02", "高位密林难以触达", "高位 U 型渠、阶梯渠与挡土墙泄水孔存在视觉盲区"),
        ("03", "记录分散难以复核", "相片与历史期次脱节，难以快速核实清淤成效与留痕"),
    ]
    for i, (code, t, desc) in enumerate(items):
        yy = 348 + i * 118
        draw_rounded_rect(d, (132, yy, 206, yy + 54), radius=10, fill=(3, 130, 249, 230))
        d.text((150, yy + 11), code, font=load_font(26, bold=True), fill=(255, 255, 255, 255))
        d.text((228, yy - 2), t, font=load_font(30, bold=True), fill=(56, 189, 248, 255))
        d.text((228, yy + 38), desc, font=load_font(23, bold=False), fill=(226, 232, 240, 255))
    return ov


def make_scene2a_overlay() -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ov = Image.alpha_composite(ov, VIGNETTE_1080)
    d = ImageDraw.Draw(ov)

    # Center-left executive hero card
    draw_rounded_rect(d, (96, 220, 1280, 740), radius=24, fill=(8, 18, 36, 215), outline=(3, 130, 249, 190), width=2)
    paste_logo(ov, 140, 266, 78)
    d.text((140, 376), "香港智能斜坡排水巡检与养护管理平台", font=load_font(50, bold=True), fill=(255, 255, 255, 255))
    d.text((140, 456), "专为大疆行业无人机打造  ·  对标土力工程处《岩土指南第五册》", font=load_font(28, bold=False), fill=(56, 189, 248, 255))

    pills = ["DJI Matrice 4E / M3E / M350 RTK", "Geoguide 5 RMI 合规闭环", "全流程数字化留痕"]
    px = 140
    for p in pills:
        f_p = load_font(22, bold=True)
        pw = int(d.textlength(p, font=f_p)) + 44
        draw_rounded_rect(d, (px, 550, px + pw, 604), radius=12, fill=(16, 35, 66, 240), outline=(56, 189, 248, 140), width=1)
        d.text((px + 22, 563), p, font=f_p, fill=(255, 255, 255, 255))
        px += pw + 18

    d.text((140, 646), "Joyelle Asia Limited（傲怡亚洲有限公司）  ·  Recon AI v2.0", font=load_font(22, bold=False), fill=(148, 163, 184, 255))
    return ov


def make_scene3b_canvas() -> Image.Image:
    # Isometric 3D scan showcase + extracted 3D vector badges
    canvas = GRID_BG.copy()
    canvas = draw_header_bar(canvas, 3, 7, "三维矢量自动提取")
    draw = ImageDraw.Draw(canvas)

    # Left: Isometric 3D slope scan image
    iso = Image.open(SHOWCASE / "isometric_3d_scan.png").convert("RGB")
    fx0, fy0, fx1, fy1 = 56, 126, 1220, 898
    draw_rounded_rect(draw, (fx0, fy0, fx1, fy1), radius=20, fill=(11, 24, 46), outline=(56, 189, 248), width=2)
    fitted = fit_cover(iso, (fx1 - fx0) - 16, (fy1 - fy0) - 16)
    canvas.paste(fitted, (fx0 + 8, fy0 + 8))

    # Right: Vector extraction spec panel
    rx0, ry0, rx1, ry1 = 1260, 126, 1864, 898
    draw_rounded_rect(draw, (rx0, ry0, rx1, ry1), radius=20, fill=(13, 28, 52), outline=BORDER_NAVY, width=2)
    draw.text((rx0 + 32, ry0 + 36), "RECON3D VECTOR ENGINE", font=load_font(21, bold=True), fill=CYAN)
    draw.text((rx0 + 32, ry0 + 76), "自动提取排水三维矢量", font=load_font(40, bold=True), fill=WHITE)

    classes = [
        ("坡顶 / 平台 U 型渠", "LineStringZ · 法向矢量采样"),
        ("斜坡阶梯排水渠", "LineStringZ · 坡度自适应跟踪"),
        ("集水井与转角节点", "PolygonZ · 悬停俯拍点位"),
        ("挡土墙泄水孔阵列", "MultiPointZ · 贴面近距拍摄"),
        ("OGC 3D Tiles 1.1", "一键发布至 CesiumJS 底座"),
    ]
    for i, (name, sub) in enumerate(classes):
        yy = ry0 + 168 + i * 112
        draw_rounded_rect(draw, (rx0 + 32, yy, rx1 - 32, yy + 92), radius=14, fill=(16, 35, 66), outline=(38, 76, 128), width=1)
        draw.rectangle((rx0 + 32, yy + 14, rx0 + 38, yy + 78), fill=BLUE)
        draw.text((rx0 + 56, yy + 14), name, font=load_font(26, bold=True), fill=WHITE)
        draw.text((rx0 + 56, yy + 52), sub, font=load_font(20, bold=False), fill=CYAN)

    return canvas


def make_scene5b_defects_gallery() -> Image.Image:
    canvas = GRID_BG.copy()
    canvas = draw_header_bar(canvas, 5, 7, "五大表面可见排水缺陷")
    draw = ImageDraw.Draw(canvas)

    draw.text((64, 124), "聚焦香港斜坡五大表面可见排水缺陷", font=load_font(46, bold=True), fill=WHITE)
    draw.text((64, 186), "YOLOE-11s 实时定位 + 多模态大模型语义复核  ·  每项输出均带边界框与不可观察项提示", font=load_font(24, bold=False), fill=CYAN)

    cards = [
        ("CAT-01", "淤积 Siltation", "U 型渠底泥沙淤积缩减过水断面", SHOWCASE / "siltation_channel_19691d46.jpg"),
        ("CAT-02", "植被侵入 Vegetation", "杂草藤蔓遮蔽渠道与排水口", SHOWCASE / "hk_uchannel_veg_91a147aa.jpg"),
        ("CAT-03", "杂物堆积 Debris", "枯枝落叶垃圾堵塞集水井格栅", SHOWCASE / "debris_catchpit_aa445e3e.jpg"),
        ("CAT-04", "沟渠开裂 Cracking", "混凝土渠壁裂缝或接缝破损", SHOWCASE / "channel_crack_8df7c3fc.jpg"),
        ("CAT-05", "泄水孔堵塞 Weephole", "孔口苔藓泥块封堵与渗流渍迹", SHOWCASE / "weephole_moss_53823cd0.jpg"),
    ]
    cw = 342
    gap = 20
    start_x = (W - (cw * 5 + gap * 4)) // 2
    y0, y1 = 252, 875
    for i, (code, title, desc, img_p) in enumerate(cards):
        x0 = start_x + i * (cw + gap)
        x1 = x0 + cw
        draw_rounded_rect(draw, (x0, y0, x1, y1), radius=16, fill=(13, 28, 52), outline=(38, 76, 128), width=2)
        im = fit_cover(Image.open(img_p).convert("RGB"), cw - 16, 360)
        canvas.paste(im, (x0 + 8, y0 + 8))
        # Badge over image
        draw_rounded_rect(draw, (x0 + 20, y0 + 20, x0 + 118, y0 + 54), radius=8, fill=NAVY, outline=CYAN, width=1)
        draw.text((x0 + 30, y0 + 26), code, font=load_font(19, bold=True), fill=CYAN)
        # Text area
        draw.text((x0 + 20, y0 + 392), title, font=load_font(26, bold=True), fill=WHITE)
        yy = y0 + 444
        for ln in wrap_text(desc, load_font(22, bold=False), cw - 40):
            draw.text((x0 + 20, yy), ln, font=load_font(22, bold=False), fill=SLATE_LIGHT)
            yy += 34
        # Bottom status pill
        draw_rounded_rect(draw, (x0 + 20, y1 - 64, x1 - 20, y1 - 22), radius=8, fill=(16, 35, 66), outline=BLUE, width=1)
        draw.text((x0 + 34, y1 - 55), "AI 初检 + 人工复核留痕", font=load_font(18, bold=True), fill=CYAN)

    return canvas


def make_scene7a_roadmap_canvas() -> Image.Image:
    canvas = GRID_BG.copy()
    canvas = draw_header_bar(canvas, 7, 7, "四种规划交付形态")
    draw = ImageDraw.Draw(canvas)

    draw.text((68, 128), "从云端 SaaS 平滑演进至全自动无人巡检生态", font=load_font(48, bold=True), fill=WHITE)
    draw.text((68, 194), "对齐香港科技园商业计划书（BP）演进路线  ·  现已开放形态一香港实地试点", font=load_font(25, bold=False), fill=CYAN)

    items = [
        ("形态一 · 已上线", "云端 SaaS 平台", "DJI M4E / M3E / M350 RTK", "快速建模、自动航线、PDPO 脱敏、AI 复核与附录 B 签章 PDF", True),
        ("形态二 · 研发演进", "机载边缘计算 AI", "DJI Manifold / PSDK 算力", "飞行中实时筛查疑似堵塞点位，自动触发加密补拍", False),
        ("形态三 · 规模部署", "固定式自动机场", "DJI Dock 2/3 + MQTT", "适用于大型屋苑与高风险斜坡集群，实现无人值守定检", False),
        ("形态四 · 跨区机动", "车载移动机巢", "移动机场 + 5G/卫星回传", "单车单日覆盖数十处分散斜坡，支撑暴雨后快速应急巡查", False),
    ]
    cw = 426
    gap = 26
    start_x = (W - (cw * 4 + gap * 3)) // 2
    y0, y1 = 278, 845
    for i, (tag, title, hw, desc, active) in enumerate(items):
        x0 = start_x + i * (cw + gap)
        x1 = x0 + cw
        outline = BLUE if active else BORDER_NAVY
        fill = NAVY_ELEV if active else (13, 28, 52)
        draw_rounded_rect(draw, (x0, y0, x1, y1), radius=20, fill=fill, outline=outline, width=3 if active else 2)
        badge_bg = (16, 185, 129) if active else (30, 58, 99)
        draw_rounded_rect(draw, (x0 + 26, y0 + 30, x0 + 236, y0 + 70), radius=10, fill=badge_bg)
        draw.text((x0 + 42, y0 + 38), tag, font=load_font(21, bold=True), fill=WHITE)

        draw.text((x0 + 26, y0 + 106), title, font=load_font(34, bold=True), fill=WHITE)
        draw.text((x0 + 26, y0 + 166), hw, font=load_font(21, bold=True), fill=CYAN)
        draw.line([(x0 + 26, y0 + 214), (x1 - 26, y0 + 214)], fill=BORDER_NAVY, width=2)

        yy = y0 + 244
        for ln in wrap_text(desc, load_font(24, bold=False), cw - 52):
            draw.text((x0 + 26, yy), ln, font=load_font(24, bold=False), fill=SLATE_LIGHT)
            yy += 40

        if active:
            draw_rounded_rect(draw, (x0 + 26, y1 - 82, x1 - 26, y1 - 28), radius=12, fill=BLUE)
            draw.text((x0 + 74, y1 - 68), "v2.0 生产级现已开放试点", font=load_font(22, bold=True), fill=WHITE)

    return canvas


def make_scene7b_cta_canvas() -> Image.Image:
    canvas = GRID_BG.copy()
    rgba = canvas.convert("RGBA")
    d = ImageDraw.Draw(rgba)

    # Center Executive CTA Card
    cx0, cy0, cx1, cy1 = 220, 148, W - 220, H - 158
    draw_rounded_rect(d, (cx0, cy0, cx1, cy1), radius=28, fill=(13, 28, 52, 240), outline=(3, 130, 249, 210), width=3)

    # Centered Official Logo
    target_h = 112
    lw, lh = LOGO_DARK.size
    nw = int(round(lw * (target_h / lh)))
    logo_r = LOGO_DARK.resize((nw, target_h), Image.Resampling.LANCZOS)
    rgba.paste(logo_r, ((W - nw) // 2, cy0 + 68), logo_r)

    d = ImageDraw.Draw(rgba)
    f_sub = load_font(40, bold=True)
    sub = "香港智能斜坡排水巡检与养护管理平台"
    sw = d.textlength(sub, font=f_sub)
    d.text(((W - sw) / 2, cy0 + 216), sub, font=f_sub, fill=WHITE)

    f_en = load_font(24, bold=False)
    en = "Intelligent Slope Drainage Drone Inspection & Maintenance Platform  ·  Geoguide 5 Aligned"
    ew = d.textlength(en, font=f_en)
    d.text(((W - ew) / 2, cy0 + 282), en, font=f_en, fill=CYAN)

    d.line([(cx0 + 120, cy0 + 346), (cx1 - 120, cy0 + 346)], fill=BORDER_NAVY, width=2)

    # Contact & Pilot Booking Banner
    draw_rounded_rect(d, (cx0 + 140, cy0 + 388, cx1 - 140, cy0 + 610), radius=20, fill=(16, 35, 66, 255), outline=(56, 189, 248, 150), width=2)

    c1 = "傲怡亚洲有限公司  ·  Joyelle Asia Limited"
    f_c1 = load_font(32, bold=True)
    d.text(((W - d.textlength(c1, font=f_c1)) / 2, cy0 + 420), c1, font=f_c1, fill=WHITE)

    c2 = "预约香港斜坡免费试点演示  ·  联系人：周妙林 (Zhou Miaolin)"
    f_c2 = load_font(25, bold=False)
    d.text(((W - d.textlength(c2, font=f_c2)) / 2, cy0 + 478), c2, font=f_c2, fill=SLATE_LIGHT)

    c3 = "Email: molinus@joyelleasia.com    |    Tel / WhatsApp: +852 5779 6652"
    f_c3 = load_font(26, bold=True)
    d.text(((W - d.textlength(c3, font=f_c3)) / 2, cy0 + 536), c3, font=f_c3, fill=CYAN)

    foot = "HKSTP Incubation Programme Applicant  ·  Powered by DJI Enterprise & Two-Stage Vision AI"
    f_ft = load_font(20, bold=False)
    d.text(((W - d.textlength(foot, font=f_ft)) / 2, cy1 - 66), foot, font=f_ft, fill=SLATE_MID)

    return rgba.convert("RGB")


def split_subtitle_clauses(text: str, start_s: float, dur_s: float) -> list[tuple[float, float, str]]:
    """Split Mandarin narration into crisp, short broadcast subtitle segments proportional to character length."""
    raw_parts = [p.strip() for p in re.split(r"[，。；！？]", text) if p.strip()]
    # Merge tiny clauses (<7 chars) with neighbor so subtitles feel natural
    parts: list[str] = []
    for p in raw_parts:
        if parts and len(p) <= 7:
            parts[-1] = parts[-1] + "，" + p
        else:
            parts.append(p)
    # Split overly long clauses (>26 chars) cleanly
    refined: list[str] = []
    for p in parts:
        if len(p) > 27:
            mid = len(p) // 2
            # Prefer splitting around space or pause words
            split_idx = mid
            for cand in ["、", "并", "与", "及", "且", "的", " "]:
                pos = p.find(cand, mid - 5, mid + 6)
                if pos > 0:
                    split_idx = pos + (1 if cand in ["、", " "] else 0)
                    break
            refined.append(p[:split_idx].strip())
            refined.append(p[split_idx:].strip())
        else:
            refined.append(p)

    total_chars = sum(len(x) for x in refined) or 1
    out = []
    t_cur = start_s
    for idx, seg in enumerate(refined):
        seg_dur = dur_s * (len(seg) / total_chars)
        t_end = start_s + dur_s if idx == len(refined) - 1 else t_cur + seg_dur
        out.append((t_cur, t_end, seg))
        t_cur = t_end
    return out


def format_srt_time(sec: float) -> str:
    ms = int(round(sec * 1000))
    hh = ms // 3600000
    mm = (ms % 3600000) // 60000
    ss = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{rem:03d}"


def build_subtitle_overlay_cache(subtitles: list[tuple[float, float, str]]) -> dict[str, Image.Image]:
    cache: dict[str, Image.Image] = {}
    font = load_font(34, bold=True)
    for _, _, txt in subtitles:
        if txt in cache:
            continue
        ov = Image.new("RGBA", (W, 130), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        tw = d.textlength(txt, font=font)
        pad_x = 42
        bw = int(tw + pad_x * 2)
        bx0 = (W - bw) // 2
        bx1 = bx0 + bw
        draw_rounded_rect(d, (bx0, 22, bx1, 96), radius=14, fill=(8, 18, 36, 225), outline=(56, 189, 248, 140), width=2)
        # Small blue accent bar on left of subtitle pill
        d.rectangle((bx0 + 14, 38, bx0 + 20, 80), fill=(3, 130, 249, 255))
        d.text((bx0 + pad_x + 4, 36), txt, font=font, fill=(255, 255, 255, 255))
        cache[txt] = ov
    return cache


def mix_master_audio(scene_audio_placements: list[tuple[Path, float]], total_duration: float):
    """Build mastered stereo 48kHz audio track: normalized voiceover + ducked corporate-tech BGM."""
    bgm = AUDIO_DIR / "bgm_tech_corporate.mp3"
    # Step 1: Assemble voice track with exact millisecond delays
    voice_raw = AUDIO_DIR / "voice_assembled.wav"
    cmd = ["ffmpeg", "-y"]
    filter_parts = []
    mix_inputs = []
    for i, (wav_path, start_s) in enumerate(scene_audio_placements):
        cmd += ["-i", str(wav_path)]
        delay_ms = int(round(start_s * 1000))
        filter_parts.append(
            f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={delay_ms}|{delay_ms}[v{i}]"
        )
        mix_inputs.append(f"[v{i}]")
    filter_parts.append(
        f"{''.join(mix_inputs)}amix=inputs={len(scene_audio_placements)}:duration=longest:normalize=0,"
        f"apad=whole_dur={total_duration:.3f},loudnorm=I=-16:TP=-1.5:LRA=9[vout]"
    )
    cmd += [
        "-filter_complex",
        ";".join(filter_parts),
        "-map",
        "[vout]",
        "-t",
        f"{total_duration:.3f}",
        "-ar",
        "48000",
        "-ac",
        "2",
        str(voice_raw),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

    # Step 2: Duck BGM cleanly underneath voiceover using sidechaincompress + gentle intro/outro fade
    fade_out_start = max(0.0, total_duration - 2.8)
    mix_cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(voice_raw),
        "-i",
        str(bgm),
        "-filter_complex",
        (
            f"[0:a]asplit=2[vo_main][vo_sc];"
            f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:{total_duration:.3f},"
            f"afade=t=in:st=0:d=1.2,afade=t=out:st={fade_out_start:.3f}:d=2.8,volume=0.22[bgm_lvl];"
            f"[bgm_lvl][vo_sc]sidechaincompress=threshold=0.02:ratio=4.5:attack=40:release=450[bgm_ducked];"
            f"[vo_main][bgm_ducked]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]"
        ),
        "-map",
        "[aout]",
        "-t",
        f"{total_duration:.3f}",
        "-ar",
        "48000",
        "-ac",
        "2",
        str(MASTER_WAV),
    ]
    subprocess.run(mix_cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def main():
    t0 = time.time()
    print("[ReconAI Video] Measuring generated voiceover clips...")
    scripts = [
        "香港登记在册的人造斜坡超过六万一千个，其中约两万两千个由私人负责养护。面对极端暴雨与高陡地形，传统人工攀爬巡检风险高、效率低，更难实现高频留痕。",
        "Recon AI 专为大疆行业无人机打造，是面向香港斜坡排水系统的智能巡检与养护管理平台，严格对标土力工程处《岩土指南第五册》日常维护巡检标准。",
        "针对首次巡检且缺乏底图的斜坡，平台一键规划五向倾斜建模航线，服务端快速生成实景三维模型，并在三维底座中自动识别排水渠、集水井与泄水孔矢量。",
        "结合香港民航处空域校验与厘米级定位，系统沿斜坡法向偏置生成大疆 WPML 航线，支持 Pilot 2 与离线外业平板安全执飞，每次巡检精准复现。",
        "影像入库后自动完成私隐条例人脸车牌脱敏，再经视觉初检与大模型语义复核，精准识别淤积、植被侵入、杂物堆积、沟渠开裂及泄水孔堵塞五大表面缺陷。",
        "所有 AI 发现均保留证据框与不可观察项提示，辅助而非替代注册岩土工程师判断；支持暴雨前后卷帘对比，一键导出带电子签章的附录 B 三语报告。",
        "从云端 SaaS 到机载边缘计算与自动机场，Recon AI 持续护航香港斜坡安全。欢迎联系傲怡亚洲，立即预约香港试点演示。",
    ]

    wav_paths = [AUDIO_DIR / f"scene0{i+1}.wav" for i in range(7)]
    durs = [ffprobe_duration(p) for p in wav_paths]

    # Build exact scene timeline
    # Scene 1 starts audio at 0.7s; each subsequent scene has 0.55s breath; final CTA holds +4.2s after scene 7 ends
    scene_ranges: list[tuple[float, float]] = []
    audio_placements: list[tuple[Path, float]] = []
    subtitles: list[tuple[float, float, str]] = []

    cursor = 0.0
    for i, (wp, d, txt) in enumerate(zip(wav_paths, durs, scripts)):
        lead = 0.7 if i == 0 else 0.45
        tail = 4.6 if i == 6 else 0.45
        audio_start = cursor + lead
        scene_end = audio_start + d + tail
        scene_ranges.append((cursor, scene_end))
        audio_placements.append((wp, audio_start))
        subtitles.extend(split_subtitle_clauses(txt, audio_start, d))
        print(f"  Scene {i+1}: {cursor:6.2f}s -> {scene_end:6.2f}s  (voice {audio_start:6.2f}s, dur {d:5.2f}s)")
        cursor = scene_end

    total_duration = cursor
    total_frames = int(round(total_duration * FPS))
    print(f"[ReconAI Video] Total timeline: {total_duration:.2f}s ({total_frames} frames @ {FPS}fps)")

    # Write companion SRT file
    with open(OUT_SRT, "w", encoding="utf-8") as f:
        for idx, (st, en, txt) in enumerate(subtitles, 1):
            f.write(f"{idx}\n{format_srt_time(st)} --> {format_srt_time(en)}\n{txt}\n\n")
    print(f"[ReconAI Video] Wrote SRT: {OUT_SRT} ({len(subtitles)} cues)")

    # Mix mastered voice + ducked BGM audio
    print("[ReconAI Video] Mastering voiceover + ducked BGM audio track...")
    mix_master_audio(audio_placements, total_duration)

    # Pre-build all visual shot assets (super clean & fast!)
    print("[ReconAI Video] Pre-rendering 14 HD visual scenes & overlays...")
    # Dynamic Ken Burns backdrops + overlays
    bg_hero = build_hero_backdrop(SHOWCASE / "cover_hero.png", darken=0.42)
    ov_1a = make_scene1a_overlay()

    bg_hk_aerial = build_hero_backdrop(SHOWCASE / "hk_slope_aerial_182a88c2.jpg", darken=0.35)
    ov_1b = make_scene1b_overlay()

    bg_fleet = build_hero_backdrop(SHOWCASE / "dji_fleet_scene.png", darken=0.38)
    ov_2a = make_scene2a_overlay()

    # Executive UI Showcase Canvases (overscaled slightly for smooth subtle 1.00 -> 1.045 push-in!)
    def make_overscaled(img: Image.Image) -> Image.Image:
        return img.resize((int(W * 1.06), int(H * 1.06)), Image.Resampling.LANCZOS)

    c_2b, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_dashboard.png",
        "PORTFOLIO COMMAND",
        "全港斜坡资产与巡检态势总览",
        [
            "统一管理 CEDD 登记斜坡台账与 Geoguide 5 巡检周期提醒",
            "实时追踪待复核 AI 发现、升级 RGE 警报与后台任务队列",
            "支持繁中 / 英文 / 简中三语切换与 5 角色多租户权限治理",
        ],
        "/ (Dashboard)",
        2,
        "平台总览",
    )
    c_3a, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_modeling.png",
        "01 · ZERO-BASELINE 3D",
        "无底模斜坡快速三维建模",
        [
            "基于台账几何参数一键生成五向倾斜 / 贴面条带建模航线",
            "双轨重建：内置秒级 SfM 预览 + NodeODM 测绘级集群",
            "一键发布 OGC 3D Tiles 1.1 并同步至三维飞控中心",
        ],
        "/modeling",
        3,
        "快速实景建模",
    )
    c_3b = make_scene3b_canvas()

    c_4a, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_flight.png",
        "02 · CESIUM 3D FLIGHT",
        "合规空域校验与法向偏置航线",
        [
            "叠加香港地政总署开放底图，自动校验 CAD 小型无人机禁飞区",
            "自动推荐最近香港 SatRef 免费厘米级 NTRIP RTK 基准站",
            "沿排水渠法向反算安全贴坡航线，导出大疆 WPML (.kmz)",
        ],
        "/flight-control",
        4,
        "三维飞控与航线",
    )
    c_4b, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_field_pilot.png",
        "02B · OFFLINE FIELD PWA",
        "Field Pilot 离线外业平板终端",
        [
            "离线优先架构，适配香港郊野及山坡弱网作业环境",
            "实时监控 RTK 定位、图传 HUD、电量与一键安全返航",
            "恢复联网后自动同步飞行日志并直传航拍原图至对象存储",
        ],
        "/field-pilot",
        4,
        "离线外业执飞",
    )
    c_5a, _ = build_ui_showcase_canvas(
        SHOWCASE / "yoloe11_vlm_benchmark.png",
        "03 · PDPO + TWO-STAGE AI",
        "隐私自动脱敏与两阶段视觉筛查",
        [
            "影像入库即触发香港 PDPO（Cap. 486）人脸与车牌自动打码",
            "Stage-1 YOLOE-11s 高速初检定位候选缺陷与边界框",
            "Stage-2 多模态大模型语义复核，显式标注不可观察盲区",
        ],
        "/inspections",
        5,
        "脱敏与两阶段 AI",
    )
    c_5b = make_scene5b_defects_gallery()

    c_6a, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_review.png",
        "04 · HUMAN-IN-THE-LOOP",
        "工程师复核与 RGE 升级工作台",
        [
            "严格辅助而非替代注册岩土工程师（RGE）的专业判断",
            "逐条核验边界框、排水构件、证据描述与 Not Observable 提示",
            "一键确认、修正分类、驳回误报或按 3.1.5 节升级通报 RGE",
        ],
        "/review",
        6,
        "人机协同复核",
    )
    c_6b, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_compare.png",
        "05 · LONGITUDINAL DELTA",
        "暴雨前后与清淤前后卷帘对比",
        [
            "依托厘米级 RTK 复飞锁定同视角，直观对比多期斜坡变化",
            "自动归类新增观察、持续存在、已清理与遮蔽不可观测项",
            "便捷向业主立案法团、物管及顾问汇报维护完工成效",
        ],
        "/compare",
        6,
        "多期前后对比",
    )
    c_6c, _ = build_ui_showcase_canvas(
        SHOWCASE / "screen_reports.png",
        "06 · GEOGUIDE 5 SEALED PDF",
        "附录 B 三语签章报告与审计留痕",
        [
            "服务端 Typst 引擎直出繁中 / 英文 / 简中 Geoguide 5 附录 B PDF",
            "内置防篡改 SHA-256 RGE 电子签核摘要与全链路操作日志",
            "同步支持 CSV / JSON 结构化归档导出，满足合规审计要求",
        ],
        "/reports",
        6,
        "附录 B 签章报告",
    )
    c_7a = make_scene7a_roadmap_canvas()
    c_7b = make_scene7b_cta_canvas()

    # Build sub-shot schedule covering [0, total_duration]
    s1, s2, s3, s4, s5, s6, s7 = scene_ranges

    def mid_split(rng: tuple[float, float], ratio: float = 0.52) -> float:
        return rng[0] + (rng[1] - rng[0]) * ratio

    shots = [
        # (start, end, type, asset, overlay_or_none, z0, z1, px, py)
        (s1[0], mid_split(s1, 0.52), "kb", bg_hero, ov_1a, 1.00, 1.08, (-0.1, 0.1), (-0.05, 0.05)),
        (mid_split(s1, 0.52), s1[1], "kb", bg_hk_aerial, ov_1b, 1.02, 1.10, (0.1, -0.1), (0.0, -0.05)),
        (s2[0], mid_split(s2, 0.48), "kb", bg_fleet, ov_2a, 1.00, 1.08, (-0.1, 0.1), (0.0, 0.0)),
        (mid_split(s2, 0.48), s2[1], "static_zoom", make_overscaled(c_2b), None, 1.00, 1.045, (0.0, -0.15), (0.0, 0.0)),
        (s3[0], mid_split(s3, 0.50), "static_zoom", make_overscaled(c_3a), None, 1.00, 1.045, (0.0, -0.12), (0.0, 0.0)),
        (mid_split(s3, 0.50), s3[1], "static_zoom", make_overscaled(c_3b), None, 1.00, 1.04, (0.0, 0.10), (0.0, 0.0)),
        (s4[0], mid_split(s4, 0.54), "static_zoom", make_overscaled(c_4a), None, 1.00, 1.045, (0.0, -0.15), (0.0, 0.0)),
        (mid_split(s4, 0.54), s4[1], "static_zoom", make_overscaled(c_4b), None, 1.00, 1.04, (0.0, -0.10), (0.0, 0.0)),
        (s5[0], mid_split(s5, 0.46), "static_zoom", make_overscaled(c_5a), None, 1.00, 1.045, (0.0, -0.12), (0.0, 0.0)),
        (mid_split(s5, 0.46), s5[1], "static_zoom", make_overscaled(c_5b), None, 1.00, 1.035, (0.0, 0.0), (0.0, 0.0)),
        (s6[0], s6[0] + (s6[1] - s6[0]) * 0.34, "static_zoom", make_overscaled(c_6a), None, 1.00, 1.04, (0.0, -0.12), (0.0, 0.0)),
        (s6[0] + (s6[1] - s6[0]) * 0.34, s6[0] + (s6[1] - s6[0]) * 0.67, "static_zoom", make_overscaled(c_6b), None, 1.00, 1.04, (0.0, -0.12), (0.0, 0.0)),
        (s6[0] + (s6[1] - s6[0]) * 0.67, s6[1], "static_zoom", make_overscaled(c_6c), None, 1.00, 1.045, (0.0, -0.12), (0.0, 0.0)),
        (s7[0], s7[0] + (s7[1] - s7[0]) * 0.48, "static_zoom", make_overscaled(c_7a), None, 1.00, 1.035, (0.0, 0.0), (0.0, 0.0)),
        (s7[0] + (s7[1] - s7[0]) * 0.48, s7[1], "static_zoom", make_overscaled(c_7b), None, 1.00, 1.025, (0.0, 0.0), (0.0, 0.0)),
    ]

    sub_cache = build_subtitle_overlay_cache(subtitles)

    def render_shot(shot_idx: int, t_sec: float) -> Image.Image:
        st, en, kind, asset, ov, z0, z1, px, py = shots[shot_idx]
        p = (t_sec - st) / max(0.001, en - st)
        frame = render_ken_burns_frame(asset, p, z0, z1, px, py)
        if ov is not None:
            frame = Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")
        return frame

    # Launch FFmpeg pipe for direct H.264 encoding + AAC audio muxing
    print(f"[ReconAI Video] Encoding {total_frames} frames to {OUT_MP4}...")
    ffmpeg_cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-s",
        f"{W}x{H}",
        "-pix_fmt",
        "rgb24",
        "-r",
        str(FPS),
        "-i",
        "-",
        "-i",
        str(MASTER_WAV),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-profile:v",
        "high",
        "-movflags",
        "+faststart",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        str(OUT_MP4),
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None

    xfade_sec = 0.45
    black_img = Image.new("RGB", (W, H), NAVY)

    for f_idx in range(total_frames):
        t_sec = f_idx / FPS

        # Find active shot index
        s_idx = len(shots) - 1
        for i, sh in enumerate(shots):
            if t_sec < sh[1]:
                s_idx = i
                break

        frame = render_shot(s_idx, t_sec)

        # Smooth crossfade into next shot during last 0.45s of current shot
        st, en = shots[s_idx][0], shots[s_idx][1]
        if s_idx + 1 < len(shots) and (en - t_sec) < xfade_sec:
            alpha = ease_in_out(1.0 - (en - t_sec) / xfade_sec)
            next_frame = render_shot(s_idx + 1, t_sec)
            frame = Image.blend(frame, next_frame, alpha)

        # Fade in first 0.5s & gentle fade to dark last 0.6s
        if t_sec < 0.5:
            frame = Image.blend(black_img, frame, ease_in_out(t_sec / 0.5))
        elif total_duration - t_sec < 0.6:
            frame = Image.blend(frame, black_img, ease_in_out(1.0 - (total_duration - t_sec) / 0.6))

        # Overlay active subtitle
        active_sub = None
        for cst, cen, ctxt in subtitles:
            if cst <= t_sec < cen:
                active_sub = ctxt
                break
        if active_sub is not None:
            sub_ov = sub_cache[active_sub]
            frame.paste(sub_ov, (0, H - 138), sub_ov)

        # Sleek 4px Electric Blue timeline progress bar at very bottom
        prog_w = int(round(W * (t_sec / total_duration)))
        if prog_w > 0:
            pdraw = ImageDraw.Draw(frame)
            pdraw.rectangle((0, H - 5, prog_w, H), fill=BLUE)

        proc.stdin.write(frame.tobytes())

        if f_idx % 450 == 0 or f_idx == total_frames - 1:
            pct = 100.0 * (f_idx + 1) / total_frames
            print(f"  Progress: {f_idx + 1}/{total_frames} frames ({pct:5.1f}%)  elapsed={time.time() - t0:5.1f}s", flush=True)

    proc.stdin.close()
    stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
    ret = proc.wait()
    if ret != 0:
        print("FFMPEG ERROR:\n", stderr_out, file=sys.stderr)
        sys.exit(ret)

    # Copy to public website media directory
    PUBLIC_MEDIA.mkdir(parents=True, exist_ok=True)
    subprocess.run(["cp", str(OUT_MP4), str(PUBLIC_MP4)], check=True)

    size_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"[ReconAI Video] DONE! {OUT_MP4} ({size_mb:.2f} MB) in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
