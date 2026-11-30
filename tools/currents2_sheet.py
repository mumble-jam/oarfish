# Currents 2's contact sheet: plans of the 2nd band for six worlds, each beside the trial's plan of the same world, and three stills.
#   python3 tools/currents2_sheet.py <out.jpg> <new.json> <trial.json> <seeds, e.g. 1,2,5,7,9,28>
# The JSONs are written by `node tools/currents_fn.mjs 40 --json new.json` and the same with `--ref 4742219`; the stills are out/shots/cur2-*.png
# (tools/currents2_shots.mjs). Each plan is the band's square, the start in its middle (the band wraps: what leaves one edge comes in at the other).
import sys, os, json, math, colorsys
from PIL import Image, ImageDraw, ImageFont
out, newf, oldf, seeds = sys.argv[1], sys.argv[2], sys.argv[3], [int(s) for s in sys.argv[4].split(',')]
NEW = {w['seed']: w for w in json.load(open(newf))}; OLD = {w['seed']: w for w in json.load(open(oldf))}
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
def font(n, bold=False):
    try: return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else ''), n)
    except Exception: return ImageFont.load_default()
F, FS, FB = font(15), font(12), font(20, True)
S = 4.8  # pixels a metre
PAPER, INK = (250, 249, 245), (25, 25, 25)

def plan(w):
    size = w['size']; V = int(size * S); im = Image.new('RGB', (V, V), PAPER); g = ImageDraw.Draw(im)
    ox, oz = w['spawn'][0] - size / 2, w['spawn'][1] - size / 2
    def P(x, z): return ((x - ox) % size * S, (z - oz) % size * S)
    def copies(x, z):  # every copy of a point that may show in the square
        for a in (-size, 0, size):
            for b in (-size, 0, size): yield ((x + a - ox) * S, (z + b - oz) * S)
    N = w['N']; cell = size / N
    for c, k in enumerate(w['zones']):
        if k < 0: continue
        i, j = c % N, c // N; r, gg, b = colorsys.hls_to_rgb(((k * 97 + 20) % 360) / 360, 0.83, 0.55)
        x, z = P(i * cell, j * cell); g.rectangle([x, z, x + cell * S, z + cell * S], fill=(int(r * 255), int(gg * 255), int(b * 255)))
    R = w['rift']
    for (x0, z0) in copies(R['x'], R['z']):
        dx, dz = R['tx'] * R['half'] * S, R['tz'] * R['half'] * S; g.line([(x0 - dx, z0 - dz), (x0 + dx, z0 + dz)], fill=(45, 45, 45), width=int(5 * S))
    for (x0, z0) in copies(*w['goal']): g.ellipse([x0 - 20 * S, z0 - 20 * S, x0 + 20 * S, z0 + 20 * S], outline=(60, 60, 60), width=2)
    for c in w['list']:
        strong = c['tier'] == 'strong'; col = (214, 72, 48) if strong else (70, 140, 205)
        if c['kind'] == 'spring':
            for (x0, z0) in copies(c['x'], c['z']):
                rr = (c['r0'] + c['r1']) / 2; g.ellipse([x0 - rr * S, z0 - rr * S, x0 + rr * S, z0 + rr * S], outline=INK, width=int((c['r1'] - c['r0']) * S + 2)); g.ellipse([x0 - rr * S, z0 - rr * S, x0 + rr * S, z0 + rr * S], outline=col, width=int((c['r1'] - c['r0']) * S - 2))
                g.regular_polygon((x0, z0, 7), 5, fill=(240, 190, 60), outline=INK)
            continue
        for a in (-size, 0, size):
            for b in (-size, 0, size):
                pts = [((p[0] + a - ox) * S, (p[1] + b - oz) * S) for p in c['pts']]
                if strong: g.line(pts, fill=INK, width=int(c['half'] * 2 * S + 3))
                g.line(pts, fill=col, width=max(3, int(c['half'] * 2 * S * (0.85 if strong else 0.7))))
                for q in range(len(pts) - 1):  # chevrons the way the water goes
                    (x1, z1), (x2, z2) = pts[q], pts[q + 1]; L = math.hypot(x2 - x1, z2 - z1) or 1; ux, uz = (x2 - x1) / L, (z2 - z1) / L; mx, mz = (x1 + x2) / 2, (z1 + z2) / 2; h = 5
                    g.line([(mx - ux * h - uz * h, mz - uz * h + ux * h), (mx, mz), (mx - ux * h + uz * h, mz - uz * h - ux * h)], fill=(255, 255, 255), width=2)
    for x, z, kind in w.get('needs', []):
        for (x0, z0) in copies(x, z):
            if kind == 'garden': g.ellipse([x0 - 9, z0 - 9, x0 + 9, z0 + 9], fill=(150, 40, 160), outline=INK)
            elif kind == 'station': g.rectangle([x0 - 7, z0 - 7, x0 + 7, z0 + 7], fill=(245, 150, 30), outline=INK)
            elif kind == 'food': g.ellipse([x0 - 5, z0 - 5, x0 + 5, z0 + 5], fill=(30, 170, 170), outline=INK)
    sx, sz = P(*w['spawn']); g.rectangle([sx - 8, sz - 8, sx + 8, sz + 8], fill=(30, 150, 50), outline=INK)
    # crossings that save 20 m or more (from the start): the straight way, and where it meets moving water
    for c in w.get('crossings', []):
        if c['kind'] == 'bonus' or not c.get('at'): continue
        save = c['save']; big = save is None or save >= 20
        if not big: continue
        dx = (c['x'] - w['spawn'][0] + size / 2) % size - size / 2; dz = (c['z'] - w['spawn'][1] + size / 2) % size - size / 2
        ex, ez = sx + dx * S, sz + dz * S
        for t in range(0, 40, 2): g.line([(sx + (ex - sx) * t / 40, sz + (ez - sz) * t / 40), (sx + (ex - sx) * (t + 1) / 40, sz + (ez - sz) * (t + 1) / 40)], fill=(20, 20, 20), width=2)
        ax, az = c['at'][0] - w['spawn'][0], c['at'][1] - w['spawn'][1]; ax = (ax + size / 2) % size - size / 2; az = (az + size / 2) % size - size / 2; ax, az = sx + ax * S, sz + az * S
        red = (200, 0, 0) if c['tier'] == 'strong' else (120, 0, 140); g.line([(ax - 8, az - 8), (ax + 8, az + 8)], fill=red, width=4); g.line([(ax - 8, az + 8), (ax + 8, az - 8)], fill=red, width=4)
        lab = ('no way round' if save is None else f'+{save:.0f} m round') + (' (strong)' if c['tier'] == 'strong' else '')
        g.text((ax + 9, az - 7), lab, fill=red, font=FS)
    # rides: a ring and an arrow at the head of the current, labelled
    for r in w.get('rides', []):
        x0, z0 = P(r['x'], r['z']); g.ellipse([x0 - 11, z0 - 11, x0 + 11, z0 + 11], outline=(250, 220, 0), width=4); g.ellipse([x0 - 13, z0 - 13, x0 + 13, z0 + 13], outline=INK, width=1)
        g.text((x0 + 13, z0 + 2), f"ride {r['t']:.0f} s / swim {r['still']:.0f} s", fill=(110, 90, 0), font=FS)
    g.rectangle([0, 0, V - 1, V - 1], outline=(120, 120, 120))
    return im

def cell(w, label):
    im = plan(w); c = Image.new('RGB', (im.width, im.height + 44), PAPER); c.paste(im, (0, 44)); d = ImageDraw.Draw(c)
    nz = max(w['zones']) + 1 if w['zones'] else 0
    strong = sum(1 for q in w['list'] if q['tier'] == 'strong'); weak = sum(1 for q in w['list'] if q['tier'] == 'weak')
    d.text((4, 2), label, fill=INK, font=F)
    xs = [q for q in w.get('crossings', []) if q['kind'] != 'bonus' and (q['save'] is None or q['save'] >= 20)]
    d.text((4, 22), f"{weak} weak, {strong} strong (wants {w.get('wants')} segs); zones on 1 m: {nz}; crossings 20 m+: {len(xs)}; rides: {len(w.get('rides', []))}; proved: {'yes' if w['ok'] else 'NO'}", fill=(70, 70, 70), font=FS)
    return c

rows = []
W = 0
legend = Image.new('RGB', (2 * int(144 * S) + 30, 156), PAPER); d = ImageDraw.Draw(legend)
d.text((8, 6), 'Currents 2: the 2nd band\'s layout, second pass (left) beside the trial\'s (right), same world; then three stills', fill=INK, font=FB)
d.text((8, 38), 'blue: weak current (5 m/s), white chevrons the way it runs; red with dark banks: strong (10 m/s): the bonus spring\'s ring (gold star: its cache), its tail, the strong reach', fill=INK, font=F)
d.text((8, 60), 'tints: zones (free water cut apart by currents, the rift and the keeper\'s ground; pieces of 150 m2 or more); grey bar: the rift; grey circle: the keeper\'s ground', fill=INK, font=F)
d.text((8, 82), 'green square: the start; purple: the octopus\'s garden; orange square: the cleaning station; teal: swarms\' homes', fill=INK, font=F)
d.text((8, 104), 'dashed line + X: a crossing from the start that saves 20 m or more against going round (red X: across strong water; purple X: weak); the label says how much longer round is', fill=INK, font=F)
d.text((8, 126), 'yellow ring: the head of a ride (a current that carries the fish from beside a place the dive needs to the rift; times: with the water / a plain swim)', fill=INK, font=F)
rows.append(legend)
for sd in seeds:
    a, b = cell(NEW[sd], f'world {sd}: Currents 2 ({NEW[sd]["form"]} form)'), cell(OLD[sd], f'world {sd}: the trial (4742219)')
    r = Image.new('RGB', (a.width + b.width + 30, a.height + 10), PAPER); r.paste(a, (8, 0)); r.paste(b, (a.width + 22, 0)); rows.append(r)
st = []
for n, lab in [('cross', 'adventure camera, world 4242: at a crossing (the strong reach, on the way to a swarm; round is 36 m longer)'), ('ride', 'at a ride (ridge2a, from beside a swarm: 8 s with the water, 10 s swimming)'), ('eye', 'the bonus spring with a long fish (24 segments) whole in the calm eye')]:
    p = os.path.join(D, f'cur2-{n}.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB'); w0 = (rows[1].width - 40) // 3; im = im.resize((w0, int(im.height * w0 / im.width)), Image.LANCZOS)
    c = Image.new('RGB', (w0, im.height + 40), PAPER); c.paste(im, (0, 0)); ImageDraw.Draw(c).text((4, im.height + 6), lab, fill=INK, font=FS); st.append(c)
if st:
    r = Image.new('RGB', (rows[1].width, st[0].height + 10), PAPER); x = 8
    for c in st: r.paste(c, (x, 0)); x += c.width + 10
    rows.append(r)
Wd = max(r.width for r in rows); H = sum(r.height for r in rows); sheet = Image.new('RGB', (Wd, H), PAPER); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out, quality=84); print(out, sheet.size)
