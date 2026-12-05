# Compare two folders of stills (tools/restart_check.mjs stills --dir …): per picture, the mean difference per channel (0-255) and the share of pixels
# that differ by more than 24 in any channel. python3 tools/restart_stills.py <before dir> <after dir>
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
for n in sorted(os.listdir(a)):
    if not n.endswith('.png') or not os.path.exists(os.path.join(b, n)): continue
    x = Image.open(os.path.join(a, n)).convert('RGB'); y = Image.open(os.path.join(b, n)).convert('RGB')
    d = ImageChops.difference(x, y); px = list(d.getdata()); N = len(px)
    mean = sum(sum(p) for p in px) / (3 * N); big = sum(1 for p in px if max(p) > 24) / N
    print(f'{n:22s} mean {mean:6.2f}  pixels off by >24: {100 * big:6.2f}%')
