# idle_sheet.py <idle-paths.json> <out.jpg>: one sheet of the idle figures (tools/shot_idle.mjs). A row a figure: the head's path over the curve it was
# meant to take, from straight above and from the side (grey: the curve; orange: where the head went; a dot: the anchor), then the pictures.
import sys, json
from PIL import Image, ImageDraw
data = json.load(open(sys.argv[1])); out = sys.argv[2]
W, H, LAB = 300, 188, 18
rows = data['rows']; cols = 2 + max(len(r['files']) + len(r['extra']) for r in rows)
sheet = Image.new('RGB', (cols * W, len(rows) * (H + LAB) + 24), '#111')
d = ImageDraw.Draw(sheet)
d.text((6, 6), f"idle show: seven dances, then four swims. Body {data['segs']} segments (middle length). grey = the curve, orange = the head's path, dot = the anchor (swims: where the player left the fish); A = adventure camera, P = plate camera", fill='#ddd')
def diagram(p, ax, ay, title):
    im = Image.new('RGB', (W, H), '#f4f1ea'); g = ImageDraw.Draw(im)
    pts = p['curve'] + p['head']
    if p.get('swim') and ay == 1: R = p['leash']; pts = pts + [[R, R, 0], [-R, -R, 0]]
    xs = [q[ax] for q in pts]; ys = [q[ay] for q in pts]
    lo_x, hi_x, lo_y, hi_y = min(xs + [0]), max(xs + [0]), min(ys + [0]), max(ys + [0])
    span = max(hi_x - lo_x, hi_y - lo_y, 0.5); k = min((W - 30) / span, (H - 40) / span)
    cx, cy = (lo_x + hi_x) / 2, (lo_y + hi_y) / 2
    f = lambda q: (W / 2 + (q[ax] - cx) * k, H / 2 + 8 - (q[ay] - cy) * k)
    if p.get('swim') and ay == 1: # the leash, round where the player left the fish
        R = p['leash']; c = f([0, 0, 0]); g.ellipse([c[0] - R * k, c[1] - R * k, c[0] + R * k, c[1] + R * k], outline='#2b8a3e', width=2); g.text((c[0] - R * k + 4, c[1] - 6), 'leash', fill='#2b8a3e')
    if p['curve']: g.line([f(q) for q in p['curve']], fill='#999', width=5)
    g.line([f(q) for q in p['head']], fill='#e8590c', width=2)
    a = f([0, 0, 0]); g.ellipse([a[0] - 4, a[1] - 4, a[0] + 4, a[1] + 4], fill='#222')
    m = 1.0; g.line([(10, H - 8), (10 + m * k, H - 8)], fill='#222', width=2); g.text((14 + m * k, H - 16), '1 m', fill='#222')
    g.text((6, 4), title, fill='#222')
    return im
for r_i, row in enumerate(rows):
    y = 24 + r_i * (H + LAB); p = data['paths'][row['name']]
    d.text((6, y + 3), f"{row['name']}: swum by pretend steering, {p['total']:.1f} s, body {p['L']:.1f} m (path drawn from where the player left the fish; green: the leash)" if p.get('swim') else f"{row['name']}: curve {p['len']:.1f} m x {p['laps']} lap(s), {p['total']:.1f} s, body {p['L']:.1f} m", fill='#fff')
    y += LAB
    sheet.paste(diagram(p, 0, 1, 'from above'), (0, y)); sheet.paste(diagram(p, 0, 2, 'from the side'), (W, y))
    files = row['files'] + row['extra']
    for i, f in enumerate(files):
        im = Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS); x = (2 + i) * W; sheet.paste(im, (x, y))
        name = f.split('/')[-1].replace('.png', '').replace('idle-', '').replace(row['name'] + '-', '')
        lab = {'look': 'A', 'plate': 'P'}.get(name.rstrip('0123456789'), '') + name[-1] if not name.startswith('segs') else name
        d.rectangle([x, y, x + 8 * len(lab) + 8, y + 14], fill='#000'); d.text((x + 4, y + 1), lab, fill='#fff')
sheet.save(out, quality=88)
