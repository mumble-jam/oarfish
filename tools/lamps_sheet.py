# Water light, lures and lamps: the contact sheet and the angler's own body in its light, from what tools/lamps_check.mjs shots wrote.
#   python3 tools/lamps_sheet.py [out/lamps] [/home/claude/light3-sheet.jpg]
# Each row one view, the water light on, the Lures and lamps dial at 0 beside 1 (and 1.5 for some). Then: the angler's body against what is behind it
# (each still with and without the body, the lure and its light in both): colour difference dE (CIELAB 1976) where it is, dial 0 against 1.
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1] if len(sys.argv) > 1 else 'out/lamps'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/light3-sheet.jpg'
J = json.load(open(os.path.join(D, 'shots.json'))) if os.path.exists(os.path.join(D, 'shots.json')) else {}
info = J.get('info', {})
ROWS = [('lure-b3', 'An angler\'s lure by stone, band 3 (The twilight zone)'), ('lure-b4', 'An angler\'s lure by stone, band 4 (Deep twilight)'),
        ('swarm-b4', 'A lanternfish swarm passing a column, band 4'), ('plant-b4', 'A lantern flower by a ruin, band 4'), ('plant-b5', 'A lantern flower by a ruin, band 5 (Ryūgū)'),
        ('colonnade-b4', 'The spiral colonnade\'s corridor, band 4'), ('keeper-b3', 'The Keeper\'s basin, band 3 (his eyes)'), ('rows-b3', 'The rows of lantern flowers, band 3: many in sight, four lit')]
KEY = {'lure-b3': 'lure-b3', 'lure-b4': 'lure-b4', 'swarm-b4': 'swarm', 'plant-b4': 'plant-b4', 'plant-b5': 'plant-b5', 'colonnade-b4': 'colonnade', 'keeper-b3': 'keeper', 'rows-b3': 'rows'}
W, H = 480, 270
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except Exception: font = small = ImageFont.load_default()
rows = [(n, t) for n, t in ROWS if os.path.exists(os.path.join(D, f'{n}-k0.png'))]
sheet = Image.new('RGB', (W * 3 + 8, len(rows) * (H + 30) + 8), (24, 24, 28)); dr = ImageDraw.Draw(sheet)
for r, (n, t) in enumerate(rows):
    y = 4 + r * (H + 30)
    lit = info.get(KEY[n], {}); extra = f'   lit: {", ".join(lit.get("lit", []))}; lights within 30 m: {lit.get("all", "?")}' if lit else ''
    dr.text((6, y + 4), t + extra, fill=(235, 235, 235), font=small)
    for c, k in enumerate(('0', '1', '1.5')):
        p = os.path.join(D, f'{n}-k{k}.png')
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS); sheet.paste(im, (4 + c * (W + 0), y + 26))
        ImageDraw.Draw(sheet).text((10 + c * W, y + 30), f'Lures and lamps x {k}', fill=(255, 240, 200), font=font)
sheet.save(OUT, quality=88); print('sheet', OUT, sheet.size)
# the angler's body in its own light
def img(p): return np.asarray(Image.open(p).convert('RGB'), dtype=np.float64)
def lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def Lab(a):
    l = lin(a); X = (0.4124 * l[..., 0] + 0.3576 * l[..., 1] + 0.1805 * l[..., 2]) / 0.95047; Y = 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]; Z = (0.0193 * l[..., 0] + 0.1192 * l[..., 1] + 0.9505 * l[..., 2]) / 1.08883
    f = lambda t: np.where(t > 216 / 24389, np.cbrt(t), (24389 / 27 * t + 16) / 116)
    fx, fy, fz = f(X), f(Y), f(Z); return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], axis=-1)
print('\n## The angler\'s body in its own light (dE of the body against what is behind it, where it changes the still by 2 or more; pixels it covers)')
print('| band | camera to angler | dial 0 | dial 1 | change | pixels 0 / 1 |'); print('|---|---|---|---|---|---|')
res = {}
for b in (3, 4, 5):
    for Dm in (8, 15, 25):
        vals = []
        for k in (0, 1):
            a, c = os.path.join(D, f'angler-b{b}-{Dm}-k{k}-a.png'), os.path.join(D, f'angler-b{b}-{Dm}-k{k}-b.png')
            if not os.path.exists(a): break
            A, C = Lab(img(a)), Lab(img(c)); e = np.sqrt(((A - C) ** 2).sum(axis=-1)); m = e >= 2
            vals.append((float(e[m].mean()) if m.any() else 0.0, int(m.sum())))
        if len(vals) < 2: continue
        ch = (vals[1][0] - vals[0][0]) / vals[0][0] * 100 if vals[0][0] else 0
        res[f'{b}-{Dm}'] = {'k0': round(vals[0][0], 2), 'k1': round(vals[1][0], 2), 'change': round(ch, 1), 'px': [vals[0][1], vals[1][1]], 'cam': J.get('angler', {}).get(f'b{b}-{Dm}')}
        print(f'| {b} | {J.get("angler", {}).get(f"b{b}-{Dm}", "?")} m | {vals[0][0]:.1f} | {vals[1][0]:.1f} | {ch:+.0f}% | {vals[0][1]} / {vals[1][1]} |')
json.dump(res, open(os.path.join(D, 'angler.json'), 'w'), indent=1)
