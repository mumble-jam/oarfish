# interact_sheet.py <prefix> <out.jpg>: the interact button's and the length gauge's pictures (tools/shot_interact.mjs) on one labelled sheet
import sys, glob, os
from PIL import Image, ImageDraw
prefix, out = sys.argv[1], sys.argv[2]
D = os.path.join(os.path.dirname(__file__), '..', 'out', 'shots')
def f(n): return os.path.join(D, f'{prefix}-{n}.png')
G = ['gauge-10-none', 'gauge-13-one', 'gauge-16-two-food', 'gauge-19-three', 'gauge-24-four', 'gauge-26-full-low', 'gauge-6-low', 'gauge-20-toll', 'gauge-19-bite-a', 'gauge-19-bite-b', 'gauge-19-bite-settled']
GL = ['10 segments, no shells', '13, one shell', '16, two shells, food half way', '19, three shells', '24, four shells', '26 (full), eight shells', '6: too short, warning', '20, over an open rift: the dark end', 'a bite of 4: the end breaks off', '... the shells tumble, the left end held', '... settled on its new middle']
F = ['keys-crabs', 'keys-den', 'keys-dish-pick', 'keys-dish-place', 'keys-hoard', 'keys-keeper', 'pad-crabs', 'pad-den', 'pad-dish-pick', 'pad-dish-place', 'pad-hoard', 'pad-keeper', 'touch-crabs', 'touch-keeper']
FL = ['keys: the crabs\' table', 'keys: the octopus\'s den', 'keys: a dish with a shell', 'keys: another dish, one picked', 'keys: his hoard stone', 'keys: the Keeper\'s stone'] + [x.replace('keys:', 'controller:') for x in ['keys: the crabs\' table', 'keys: the octopus\'s den', 'keys: a dish with a shell', 'keys: another dish, one picked', 'keys: his hoard stone', 'keys: the Keeper\'s stone']] + ['touch: the crabs\' table', 'touch: the Keeper\'s stone']
gw, cols = 460, 4
gims = [Image.open(f(n)).convert('RGB') for n in G]
gh = max(i.height for i in gims) + 18
fw, fcols = 460, 4
fims = [Image.open(f(n)).convert('RGB') for n in F]
fh = round(fw * fims[0].height / fims[0].width) + 18
grows, frows = (len(G) + cols - 1) // cols, (len(F) + fcols - 1) // fcols
W = cols * gw
sheet = Image.new('RGB', (W, grows * gh + frows * fh), '#101418'); d = ImageDraw.Draw(sheet)
for k, (im, lab) in enumerate(zip(gims, GL)):
    x, y = (k % cols) * gw, (k // cols) * gh
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), lab, fill='#fff')
y0 = grows * gh
for k, (im, lab) in enumerate(zip(fims, FL)):
    x, y = (k % fcols) * fw, y0 + (k // fcols) * fh
    sheet.paste(im.resize((fw, fh - 18), Image.LANCZOS), (x, y + 18)); d.text((x + 4, y + 3), lab, fill='#fff')
sheet.save(out, quality=88); print(out, sheet.size)
