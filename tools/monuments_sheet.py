# The landmarks' contact sheet: for each, its stills (tools/monuments_shots.mjs) and its band's plan in three worlds (tools/shot_map.mjs), labelled.
#   python3 tools/monuments_sheet.py <out.jpg>     (reads out/shots/mon-*.png and out/shots/mon-map-<band>-<seed>.jpg)
import sys, os
from PIL import Image, ImageDraw, ImageFont

SHOTS = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
W, H, COLS = 640, 380, 4
ROWS = [
    ('temple', 0, 'Domed temple (band 1, The sunlight zone)', [('approach', 'adventure camera, coming up on it (48 m)'), ('close', 'close, the fish for scale (30 m)'), ('breach', 'the fish at the break in the dome, the light inside'), ('inside', 'inside: the shaft, the dais, out between the columns'), ('above', 'from straight above')]),
    ('ancestor', 1, 'Coiled ancestor (band 2, The edge of light)', [('approach', 'adventure camera, coming up on it (40 m)'), ('close', 'close, the fish for scale (16 m)'), ('gap', 'the fish going through the gap in the coil'), ('head', 'looking up at the head and crest'), ('above', 'from straight above')]),
    ('colonnade', 3, 'Spiral colonnade (band 4, Deep twilight)', [('approach', 'adventure camera, coming up on it (46 m)'), ('close', 'close, the fish for scale (24 m)'), ('corridor', 'the fish in the corridor'), ('heart', 'the fish at the heart, the shell there'), ('above', 'from straight above')]),
]
SEEDS = [1, 7, 4242]

def font(size):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def cell(path, label):
    im = Image.new('RGB', (W, H), (235, 232, 224))
    if os.path.exists(path):
        src = Image.open(path).convert('RGB'); src.thumbnail((W, H - 30)); im.paste(src, ((W - src.width) // 2, 30))
    else:
        ImageDraw.Draw(im).text((10, 60), 'missing: ' + os.path.basename(path), fill=(160, 0, 0), font=font(16))
    d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 28], fill=(30, 30, 30)); d.text((8, 5), label, fill=(255, 255, 255), font=font(15))
    return im

cells = []
for kind, band, title, views in ROWS:
    for v, what in views: cells.append(cell(os.path.join(SHOTS, f'mon-{kind}-{v}.png'), f'{title.split(" (")[0]}: {what}'))
    for s in SEEDS: cells.append(cell(os.path.join(SHOTS, f'mon-map-{band}-{s}.jpg'), f'{title}: plan, world {s} (purple: its ground)'))
rows = (len(cells) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * W, rows * H + 50), (250, 248, 242))
ImageDraw.Draw(sheet).text((12, 12), 'Landmarks (branch monuments, 30 Nov): world 4242 for the stills; plans in worlds 1, 7, 4242', fill=(20, 20, 20), font=font(24))
for i, c in enumerate(cells): sheet.paste(c, ((i % COLS) * W, 50 + (i // COLS) * H))
sheet.save(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/monuments-sheet.jpg', quality=85)
print('wrote', sys.argv[1] if len(sys.argv) > 1 else '/home/claude/monuments-sheet.jpg', sheet.size)
