# strip_sheet.py <rows.json>… <out.jpg> : lays out tools/strip_idle.mjs's frames, ten to a line, each act's frames under a header naming the act and the
# body length, each frame with its second; pages of at most 3200 px a side (out-1.jpg, out-2.jpg … when there is more than one)
import json, sys, os
from PIL import Image, ImageDraw
out = sys.argv[-1]; data = {'rows': []}
for f in sys.argv[1:-1]:
    d = json.load(open(f)); data['rows'] += [dict(r, title=r.get('title', d.get('title', ''))) for r in d['rows']]
W, H, COLS, HEAD, MAX = 320, 200, 10, 22, 3200
pages, cur, y = [], [], 0
for row in data['rows']:
    lines = (len(row['frames']) + COLS - 1) // COLS
    h = HEAD + lines * H
    if cur and y + h > MAX: pages.append((cur, y)); cur, y = [], 0
    cur.append((row, y)); y += h
if cur: pages.append((cur, y))
names = []
for i, (rows, height) in enumerate(pages):
    S = Image.new('RGB', (W * COLS, height), '#111'); d = ImageDraw.Draw(S)
    for row, y0 in rows:
        d.rectangle([0, y0, W * COLS, y0 + HEAD - 1], fill='#000')
        d.text((6, y0 + 5), f"{row.get('title', '')}{row['name']}  ·  {row['segs']} segments  ·  one frame every 0.5 s of the dive", fill='#ffd27a')
        for k, (f, label) in enumerate(row['frames']):
            x, y = (k % COLS) * W, y0 + HEAD + (k // COLS) * H
            S.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), (x, y))
            d.rectangle([x, y, x + 6 * len(label) + 6, y + 13], fill='#000'); d.text((x + 3, y + 1), label, fill='#fff')
    name = out if len(pages) == 1 else out.replace('.jpg', f'-{i + 1}.jpg')
    S.save(name, quality=85); names.append(name)
print('\n'.join(names))
