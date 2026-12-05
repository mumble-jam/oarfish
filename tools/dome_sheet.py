#!/usr/bin/env python3
# The job "dome" (4 Dec): one sheet of its three parts. Part A, the bed (tools/bed_shots.mjs, out/bed): band 1 at its spots on the flat, the gentle and
# the bold bed (the Workbench's "Bed: bold / gentle / flat"), the same spot and camera; bands 2 to 5 flat beside bold. Part B, the coiled ancestor
# (tools/dome_shots.mjs, out/dome): under the band's ceiling (before, b6a2d0d) and under his dome (after), and the shell on his head. Part C, the
# Keeper's basin with its columns (before) and without (after).
#   python3 tools/dome_sheet.py <out.jpg> [bed dir=out/bed] [dome dir=out/dome]
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; bd = sys.argv[2] if len(sys.argv) > 2 else 'out/bed'; dd = sys.argv[3] if len(sys.argv) > 3 else 'out/dome'
W, H, LAB, PAD, HEAD = 480, 270, 26, 8, 44
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14)
except OSError:
    F = FB = FS = ImageFont.load_default()
rows = []  # (title, [(path, tag)], section or None)
def row(title, cells, section=None):
    cells = [(p, t) for p, t in cells if p and os.path.exists(p)]
    if cells: rows.append((title, cells, section))
A = [('b1-open', 'Band 1: open ground, the adventure camera, looking up-current'), ('b1-plate', 'Band 1: the same, the plate camera'),
     ('b1-horizon1', 'Band 1: low over open ground, down-current, the horizon in view (adventure camera)'), ('b1-horizon2', 'Band 1: low over open ground, across the wind (adventure camera)'),
     ('b1-light', 'Band 1: open ground with the water light on'), ('b1-lighth', 'Band 1: across the wind, the water light on'),
     ('b1-ruin', "Band 1: a ruin: drift against its up-current side, scour in its lee"), ('b1-foot', 'Band 1: a lone column: its bowl and drift'),
     ('b1-buried', 'Band 1: a fallen column, half buried (camera line kept clear of columns)'), ('b1-rift', 'Band 1: 55 m out toward the rift: the fall in two shelves (adventure)'),
     ('b1-rift2', 'Band 1: 50 m out toward the rift, the plate camera'), ('b1-nursery', "Band 1: the nursery's paved way, from the start toward hoop 1")]
first = True
for n, t in A:
    row(t, [(os.path.join(bd, f'{n}-{s}.png'), s.upper()) for s in ('flat', 'gentle', 'bold')], 'PART A  THE BED: flat (as it was) / gentle (the first night) / bold (new, shipped)' if first else None); first = False
first = True
for b, name in ((2, 'the edge of light'), (3, 'the twilight zone'), (4, 'deep twilight'), (5, 'the palace')):
    row(f'Band {b}: open ground ({name})', [(os.path.join(bd, f'b{b}-open-{s}.png'), s.upper()) for s in ('flat', 'bold')] + [(os.path.join(bd, f'b{b}-horizon2-bold.png'), 'BOLD, LOW')], 'PART A  bands 2 to 5: flat / bold, and bold low across the wind' if first else None); first = False
first = True
for n, t in (('col-below', 'from below, by the tower'), ('col-mid', 'half-way up the coil'), ('col-top', 'as high as the fish can get, by the head')):
    for cam in ('look', 'point'):
        row(f'The coiled ancestor, {t} ({"adventure" if cam == "look" else "plate"} camera)', [(os.path.join(dd, f'before-{n}-{cam}.png'), 'BEFORE: CEILING 15.5 m'), (os.path.join(dd, f'after-{n}-{cam}.png'), 'AFTER: THE DOME')], 'PART B  THE COLOSSUS: before (the band\'s ceiling) / after (the dome over him)' if first else None); first = False
row('The shell hidden on his head (\'colossus-top\')', [(os.path.join(dd, 'after-col-shell.png'), 'AFTER')])
first = True
for cam in ('look', 'point'):
    row(f"The Keeper's basin ({'adventure' if cam == 'look' else 'plate'} camera)", [(os.path.join(dd, f'before-basin-{cam}.png'), 'BEFORE: COLUMNS'), (os.path.join(dd, f'after-basin-{cam}.png'), 'AFTER: NONE')], "PART C  THE KEEPER'S BASIN: with its columns / without" if first else None); first = False
cols = 3
height = HEAD + sum((LAB + H + PAD) + (36 if s else 0) for _, _, s in rows) + PAD
sheet = Image.new('RGB', (cols * (W + 4) + 2 * PAD, height), (24, 24, 28)); dr = ImageDraw.Draw(sheet)
dr.text((PAD, 10), 'Oarfish, the job "dome" (4 Dec), world 4242: A the bed, B the colossus\'s dome, C the basin without columns', fill=(235, 235, 235), font=FB)
y = HEAD
for title, cells, section in rows:
    if section: dr.rectangle([PAD, y + 4, sheet.width - PAD, y + 30], fill=(70, 52, 30)); dr.text((PAD + 8, y + 8), section, fill=(255, 230, 180), font=FS); y += 36
    dr.text((PAD, y + 4), title, fill=(235, 225, 190), font=F); y += LAB
    for k, (p, tag) in enumerate(cells):
        im = Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS); x = PAD + k * (W + 4); sheet.paste(im, (x, y))
        tw = dr.textlength(tag, font=FS); dr.rectangle([x + 4, y + 4, x + 14 + tw, y + 24], fill=(0, 0, 0)); dr.text((x + 9, y + 6), tag, fill=(255, 255, 255), font=FS)
    y += H + PAD
sheet.save(out, quality=86); print(out, sheet.size, len(rows), 'rows')
