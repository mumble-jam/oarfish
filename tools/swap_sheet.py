# The swap's contact sheet: tiles out/shots/<prefix>-<name>.png with their labels (out/shots/<prefix>.json), the first band's plans (Node, shot_map)
# and the crab at his old size (<old prefix>-old.png) beside the giant.
#   python3 tools/swap_sheet.py <prefix> <out.jpg> [old prefix] [plan files…]
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); shots = os.path.join(here, '..', 'out', 'shots')
prefix, out = sys.argv[1], sys.argv[2]; old = sys.argv[3] if len(sys.argv) > 3 else None; plans = sys.argv[4:]
labels = json.load(open(os.path.join(shots, f'{prefix}.json')))
if old and os.path.exists(os.path.join(shots, f'{old}.json')): labels.update({ 'old': json.load(open(os.path.join(shots, f'{old}.json'))).get('old', { 'label': 'old size' }) })
W, H, CAP = 480, 336, 34
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
except Exception: font = big = ImageFont.load_default()
def tile(path, label):
    t = Image.new('RGB', (W, H + CAP), (24, 22, 30))
    if path and os.path.exists(path): im = Image.open(path).convert('RGB'); im.thumbnail((W, H)); t.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
    d = ImageDraw.Draw(t); words, line, lines = label.split(), '', []
    for w in words:
        if d.textlength(line + ' ' + w, font=font) > W - 12: lines.append(line); line = w
        else: line = (line + ' ' + w).strip()
    lines.append(line)
    for i, l in enumerate(lines[:2]): d.text((6, H + 2 + i * 15), l, fill=(235, 228, 210), font=font)
    return t
rows = [
  ('The first band: the Mason keeps the rift', [('b1-look', None), ('b1-above', None), ('b1-stone', None)]),
  ('The first band\'s plan in three worlds (the band\'s keeper\'s ground, as laid for the crab: the Mason\'s den is in it)', [(None, p) for p in plans[:3]]),
  ('The 3rd band: the giant Keeper in his basin; beside him, the crab at his old size on the first band', [('crab-look', None), ('crab-plate', None), ('old', os.path.join(shots, f'{old}-old.png') if old else None)]),
  ('The basin from above in three worlds', [('basin-4242', None), ('basin-7', None), ('basin-31', None)]),
  ('A column broken', [('break1', None), ('break2', None), ('break3', None)]),
  ('', [('break4', None), ('rubble', None), ('lamp', None)]),
  ('No locking: the fish leaves, he wanders', [('leave1', None), ('leave2', None)]),
]
cols = 3; sheet = Image.new('RGB', (cols * W + (cols + 1) * 8, sum((H + CAP + 8 + (26 if t else 0)) for t, _ in rows) + 8), (14, 13, 18)); y = 8
d = ImageDraw.Draw(sheet)
for title, items in rows:
    if title: d.text((10, y + 3), title, fill=(255, 214, 150), font=big); y += 26
    for i, (name, path) in enumerate(items):
        p = path or os.path.join(shots, f'{prefix}-{name}.png'); lab = (labels.get(name) or {}).get('label', '') if name else os.path.basename(path or '')
        if name is None and path: lab = 'Plan: ' + os.path.basename(path).replace('.jpg', '').replace('swap-plan-', 'world ')
        sheet.paste(tile(p, lab), (8 + i * (W + 8), y))
    y += H + CAP + 8
sheet.save(out, quality=86); print(out, sheet.size)
