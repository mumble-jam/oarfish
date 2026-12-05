# The seasons job's contact sheet: each screen before (left) and after (right).
#   python3 tools/seasons_sheet.py <dir> <out.jpg>     (the stills of tools/seasons_shots.mjs)
import sys, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]
rows = [('pause', 'Pause page: This descent (Caught, Said this visit)'), ('end', 'The ending card'), ('bench', 'Workbench: Unlock every shell'),
        ('lib-puffer', 'Library: the puffer'), ('lib-sandcircle', 'Library: the puffer’s circle'), ('lib-hermit', 'Library: hermit crab'),
        ('lib-squid', 'Library: squid'), ('lib-cleaner', 'Library: cleaner wrasse')]
W = 900; pad = 10; head = 34
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 20)
except Exception: font = ImageFont.load_default()
tiles = []
for name, label in rows:
    pair = [os.path.join(d, f'{t}-{name}.png') for t in ('before', 'after')]
    if not all(os.path.exists(p) for p in pair): continue
    ims = [Image.open(p).convert('RGB') for p in pair]
    ims = [im.resize((W, int(im.height * W / im.width))) for im in ims]
    h = max(im.height for im in ims)
    t = Image.new('RGB', (W * 2 + pad * 3, h + head + pad), 'white'); dr = ImageDraw.Draw(t)
    dr.text((pad, 6), f'{label}    (left: before, right: after)', fill='black', font=font)
    for i, im in enumerate(ims): t.paste(im, (pad + i * (W + pad), head))
    tiles.append(t)
sheet = Image.new('RGB', (tiles[0].width, sum(t.height for t in tiles)), 'white'); y = 0
for t in tiles: sheet.paste(t, (0, y)); y += t.height
sheet.save(out, quality=85); print(out, sheet.size, len(tiles), 'rows')
