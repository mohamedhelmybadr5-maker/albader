#!/usr/bin/env python3
"""يبني كل أيقونات التطبيق من صورة الشعار الأصلية (بدون إعادة رسم)."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else '/downloads/1000035710-bec2b89c-2049164e.jpg'
ROOT = '/workspace/badr'
src = Image.open(SRC).convert('RGB')
a = np.array(src); nw = (a.sum(axis=2) < 700); ys, xs = np.where(nw)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
side = min(x1 - x0, y1 - y0); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
icon = src.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)).resize((1024, 1024), Image.LANCZOS)
edge = tuple(int(v) for v in np.array(icon)[60:100, 60:100].reshape(-1, 3).mean(axis=0))
def squared(img, radius=0.20, colour=edge):
    canvas = Image.new('RGB', (1024, 1024), colour)
    mask = Image.new('L', (1024, 1024), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 1023, 1023], radius=int(1024 * radius), fill=255)
    canvas.paste(img, (0, 0), mask); return canvas
full = squared(icon)
for name, size in [('icon-512.png',512),('icon-192.png',192),('apple-touch-icon.png',180),('icon-1024.png',1024)]:
    full.resize((size,size), Image.LANCZOS).save(f'{ROOT}/app/icons/{name}')
maskable = Image.new('RGB', (1024,1024), edge)
inner = full.resize((int(1024*0.8),)*2, Image.LANCZOS)
maskable.paste(inner, ((1024-inner.size[0])//2,)*2)
maskable.resize((512,512), Image.LANCZOS).save(f'{ROOT}/app/icons/icon-maskable.png')
full.save(f'{ROOT}/flutter_app/assets/icon/icon.png')
inset = int(1024*0.06)
art = full.crop((inset,inset,1024-inset,1024-inset))
fg = Image.new('RGBA',(1024,1024),(0,0,0,0)); size=int(1024*0.66)
piece = art.resize((size,size), Image.LANCZOS).convert('RGBA')
m = Image.new('L',(size,size),0)
ImageDraw.Draw(m).rounded_rectangle([0,0,size-1,size-1], radius=int(size*0.16), fill=255)
fg.paste(piece, ((1024-size)//2,)*2, m); fg.save(f'{ROOT}/flutter_app/assets/icon/foreground.png')
bg = Image.new('RGB',(1024,1024), edge)
glow = Image.new('L',(1024,1024),0); ImageDraw.Draw(glow).ellipse([-200,-320,1224,904], fill=60)
glow = glow.filter(ImageFilter.GaussianBlur(170))
bg = Image.composite(Image.new('RGB',(1024,1024),(24,62,44)), bg, glow); bg.save(f'{ROOT}/flutter_app/assets/icon/background.png')
rnd = Image.new('RGB',(1024,1024), edge)
mask = Image.new('L',(1024,1024),0); ImageDraw.Draw(mask).ellipse([0,0,1023,1023], fill=255)
rnd.paste(full,(0,0),mask); rnd.save('/tmp/round-preview.png')
print('icons rebuilt; edge colour', edge)
