# Counts flashes in frames of the game (tools/shot_squid2.mjs flash), against the general guidance (WCAG 2.3.1 / the Harding test's rule):
# a flash is a pair of opposing changes in relative luminance of 10% or more of the maximum, where the darker is below 0.8; or a pair of
# opposing changes into and out of a saturated red (R / (R + G + B) >= 0.8, R - G - B over 20 of 255). No more than three in any one second,
# unless what flashes is small (the general rule's area: a quarter of a 10-degree field, about 341 by 256 of a 1024 by 768 screen, 11% of it).
#   python3 tools/flash_count.py <frames dir> [fps 30] [block 4]
# Each frame is averaged in blocks (block by block pixels) and every block followed through time: a change counts once it has gone 0.1 the other
# way from the last extreme (so a slow wave counts the same as a sudden one; a flicker under 0.1 counts nothing). For every one-second window:
# the most changes any block has in it, and the share of the picture, and of each quarter of it, whose blocks have six or more (three flashes)
# or four or more (two). Prints one line of JSON.
import sys, os, json, glob
import numpy as np
from PIL import Image
d = sys.argv[1]; fps = int(sys.argv[2]) if len(sys.argv) > 2 else 30; B = int(sys.argv[3]) if len(sys.argv) > 3 else 4
files = sorted(glob.glob(os.path.join(d, '*.png')))
def lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
L = []; R = []
for f in files:
    a = np.asarray(Image.open(f).convert('RGB'), dtype=np.float64); h, w, _ = a.shape; a = a[: h // B * B, : w // B * B].reshape(h // B, B, w // B, B, 3).mean(axis=(1, 3))
    l = lin(a); L.append(0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2])
    s = a.sum(axis=2) + 1e-6; R.append(((a[..., 0] / s >= 0.8) & (a[..., 0] - a[..., 1] - a[..., 2] > 20)).astype(np.int8))
L = np.array(L); R = np.array(R); T, H, W = L.shape
# luminance changes per block, with hysteresis of 0.1 and the darker side under 0.8
ch = np.zeros((T, H, W), dtype=np.int8); ref = L[0].copy(); dirn = np.zeros((H, W), dtype=np.int8)
for t in range(1, T):
    x = L[t]
    down = (dirn >= 0) & (x < ref - 0.1) & (x < 0.8); up = (dirn <= 0) & (x > ref + 0.1) & (ref < 0.8)
    ch[t][down | up] = 1; dirn[down] = -1; dirn[up] = 1; ref[down | up] = x[down | up]
    keep = ~(down | up); ref = np.where(keep & (dirn > 0) & (x > ref), x, ref); ref = np.where(keep & (dirn < 0) & (x < ref), x, ref); ref = np.where(keep & (dirn == 0), x, ref) if t == 1 else ref
red = np.zeros((T, H, W), dtype=np.int8); red[1:] = (R[1:] != R[:-1]).astype(np.int8)
def windows(c):
    cs = np.cumsum(c, axis=0); best = {'most': 0, 'area6': 0.0, 'area4': 0.0, 'quarter6': 0.0, 'quarter4': 0.0, 'at': 0}
    for t in range(0, max(1, T - fps + 1)):
        n = cs[min(T - 1, t + fps - 1)] - (cs[t - 1] if t else 0)
        m = int(n.max()); a6 = float((n >= 6).mean()); a4 = float((n >= 4).mean())
        qs = [n[:H // 2, :W // 2], n[:H // 2, W // 2:], n[H // 2:, :W // 2], n[H // 2:, W // 2:]]
        q6 = max(float((q >= 6).mean()) for q in qs); q4 = max(float((q >= 4).mean()) for q in qs)
        if m > best['most']: best['most'] = m; best['at'] = round(t / fps, 2)
        best['area6'] = max(best['area6'], a6); best['area4'] = max(best['area4'], a4); best['quarter6'] = max(best['quarter6'], q6); best['quarter4'] = max(best['quarter4'], q4)
    return {k: (round(v * 100, 2) if k.startswith(('area', 'quarter')) else v) for k, v in best.items()}
lw = windows(ch); rw = windows(red)
# what changes at all, per frame: the share of the picture whose luminance moved 0.1 or more since the frame before (motion included)
moved = float(np.max((np.abs(np.diff(L, axis=0)) >= 0.1).mean(axis=(1, 2)))) if T > 1 else 0.0
print(json.dumps({'dir': os.path.basename(d), 'frames': T, 'seconds': round(T / fps, 2), 'luminance': lw, 'red': rw, 'redShareMax': round(float(R.mean(axis=(1, 2)).max()) * 100, 2), 'movedMax': round(moved * 100, 2), 'units': 'most: changes in one block in any 1 s; area/quarter: % of the picture / of the worst quarter with >=6 (three flashes) or >=4 changes in the same second'}))
