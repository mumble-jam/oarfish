# One contact sheet for the five new instruments (tools/instruments_check.mjs makes what it shows): for each, its library entry with its
# "In the band" line, and a spectrogram of its line alone (four bars at 120) beside the nearest instrument already in the band, labelled.
#   python3 tools/instruments_sheet.py [out.jpg]
import sys, os, json, wave
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOUND, SHOTS = os.path.join(ROOT, 'out/sound'), os.path.join(ROOT, 'out/shots')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'out/instruments-sheet.jpg')
info = json.load(open(os.path.join(SOUND, 'instruments.json')))
names = info['A']['names']
ROWS = [('humboldt', 'Humboldt squid pack', 'keeper'), ('youngbiter', 'Young Tail-biter (cookiecutter)', 'biter'), ('swallower', 'Black swallower', 'leech'),
        ('octopus', 'Octopus', 'angler'), ('puffer', 'White-spotted puffer', 'sum')]
WHO = {'keeper': 'the Keeper', 'biter': 'Tail-biter (kitefin)', 'leech': 'the Leech', 'angler': 'the Angler', 'sum': 'the Sum'}

def load(name):
    w = wave.open(os.path.join(SOUND, name + '.wav'))
    sr, n = w.getframerate(), w.getnframes()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).reshape(-1, 2).astype(np.float32) / 32768
    return x.mean(axis=1), sr, x

def centroid(x, sr):
    spec = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    f = np.fft.rfftfreq(len(x), 1 / sr)
    return float((spec * f).sum() / max(spec.sum(), 1e-9))

def spectro(name, title, path):
    x, sr, _ = load(name)
    fig, ax = plt.subplots(figsize=(4.6, 2.3), dpi=100)
    ax.specgram(x + 1e-7, NFFT=1024, Fs=sr, noverlap=768, cmap='magma', vmin=-120, vmax=-20)
    ax.set_ylim(0, 4000); ax.set_xlim(0, 8.2)
    ax.set_title(title, fontsize=9); ax.set_xlabel('seconds (four bars at 120)', fontsize=7); ax.set_ylabel('Hz', fontsize=7); ax.tick_params(labelsize=6)
    fig.tight_layout(); fig.savefig(path); plt.close(fig)
    return centroid(x, sr)

W, ROW_H, LIB_W = 1600, 300, 520
sheet = Image.new('RGB', (W, 60 + ROW_H * len(ROWS)), (246, 241, 230))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18); small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except OSError:
    font = small = ImageFont.load_default()
d.text((16, 16), 'Instruments for the creatures that had none: the library entry, and the line alone beside the nearest instrument already in the band', fill=(40, 30, 20), font=font)
tmp = os.path.join(SHOTS, '_spec.png')
for r, (id, who, nid) in enumerate(ROWS):
    y = 60 + r * ROW_H
    d.text((16, y + 4), f'{who}: {names[id]}', fill=(40, 30, 20), font=font)
    lib = os.path.join(SHOTS, f'instr-lib-{id}.png')
    if os.path.exists(lib):
        im = Image.open(lib).convert('RGB'); im.thumbnail((LIB_W, ROW_H - 40)); sheet.paste(im, (16, y + 32))
    else:
        d.text((16, y + 40), '(no library picture)', fill=(120, 0, 0), font=small)
    hear = os.path.join(SHOTS, f'instr-hear-{id}.png')
    if os.path.exists(hear): # its "In the band" line, as the library draws it, close
        h = Image.open(hear).convert('RGB'); k = min(3.0, 440 / h.width); h = h.resize((int(h.width * k), int(h.height * k)), Image.LANCZOS); sheet.paste(h, (16 + LIB_W - h.width, y + ROW_H - 12 - h.height))
    c1 = spectro(f'instr-{id}', f'NEW  {who}: {names[id]}', tmp); sheet.paste(Image.open(tmp).convert('RGB'), (LIB_W + 40, y + 30))
    c2 = spectro(f'instr-{nid}', f'NEAREST  {WHO[nid]}: {names[nid]}', tmp); sheet.paste(Image.open(tmp).convert('RGB'), (LIB_W + 40 + 470, y + 30))
    d.text((LIB_W + 40, y + 266), f'spectral centroid: new {c1:.0f} Hz, nearest {c2:.0f} Hz', fill=(60, 50, 40), font=small)
    print(f'{id}: centroid {c1:.0f} Hz against {nid} {c2:.0f} Hz')
os.remove(tmp)
sheet.save(OUT, quality=88)
print(OUT)
