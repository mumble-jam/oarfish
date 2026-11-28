# feel_sheet.py <prefix> <out.jpg> : one sheet of tools/shot_feel.mjs's pictures: the bite frame by frame (every 1/30 s), the shed with a
# Tail-biter peeling off to the piece (every 0.1 s), and the Settings chapter with the Screen shake dial. What each frame was (the freeze
# left, the shake's size, the flash, the calm sign; the biter's state, its distance to the piece, the fish's speed, the glint) is written
# under it, from <prefix>.json.
import sys, os, json
from PIL import Image, ImageDraw
pre, out = sys.argv[1], sys.argv[2]
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'shots')
L = json.load(open(os.path.join(D, f'{pre}.json')))
PAD, LAB, BG, INK = 10, 46, (24, 30, 36), (235, 232, 224)
def tile(name, crop, w):
    im = Image.open(os.path.join(D, f'{pre}-{name}.png')).convert('RGB').crop(crop)
    return im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
rows = []
bite = [tile(f'bite-{f["i"]:02d}', (60, 140, 700, 460), 300) for f in L['bite']]
bl = [f'{f["ms"]} ms{"  HELD" if f["freeze"] > 0 else ""}\nshake {f["shook"]:.2f} m  flash {f["flash"]:.2f}\ncalm sign {f["calm"]:.2f}' for f in L['bite']]
rows.append(('A bite that takes length (a young Tail-biter on the tail; the adventure camera). Every 1/30 s from the frame it lands. HELD: the dive is held still (0.05 s). shake: the camera\'s jitter, metres (it starts as the dive goes on). flash: the bitten end lighting. calm sign: the pale sheen that says it cannot be hurt (the tail job\'s).', bite, bl, 7))
shed = [tile(f'shed-{f["i"]:02d}', (40, 120, 760, 480), 300) for f in L['shed']]
sl = [f'{f["ms"]} ms  fish {f["speed"]:.1f} m/s\nbiter: {f["biter"]}, {f["toPiece"]} m\nglint {f["glint"]:.2f}  jerk {f["jerk"]:.2f}' for f in L['shed']]
rows.append(('A shed with a grown Tail-biter chasing (second band; a camera that stays put, so the piece and the biter stay in the picture while the fish bursts off to the right). Every 0.1 s from the press. biter: what it is doing and how far it is from the piece. glint: the light running down the piece. jerk: the piece\'s twitch.', shed, sl, 8))
cols = 8
W = PAD + cols * (300 + PAD)
H = PAD
heads = []
for title, ims, labs, n in rows:
    r = (len(ims) + n - 1) // n
    heads.append(H); H += 40 + r * (ims[0].height + LAB + PAD)
st = Image.open(os.path.join(D, f'{pre}-settings.png')).convert('RGB').crop((720, 15, 1310, 620))
st = st.resize((round(st.width * 0.9), round(st.height * 0.9)), Image.LANCZOS)
setY = H; H += 40 + st.height + PAD
S = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(S)
for (title, ims, labs, n), y in zip(rows, heads):
    words, line, lines = title.split(' '), '', []
    for w_ in words:
        if len(line) + len(w_) > 230: lines.append(line); line = ''
        line += w_ + ' '
    lines.append(line); d.multiline_text((PAD, y + 4), '\n'.join(lines), fill=INK)
    for k, (im, lab) in enumerate(zip(ims, labs)):
        x, yy = PAD + (k % n) * (300 + PAD), y + 40 + (k // n) * (im.height + LAB + PAD)
        S.paste(im, (x, yy)); d.multiline_text((x + 2, yy + im.height + 3), lab, fill=INK)
d.text((PAD, setY + 8), 'The pause leaf\'s Settings chapter: "Screen shake", off to full, at full as shipped (it scales every shake of the camera in the game: a bite, a ram, the Keeper\'s blows).', fill=INK)
S.paste(st, (PAD, setY + 40))
S.save(out, quality=88)
print('wrote', out, S.size)
