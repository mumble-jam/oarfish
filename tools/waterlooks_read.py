# How well each of the water's looks reads, from the stills tools/waterlooks_check.mjs --shots takes (out/shots/wl-<world>-<tier>-15-<look>.png:
# the adventure camera 15 m from a weak and a strong current's bank, each look and none, nothing else moved between them).
#   python3 tools/waterlooks_read.py [worlds…]       (default 4242 1 2)
# Per pixel: the lightness (CIE L*, 0 black to 100 white, which follows what the eye sees and counts a dark mark on the water as much as a pale
# one) with the look and with no water drawn; the look's contrast there is the difference, |dL*|. Printed per look: the mean over the whole picture
# (the number to compare: how much of the view says "water moving"), the share of the picture changed by 5 L* or more (a difference anyone sees),
# and the mean where it changes anything (how strongly each mark stands out). The HUD and everything else are the same in both stills, so count nothing.
import sys, os
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
worlds = sys.argv[1:] or ['4242', '1', '2']
LOOKS = ['streaks', 'silk', 'bubbles', 'lines']
def lum(path):
    a = np.asarray(Image.open(path).convert('RGB'), dtype=np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)  # L*
rows = {}
for tier in ('weak', 'strong'):
    for w in worlds:
        base = os.path.join(D, f'wl-{w}-{tier}-15-none.png')
        if not os.path.exists(base): continue
        L0 = lum(base)
        for look in LOOKS:
            L = lum(os.path.join(D, f'wl-{w}-{tier}-15-{look}.png')); c = np.abs(L - L0)
            on = c > 0.5
            rows.setdefault((tier, look), []).append((c.mean(), (c >= 5).mean() * 100, c[on].mean() if on.any() else 0.0))
print(f"worlds {', '.join(worlds)}; adventure camera, 15 m from the bank; contrast against the same still with no water drawn")
print('| current | look | mean contrast, whole picture (dL*) | per world | picture changed by 5 L* or more (%) | contrast where drawn (dL*) |')
print('|---|---|---|---|---|---|')
for (tier, look), v in rows.items():
    a = np.array(v)
    print(f"| {tier} | {look} | {a[:, 0].mean():.3f} | {' / '.join(f'{x:.3f}' for x in a[:, 0])} | {a[:, 1].mean():.2f} | {a[:, 2].mean():.1f} |")
