# The contact sheet of the garden's cards (gardencards.js): python3 tools/garden_cards_sheet.py <out.jpg> [shots dir]
# Reads out/shots/gc-*.png (tools/garden_cards_check.mjs shots) and lays them out in labelled rows.
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else 'out/shots'
rows = [
  ('Today: one at a time (the single label), 1440x900', ['desk-one']),
  ('3D cards, plate camera, 1440x900: 3, 5, 8 shells', ['desk-point-3', 'desk-point-5', 'desk-point-8']),
  ('3D cards, adventure camera, 1440x900: 3, 5, 8 shells', ['desk-look-3', 'desk-look-5', 'desk-look-8']),
  ('Phone on its side 844x390, plate camera: 3, 5, 8 (cards fail: the panel)', ['side-point-3', 'side-point-5', 'side-point-8']),
  ('Phone on its side 844x390, adventure camera: 3, 5, 8 (the panel)', ['side-look-3', 'side-look-5', 'side-look-8']),
  ('Phone upright 390x844, plate: 3, 5, 8 (the panel) / adventure 8', ['up-point-3', 'up-point-5', 'up-point-8', 'up-look-8']),
  ('The panel on a desktop (zoomed out: cards too small); pick and place; book; glass', ['desk-zoomed', 'desk-pick', 'desk-book', 'desk-glass']),
]
W = 1800; pad = 8; head = 30
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
except Exception: font = small = ImageFont.load_default()
blocks = []
for title, names in rows:
  ims = [(n, Image.open(os.path.join(d, f'gc-{n}.png')).convert('RGB')) for n in names if os.path.exists(os.path.join(d, f'gc-{n}.png'))]
  if not ims: continue
  h = 380 if not all(im.width < im.height for _, im in ims) else 520
  scaled = [(n, im.resize((round(im.width * h / im.height), h), Image.LANCZOS)) for n, im in ims]
  tot = sum(im.width for _, im in scaled) + pad * (len(scaled) - 1)
  if tot > W: k = W / tot; scaled = [(n, im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)) for n, im in scaled]; h = scaled[0][1].height
  blocks.append((title, scaled, h))
H = sum(head + h + pad for _, _, h in blocks) + pad
sheet = Image.new('RGB', (W, H), '#1d2326'); dr = ImageDraw.Draw(sheet); y = pad
for title, scaled, h in blocks:
  dr.text((pad, y + 5), title, fill='#f3eedb', font=font); y += head; x = 0
  for n, im in scaled:
    sheet.paste(im, (x, y)); dr.rectangle([x, y, x + 8 + 8 * len(n), y + 18], fill='#000'); dr.text((x + 4, y + 2), n, fill='#fff', font=small); x += im.width + pad
  y += h + pad
sheet.save(out, quality=88); print(out, sheet.size)
