# The Mason's contact sheet from tools/shot_mason.mjs:   python3 tools/mason_sheet.py <prefix> <out.jpg>
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
prefix, out = sys.argv[1], sys.argv[2]
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
labels = json.load(open(os.path.join(D, prefix + '.json')))
order = ['jar-look', 'jar-plate', 'top', 'bounce1', 'bounce2', 'bounce3', 'coil1', 'coil2', 'coil3', 'arm', 'break', 'naked', 'ram', 'two', 'throw-wind', 'throw-shot', 'bait', 'bribe']
names = [n for n in order if n in labels]
W, H, cols = 800, 560, 3
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 20); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
except Exception: font = small = ImageFont.load_default()
rows = (len(names) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, (H + 34) * rows), (20, 22, 26))
for i, n in enumerate(names):
    im = Image.open(os.path.join(D, f'{prefix}-{n}.png')).convert('RGB').resize((W, H)); d = ImageDraw.Draw(im); L = labels[n]
    if n == 'top': # the scale: his ground (11 m), the den (2.6 m), 10 m, and each spare's distance
        mx, my = L['mid']; r = ((L['leash'][0] - mx) ** 2 + (L['leash'][1] - my) ** 2) ** 0.5; rd = ((L['den'][0] - mx) ** 2 + (L['den'][1] - my) ** 2) ** 0.5
        d.ellipse([mx - r, my - r, mx + r, my + r], outline=(255, 240, 200), width=2); d.ellipse([mx - rd, my - rd, mx + rd, my + rd], outline=(255, 200, 150), width=2)
        (ax, ay), (bx, by) = L['m10']; d.line([ax, ay, bx, by], fill=(255, 255, 255), width=3); d.text(((ax + bx) / 2 + 6, (ay + by) / 2), '10 m', fill=(255, 255, 255), font=small)
        d.text((mx + r * 0.7, my - r * 0.75), 'his ground, 11 m', fill=(255, 240, 200), font=small); d.text((mx + 8, my + 4), 'den 2.6 m', fill=(255, 210, 160), font=small)
        for k, x, y, dist in L['refuges']: d.text((x + 8, y - 8), f'{k} {dist} m', fill=(255, 255, 255), font=small)
    x, y = (i % cols) * W, (i // cols) * (H + 34)
    sheet.paste(im, (x, y + 34)); ImageDraw.Draw(sheet).text((x + 8, y + 6), L['label'], fill=(235, 235, 235), font=font)
sheet.save(out, quality=88); print(out, sheet.size)
