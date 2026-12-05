# Plans of the frozen world's bands as tools/descent_walk.mjs found them (bed24): open water for a 10-segment fish pale, for a 26-segment one paler
# still where only the smaller passes; solids dark; the rift and the hall outlined; the way from the start to the rift (10 segments blue, 26 dark blue);
# every thing checked as a dot, green found and reachable, red a fault, with its name.
#   python3 tools/descent_sheet.py out/descent/walk.json <out_dir>       (one PNG a band: plan-b1.png ...)
import sys, json, base64, os
from PIL import Image, ImageDraw, ImageFont
data = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11); big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 11)
except Exception: font = big = ImageFont.load_default()
for b in data:
    T = int(round(b['size'])); s = 4 if T <= 150 else 3; W = T * s
    im = Image.new('RGB', (W, W + 26), (235, 230, 214)); d = ImageDraw.Draw(im)
    o10 = base64.b64decode(b['open']); o26 = base64.b64decode(b['open26'])
    for j in range(T):
        for i in range(T):
            k = j * T + i
            c = (216, 226, 214) if o26[k] else (232, 236, 214) if o10[k] else (150, 140, 128)
            d.rectangle([i * s, j * s, i * s + s - 1, j * s + s - 1], fill=c)
    P = lambda x, z: ((x % T) * s, (z % T) * s)
    for x, z, r in b['solids']:
        cx, cz = P(x, z); d.ellipse([cx - r * s, cz - r * s, cx + r * s, cz + r * s], outline=(90, 80, 70))
    if b.get('rift'):
        pts = [P(x, z) for x, z in b['rift']] + [P(*b['rift'][0])]
        for a, c in zip(pts, pts[1:]):
            if abs(a[0] - c[0]) < W / 2 and abs(a[1] - c[1]) < W / 2: d.line([a, c], fill=(60, 60, 120), width=2)
    if b.get('hall'):
        x, z, R = b['hall']; cx, cz = P(x, z); d.ellipse([cx - R * s, cz - R * s, cx + R * s, cz + R * s], outline=(160, 120, 40), width=2)
    for key, col in (('way26', (20, 40, 110)), ('way', (60, 130, 220))):
        pts = [P(x, z) for x, z in b[key]]
        for a, c in zip(pts, pts[1:]):
            if abs(a[0] - c[0]) < W / 2 and abs(a[1] - c[1]) < W / 2: d.line([a, c], fill=col, width=2)
    for t in b['things']:
        cx, cz = P(t['x'], t['z']); col = (200, 30, 30) if t.get('fault') else (20, 150, 40)
        d.ellipse([cx - 4, cz - 4, cx + 4, cz + 4], fill=col, outline=(0, 0, 0))
        if not t.get('shell') or t.get('fault'): d.text((cx + 6, cz - 6), t['name'] + (' : ' + t['fault'] if t.get('fault') else ''), fill=col, font=font)
    faults = sum(1 for t in b['things'] if t.get('fault'))
    sw = b.get('swum', {}); ok = lambda r: 'yes' if r and r.get('reached') else 'NO'
    d.rectangle([0, W, W, W + 26], fill=(250, 248, 240))
    d.text((6, W + 5), f"Band {b['band']} · {b['name']} · {T} m · {len(b['things'])} things, {faults} faults · swum to the {'gate' if b['band'] == 5 else 'rift'}: 10 seg {ok(sw.get('s10'))}, 26 seg {ok(sw.get('s26'))}", fill=(30, 30, 30), font=big)
    im.save(os.path.join(out, f"plan-b{b['band']}.png")); print('wrote', os.path.join(out, f"plan-b{b['band']}.png"))
