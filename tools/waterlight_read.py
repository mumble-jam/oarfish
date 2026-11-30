# Water light (game/waterlight.js): reads what tools/waterlight_check.mjs wrote.
#   python3 tools/waterlight_read.py [out/wlight]
# 1. Off is today's: every program three.js built over the five bands, from the commit before (base) and from the branch never switched on (off),
#    by a hash of its sources (the same set: byte for byte); and in one page, each band's two stills off, off again, and off after being on.
# 2. On changes the picture: per band, the share of pixels that moved by 2 levels or more, and the mean change.
# 3. Readability, off against on: the fish and a grown Tail-biter (each still taken with and without it: |dL*| where it is, mean over the pixels
#    it changes by 2 L* or more) and the rift (mean L* of 5 by 5 patches in the rift's cloud against the shelf beside it: |dL*|), at 15 and 25 m.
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
print('| band | thing | at | dE off | dE on | change | dL* off | dL* on |')
print('|---|---|---|---|---|---|---|---|')
worse = []
for b in range(1, 6):
    for what in ('fish', 'biter', 'rift'):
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
            if ch < -10: worse.append(rows[-1])
            print(f'| {b} | {what} | {Dm} m | {ov:.1f} | {nv:.1f} | {ch:+.0f}% | {ol:.1f} | {nl:.1f} |')
out['read'] = rows; out['worse'] = worse
print('  harder to see by more than a tenth:', json.dumps(worse) if worse else 'none')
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
json.dump(out, open(os.path.join(D, 'read.json'), 'w'), indent=1)
