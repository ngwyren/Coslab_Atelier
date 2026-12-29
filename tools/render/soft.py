"""The shadow at a lipstick's foot fades out softly.

    python soft.py <folder of 4K pictures> <out folder> <id> [<id> ...]

Reads <id>.webp (3072 x 3840), writes <out>/4k/<id>.webp and the small <out>/<id>.webp (960 x 1200). Only the ground
around the foot changes, never the lipstick or its box. Once per picture: a second time softens it again.
"lost" in the output is the steepest edge that was softened; above 3, look at the picture. Needs numpy and Pillow."""
import os
import sys

import numpy as np
from PIL import Image

W, H = 960, 1200
LEVELS = (((3, 8), 1), ((6, 18), 1), ((11, 34), 0.8))  # (down, across) in small-picture pixels, and how much of it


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


def grow(m, n):
    for _ in range(n):
        q = m.copy()
        q[1:] |= m[:-1]
        q[:-1] |= m[1:]
        q[:, 1:] |= m[:, :-1]
        q[:, :-1] |= m[:, 1:]
        m = q
    return m


def reach(free):
    """What can be walked to from the picture's edges over free ground."""
    got = np.zeros_like(free)
    got[[0, -1]], got[:, [0, -1]] = free[[0, -1]], free[:, [0, -1]]
    before = -1
    while got.sum() != before:
        before = got.sum()
        for way in (lambda a: a, lambda a: a[:, ::-1], lambda a: a.T, lambda a: a.T[:, ::-1]):
            g, o = way(got), way(free)
            at = np.arange(g.shape[1])
            g |= o & (np.maximum.accumulate(np.where(g, at, -1), 1) > np.maximum.accumulate(np.where(o, -1, at), 1))
    return got


def slope(p):
    q = blur(p, (0.6, 0.6))
    return np.maximum(*(np.abs(np.gradient(q, axis=axis)).max(2) for axis in (0, 1)))


def fill(m):
    """From the first to the last of each row, then of each column."""
    for _ in range(2):
        for axis in (1, 0):
            m = np.maximum.accumulate(m, axis) & np.flip(np.maximum.accumulate(np.flip(m, axis), axis), axis)
    return m


def thing(p):
    """The lipstick and its box: what a walk over smooth ground cannot enter, filled in (a pale edge, or glass, lets it in)."""
    m = fill(~reach(~grow(slope(p) > 1.8, 2)))
    return grow(fill(grow(~grow(~m, 5), 5)), 2)  # specks gone


def soften(p, m):
    ground, out = (~m).astype(float), p.copy()
    for size, amount in LEVELS:
        share = blur(ground, size)
        soft = blur(out * ground[..., None], size) / np.maximum(share, 1e-4)[..., None]
        far = np.clip((share - 0.5) / 0.4, 0, 1)  # close to the lipstick the shadow stays as it was
        out += (soft - out) * (far * far * (3 - 2 * far) * amount * ground)[..., None]
    foot = np.flatnonzero(m.any(1))[-1]
    low = np.clip((np.arange(H) - (foot - 270)) / 130, 0, 1)
    return p + (out - p) * (low * low * (3 - 2 * low))[:, None, None]


def scaled(a, size, how):
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype('float32')).resize(size, how)) for c in range(3)], 2)


def save(a, path, quality):
    Image.fromarray(np.clip(a + 0.5, 0, 255).astype('uint8')).save(path, quality=quality, method=6)


def main(src, out, ids):
    os.makedirs(os.path.join(out, '4k'), exist_ok=True)
    for name in ids:
        big = np.asarray(Image.open(os.path.join(src, name + '.webp')).convert('RGB'), dtype=np.float32)
        small = scaled(big, (W, H), Image.LANCZOS).astype(float)
        m, chance = thing(small), np.random.default_rng(7)
        new = soften(small, m)
        change = scaled(new - small, big.shape[1::-1], Image.BICUBIC)
        grain = lambda where: ((chance.random(where.shape) - chance.random(where.shape)) * 0.5 * where)[..., None]  # no bands
        save(new + grain(~m), os.path.join(out, name + '.webp'), 97)
        save(big + change + grain(np.abs(change).max(2) > 0.02), os.path.join(out, '4k', name + '.webp'), 95)
        print(name, 'lost %.1f' % (slope(small) - slope(new))[~m].max(), flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
