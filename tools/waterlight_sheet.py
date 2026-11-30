# The water light's contact sheet: python3 tools/waterlight_sheet.py <out.jpg> [out/wlight]
# Five rows, a band each (the adventure camera: a wide view of the bed and stonework, off and on; a view toward far things, off and on), then the
# 1st band's extras: each effect alone, all three, none; the caustics from above, off and on; the fish close up, off and on. Every cell labelled.
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'out/wlight'
W = 480; H = 270
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except Exception: font = ImageFont.load_default()
names = ['The sunlight zone', 'The edge of light', 'The twilight zone', 'Deep twilight', 'Ryugu, the palace below']
rows = []
for b in range(1, 6):
    rows.append([(os.path.join(D, 'off', f'b{b}-wide-{s}.png'), f'Band {b} ({names[b - 1]}): wide, water light {s}') for s in ('off', 'on')] +
                [(os.path.join(D, 'off', f'b{b}-far-{s}.png'), f'Band {b}: toward far things, {s}') for s in ('off', 'on')])
F = lambda n: os.path.join(D, 'full', n)
rows.append([(F('b1-alone-none.png'), 'Band 1: none of the three (off)'), (F('b1-alone-caus.png'), 'Band 1: caustics alone'), (F('b1-alone-loss.png'), 'Band 1: colour loss alone'), (F('b1-alone-fog.png'), 'Band 1: fog gradient alone')])
rows.append([(F('b1-alone-all.png'), 'Band 1: all three (on)'), (F('b1-above-off.png'), 'Band 1: from above, off'), (F('b1-above-on.png'), 'Band 1: from above, on (the caustics)'), (F('b1-fish-off.png'), 'Band 1: the fish close up, off')])
rows.append([(F('b1-fish-on.png'), 'Band 1: the fish close up, on')])
cols = 4; sheet = Image.new('RGB', (cols * W, len(rows) * H), (20, 20, 20)); d = ImageDraw.Draw(sheet)
for r, row in enumerate(rows):
    for c, (p, label) in enumerate(row):
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS); sheet.paste(im, (c * W, r * H))
        tw = d.textlength(label, font=font); d.rectangle([c * W, r * H, c * W + tw + 10, r * H + 21], fill=(0, 0, 0)); d.text((c * W + 5, r * H + 2), label, fill=(255, 255, 255), font=font)
sheet.save(out, quality=88); print(out, sheet.size)
