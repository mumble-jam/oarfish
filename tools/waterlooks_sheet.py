# The water's looks side by side (game/waterlooks.js): one contact sheet from the stills tools/waterlooks_check.mjs --shots takes.
#   python3 tools/waterlooks_sheet.py <out.jpg> <first world> <other worlds…>
# Rows: a strong and a weak current from the adventure camera close up (in the middle of it) and from 15 m, then from above with the fish (the
# plate camera, steep), all in the first world; then the weak current from 15 m in the darkest of the other worlds (by the mean lightness of its
# still with no water drawn). Columns: streaks (today's), silk threads, bubble chains, flow lines, and no water drawn, for reference.
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
out, first, others = sys.argv[1], sys.argv[2], sys.argv[3:]
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
S = lambda n: os.path.join(D, f'wl-{n}.png')
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: F = FB = ImageFont.load_default()
LOOKS = [('streaks', 'streaks (today)'), ('silk', 'silk threads'), ('bubbles', 'bubble chains'), ('lines', 'flow lines'), ('none', 'no water drawn')]
W, TW = 2400, 470
def mean_l(path):
    a = np.asarray(Image.open(path).convert('RGB'), dtype=float) / 255; a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return float((a @ [0.2126, 0.7152, 0.0722]).mean())
dark = min((w for w in others if os.path.exists(S(f'{w}-weak-15-none'))), key=lambda w: mean_l(S(f'{w}-weak-15-none')), default=None)
rows_spec = [(f'A strong current (the bonus spring\'s ring), close up: the adventure camera in it, world {first}', f'{first}-strong-in'),
             (f'A weak current, close up: the adventure camera in it, world {first}', f'{first}-weak-in'),
             (f'A strong current from 15 m (adventure camera), world {first}', f'{first}-strong-15'),
             (f'A weak current from 15 m (adventure camera), world {first}', f'{first}-weak-15'),
             (f'A strong current from above, with the fish (plate camera, steep), world {first}', f'{first}-strong-above'),
             (f'A weak current from above, with the fish (plate camera, steep), world {first}', f'{first}-weak-above')]
if dark: rows_spec.append((f'A darker world of the band: a weak current from 15 m, world {dark} (the darkest of {", ".join(others)})', f'{dark}-weak-15'))
rows = []
for title, stem in rows_spec:
    tiles = []
    for look, label in LOOKS:
        p = S(f'{stem}-{look}')
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGB'); h = int(im.height * TW / im.width); im = im.resize((TW, h), Image.LANCZOS)
        c = Image.new('RGB', (TW, h + 28), (250, 249, 245)); c.paste(im, (0, 0)); ImageDraw.Draw(c).text((6, h + 4), label, fill=(20, 20, 20), font=F); tiles.append(c)
    if not tiles: continue
    r = Image.new('RGB', (W, tiles[0].height + 40), (250, 249, 245)); d = ImageDraw.Draw(r); d.text((8, 6), title, fill=(10, 10, 10), font=FB)
    x = 8
    for t in tiles: r.paste(t, (x, 38)); x += t.width + 8
    rows.append(r)
sheet = Image.new('RGB', (W, sum(r.height for r in rows)), (250, 249, 245)); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out, quality=86); print(out, sheet.size, 'darker world:', dark)
