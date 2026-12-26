"""Make a 10-second 1080x1920 Reel from 4 REAL images (photos .jpg or cutouts .png), with text overlays. Needs ffmpeg.
Example:
  python tools/make_reel.py --images assets/photos/DSC03950_JPG.jpeg assets/photos/DSC03946_JPG.jpeg assets/photos/DSC03955_JPG.jpeg assets/photos/DSC03948_JPG.jpeg --tag "Warm. Golden. Unforgettable." --notes "Star anise, citrus, peach|Jasmine, ylang-ylang, violet|Vanilla, soft musk, sandalwood" --last "LASTS 8-12 HOURS" --name AURIS --out site/media/reel_auris.mp4
"""
import argparse, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vit import *
a = argparse.ArgumentParser(); a.add_argument('--images', nargs=4, required=True); a.add_argument('--tag', required=True); a.add_argument('--notes', required=True)
a.add_argument('--last', default=''); a.add_argument('--name', required=True); a.add_argument('--out', required=True); a.add_argument('--price', default='EAU DE PARFUM  ·  50ML  ·  120 AED')
a.add_argument('--cta', default='ORDER ON WHATSAPP  ·  LINK IN BIO'); g = a.parse_args(); tmp = tempfile.mkdtemp()
def ctext(d, y, t, f, fill, tr=0):
    x = 540 - tw(d, t, f, tr) / 2
    for ch in t: d.text((x + 2, y + 2), ch, font=f, fill=(0, 0, 0, 120)); d.text((x, y), ch, font=f, fill=fill); x += d.textlength(ch, font=f) + tr
def seg(n):
    im = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0))
    if n == 1: shade(im, 0, 640, 170, 0)
    else: shade(im, 1180, 1920, 0, 200)
    d = ImageDraw.Draw(im)
    if n == 1: ctext(d, 330, g.tag, fnt(SERI, 56), CREAM)
    elif n == 2:
        y = 1400
        for ln in g.notes.split('|'): ctext(d, y, ln, fnt(SERI, 40), CREAM); y += 66
        if g.last: ctext(d, y + 14, g.last, fnt(SANSB, 26), GOLD, 5)
    else:
        ctext(d, 1330, g.name, fnt(SERB, 100), CREAM, 16); ctext(d, 1470, g.price, fnt(SANS, 28), CREAM, 4); ctext(d, 1535, g.cta, fnt(SANSB, 28), GOLD, 4)
    p = os.path.join(tmp, f's{n}.png'); im.save(p); return p
ins = []
for i, p in enumerate(g.images):
    if p.lower().endswith('.png'): q = os.path.join(tmp, f'c{i}.png'); emerald(1080, 1920, p, 880, 870).save(q); p = q
    ins.append(p)
segs = [seg(1), seg(2), seg(3)]
inp = sum([['-i', p] for p in ins], []) + sum([['-loop', '1', '-framerate', '30', '-t', '10.2', '-i', s] for s in segs], [])
fc = ''.join(f"[{i}:v]scale=2160:3840,zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=87:s=1080x1920:fps=30,format=yuv420p[v{i}];" for i in range(4))
fc += "[v0][v1]xfade=transition=fade:duration=0.5:offset=2.4[x1];[x1][v2]xfade=transition=fade:duration=0.5:offset=4.8[x2];[x2][v3]xfade=transition=fade:duration=0.5:offset=7.2[base];"
fc += ("[4:v]format=rgba,fade=t=in:st=0.4:d=0.5:alpha=1,fade=t=out:st=2.9:d=0.5:alpha=1[o1];[5:v]format=rgba,fade=t=in:st=3.8:d=0.5:alpha=1,fade=t=out:st=6.1:d=0.5:alpha=1[o2];"
       "[6:v]format=rgba,fade=t=in:st=7.0:d=0.6:alpha=1[o3];[base][o1]overlay[b1];[b1][o2]overlay[b2];[b2][o3]overlay[v]")
os.makedirs(os.path.dirname(os.path.abspath(g.out)), exist_ok=True)
r = subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inp + ['-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-t', '10', '-movflags', '+faststart', g.out], capture_output=True, text=True)
print('saved' if r.returncode == 0 else r.stderr[-500:], g.out)
