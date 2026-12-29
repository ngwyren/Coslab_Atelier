"""The shadow at a lipstick's foot fades out softly.

    python soft.py <folder of 4K pictures> <out folder> <id> [<id> ...]

Reads <id>.webp (3072 x 3840), writes <out>/4k/<id>.webp and the small <out>/<id>.webp (960 x 1200). Only the ground
around the foot changes, never the lipstick or its box: the shadow is as it was where they stand, and the further out,
the wider it is spread. From the picture as rendered: a second time softens it again.
The output says how many things it found and what part of the picture they are ("part", 0.05 to 0.22: a larger one was
not told from its ground). "lost" is the steepest edge that was softened; above 5, look at the picture.
Needs numpy and Pillow."""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 960, 1200
SPREADS = (1.5, 3, 6, 12, 24, 44, 70)  # across, in small-picture pixels; half as much down
START, GROWS = 14, 0.5  # how wide the shadow is spread at the foot, and how much wider with each pixel away
EDGES = (2.2, 2.7, 3.3)  # levels a pixel, in the 4K picture; the next one when grain is taken for an edge
ABOVE = 330  # how far over the foot the ground is changed


def blur(a, size):
    """A Gaussian as three box means, the picture's edges held."""
    for _ in range(3):
        for axis in (0, 1):
            r = max(1, int(round((np.sqrt(4 * size[axis] ** 2 + 1) - 1) / 2)))
            pad = [(0, 0)] * a.ndim
            pad[axis] = (r + 1, r)
            c, n = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64), 2 * r + 1
            a = (np.take(c, range(n, c.shape[axis]), axis) - np.take(c, range(c.shape[axis] - n), axis)) / n
    return a


def scaled(a, size, how):
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype('float32')).resize(size, how)) for c in range(a.shape[2])], 2)


def spread(a, across):
    """a blurred, twice as wide across as down; a wide one on a smaller copy."""
    k = max(1, int(across // 8))
    if k == 1:
        return blur(a, (across / 2, across))
    h, w = a.shape[:2]
    less = blur(scaled(a, (w // k, h // k), Image.BOX), (across / 2 / k, across / k))
    return scaled(less, (w, h), Image.BICUBIC)


def edges(pic):
    """How sharp the 4K picture is, per small-picture pixel: a lipstick's edge is a step, a shadow's never is."""
    q = np.asarray(pic.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32)
    s, (h, w) = np.zeros(q.shape[:2], np.float32), q.shape[:2]
    s[1:-1] = np.abs(q[2:] - q[:-2]).max(2) / 2
    np.maximum(s[:, 1:-1], np.abs(q[:, 2:] - q[:, :-2]).max(2) / 2, out=s[:, 1:-1])
    s = np.maximum.reduceat(s, np.ceil(np.arange(H) * h / H).astype(int), axis=0)
    return np.maximum.reduceat(s, np.ceil(np.arange(W) * w / W).astype(int), axis=1)


def hull(points):
    """Andrew's monotone chain."""
    p = sorted(map(tuple, points))
    def half(p):
        h = []
        for q in p:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(q)
        return h[:-1]
    return half(p) + half(p[::-1])


def groups(m, k=4):
    """The parts of m that hang together, seen in blocks of k pixels: the pixels of each, largest first."""
    rough, parts = m.reshape(H // k, k, W // k, k).any((1, 3)), []
    ys, xs = np.nonzero(m)
    name = np.zeros(rough.shape, int)
    for at in zip(*np.nonzero(rough)):
        if name[at]:
            continue
        name[at], todo = len(parts) + 1, [at]
        for y, x in todo:
            for q in ((y + b, x + a) for b in (-1, 0, 1) for a in (-1, 0, 1)):
                if 0 <= q[0] < rough.shape[0] and 0 <= q[1] < rough.shape[1] and rough[q] and not name[q]:
                    name[q] = len(parts) + 1
                    todo.append(q)
        parts.append(len(todo))
    of = name[ys // k, xs // k]
    return [(ys[of == i + 1], xs[of == i + 1]) for i in np.argsort(parts)[::-1][:12]]


def things(pic):
    """The lipstick and its box, each the hull of its own edges."""
    sharp = edges(pic)
    for edge in EDGES:
        m, found = outline(sharp > edge)
        if m.mean() < 0.25:
            break
    return m, found


def outline(sharp):
    m, found = np.zeros((H, W), bool), 0
    for ys, xs in groups(sharp):
        if np.ptp(ys) < 200 or np.ptp(xs) < 40:
            continue  # a speck, or a word
        rows = np.unique(ys)
        ends = np.array([[xs[ys == r].min(), xs[ys == r].max()] for r in rows])
        a, b = np.percentile(ends[:, 0], 8) - 1, np.percentile(ends[:, 1], 92) + 1  # its sides: a sharp shadow is none of it
        shape = Image.new('1', (W, H))
        ImageDraw.Draw(shape).polygon(hull([(int(np.clip(x, a, b)), int(r)) for r, pair in zip(rows, ends) for x in pair]), fill=1, outline=1)
        m |= np.asarray(shape)
        found += 1
    q = np.pad(m, 1)
    return np.any([np.roll(q, (y, x), (0, 1)) for y in (-1, 0, 1) for x in (-1, 0, 1)], 0)[1:-1, 1:-1], found


def away(m):
    """How far each pixel is from the things, a step down counted twice: the ground is seen from low above."""
    at = np.arange(W)
    side = np.minimum(at - np.maximum.accumulate(np.where(m, at, -9999), 1), np.minimum.accumulate(np.where(m, at, 9999)[:, ::-1], 1)[:, ::-1] - at).astype(np.float32) ** 2
    d = side.copy()
    for k in range(1, 160):
        np.minimum(d[k:], side[:-k] + 4 * k * k, out=d[k:])
        np.minimum(d[:-k], side[k:] + 4 * k * k, out=d[:-k])
    return np.sqrt(d)


def soften(p, m):
    ground, far = (~m).astype(float), away(m)
    wide = START * (1 - np.exp(-far / 7)) + GROWS * far
    want = np.clip(np.log2(np.clip(wide, 1e-3, None) / SPREADS[0]) + 1, 0, None)  # 0: as it was
    level = np.interp(want, [0] + [1 + np.log2(s / SPREADS[0]) for s in SPREADS], range(len(SPREADS) + 1))
    out, held = p * np.clip(1 - level, 0, 1)[..., None], np.dstack([p * ground[..., None], ground])
    for i, across in enumerate(SPREADS, 1):
        a = spread(held, across)
        out += a[..., :3] / np.maximum(a[..., 3:], 1e-3) * np.clip(1 - np.abs(level - i), 0, 1)[..., None]
    foot = np.flatnonzero(m.any(1))[-1]
    low = np.clip((np.arange(H) - (foot - ABOVE)) / 200, 0, 1)
    return p + (out - p) * (low * low * (3 - 2 * low))[:, None, None] * ground[..., None]


def save(a, path, quality):
    Image.fromarray(np.clip(a + 0.5, 0, 255).astype('uint8')).save(path, quality=quality, method=6)


def main(src, out, ids):
    os.makedirs(os.path.join(out, '4k'), exist_ok=True)
    for name in ids:
        pic = Image.open(os.path.join(src, name + '.webp')).convert('RGB')
        big = np.asarray(pic, dtype=np.float32)
        small = scaled(big, (W, H), Image.LANCZOS).astype(float)
        (m, found), chance = things(pic), np.random.default_rng(7)
        new = soften(small, m)
        change = scaled(new - small, big.shape[1::-1], Image.BICUBIC)
        grain = lambda where: ((chance.random(where.shape) - chance.random(where.shape)) * 0.5 * where)[..., None]  # no bands
        save(new + grain(~m), os.path.join(out, name + '.webp'), 97)
        save(big + change + grain(np.abs(change).max(2) > 0.02), os.path.join(out, '4k', name + '.webp'), 95)
        steep = lambda a: np.maximum(*(np.abs(np.gradient(blur(a, (0.6, 0.6)), axis=axis)).max(2) for axis in (0, 1)))
        print(name, 'things', found, 'part %.3f' % m.mean(), 'lost %.1f' % (steep(small) - steep(new))[~m].max(), flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
