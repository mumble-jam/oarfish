#!/usr/bin/env python3
# The bed's shape (game/bed.js, Bed 1): the sheet. Each view on the flat bed beside the dunes, the same spot and camera, labelled.
#   python3 tools/bed_sheet.py <out.jpg> [dir=out/bed]      (the stills: node tools/bed_shots.mjs, under the lock)
import sys, os
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else 'out/bed'
CELLS = [
    ('b1-open', 'Band 1: an open stretch, the adventure camera, looking up-current'),
    ('b1-plate', 'Band 1: the same stretch, the plate camera'),
    ('b1-light', 'Band 1: the same stretch with the water light on (caustics over the dunes)'),
    ('b1-ruin', 'Band 1: a ruin: drift against its up-current side, scour in its lee'),
    ('b1-foot', 'Band 1: a lone column: its scour pit and drift'),
    ('b1-buried', 'Band 1: a fallen column, half buried'),
    ('b1-rift', 'Band 1: from 55 m out, toward the rift: the land falls to it'),
    ('b1-nursery', "Band 1: the nursery's paved way, from the start toward hoop 1"),
    ('b3-basin', "Band 3: the Keeper's basin"),
    ('b2-open', 'Band 2: open ground (the edge of light)'),
    ('b4-open', 'Band 4: open ground (deep twilight)'),
    ('b5-open', 'Band 5: open ground (the palace)'),
]
W, H, LAB, PAD = 640, 360, 30, 8
cells = [(n, t) for n, t in CELLS if os.path.exists(os.path.join(d, f'{n}-flat.png'))]
cols = 2  # two views a row, each flat | dunes
rows = (len(cells) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (2 * W + PAD) + PAD, rows * (H + LAB + PAD) + PAD + 40), (24, 24, 28))
dr = ImageDraw.Draw(sheet)
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except OSError:
    F = FB = ImageFont.load_default()
dr.text((PAD, 10), 'The bed: each view FLAT (left, as it was) beside DUNES (right), the same spot and camera, world 4242', fill=(235, 235, 235), font=FB)
for i, (n, t) in enumerate(cells):
    r, c = divmod(i, cols); x0, y0 = PAD + c * (2 * W + PAD), 40 + PAD + r * (H + LAB + PAD)
    dr.text((x0, y0 + 4), t, fill=(235, 225, 190), font=F)
    for k, side in enumerate(('flat', 'dunes')):
        im = Image.open(os.path.join(d, f'{n}-{side}.png')).convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (x0 + k * W, y0 + LAB))
        dr.rectangle([x0 + k * W + 6, y0 + LAB + 6, x0 + k * W + 76, y0 + LAB + 30], fill=(0, 0, 0))
        dr.text((x0 + k * W + 12, y0 + LAB + 8), side.upper(), fill=(255, 255, 255), font=F)
sheet.save(out, quality=88)
print(out, sheet.size, len(cells), 'views')
