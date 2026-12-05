# The job bed24's sheet: Part 1 (world 130 walked: the plan of each band, the hand edit's before and after) and Part 2 (the sand: ripples off / on
# at the plate and grazing on bands 1, 2, 4 with the water light off and on; puffs; a jar; the Keeper's steps; a trail fresh and half faded; a phone).
#   python3 tools/bed24_sheet.py <out.jpg> [out/descent] [out/sand] [edit plan jpg]
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'out/descent'; S = sys.argv[3] if len(sys.argv) > 3 else 'out/sand'
E = sys.argv[4] if len(sys.argv) > 4 else '/home/claude/bed24-work/edit-b5-swallower.jpg'
try: f14 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14); f22 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: f14 = f22 = ImageFont.load_default()
W = 2400; rows = []
def title(t):
    im = Image.new('RGB', (W, 40), (40, 40, 40)); ImageDraw.Draw(im).text((12, 8), t, fill=(255, 255, 255), font=f22); rows.append(im)
def row(items, w):
    tiles = []
    for path, label in items:
        if not os.path.exists(path): continue
        im = Image.open(path).convert('RGB'); h = int(im.height * w / im.width); im = im.resize((w, h))
        d = ImageDraw.Draw(im); d.rectangle([0, 0, min(w, 12 + 8 * len(label)), 22], fill=(0, 0, 0)); d.text((5, 3), label, fill=(255, 255, 0), font=f14); tiles.append(im)
    if not tiles: return
    H = max(t.height for t in tiles); r = Image.new('RGB', (W, H), (250, 250, 250)); x = 0
    for t in tiles: r.paste(t, (x, 0)); x += t.width
    rows.append(r)
title('PART 1 · world 130 walked band by band (tools/descent_walk.mjs): green found and reachable, red a fault; blue the way swum to the rift (10 seg), dark blue 26 seg')
row([(f'{D}/plan-b{b}.png', f'band {b}') for b in (1, 2, 3)], 800)
row([(f'{D}/plan-b{b}.png', f'band {b}') for b in (4, 5)], 800)
title('PART 1 · the hand edit: band 5, the black swallower off the palace gate moved (before left, after right)')
row([(E, 'move-home 5 leech 6: (84.5, 119.2) to (112, 100)')], 2400)
for b in (1, 2, 4):
    title(f'PART 2 · ripples, band {b}: off / on, water light off and on (plate camera, then grazing)')
    row([(f'{S}/b{b}-plate-wl0-rip0.png', 'plate, light off, ripples off'), (f'{S}/b{b}-plate-wl0-rip1.png', 'plate, light off, ripples ON'), (f'{S}/b{b}-plate-wl1-rip0.png', 'plate, light ON, ripples off'), (f'{S}/b{b}-plate-wl1-rip1.png', 'plate, light ON, ripples ON')], 600)
    row([(f'{S}/b{b}-graze-wl0-rip0.png', 'grazing, light off, ripples off'), (f'{S}/b{b}-graze-wl0-rip1.png', 'grazing, light off, ripples ON'), (f'{S}/b{b}-graze-wl1-rip0.png', 'grazing, light ON, ripples off'), (f'{S}/b{b}-graze-wl1-rip1.png', 'grazing, light ON, ripples ON')], 600)
title('PART 2 · puffs: a dash, a touchdown, a jar breaking, the Keeper stepping; the built ground (no ripples)')
row([(f'{S}/b1-puff-dash.png', 'a dash low over the sand'), (f'{S}/b1-puff-touch.png', 'the belly touching down'), (f'{S}/jar-break.png', 'a jar broken (sand beside it)'), (f'{S}/b3-keeper-steps.png', 'the Keeper stepping (band 3)')], 600)
title('PART 2 · trails: behind a dragging belly, fresh and 22 s on; all three on a phone on its side')
row([(f'{S}/b1-trail-fresh.png', 'trail, fresh'), (f'{S}/b1-trail-half.png', 'trail, 22 s on (half faded)'), (f'{S}/phone-all-three.png', 'a phone on its side: all three'), (f'{S}/b1-built-rip-on.png', 'a ruin\'s ground, ripples on: none')], 600)
H = sum(r.height for r in rows); sheet = Image.new('RGB', (W, H), (255, 255, 255)); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out, quality=85); print('wrote', out, sheet.size)
