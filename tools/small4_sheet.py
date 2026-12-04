# The contact sheet of small4 (tools/small4_check.mjs --shots --perf writes out/small4/*.png and frames.json), and the streaks' readability:
#   python3 tools/small4_sheet.py <out.jpg> [before_dir]
# before_dir: stills of the same things from before the job (stall-before.png, pickup-before.png, worn-before.png), if made; tiles say "missing" where not.
# The streaks are measured as tools/waterlooks_read.py measures a look: the lightness (CIE L*) of each still against the same still with no water drawn;
# printed: the mean |dL*| over the whole picture, the share changed by 5 L* or more, and the mean where it changes anything.
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'small4')
out = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/small4-sheet.jpg'
before = sys.argv[2] if len(sys.argv) > 2 else None

def lum(p):
    a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
read = {}
if os.path.exists(os.path.join(D, 'streaks-none.png')):
    L0 = lum(os.path.join(D, 'streaks-none.png'))
    for v in ['100', '50', '25']:
        p = os.path.join(D, f'streaks-{v}.png')
        if not os.path.exists(p): continue
        c = np.abs(lum(p) - L0); on = c > 0.5
        read[v] = (c.mean(), (c >= 5).mean() * 100, c[on].mean() if on.any() else 0.0)
    print('streaks in a strong current, adventure camera 15 m from the bank, against the same still with no water drawn')
    print('| strength | mean contrast, whole picture (dL*) | changed by 5 L* or more (%) | contrast where drawn (dL*) |')
    for v, (m, s, w) in read.items(): print(f'| {v}% | {m:.2f} | {s:.1f} | {w:.1f} |')
frames = []
fp = os.path.join(D, 'frames.json')
if os.path.exists(fp):
    frames = json.load(open(fp))
    print('| band | render distance | drawn frame (ms) | vs 1x | dive step (ms) | triangles | draw calls | fog far (m) |')
    base = {f['band']: f['draw'] for f in frames if f['k'] == 1}
    for f in frames: print(f"| {f['band']} | {f['k']}x | {f['draw']} | {f['draw'] / base[f['band']]:.2f} | {f['step']} | {f['tris']} | {f['calls']} | {f['fog']} |")

rows = [
  ('Keep straight: adventure camera, view tilted DOWN', [('straight-down-off', 'switch off: the fish goes down'), ('straight-down-on', 'switch on: it holds its depth')]),
  ('Keep straight: view tilted UP', [('straight-up-off', 'switch off'), ('straight-up-on', 'switch on')]),
  ('Render distance, band 1, same spot', [('reach-b1-0.5', '0.5x'), ('reach-b1-1', '1x (as shipped)'), ('reach-b1-2', '2x'), ('reach-b1-3', '3x')]),
  ('Render distance, band 4, same spot', [('reach-b4-0.5', '0.5x'), ('reach-b4-1', '1x (as shipped)'), ('reach-b4-2', '2x'), ('reach-b4-3', '3x')]),
  ('Streaks, strong current, 15 m', [('streaks-100', '100% (before)'), ('streaks-50', '50% (as shipped now)'), ('streaks-25', '25%'), ('streaks-none', 'none drawn')]),
  ('White dots to the gauge', [('dots-desk-mid', 'desktop, mid-flight'), ('dots-desk-land', 'desktop, landing'), ('dots-side-mid', 'phone sideways, mid-flight'), ('dots-side-land', 'phone sideways, landing')]),
  ('Shells: before / after', [('B:stall-before', 'crabs\' stall BEFORE'), ('stall-after', 'crabs\' stall AFTER'), ('B:pickup-before', 'pick-up card BEFORE'), ('pickup-after', 'pick-up card AFTER')]),
  ('Shells: the octopus, Shells worn', [('octopus-label', 'octopus\'s label (after)'), ('B:worn-before', 'Shells worn BEFORE'), ('worn-after', 'Shells worn AFTER'), ('dots-up-land', 'phone upright, landing')]),
]
TW, TH, PAD, CAP = 560, 350, 10, 22
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
except Exception: font = big = ImageFont.load_default()
W = PAD + 4 * (TW + PAD); H = PAD + sum(CAP + TH + CAP + PAD for _ in rows) + 40
sheet = Image.new('RGB', (W, H), (24, 26, 30)); d = ImageDraw.Draw(sheet)
y = PAD
for title, tiles in rows:
    d.text((PAD, y), title, fill=(255, 230, 160), font=big); y += CAP
    for i, (name, cap) in enumerate(tiles):
        x = PAD + i * (TW + PAD)
        p = os.path.join(before, name[2:] + '.png') if name.startswith('B:') and before else (None if name.startswith('B:') else os.path.join(D, name + '.png'))
        if p and os.path.exists(p):
            im = Image.open(p).convert('RGB'); im.thumbnail((TW, TH)); sheet.paste(im, (x + (TW - im.width) // 2, y + (TH - im.height) // 2))
        else: d.rectangle([x, y, x + TW, y + TH], outline=(90, 90, 90)); d.text((x + 10, y + 10), 'missing', fill=(160, 160, 160), font=font)
        extra = ''
        if name.startswith('streaks-') and name[8:] in read: extra = f'  mean dL* {read[name[8:]][0]:.2f}'
        if name.startswith('reach-'):
            b, k = name.split('-')[1][1:], name.split('-')[2]
            f = next((f for f in frames if str(f['band']) == b and str(f['k']).rstrip('0').rstrip('.') == k.rstrip('0').rstrip('.')), None)
            if f: extra = f"  {f['draw']} ms, fog {f['fog']} m"
        d.text((x, y + TH + 3), cap + extra, fill=(230, 230, 230), font=font)
    y += TH + CAP + PAD
sheet.save(out, quality=86); print('sheet', out)
