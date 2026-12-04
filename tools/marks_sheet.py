#!/usr/bin/env python3
"""The marked words' contact sheet: full (before) against quiet (after). Reads what tools/marks_shots.mjs wrote.
   python3 tools/marks_sheet.py <out.jpg> <dir>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont

out, d = sys.argv[1], sys.argv[2]
def font(size, bold=False):
    for p in (f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
F, FB, FH = font(15), font(16, True), font(24, True)
BG, INK = (34, 38, 42), (236, 232, 220)
def img(name):
    p = os.path.join(d, name)
    return Image.open(p).convert('RGB') if os.path.exists(p) else Image.new('RGB', (200, 60), (90, 30, 30))

blocks = []  # (title, [ (label, image) ... ] rows) laid as rows of cells
def row(title, cells): blocks.append((title, cells))

for look in ('book', 'glass'):
    for scale in ('1x', '2x'):
        for k in ('lesson', 'notice', 'warning'):
            row(f"{k} card, {look}, {scale}", [(f"FULL (before)", img(f"card-{k}-{look}-full-{scale}.png")), (f"QUIET (after)", img(f"card-{k}-{look}-quiet-{scale}.png"))])
row("Shells worn (pause page), Tusk, Coil, Fan, at 2x", [("FULL (before)", img('shells-full.png')), ("QUIET (after)", img('shells-quiet.png'))])
row("Quiet's open choices, tried: small caps / the hunters' word in red (not taken)", [("small caps", img('try-caps-shells.png')), ("hunters red", img('try-red-shells.png'))])
row("", [("small caps, lesson card", img('try-caps-lesson.png')), ("hunters red, warning card", img('try-red-warning.png'))])
row("The seven engravings at 96 px beside three shell signs, and at true size", [("", img('icons.png'))])
def page(n): i = img(n); return i.crop((int(i.width * 0.5), 0, int(i.width * 0.82), i.height))
row("Said this dive, a phone on its side (844x390 at pixel ratio 2): the whole screen, then its right page", [("FULL (before)", img('said-full.png')), ("QUIET (after)", img('said-quiet.png'))])
row("", [("FULL (before), the right page", page('said-full.png')), ("QUIET (after), the right page", page('said-quiet.png'))])

W = 2400; PAD = 24
# measure
layout, y = [], PAD + 40
for title, cells in blocks:
    th = 30 if title else 0
    maxw = (W - PAD * (len(cells) + 1)) // len(cells)
    scaled = []
    for lab, im in cells:
        s = min(1.0, maxw / im.width)
        scaled.append((lab, im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS) if s < 1 else im))
    h = max(i.height for _, i in scaled) + 22
    layout.append((title, scaled, y, th)); y += th + h + PAD
sheet = Image.new('RGB', (W, y), BG); dr = ImageDraw.Draw(sheet)
dr.text((PAD, PAD), "Marked words: FULL (as first built) against QUIET (the new default). Each card pair is the same line of the game.", fill=INK, font=FH)
for title, scaled, y0, th in layout:
    if title: dr.text((PAD, y0), title, fill=(255, 214, 140), font=FB)
    x = PAD
    for lab, im in scaled:
        if lab: dr.text((x, y0 + th), lab, fill=INK, font=F)
        sheet.paste(im, (x, y0 + th + 22)); x += im.width + PAD
sheet.save(out, quality=88)
print(out, sheet.size)
