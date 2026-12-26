"""Make a 1080x1350 poster from a REAL photo or a REAL cutout.
Examples:
  python tools/make_poster.py photo --image assets/photos/DSC03953_JPG.jpeg --py 0.45 --headline "Warm. Golden. Unforgettable." --sub "AURIS  ·  EAU DE PARFUM" --out site/media/post1.png
  python tools/make_poster.py cutout --image assets/cutouts/6_1.png --headline "Fresh lime. Bergamot." --lines "A touch of tropical fruit|MARIVA  ·  THE TOP NOTES" --out site/media/post2.png
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vit import *
a = argparse.ArgumentParser(); a.add_argument('mode', choices=['photo', 'cutout']); a.add_argument('--image', required=True)
a.add_argument('--headline', required=True); a.add_argument('--sub', default=''); a.add_argument('--lines', default=''); a.add_argument('--py', type=float, default=.45)
a.add_argument('--footer1', default='120 AED   ·   Eau de Parfum 50ml'); a.add_argument('--footer2', default='ORDER ON WHATSAPP  ·  LINK IN BIO'); a.add_argument('--out', required=True)
g = a.parse_args(); W, H = 1080, 1350
if g.mode == 'photo':
    im = photo_crop(g.image, W, H, g.py); shade(im, 0, 380, 190, 0); shade(im, 1000, 1350, 0, 235); d = ImageDraw.Draw(im)
    center(d, W, 70, g.headline, fnt(SERI, 62), CREAM)
    if g.sub: center(d, W, 160, g.sub, fnt(SANS, 24), GOLD, 5)
else:
    im = emerald(W, H, g.image, 820, 625); d = ImageDraw.Draw(im); center(d, W, 70, g.headline, fnt(SERI, 62), CREAM)
    for i, ln in enumerate([x for x in g.lines.split('|') if x]): center(d, W, 1075 + i * 46, ln, fnt(SERI, 34), MINT)
footer(d, W, 1225, g.footer1, g.footer2); os.makedirs(os.path.dirname(os.path.abspath(g.out)), exist_ok=True); im.save(g.out); print('saved', g.out)
