# tools/mobile_sheet.py: the mobile pass's contact sheet from mobile_check.mjs --shots (after) and GAME_ROOT=… --only shots (before-…).
#   python3 tools/mobile_sheet.py <shots dir> <out.jpg>
import sys, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except Exception: font = ImageFont.load_default()
rows = [  # (label, before file, after file)
  ('iPhone 14 on its side, in the browser (notch and home bar emulated); after: the thumbs\' reach zones drawn', 'before-dive-iPhone14-land.png', 'dive-iPhone14-land.png'),
  ('the stick (left thumb), Dash held and the right thumb looking', 'before-thumbs.png', 'thumbs.png'),
  ('from the home screen (standalone), on its side / upright', 'standalone-land.png', 'standalone-port.png'),
  ('iPhone 14 upright: the quiet line, the arc above the caption', 'before-dive-iPhone14-port.png', 'dive-iPhone14-port.png'),
  ('small Android 640x360 on its side', 'before-dive-smallAndroid-land.png', 'dive-smallAndroid-land.png'),
  ('small Android 360x640 upright', 'before-dive-smallAndroid-port.png', 'dive-smallAndroid-port.png'),
  ('iPad on its side', 'before-dive-iPad-land.png', 'dive-iPad-land.png'),
  ('iPad upright', 'before-dive-iPad-port.png', 'dive-iPad-port.png'),
  ('the whole-screen slip, once (iPhone words) / left-handed', 'hint.png', 'lefty.png'),
  ('the first-dive note (?early=1)', 'before-early.png', 'early.png'),
  ('the pause menu', 'before-pause.png', 'pause.png'),
  ('the feedback sheet', 'before-feedback.png', 'feedback.png'),
  ('the front page on its side', 'before-front.png', 'front.png'),
  ('the front page upright', 'before-front-port.png', 'front-port.png'),
]
W = 900; cells = []
for label, a, b in rows:
    ims = []
    for f in (a, b):
        p = os.path.join(d, f)
        if os.path.exists(p):
            im = Image.open(p).convert('RGB'); k = min(W / im.width, 560 / im.height); ims.append(im.resize((int(im.width * k), int(im.height * k))))
        else: ims.append(None)
    h = max([i.height for i in ims if i] + [80]) + 34
    row = Image.new('RGB', (2 * W + 30, h), (24, 28, 32)); dr = ImageDraw.Draw(row)
    head = ('BEFORE' if a.startswith('before') else '') 
    for j, (im, f) in enumerate(zip(ims, (a, b))):
        x = 10 + j * (W + 10)
        tag = ('BEFORE: ' if f.startswith('before') else 'AFTER: ') + label
        dr.text((x, 6), tag[:95], fill=(243, 194, 76) if f.startswith('before') else (180, 230, 200), font=font)
        if im: row.paste(im, (x, 30))
        else: dr.text((x, 40), '(none)', fill=(200, 200, 200), font=font)
    cells.append(row)
icon = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons', 'icon-512.png')
if os.path.exists(icon):
    ic = Image.open(icon).convert('RGB').resize((256, 256)); row = Image.new('RGB', (2 * W + 30, 300), (24, 28, 32)); dr = ImageDraw.Draw(row)
    dr.text((10, 6), 'the home-screen icon (icons/icon-512.png, apple-touch-icon.png), cut from the front page\'s plate; rounded as iOS shows it:', fill=(180, 230, 200), font=font)
    row.paste(ic, (10, 34)); m = Image.new('L', (256, 256), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 255, 255), 56, fill=255); row.paste(ic, (290, 34), m)
    mk = Image.open(icon.replace('icon-512', 'icon-maskable-512')).convert('RGB').resize((256, 256)); c = Image.new('L', (256, 256), 0); ImageDraw.Draw(c).ellipse((0, 0, 255, 255), fill=255); row.paste(mk, (570, 34), c)
    dr.text((850, 140), '(left to right: the square, iOS\'s rounded square, Android\'s circle from the maskable one)', fill=(200, 200, 200), font=font)
    cells.append(row)
H = sum(c.height for c in cells); sheet = Image.new('RGB', (2 * W + 30, H), (24, 28, 32)); y = 0
for c in cells: sheet.paste(c, (0, y)); y += c.height
sheet.save(out, quality=82); print(out, sheet.size)
