# tools/icons_crop.py: the home-screen icons from the front page's plate (tools/make_icons.mjs saves it): the head and the crest on the paper.
#   python3 tools/icons_crop.py
from PIL import Image
src = Image.open('out/icons/plate-1600x1000.png').convert('RGB')
box = (0, 560, 1040, 1600)  # the head, the eye, the crest's rays and the start of the body, square
head = src.crop(box)
paper = (243, 238, 219)
def save(size, name, pad=0.0):
    if pad:
        canvas = Image.new('RGB', (1000, 1000), paper)
        inner = int(1000 * (1 - 2 * pad)); canvas.paste(head.resize((inner, inner), Image.LANCZOS), ((1000 - inner) // 2,) * 2)
        img = canvas
    else: img = head
    img.resize((size, size), Image.LANCZOS).save('icons/' + name, optimize=True)
save(192, 'icon-192.png'); save(512, 'icon-512.png'); save(180, 'apple-touch-icon.png')
save(512, 'icon-maskable-512.png', pad=0.1)  # the maskable one keeps its head inside the middle 80%
