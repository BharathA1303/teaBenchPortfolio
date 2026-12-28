"""Gets the opening film ready for tools/pack.py: repeated frames out, true in-between frames where the picture moves fast, a little crispness.
   python tools/film.py <graded frames dir> <cleaned opening frames dir> <out dir>      (needs opencv-python)
   Files are named by their place in the film: 0000.png is the first picture, 0005.png lies halfway to 0010.png."""
import glob, os, sys
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
src, clean, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); files = [f'{clean}/{os.path.basename(f)}' if os.path.exists(f'{clean}/{os.path.basename(f)}') else f for f in sorted(glob.glob(src + '/*.png'))]
def tiny(f): return cv2.resize(cv2.imread(f), (480, 270), interpolation=cv2.INTER_AREA).astype(np.float32)
with ThreadPoolExecutor(6) as ex: T = list(ex.map(tiny, files))
D = np.array([0] + [np.abs(T[i] - T[i - 1]).mean() for i in range(1, len(T))]); use = [0]
for i in range(1, len(T)):
    near = np.median([D[j] for j in range(max(1, i - 3), min(len(T), i + 4)) if j != i])
    if not (D[i] < .3 * near and near > .5) and not (i < 6 and D[i] < .8): use.append(i)
gap = [float(np.abs(T[b] - T[a]).mean()) for a, b in zip(use, use[1:])]; mids = {k for k, g in enumerate(gap) if g > 2.4}
print(len(files), 'frames,', len(files) - len(use), 'repeats out,', len(mids), 'in-betweens; original number -> place:', {o: use.index(min(use, key=lambda u: abs(u - o))) for o in (0, 50, 104, 178, 200, 249)})
def crisp(im): return np.clip(im.astype(np.float32) * 1.55 - cv2.GaussianBlur(im, (0, 0), 1.1).astype(np.float32) * .55, 0, 255).astype(np.uint8)
def between(a, b):
    ga, gb = (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (a, b)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f, r = d.calc(ga, gb, None), d.calc(gb, ga, None); h, w = ga.shape; Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    A, B = (cv2.remap(i, X - q[..., 0] / 2, Y - q[..., 1] / 2, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) for i, q in ((a, f), (b, r)))
    # where the two guesses disagree, the plain mix is the safer one
    e = cv2.GaussianBlur(np.abs(A - B).mean(2), (0, 0), 4)[..., None]; k = np.clip((e - 14) / 20, 0, 1); return np.clip((A + B) / 2 * (1 - k) + (a.astype(np.float32) + b) / 2 * k, 0, 255).astype(np.uint8)
def one(k):
    a = cv2.imread(files[use[k]]); cv2.imwrite(f'{out}/{k * 10:04d}.png', crisp(a), [1, 1])
    if k in mids: cv2.imwrite(f'{out}/{k * 10 + 5:04d}.png', crisp(between(a, cv2.imread(files[use[k + 1]]))), [1, 1])
with ThreadPoolExecutor(5) as ex: list(ex.map(one, range(len(use))))
