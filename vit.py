"""Shared helpers for Vitaura poster and reel tools."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, 'fonts')
if not os.path.isdir(FONTS):
    FONTS = os.path.dirname(os.path.abspath(__file__))
GOLD = (217, 187, 124); CREAM = (243, 236, 224); MINT = (166, 224, 198)
def fnt(name, size): return ImageFont.truetype(os.path.join(FONTS, name), size)
SER, SERI, SERB, SANS, SANSB = 'DejaVuSerif.ttf', 'DejaVuSerif-Italic.ttf', 'DejaVuSerif-Bold.ttf', 'DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'
def tw(d, t, f, tr=0): return d.textlength(t, font=f) + tr * max(len(t) - 1, 0)
def center(d, W, y, t, f, fill, tr=0, cx=None):
    x = (cx if cx else W / 2) - tw(d, t, f, tr) / 2
    for ch in t:
        d.text((x, y), ch, font=f, fill=fill); x += d.textlength(ch, font=f) + tr
def vgrad(W, H, a, b):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)))
    return im
def glow(im, cx, cy, r, col, alpha):
    g = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (alpha,))
    g = g.filter(ImageFilter.GaussianBlur(r / 2)); im.paste(g, (0, 0), g)
def shade(im, y0, y1, a0, a1, col=(6, 12, 10)):
    W, H = im.size; ov = Image.new('RGBA', im.size, col + (0,)); d = ImageDraw.Draw(ov)
    for y in range(max(y0, 0), min(y1, H)): d.line([(0, y), (W, y)], fill=col + (int(a0 + (a1 - a0) * (y - y0) / max(y1 - y0, 1)),))
    im.paste(ov, (0, 0), ov)
def cutout(path, h):
    c = Image.open(path).convert('RGBA'); c = c.crop(c.getchannel('A').getbbox()); return c.resize((int(h * c.width / c.height), h), Image.LANCZOS)
def emerald(W, H, cut_path, cut_h, cy):
    im = vgrad(W, H, (16, 60, 49), (6, 26, 21)); glow(im, W // 2, cy, int(cut_h * .42), MINT, 60)
    c = cutout(cut_path, cut_h); im.paste(c, ((W - c.width) // 2, cy - cut_h // 2), c); return im
def photo_crop(path, W, H, py):
    p = Image.open(path).convert('RGB'); p = p.resize((W, int(W * p.height / p.width)), Image.LANCZOS)
    top = int(max(p.height - H, 0) * py); return p.crop((0, top, W, top + H))
def footer(d, W, y, l1, l2):
    d.line([(W // 2 - 150, y), (W // 2 + 150, y)], fill=GOLD, width=1)
    center(d, W, y + 22, l1, fnt(SANS, 28), CREAM, 2); center(d, W, y + 70, l2, fnt(SANSB, 26), GOLD, 3)
