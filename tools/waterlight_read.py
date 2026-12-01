# Water light (game/waterlight.js): reads what tools/waterlight_check.mjs wrote.
#   python3 tools/waterlight_read.py [out/wlight]
# 1. Off is today's: every program three.js built over the five bands, from the commit before (base) and from the branch never switched on (off),
#    by a hash of its sources (the same set: byte for byte); and in one page, each band's two stills off, off again, and off after being on.
# 2. On changes the picture: per band, the share of pixels that moved by 2 levels or more, and the mean change.
# 3. Readability, off against on: the fish and a grown Tail-biter (each still taken with and without it: |dL*| where it is, mean over the pixels
#    it changes by 2 L* or more) and the rift (mean L* of 5 by 5 patches in the rift's cloud against the shelf beside it: |dL*|), at 15 and 25 m.
#    Second batch: the fish and the Tail-biter three ways, off / on with the rim at 0 (norim) / on as tuned (on).
# 5. Sky and bed light: does it flatten the facets? Each band's wide view (and the fish close up and from under, band 1) on with the dial at 0 and 1:
#    the steps in L* between neighbouring pixels (the facets' edges: steps of 1.5 L* or more), their mean and how many, and the spread of L*.
# 6. Lures and lamps: the fish and a grown hunter with an angler beside the head, bands 3 to 5, off / on dial 0 / on dial 1.
# 4. The caustics moving: tools/flash_count.py on the 90 frames, and the largest frame-to-frame change of a 4 by 4 block's relative luminance.
import sys, os, json, subprocess
import numpy as np
from PIL import Image
D = sys.argv[1] if len(sys.argv) > 1 else 'out/wlight'
def img(p): return np.asarray(Image.open(p).convert('RGB'), dtype=np.float64)
def lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def Lab(a):
    l = lin(a); X = (0.4124 * l[..., 0] + 0.3576 * l[..., 1] + 0.1805 * l[..., 2]) / 0.95047; Y = 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]; Z = (0.0193 * l[..., 0] + 0.1192 * l[..., 1] + 0.9505 * l[..., 2]) / 1.08883
    f = lambda t: np.where(t > 216 / 24389, np.cbrt(t), (24389 / 27 * t + 16) / 116)
    fx, fy, fz = f(X), f(Y), f(Z); return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], axis=-1)
def Lstar(a):
    l = lin(a); Y = 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
out = {}
print("## 1. Off is today's")
def js(n):
    p = os.path.join(D, f'{n}.json'); return json.load(open(p)) if os.path.exists(p) else {}
B, O = js('base'), js('off')
hb, ho = B.get('programsOff', {}).get('hashes'), O.get('programsOff', {}).get('hashes')
if hb and ho:
    print(f'  the programs three.js built over the five bands, base (the commit before) {len(hb)}, off {len(ho)}: sources the same, byte for byte: {hb == ho}; carrying the patch: {O["programsOff"]["patched"]}')
    out['shadersSame'] = hb == ho
same = []
for b in range(1, 6):
    for v in ('wide', 'far'):
        q = lambda n: os.path.join(D, 'off', f'b{b}-{v}-{n}.png')
        if not os.path.exists(q('off-after-on')): continue
        A = img(q('off')); a2 = int((np.abs(A - img(q('off-again'))).max(axis=2) > 0).sum()); c = np.abs(A - img(q('off-after-on'))).max(axis=2)
        same.append(a2 == 0 and int((c > 0).sum()) == 0)
        print(f'  band {b} {v}: off then off again {a2} px differ; off against off after on {int((c > 0).sum())} px differ (max {int(c.max())} levels)')
out['offSame'] = all(same) and len(same) == 10
print('  every still the same to the pixel after the switch was on and off:', out['offSame'])
print('\n## 2. On changes the picture (off against on, the same place)')
out['onChange'] = {}
for b in range(1, 6):
    for v in ('wide', 'far'):
        pa, pc = os.path.join(D, 'off', f'b{b}-{v}-off.png'), os.path.join(D, 'off', f'b{b}-{v}-on.png')
        if not os.path.exists(pc): continue
        A, C = img(pa), img(pc); d = np.abs(A - C).max(axis=2); dl = Lstar(C) - Lstar(A)
        out['onChange'][f'{b}{v}'] = [round(float((d >= 2).mean() * 100), 1), round(float(d.mean()), 2)]
        print(f'  band {b} {v}: {float((d >= 2).mean()) * 100:.1f}% of pixels moved 2+ levels, mean {d.mean():.2f} levels; mean L* {dl.mean():+.2f}; mean R {(C[...,0]-A[...,0]).mean():+.1f} G {(C[...,1]-A[...,1]).mean():+.1f} B {(C[...,2]-A[...,2]).mean():+.1f}')
print('\n## 3. Readability, off against on (colour difference dE (CIELAB 1976) of the thing against what is behind it, and its lightness part dL*; higher reads better)')
J = json.load(open(os.path.join(D, 'full.json'))) if os.path.exists(os.path.join(D, 'full.json')) else {}
rows = []
def thing(b, what, Dm, on):
    a, c = os.path.join(D, 'full', f'read-b{b}-{what}-{Dm}-{on}-a.png'), os.path.join(D, 'full', f'read-b{b}-{what}-{Dm}-{on}-b.png')
    if not os.path.exists(a): return None
    A, C = Lab(img(a)), Lab(img(c)); d = np.abs(A[..., 0] - C[..., 0]); e = np.sqrt(((A - C) ** 2).sum(axis=-1)); m = e >= 2
    return (float(e[m].mean()) if m.any() else 0.0, float(d[m].mean()) if m.any() else 0.0)
def rift(b, Dm, on):
    for r in J.get('read', []):
        if r.get('rift') and r['band'] == b and r['D'] == Dm and r['on'] == on:
            p = os.path.join(D, 'full', f'read-b{b}-rift-{Dm}-{"on" if on else "off"}.png'); L = Lab(img(p)); H, W = L.shape[:2]
            pat = lambda pts: [L[max(0, y - 2):y + 3, max(0, x - 2):x + 3].reshape(-1, 3).mean(axis=0) for x, y in pts if 0 <= x < W and 0 <= y < H]
            i, s = pat(r['rift']['inside']), pat(r['rift']['shelf'])
            if i and s: mi, ms = np.mean(i, axis=0), np.mean(s, axis=0); return float(np.sqrt(((mi - ms) ** 2).sum())), float(abs(mi[0] - ms[0]))
    return None
print('| band | thing | at | dE off | dE on, no rim | change | dE on, rim | change |')
print('|---|---|---|---|---|---|---|---|')
worse = []
for b in range(1, 6):
    for what in ('fish', 'biter'):
        for Dm in (15, 25):
            o, r0, r1 = thing(b, what, Dm, 'off'), thing(b, what, Dm, 'norim'), thing(b, what, Dm, 'on')
            if not o or not r1: continue
            c0 = (r0[0] - o[0]) / o[0] * 100 if r0 and o[0] else None; c1 = (r1[0] - o[0]) / o[0] * 100 if o[0] else 0
            rows.append({'band': b, 'thing': what, 'at': Dm, 'off': round(o[0], 2), 'norim': round(r0[0], 2) if r0 else None, 'on': round(r1[0], 2), 'changeNoRim': round(c0) if c0 is not None else None, 'change': round(c1, 1), 'Loff': round(o[1], 1), 'Lon': round(r1[1], 1)})
            if c1 < -3: worse.append(rows[-1])
            print(f'| {b} | {what} | {Dm} m | {o[0]:.1f} | {r0[0] if r0 else float("nan"):.1f} | {c0 if c0 is not None else float("nan"):+.0f}% | {r1[0]:.1f} | {c1:+.1f}% |')
dd = {}
for r in J.get('read', []):
    if 'dist' in r and not r.get('rift'): dd.setdefault((r['band'], r['D']), []).append(r['dist'])
spread = max((max(v) - min(v) for v in dd.values()), default=0)
print(f'  the camera the same distance from the head in every state (largest spread {spread:.2f} m)'); out['camSpread'] = round(spread, 2)
print('  with the rim, harder to see than off by more than 3%:', json.dumps(worse) if worse else 'none')
import glob, re
vs = sorted({re.match(r'.*-(v-[^-]+)-a\.png$', x).group(1) for x in glob.glob(os.path.join(D, 'full', 'read-b*-v-*-a.png'))})
for v in vs:
    cells = []; worst = 0
    for b in range(1, 6):
        for what in ('fish', 'biter'):
            for Dm in (15, 25):
                o, n = thing(b, what, Dm, 'off'), thing(b, what, Dm, v)
                if not o or not n: continue
                c = (n[0] - o[0]) / o[0] * 100; worst = min(worst, c); cells.append(f'{b}{what[0]}{Dm}:{c:+.1f}')
    print(f'  variant {v}: worst {worst:+.1f}%  ' + ' '.join(cells))
    out.setdefault('variants', {})[v] = {'worst': round(worst, 1), 'cells': cells}
print('\n  the rift (its cloud against the shelf beside it), off against on')
for b in range(1, 6):
    for what in ('rift',):
        for Dm in (15, 25):
            if what == 'rift':
                o, n = rift(b, Dm, False), rift(b, Dm, True)
                if not o or not n: continue
                ov, nv, ol, nl = o[0], n[0], o[1], n[1]
            else:
                o, n = thing(b, what, Dm, 'off'), thing(b, what, Dm, 'on')
                if not o or not n: continue
                ov, nv, ol, nl = o[0], n[0], o[1], n[1]
            ch = (nv - ov) / ov * 100 if ov else 0
            rows.append({'band': b, 'thing': what, 'at': Dm, 'off': round(ov, 2), 'on': round(nv, 2), 'change': round(ch), 'Loff': round(ol, 1), 'Lon': round(nl, 1)})
            print(f'  | {b} | {what} | {Dm} m | {ov:.1f} | {nv:.1f} | {ch:+.0f}% |')
out['read'] = rows; out['worse'] = worse
print('\n## 5. Sky and bed light and the facets (L* steps between neighbouring pixels of 1.5 or more: mean step, how many per 1000 px; spread of L*)')
out['facets'] = {}
for b in range(1, 6):
    for v in ('wide', 'fish', 'under'):
        q = lambda k: os.path.join(D, 'full', f'skybed-b{b}-{v}-{k}.png')
        if not os.path.exists(q('sky1')): continue
        r = {}
        for k in ('off', 'sky0', 'sky1'):
            L = Lstar(img(q(k))); st = np.concatenate([np.abs(np.diff(L, axis=0)).ravel(), np.abs(np.diff(L, axis=1)).ravel()]); e = st[st >= 1.5]
            r[k] = [round(float(e.mean()), 2), round(float(len(e) / st.size * 1000), 1), round(float(L.std()), 2), round(float(L.mean()), 2)]
        out['facets'][f'{b}{v}'] = r
        print(f'  band {b} {v}: mean step off {r["off"][0]}, on sky 0 {r["sky0"][0]}, sky 1 {r["sky1"][0]} ({(r["sky1"][0] / r["sky0"][0] - 1) * 100:+.1f}%); steps per 1000 px {r["sky0"][1]} -> {r["sky1"][1]}; L* spread {r["sky0"][2]} -> {r["sky1"][2]}, mean L* {r["sky0"][3]} -> {r["sky1"][3]}')
print('\n## 4. The caustics moving (90 frames, 30 a second, nothing else moving)')
out['flash'] = {}
for f in ('flash', 'flash2'):
    p = os.path.join(D, f)
    if not os.path.isdir(p): continue
    r = subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'flash_count.py'), p, '30', '4'], capture_output=True, text=True).stdout.strip()
    files = sorted(x for x in os.listdir(p) if x.endswith('.png')); prev = None; most = 0.0
    for x in files:
        a = img(os.path.join(p, x)); h, w, _ = a.shape; a = a[: h // 4 * 4, : w // 4 * 4].reshape(h // 4, 4, w // 4, 4, 3).mean(axis=(1, 3)); l = lin(a); Y = 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]
        if prev is not None: most = max(most, float(np.abs(Y - prev).max()))
        prev = Y
    print(f'  {f}: largest frame-to-frame change of a 4x4 block {most:.3f} (relative luminance); flash_count: {r}')
    out['flash'][f] = {'step': round(most, 3), 'count': r}
print('\n## 6. Lures and lamps: bands 3 to 5, an angler beside the head; the fish and a grown hunter, light off / on with the Lures and lamps dial at 0 / at 1')
print('| band | thing | at | dE off | dE on, dial 0 | change | dE on, dial 1 | change |'); print('|---|---|---|---|---|---|---|---|')
out['lamps'] = []; lworse = []
for b in (3, 4, 5):
    for what in ('fish', 'biter'):
        for Dm in (15, 25):
            o, z, l = thing(b, what, Dm, 'loff'), thing(b, what, Dm, 'lamp0'), thing(b, what, Dm, 'lamp1')
            if not o or not l: continue
            cz = (z[0] - o[0]) / o[0] * 100 if z and o[0] else 0; cl = (l[0] - o[0]) / o[0] * 100 if o[0] else 0
            row = {'band': b, 'thing': what, 'at': Dm, 'off': round(o[0], 2), 'dial0': round(z[0], 2) if z else None, 'dial1': round(l[0], 2), 'change0': round(cz, 1), 'change1': round(cl, 1)}
            out['lamps'].append(row)
            if cl < -3 or cz < -3: lworse.append(row)
            print(f'| {b} | {what} | {Dm} m | {o[0]:.1f} | {z[0] if z else float("nan"):.1f} | {cz:+.1f}% | {l[0]:.1f} | {cl:+.1f}% |')
print('  harder to see than light off by more than 3%:', json.dumps(lworse) if lworse else 'none'); out['lampsWorse'] = lworse
json.dump(out, open(os.path.join(D, 'read.json'), 'w'), indent=1)
