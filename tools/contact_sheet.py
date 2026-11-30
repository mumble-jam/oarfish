#!/usr/bin/env python3
# Contact shadows (game/contact.js): the sheet. Each view off beside on, the same view, labelled.
#   python3 tools/contact_sheet.py <out.jpg> [dir=out/contact]      (the stills: node tools/contact_check.mjs shots, under the lock)
import sys, os
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else 'out/contact'
CELLS = [
    ('b1-arch', 'Band 1: columns and a lintel (the sand flat\'s gate arch)'),
    ('b1-ruin', 'Band 1: a ruin (where its columns stand thickest)'),
    ('b1-temple', 'Band 1: the domed temple, outside'),
    ('b1-temple-inside', 'Band 1: the domed temple, inside under the dome'),
    ('b1-mason', 'Band 1: the Mason\'s ground (his den of drums)'),
    ('b2-plinth', 'Band 2: the coiled ancestor\'s plinth'),
    ('b3-basin', 'Band 3: the Keeper\'s basin, columns standing'),
    ('b3-basin-broken', 'Band 3: the basin, the near column broken (its skirt gone)'),
    ('b4-corridor', 'Band 4: the spiral colonnade\'s corridor'),
    ('b5-ruin', 'Band 5: a ruin'),
    ('b1-foot', 'Band 1: a column\'s foot, a disc and a shell lying by it'),
]
W, H, LAB, PAD = 640, 360, 30, 8
cells = [(n, t) for n, t in CELLS if os.path.exists(os.path.join(d, f'{n}-off.png'))]
cols = 2  # two views a row, each off | on
rows = (len(cells) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (2 * W + PAD) + PAD, rows * (H + LAB + PAD) + PAD + 40), (24, 24, 28))
dr = ImageDraw.Draw(sheet)
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except OSError:
    F = FB = ImageFont.load_default()
dr.text((PAD, 10), 'Contact shadows, a trial: each view OFF (left) beside ON (right), the same view, world 4242, the adventure camera', fill=(235, 235, 235), font=FB)
for i, (n, t) in enumerate(cells):
    r, c = divmod(i, cols); x0, y0 = PAD + c * (2 * W + PAD), 40 + PAD + r * (H + LAB + PAD)
    dr.text((x0, y0 + 4), t, fill=(235, 225, 190), font=F)
    for k, side in enumerate(('off', 'on')):
        im = Image.open(os.path.join(d, f'{n}-{side}.png')).convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (x0 + k * W, y0 + LAB))
        dr.rectangle([x0 + k * W + 6, y0 + LAB + 6, x0 + k * W + 56, y0 + LAB + 30], fill=(0, 0, 0))
        dr.text((x0 + k * W + 12, y0 + LAB + 8), side.upper(), fill=(255, 255, 255), font=F)
sheet.save(out, quality=88)
print(out, sheet.size, len(cells), 'views')
