# The currents' contact sheet: plans of three worlds (tools/shot_map.mjs) and the pictures tools/currents_shots.mjs takes, each with a label.
#   python3 tools/currents_sheet.py <out.jpg> <map1> <map2> <map3>      (the pictures are read from out/shots/cur-*.png)
import sys, os
from PIL import Image, ImageDraw, ImageFont
out, maps = sys.argv[1], sys.argv[2:5]
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: F = FB = ImageFont.load_default()
W = 2400
def tile(path, w, label, crop=None):
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop(crop)
    h = int(im.height * w / im.width); im = im.resize((w, h), Image.LANCZOS)
    c = Image.new('RGB', (w, h + 30), (250, 249, 245)); c.paste(im, (0, 0)); ImageDraw.Draw(c).text((6, h + 5), label, fill=(20, 20, 20), font=F); return c
rows = []
def row(title, items, w):
    tiles = [tile(*it[:1], w, *it[1:]) if os.path.exists(it[0]) else None for it in items]; tiles = [t for t in tiles if t]
    if not tiles: return
    h = max(t.height for t in tiles); r = Image.new('RGB', (W, h + 40), (250, 249, 245)); d = ImageDraw.Draw(r); d.text((8, 6), title, fill=(10, 10, 10), font=FB)
    x = 8
    for t in tiles: r.paste(t, (x, 38)); x += t.width + 10
    rows.append(r)
S = lambda n: os.path.join(D, f'cur-{n}.png')
row('Plans: currents (blue weak, red strong with dark banks; chevrons the way the water runs), the bonus spring (star: its cache), the zones tinted', [(m, os.path.basename(m)) for m in maps], 780)
for tier in ('weak', 'strong'):
    row(f'A {tier} current, 2nd band, world 4242', [(S(f'{tier}-look-30'), 'adventure camera, 30 m from its bank'), (S(f'{tier}-look-15'), 'adventure camera, 15 m'), (S(f'{tier}-look-in'), 'adventure camera, inside it'), (S(f'{tier}-plate-15'), 'plate camera, 15 m')], 585)
row('The switch off (same places)', [(S('off-look-15'), 'weak current\'s place, adventure camera, 15 m'), (S('off-plate-15'), 'the same, plate camera'), (S('off-strong-look-15'), 'the bonus spring\'s place, adventure camera, 15 m')], 585)
row('The gauge near strong water; the bonus spring', [(S('gauge-long'), 'gauge: long enough (filled mark)'), (S('gauge-short'), 'gauge: too short (hollow mark)'), (S('bonus-across'), 'the bonus spring seen across its ring'), (S('bonus-inside'), 'in its calm eye, by the cache')], 585)
row('A grown Tail-biter chasing the fish into the ring (plate camera)', [(S('chase-a'), '0.6 s'), (S('chase-b'), '1.6 s'), (S('chase-c'), '2.6 s')], 780)
H = sum(r.height for r in rows); sheet = Image.new('RGB', (W, H), (250, 249, 245)); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out, quality=86); print(out, sheet.size)
