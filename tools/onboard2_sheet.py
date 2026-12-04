#!/usr/bin/env python3
# The nursery's second pass (onboard2): one contact sheet of the hint look against the old, the growth task, the first hoop, the pens, a deep
# band's card and the marked shell words.
#   python3 tools/onboard2_sheet.py <out.jpg> <dir>      (the stills: node tools/onboard2_check.mjs --shots <dir>, under the lock)
import sys, os
from PIL import Image, ImageDraw, ImageFont

out, d = sys.argv[1], sys.argv[2]
ROWS = [
    [('desktop-nursery-book', '1440x900, book: the growth task (0 of 2) and the wrap chip'), ('desktop-nursery-glass', '1440x900, glass (as before): the same')],
    [('desktop-grow-book', '1440x900, book: 1 of 2; the big swarm ahead, its ring too short'), ('desktop-grow-glass', '1440x900, glass: the same')],
    [('desktop-shell-toast-book', '1440x900, book: a shell card, its words marked'), ('desktop-shell-toast-glass', '1440x900, glass: the same, marked')],
    [('desktop-deep-book', '1440x900, 4th band, book: a warning card'), ('desktop-deep-glass', '1440x900, 4th band, glass: the same')],
    [('desktop-hoop', '1440x900: the first hoop from the start, the swim chip (book)'), ('shell-words', 'All ten shells\' words, marked, on the label\'s paper')],
    [('side-nursery-book', '844x390 touch, book: growth task and wrap chip'), ('side-nursery-glass', '844x390 touch, glass: the same')],
    [('side-grow-book', '844x390 touch, book: 1 of 2'), ('side-grow-glass', '844x390 touch, glass: 1 of 2')],
    [('side-shell-toast-book', '844x390 touch, book: a shell card, marked'), ('side-deep-book', '844x390 touch, 4th band, book: a warning card')],
    [('side-hoop', '844x390 touch: the first hoop from the start'), ('phone-nursery-book', '390x844 touch, book: growth task and wrap chip')],
]
W = 960
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18)
except OSError:
    font = ImageFont.load_default()
tiles = []
for row in ROWS:
    ims = []
    for name, label in row:
        p = os.path.join(d, name + '.png')
        im = Image.open(p).convert('RGB') if os.path.exists(p) else Image.new('RGB', (W, 300), (60, 60, 60))
        h = round(im.height * W / im.width)
        if h > 760: im = im.resize((round(im.width * 760 / im.height), 760)); canvas = Image.new('RGB', (W, 760), (20, 26, 30)); canvas.paste(im, ((W - im.width) // 2, 0)); im = canvas
        else: im = im.resize((W, h))
        lab = Image.new('RGB', (W, im.height + 34), (16, 20, 24)); lab.paste(im, (0, 34)); ImageDraw.Draw(lab).text((10, 7), label, fill=(240, 240, 230), font=font)
        ims.append(lab)
    H = max(i.height for i in ims); r = Image.new('RGB', (W * 2 + 12, H), (16, 20, 24))
    for k, i in enumerate(ims): r.paste(i, (k * (W + 12), 0))
    tiles.append(r)
sheet = Image.new('RGB', (W * 2 + 12, sum(t.height + 12 for t in tiles)), (16, 20, 24))
y = 0
for t in tiles: sheet.paste(t, (0, y)); y += t.height + 12
sheet.save(out, quality=86)
print(out, sheet.size)
