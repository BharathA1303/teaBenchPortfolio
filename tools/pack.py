"""Packs picture frames into one file that can be played while it downloads: the outlet has every 8th frame first, then the gaps;
   the film is in order, because its light copy (-lo) covers the gaps and the page fetches the sharp frames nearest the visitor.
   python tools/pack.py <film frames from tools/film.py> <outlet png dir> [story story-m outlet outlet-m]      (needs Pillow)"""
import glob, io, json, os, struct, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageChops
film, outlet = sys.argv[1:3]
def order(n, always=()):
    o = sorted({*range(0, n, 8), n - 1, *always})
    for s in (4, 2, 1): o += [i for i in range(0, n, s) if i not in o]
    return o
def pack(name, files, q, prep, always=(), **meta):
    half = lambda f: 'crop' in meta and os.path.basename(f)[3] == '5'  # in-betweens are only seen moving
    n = len(files); film_ = 'crop' in meta; od = list(range(n)) if film_ and '-lo' not in name else order(n, always); first = 1 if film_ and '-lo' not in name else len({*range(0, n, 8), n - 1, *always})
    def one(i):
        im = prep(Image.open(files[i])); b = io.BytesIO(); im.save(b, 'WEBP', quality=q - 10 * half(files[i]), method=5, alpha_quality=80, use_sharp_yuv=True)
        c = im.convert('RGB').crop((0, 0, im.width // 4, 12)).resize((1, 1), Image.BOX).getpixel((0, 0)) if 'crop' in meta else None
        return b.getvalue(), c, im.size
    with ThreadPoolExecutor(6) as ex: r = list(ex.map(one, range(n)))
    head = dict(n=n, w=r[0][2][0], h=r[0][2][1], first=first, order=od, sizes=[len(r[i][0]) for i in od], **meta)
    if 'crop' in meta: head['wall'] = [x[1] for x in r]; head['t'] = [int(os.path.basename(f)[:4]) / 10 for f in files]
    h = json.dumps(head, separators=(',', ':')).encode()
    with open(f'public/film/{name}.bin', 'wb') as f: f.write(struct.pack('<I', len(h)) + h + b''.join(r[i][0] for i in od))
    print(name, head['w'], head['h'], f"{sum(head['sizes'])/1e6:.2f} MB, first pass {sum(head['sizes'][:first])/1e6:.2f} MB")
def soft(size, m):
    a = Image.new('L', size, 255); px = Image.new('L', (size[0], 1)); px.putdata([min(255, int(min(x, size[0] - 1 - x) / m * 255)) for x in range(size[0])]); py = Image.new('L', (1, size[1])); py.putdata([min(255, int(min(y, size[1] - 1 - y) / m * 255)) for y in range(size[1])])
    return ImageChops.multiply(px.resize(size), py.resize(size))
def shop(box, size, m):
    k = soft(size, m)
    def f(im):
        im = im.convert('RGBA').crop(box).resize(size, Image.LANCZOS); im.putalpha(ImageChops.multiply(im.getchannel('A'), k)); return im
    return f
rgb = lambda im: im.convert('RGB')
only = sys.argv[3:] or ['story', 'story-m', 'outlet', 'outlet-m']
o = sorted(glob.glob(outlet + '/*.png')); ends = (83, 91, 105, 119)
# the film's frames: ffmpeg + the look from tools/lut.py, then tools/chips.py, then tools/film.py
f = sorted(glob.glob(film + '/*.png')); lo = [x for x in f if int(os.path.basename(x)[:4]) % 20 == 0]
def small(w, h, box=None): return lambda im: im.convert('RGB').crop(box or (0, 0, *im.size)).resize((w, h), Image.LANCZOS)
mid = (408, 0, 1512, 1080)
if 'story' in only: pack('story.v4', f, 70, rgb, crop=1); pack('story-lo.v4', lo, 44, small(640, 360), crop=1)
if 'story-m' in only: pack('story-m.v4', f, 64, small(820, 802, mid), crop=1104/1920); pack('story-m-lo.v4', lo, 44, small(368, 360, mid), crop=1104/1920)
if 'outlet' in only: pack('outlet.v2', o, 60, shop((0, 0, 1680, 1180), (1176, 826), 34), ends, top=170/1180, low=1100/1180, fill=1200/1680)
if 'outlet-m' in only: pack('outlet-m.v2', o, 48, shop((240, 70, 1440, 1180), (640, 592), 22), ends, top=100/1110, low=1030/1110, fill=1)
