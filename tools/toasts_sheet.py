#!/usr/bin/env python3
# The toasts pass: one contact sheet. Six cards before and after the copy pass (same moment, book look), the timer hidden against the hairline,
# and "Said this dive" on the pause leaf at 1440x900 and on a phone on its side.
#   python3 tools/toasts_sheet.py <out.jpg> <dir>      (the stills: node tools/toasts_shots.mjs <dir> before|after, under the lock)
import sys, os
from PIL import Image, ImageDraw, ImageFont

out, d = sys.argv[1], sys.argv[2]
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17)
    big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except OSError:
    font = big = ImageFont.load_default()
NAMES = [('grow', 'Nursery: the growth task'), ('biters', 'Teaching: biters'), ('pack', 'Warning: a Humboldt pack (was 60 words)'),
         ('shell', 'Event: a shell taken'), ('market', 'Event: the hermit crabs'), ('guard', 'Keeper: the Mason ("pay" was wrong: bribe)')]
W, PAD, LAB = 720, 14, 28
def tile(name, label, w):
    p = os.path.join(d, name + '.png')
    im = Image.open(p).convert('RGB') if os.path.exists(p) else Image.new('RGB', (w, 200), (70, 70, 70))
    im = im.resize((w, round(im.height * w / im.width)))
    t = Image.new('RGB', (w, im.height + LAB), (24, 30, 34)); t.paste(im, (0, LAB))
    ImageDraw.Draw(t).text((6, 5), label, fill=(235, 235, 225), font=font)
    return t
rows = []
for name, label in NAMES:
    rows.append([tile(f'before-{name}', f'BEFORE  {label}', W), tile(f'after-{name}', f'AFTER  {label}', W)])
rows.append([tile('timer-hidden', 'Card timer: hidden (the default)', W), tile('timer-hairline', 'Card timer: hairline (the Workbench switch)', W)])
rows.append([tile('said-1440x900', '"Said this dive" on the pause leaf, 1440x900', W), tile('said-844x390', '"Said this dive", a phone on its side (844x390), scrolled to it', W)])
rows.append([tile('phone-card', 'A warning card on a phone on its side (tap it to put it away)', W), Image.new('RGB', (W, 10), (24, 30, 34))])
H = sum(max(t.height for t in r) + PAD for r in rows) + 50
sheet = Image.new('RGB', (2 * W + 3 * PAD, H), (16, 20, 24))
ImageDraw.Draw(sheet).text((PAD, 12), 'Message cards: the toasts pass (book look). Left: before. Right: after.', fill=(255, 255, 240), font=big)
y = 50
for r in rows:
    for i, t in enumerate(r): sheet.paste(t, (PAD + i * (W + PAD), y))
    y += max(t.height for t in r) + PAD
sheet.save(out, quality=88)
print('written', out, sheet.size)
