# The rift's look, glow against darkness: the contrast of the rift's mouth against the bed round it in each still (from riftdark_shots.mjs's points),
# and one labelled contact sheet.   python3 tools/riftdark_sheet.py <prefix> <out.jpg>
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
prefix, dest = sys.argv[1], sys.argv[2]
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
rep = json.load(open(os.path.join(D, prefix + '.json')))
def lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def lum(im, pts):
    px, w, h, vals = im.load(), im.size[0], im.size[1], []
    for x, y in pts:
        acc = 0; n = 0
        for dx in (-2, 0, 2):
            for dy in (-2, 0, 2):
                xx, yy = min(w - 1, max(0, x + dx)), min(h - 1, max(0, y + dy)); r, g, b = px[xx, yy][:3]
                acc += 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); n += 1
        vals.append(acc / n)
    return sum(vals) / len(vals) if vals else None
rows = []
for name, at in rep['shots'].items():
    if not at['pts']['mouth']: continue
    im = Image.open(os.path.join(D, f'{prefix}-{name}.png')).convert('RGB')
    m, b = lum(im, at['pts']['mouth']), lum(im, at['pts']['bed'])
    n, f = lum(im, at['pts'].get('near', [])), lum(im, at['pts'].get('far', []))
    k = lambda x: abs(m - x) / (m + x) if x is not None else float('nan')
    rows.append((name, at['cam'], m, b, k(b), n, k(n), f, k(f)))
print('| still | camera to rift middle (m) | mouth L | bed L (both banks) | contrast | near bank L | contrast near | far bank L | contrast far |')
print('|---|---|---|---|---|---|---|---|---|')
fm = lambda x: '-' if x is None or x != x else f'{x:.3f}'
for r in rows: print(f'| {r[0]} | {r[1]} | {r[2]:.4f} | {r[3]:.4f} | {r[4]:.3f} | {fm(r[5])} | {fm(r[6])} | {fm(r[7])} | {fm(r[8])} |')
C = {r[0]: r[4] for r in rows}; CN = {r[0]: r[6] for r in rows}
print()
for band in range(1, 5):
    for v in ('far', 'near'):
        g, d = C.get(f'{band}-open-{v}-glow'), C.get(f'{band}-open-{v}-dark')
        if g is not None and d is not None: print(f'band {band} {v}: both banks: glow {g:.3f} darkness {d:.3f} ratio {d / g:.2f}' + ('  << under half' if d < g / 2 else '') + f'   near bank: glow {CN[f"{band}-open-{v}-glow"]:.3f} darkness {CN[f"{band}-open-{v}-dark"]:.3f} ratio {CN[f"{band}-open-{v}-dark"] / CN[f"{band}-open-{v}-glow"]:.2f}' + ('  << under half' if CN[f"{band}-open-{v}-dark"] < CN[f"{band}-open-{v}-glow"] / 2 else ''))
# the sheet
cw, ch, lab = 400, 225, 38
cells = [[f'{b}-open-{v}-{l}' for v in ('far', 'near') for l in ('glow', 'dark')] for b in range(1, 6)] + [['2-sealed-far-glow', '2-sealed-far-dark']]
S = Image.new('RGB', (cw * 4, (ch + lab) * len(cells)), (20, 20, 20)); dr = ImageDraw.Draw(S)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
except Exception: font = ImageFont.load_default()
for i, row in enumerate(cells):
    for j, n in enumerate(row):
        p = os.path.join(D, f'{prefix}-{n}.png')
        if not os.path.exists(p): continue
        S.paste(Image.open(p).convert('RGB').resize((cw, ch)), (j * cw, i * (ch + lab) + lab))
        band, state, view, look = n.split('-')
        words = f'band {band} · {"SEALED" if state == "sealed" else "open"} · {"GLOW" if look == "glow" else "DARKNESS"}'
        c = C.get(n); words += f' · contrast {c:.3f}' if c is not None else ''
        words += '\n' + ('adventure camera, 25 m' if view == 'far' else 'close, at the ledge') + (' · no rift: the gate, untouched' if band == '5' else '')
        dr.multiline_text((j * cw + 6, i * (ch + lab) + 3), words, fill=(235, 235, 235), font=font)
S.save(dest, quality=88)
print('sheet', dest)
