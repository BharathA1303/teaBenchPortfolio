"""Packs picture frames into one file that can be played while it downloads: every 8th frame first, then the gaps.
   python tools/pack.py tools/story.mp4 <outlet png dir> <work dir>      (needs ffmpeg and Pillow)"""
import glob, io, json, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageChops
film, outlet, work = sys.argv[1:4]
def order(n, always=()):
    o = sorted({*range(0, n, 8), n - 1, *always})
    for s in (4, 2, 1): o += [i for i in range(0, n, s) if i not in o]
    return o
def pack(name, files, q, prep, always=(), **meta):
    n = len(files); od = order(n, always); first = len({*range(0, n, 8), n - 1, *always})
    def one(i):
        im = prep(Image.open(files[i])); b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=5, alpha_quality=80)
        c = im.convert('RGB').crop((0, 0, im.width // 4, 12)).resize((1, 1), Image.BOX).getpixel((0, 0)) if 'crop' in meta else None
        return b.getvalue(), c, im.size
    with ThreadPoolExecutor(6) as ex: r = list(ex.map(one, range(n)))
    head = dict(n=n, w=r[0][2][0], h=r[0][2][1], first=first, order=od, sizes=[len(r[i][0]) for i in od], **meta)
    if 'crop' in meta: head['wall'] = [x[1] for x in r]
    h = json.dumps(head, separators=(',', ':')).encode()
    with open(f'public/film/{name}.bin', 'wb') as f: f.write(struct.pack('<I', len(h)) + h + b''.join(r[i][0] for i in od))
    print(name, head['w'], head['h'], f"{sum(head['sizes'])/1e6:.2f} MB, first pass {sum(head['sizes'][:first])/1e6:.2f} MB")
def frames(tag, vf):
    d = f'{work}/{tag}'; os.makedirs(d, exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf', vf, f'{d}/%03d.png'], check=True); return sorted(glob.glob(d + '/*.png'))
def soft(size, m):
    a = Image.new('L', size, 255); px = Image.new('L', (size[0], 1)); px.putdata([min(255, int(min(x, size[0] - 1 - x) / m * 255)) for x in range(size[0])]); py = Image.new('L', (1, size[1])); py.putdata([min(255, int(min(y, size[1] - 1 - y) / m * 255)) for y in range(size[1])])
    return ImageChops.multiply(px.resize(size), py.resize(size))
def shop(box, size, m):
    k = soft(size, m)
    def f(im):
        im = im.convert('RGBA').crop(box).resize(size, Image.LANCZOS); im.putalpha(ImageChops.multiply(im.getchannel('A'), k)); return im
    return f
rgb = lambda im: im.convert('RGB')
only = sys.argv[4:] or ['story', 'story-m', 'outlet', 'outlet-m']
o = sorted(glob.glob(outlet + '/*.png')); ends = (83, 91, 105, 119)
if 'story' in only: pack('story.v2', frames('d', 'hqdn3d=2:1.5:3:3'), 58, rgb, crop=1)
if 'story-m' in only: pack('story-m.v2', frames('m', 'hqdn3d=2:1.5:3:3,scale=1138:640:flags=lanczos,crop=654:640'), 60, rgb, crop=654/1138)
if 'outlet' in only: pack('outlet.v2', o, 60, shop((0, 0, 1680, 1180), (1176, 826), 34), ends, top=170/1180, low=1100/1180, fill=1200/1680)
if 'outlet-m' in only: pack('outlet-m.v2', o, 48, shop((240, 70, 1440, 1180), (640, 592), 22), ends, top=100/1110, low=1030/1110, fill=1)
