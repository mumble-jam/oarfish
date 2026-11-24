# tail_sheet.py <prefix> <out.jpg> [before-prefix] : one contact sheet of tools/shot_tail.mjs's strips, the adventure camera first and then close up.
# Each row is a strip, its frames left to right in time, the name and the times written over it.
import sys, os, glob, re
from PIL import Image, ImageDraw
pre, out = sys.argv[1], sys.argv[2]
old = sys.argv[3] if len(sys.argv) > 3 else None
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'shots')
W, LAB = 400, 170
H = round(W * 600 / 960)
def frames(p, name, view):
    fs = glob.glob(os.path.join(D, f'{p}-{name}-{view}-*.png'))
    return sorted(fs, key=lambda f: int(re.search(r'-(\d+)\.png$', f).group(1)))
TIMES = {
    'bite': '-0.05 +0.05 +0.3 +0.7 +1.4 +2.4', 'cut': '-0.05 +0.05 +0.3 +0.7 +1.4 +2.4', 'shed': '-0.05 +0.05 +0.4 +1 +2 +4',
    'grow1': '-0.05 +0.2 +0.45 +0.75 +1.1 +3', 'grow3': '-0.05 +0.25 +0.55 +0.9 +1.4 +3', 'tip': '-0.05 +0.25 +0.55 +0.9 +1.3 +3',
    'heal': '+0.1 +1.5 +3 +4.5 +6 +8', 'stump': 'before, +0.05, +0.6, +1.4, +3, +9 (after bite 2, 8 s, grow 4)',
    'calm': '+0.2 +0.217 +0.233 +0.25 +0.9 +1.6', 'blink': '+0.2 +0.217 +0.233 +0.25 +0.9 +1.6', 'snap': '-0.02 +0.02 +0.3',
}
TITLES = {
    'bite': 'a bite of one', 'cut': 'a cut of four (saw)', 'shed': 'shed as bait', 'grow1': 'growth of one, from a healed stump', 'grow3': 'growth of three, from a healed stump',
    'tip': 'growth of two back to the longest: the tip buds last', 'heal': 'the stump healing (bite of three)', 'stump': 'tip setting "stump stays": grown past the longest, still a stump',
    'calm': 'NEW: the time it cannot be hurt', 'blink': 'TODAY: the same moments', 'snap': 'a bite of one',
}
rows = []  # (label, [files])
for view in ('look', 'close'):
    vname = 'adventure camera' if view == 'look' else 'close up'
    for n in ['bite', 'cut', 'shed', 'grow1', 'grow3', 'tip', 'heal', 'stump']:
        f = frames(pre, n, view)
        if f: rows.append((f'{TITLES[n]}\n{vname}\nseconds: {TIMES[n]}', f))
    marks = []
    for m in ['sting', 'torn', 'clean', 'crush']: marks += frames(pre, f'mark-{m}', view)
    if marks: rows.append((f'the marks, {vname}:\nsting +0.15 +2.5,\nbite (torn) +0.15 +2.5,\ncut (clean) +0.15 +2.5,\ncrush +0.15 +0.6', marks))
    if view == 'look':
        f = frames(pre, 'calm', view)
        if f: rows.append((f'{TITLES["calm"]}\nseconds after a bite:\n{TIMES["calm"]}', f))
        if old:
            f = frames(old, 'blink', view)
            if f: rows.append((f'{TITLES["blink"]}\n(the blink)\n{TIMES["blink"]}', f))
    if old:
        a, b = frames(old, 'snap', view), frames(pre, 'snap', view)
        if a or b: rows.append((f'a bite of one, {vname}:\nTODAY -0.02 +0.02 +0.3 |\nNEW -0.02 +0.02 +0.3', a + b))
cols = max(len(f) for _, f in rows)
sheet = Image.new('RGB', (LAB + cols * W, len(rows) * (H + 4)), '#111')
d = ImageDraw.Draw(sheet)
for r, (label, fs) in enumerate(rows):
    y = r * (H + 4)
    d.multiline_text((6, y + 6), '\n'.join(l for part in label.split('\n') for l in re.findall(r'.{1,26}(?:\s|$)|.{1,26}', part)), fill='#fff', spacing=3)
    for c, f in enumerate(fs):
        im = Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS)
        sheet.paste(im, (LAB + c * W, y))
        d.rectangle([LAB + c * W, y, LAB + c * W + 22, y + 14], fill='#000'); d.text((LAB + c * W + 4, y + 2), str(c + 1), fill='#fff')
sheet.save(out, quality=88)
print(out, sheet.size)
