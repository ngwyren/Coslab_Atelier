"""Takes the liptint's shadow off the side of the box in the pictures of both (<id>-set.webp).

In those pictures the liptint shades the box's left side: a dark band that came and went as the Archive
card changed between Set and Box. That side is taken from the picture of the box alone instead, moved to
its place beside the liptint. The camera is the one render.js and hq-render.js (aimShot) use.

    python tools/render/even-set.py <folder> <id>=<model> ...      e.g. assets/archive fig=cl-sc05

Needs <id>-set and <id>-box of the same size in <folder> (also <id>-set-4k and <id>-box-4k). Run it once on
each newly rendered picture: it writes over <id>-set. Pillow and numpy.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
TUBE_H, FOV, YAW, PITCH, FILL, LIFT = 5.4, 26, -0.28, 0.09, 0.68, 0.08  # hq-render.js, render.js
BOARD, SIDE, TOP, GAP, BACK = 0.4, 2.2, 2.2, 7, 5  # box.js


def containers():
    """Width and height (mm) of every container, from js/data/containers.js."""
    text = (ROOT / 'js/data/containers.js').read_text(encoding='utf-8')
    rows = [json.loads(line.strip().rstrip(',')) for line in text.splitlines() if line.strip().startswith('{"id"')]
    return {r['id']: (r['w'], r['h']) for r in rows}


def left_side(model, sizes, beside, w, h):
    """Corners of the box's left side in the picture, in px: front top, front bottom, back bottom, back top."""
    mw, mh = sizes[model]
    tallest = max(s[1] for s in sizes.values())
    k = TUBE_H / mh * (mh / tallest)
    bw, bh = round(mw + SIDE + 2 * BOARD, 1), round(mh + TOP + 2 * BOARD, 1)
    x, y, z = math.sin(YAW) * math.cos(PITCH), math.sin(PITCH), math.cos(YAW) * math.cos(PITCH)
    tan = math.tan(math.radians(FOV) / 2)
    dist = TUBE_H / FILL / (2 * tan)
    eye = (x * dist, TUBE_H / 2 - LIFT * TUBE_H / FILL + y * dist, z * dist)
    down = round(h / 2 / tan * (y / math.hypot(x, z)))
    bx = bz = 0
    if beside:
        seen = bw * (abs(math.cos(YAW)) + abs(math.sin(YAW)))
        side = (mw + GAP) / 2
        bx, bz = (side * math.cos(YAW) - BACK * math.sin(YAW)) * k, (-side * math.sin(YAW) - BACK * math.cos(YAW)) * k

    def seen_at(px, py, pz):
        rx, ry, rz = px - eye[0], py - eye[1], pz - eye[2]
        depth = -(rx * math.sin(YAW) + rz * math.cos(YAW))
        right = rx * math.cos(YAW) - rz * math.sin(YAW)
        f = h / 2 / tan / depth
        return w / 2 + right * f, h / 2 - ry * f - down

    left, half = bx - bw / 2 * k, bw / 2 * k
    return [seen_at(left, top, bz + depth) for top, depth in ((bh * k, half), (0, half), (0, -half), (bh * k, -half))]


def lens(to, frm):
    """The eight numbers of the projective map that takes the points `to` to `frm` (as Image.transform wants)."""
    rows, out = [], []
    for (x, y), (u, v) in zip(to, frm):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        out += [u, v]
    return np.linalg.solve(np.array(rows), np.array(out))


def even(both, alone, model, sizes):
    w, h = both.size
    there, here = left_side(model, sizes, True, w, h), left_side(model, sizes, False, w, h)
    side = alone.transform((w, h), Image.PERSPECTIVE, lens(there, here), Image.BICUBIC)
    # a hair past the outer edges, so no dark line of the old side is left; not past the front's edge
    (ax, ay), (bx, by), (cx, cy), (dx, dy) = there
    grow, n = w / 960, 4
    shape = [(ax, ay - grow), (bx, by + grow * 0.6), (cx - grow * 1.2, cy + grow * 0.6), (dx - grow * 1.2, dy - grow)]
    mask = Image.new('L', (w * n, h * n))
    ImageDraw.Draw(mask).polygon([(px * n, py * n) for px, py in shape], fill=255)
    return Image.composite(side, both, mask.resize((w, h), Image.BOX))


if __name__ == '__main__':
    folder, sizes = Path(sys.argv[1]), containers()
    for name, model in (a.split('=') for a in sys.argv[2:]):
        for end in ('', '-4k'):
            both, alone = folder / f'{name}-set{end}.webp', folder / f'{name}-box{end}.webp'
            if not (both.exists() and alone.exists()):
                continue
            a, b = Image.open(both), Image.open(alone)
            icc = a.info.get('icc_profile')
            even(a.convert('RGB'), b.convert('RGB'), model, sizes).save(both, quality=95 if end else 93, method=6, icc_profile=icc)
            print(both.name, 'done')
