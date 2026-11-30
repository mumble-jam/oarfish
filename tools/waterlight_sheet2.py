# The water light's second batch, one contact sheet: python3 tools/waterlight_sheet2.py <out.jpg> [out/wlight]
# Row 1: the domed temple without its shaft (outside the break and inside it; water light off and on).
# Rows 2-6: each band's wide view: water light off / on with Sky and bed light 0 / on with it at 1 (and on band 1 the fish close up and from under).
# Rows 7-11: each band, the fish and a hunter at 15 m (cropped round it): off / on without the rim / on with the rim.
# Rows 12-15: close-ups of the fish, a Tail-biter, the Humboldt pack and the Keeper crab: off, rim 0, rim 1, rim 1.5. Every cell labelled.
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'out/wlight'
F = lambda n: os.path.join(D, 'full', n)
W, H, cols = 400, 225, 6
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except Exception: font = ImageFont.load_default()
names = ['The sunlight zone', 'The edge of light', 'The twilight zone', 'Deep twilight', 'Ryugu']
def crop_box(b, what):  # where the thing is: the pixels its still with and without differ, over the three states
    m = None
    for st in ('off', 'norim', 'on'):
        a, c = F(f'read-b{b}-{what}-15-{st}-a.png'), F(f'read-b{b}-{what}-15-{st}-b.png')
        if not os.path.exists(a): continue
        d = np.abs(np.asarray(Image.open(a).convert('RGB'), float) - np.asarray(Image.open(c).convert('RGB'), float)).max(axis=2) > 8
        m = d if m is None else (m | d)
    if m is None or not m.any(): return None
    ys, xs = np.where(m); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    w = max(xs.max() - xs.min(), (ys.max() - ys.min()) * 16 / 9) * 1.5 + 40; h = w * 9 / 16
    return (int(cx - w / 2), int(cy - h / 2), int(cx + w / 2), int(cy + h / 2))
rows = [[(F('temple-outside-off.png'), 'Temple, outside the break: light off (no shaft)', None), (F('temple-outside-on.png'), 'Temple, outside: water light on', None),
         (F('temple-inside-off.png'), 'Temple, inside the break: light off', None), (F('temple-inside-on.png'), 'Temple, inside: water light on', None)]]
for b in range(1, 6):
    r = [(F(f'skybed-b{b}-wide-off.png'), f'Band {b} ({names[b - 1]}): water light off', None), (F(f'skybed-b{b}-wide-sky0.png'), f'Band {b}: on, Sky and bed light 0', None), (F(f'skybed-b{b}-wide-sky1.png'), f'Band {b}: on, Sky and bed light 1', None)]
    if b == 1: r += [(F('skybed-b1-under-sky0.png'), 'Band 1, from under: sky and bed 0', None), (F('skybed-b1-under-sky1.png'), 'Band 1, from under: sky and bed 1', None), (F('skybed-b1-fish-sky1.png'), 'Band 1, fish close: sky and bed 1', None)]
    rows.append(r)
for b in range(1, 6):
    r = []
    for what, label in (('fish', 'fish'), ('biter', 'hunter')):
        box = crop_box(b, what)
        for st, sl in (('off', 'light off'), ('norim', 'on, no rim'), ('on', 'on, rim')):
            r.append((F(f'read-b{b}-{what}-15-{st}-a.png'), f'Band {b}, {label} at 15 m: {sl}', box))
    rows.append(r)
for who, label in (('fish', 'The oarfish'), ('biter', 'A Tail-biter (band 3)'), ('humboldt', 'The Humboldt pack (band 4)'), ('crab', 'The Keeper crab (band 3)')):
    rows.append([(F(f'close-{who}-off.png'), f'{label}: light off', None)] + [(F(f'close-{who}-rim{k}.png'), f'{label}: on, Rim light {k}', None) for k in ('0', '1', '1.5')])
sheet = Image.new('RGB', (cols * W, len(rows) * H), (20, 20, 20)); d = ImageDraw.Draw(sheet)
for ri, row in enumerate(rows):
    for c, (p, label, box) in enumerate(row):
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGB')
        if box: im = im.crop(box)
        sheet.paste(im.resize((W, H), Image.LANCZOS), (c * W, ri * H))
        tw = d.textlength(label, font=font); d.rectangle([c * W, ri * H, c * W + tw + 8, ri * H + 18], fill=(0, 0, 0)); d.text((c * W + 4, ri * H + 2), label, fill=(255, 255, 255), font=font)
sheet.save(out, quality=86); print(out, sheet.size)
