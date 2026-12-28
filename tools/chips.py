"""Takes the falling tea out of the opening frames, so the page can drop it itself (no video loop), and cuts out single chips to drop.
   python tools/chips.py <graded frames dir> <same frames, ungraded> <graded hero loop frames dir> <out dir>      (needs opencv-python)"""
import glob, json, os, sys
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
src, green, loop, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); X0, X1 = 770, 1130
def wall(im, rows):
    """the plain wall behind the tea: carried across from both sides, with the wall's own grain"""
    a, b = (cv2.GaussianBlur(im[:rows, x:x + 16].astype(np.float32).mean(1, keepdims=True), (1, 31), 0) for x in (X0 - 16, X1)); t = np.linspace(0, 1, X1 - X0, dtype=np.float32)[None, :, None]
    side = im[:rows, X0 - 200:X0 - 200 + (X1 - X0) // 2].astype(np.float32); g = side - cv2.GaussianBlur(side, (0, 0), 6); g = np.concatenate([g, g[:, ::-1]], 1); return a * (1 - t) + b * t + np.clip(g, -4, 4)
def clean(k):
    im = cv2.imread(files[k]); o = cv2.imread(green[k])[:560, X0:X1].astype(np.float32); o = cv2.GaussianBlur(o, (3, 3), 0); lum = o.mean(2)
    tea = (((o[..., 1] - o[..., 2] > -16) & (o[..., 1] - o[..., 0] > .2 * lum + 2) & (lum < 205)) | (lum < 42)).astype(np.uint8); body = cv2.morphologyEx(cv2.morphologyEx(tea, cv2.MORPH_CLOSE, np.ones((11, 11))), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 23)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(body); big = [i for i in range(1, n) if st[i, 2] > 110]
    if not big: return k, None
    i = min(big, key=lambda i: -st[i, 1] if k < 5 and st[i, 1] < 470 else st[i, 1]); y0, bot = int(st[i, 1]), int(st[i, 1] + st[i, 3]); hull = np.zeros_like(tea); pts = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]; cv2.drawContours(hull, pts, -1, 1, -1); keep = cv2.dilate(hull, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    r = im.copy(); reg = im[:560, X0:X1].astype(np.float32); line = max(0, y0 + 10)
    if line > 4:  # above the pile there is only wall
        w = wall(im, line + 40); m = np.zeros((560, X1 - X0), np.float32); m[:line] = 1; m[line:line + 14] = np.linspace(1, 0, 14)[:, None]; m[keep > 0] = 0; m = cv2.GaussianBlur(m, (0, 0), 1.2); e = np.minimum(np.arange(X1 - X0), np.arange(X1 - X0)[::-1]) / 12; m *= np.clip(e, 0, 1)[None]; m = m[:line + 40, :, None]; reg[:line + 40] = reg[:line + 40] * (1 - m) + w * m
    loose = cv2.dilate(tea * (1 - keep), np.ones((7, 7), np.uint8)) * (1 - keep); loose[:max(0, line - 4)] = 0; loose[bot + 4:] = 0  # chips over the stone's rim
    r[:560, X0:X1] = cv2.inpaint(np.clip(reg, 0, 255).astype(np.uint8), loose, 4, cv2.INPAINT_TELEA); cv2.imwrite(f'{out}/{k + 1:03d}.png', r); return k, (y0, bot, int(X0 + st[i, 0]), int(X0 + st[i, 0] + st[i, 2]))
files, green = (sorted(glob.glob(d + '/*.png')) for d in (src, green))
with ThreadPoolExecutor(6) as ex: r = dict(ex.map(clean, range(48)))
print('top of the pile per frame', [r[k] for k in range(48)])
# single chips, cut from the sharpest moments of the loop
C = []
for f in sorted(glob.glob(loop + '/*.png'))[::3]:
    im = cv2.imread(f); w = wall(im, 380); reg = im[6:372, X0:X1].astype(np.float32); w = w[6:372]; d = (w - reg).mean(2); n, lab, st, _ = cv2.connectedComponentsWithStats((d > 16).astype(np.uint8))
    for i in range(1, n):
        x, y, a, b, s = st[i]
        if not (13 < max(a, b) < 46 and s > 110 and min(a, b) > 9 and x > 3 and y > 3 and x + a < X1 - X0 - 3 and y + b < 363): continue
        p = 3; sl = (slice(y - p, y + b + p), slice(x - p, x + a + p)); mk = cv2.dilate((lab[sl] == i).astype(np.uint8), np.ones((3, 3))); al = np.clip((d[sl] - 5) / 62, 0, 1) * mk; col = (reg[sl] - w[sl] * (1 - al[..., None])) / np.maximum(al[..., None], .12)
        sharp = float(cv2.Laplacian(reg[sl].mean(2), cv2.CV_32F).var()); C.append((sharp * (al > .8).mean(), np.dstack([np.clip(col, 0, 255), al * 255]).astype(np.uint8)))
C.sort(key=lambda c: -c[0]); U = []; sig = lambda c: cv2.resize(c, (12, 12), interpolation=cv2.INTER_AREA).astype(np.float32)
for c in C:  # no near-twins
    if len(U) < 24 and all(np.abs(sig(c[1]) - sig(u[1])).mean() > 26 for u in U): U.append(c)
C = U; print(len(C), 'chips'); S = np.zeros((4 * 52, 6 * 52, 4), np.uint8)
for i, (_, c) in enumerate(C): h, w = c.shape[:2]; y, x = i // 6 * 52 + (52 - h) // 2, i % 6 * 52 + (52 - w) // 2; S[y:y + h, x:x + w] = c
cv2.imwrite(out + '/chips.png', S)
