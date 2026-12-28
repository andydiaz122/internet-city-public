"""Ginkgo leaves for the street trees: python3 assets/foliage/ginkgo.py

ginkgo_leaf.png    r: 0 at the stalk .. 1 at the outer margin (leaves turn from the margin inwards), g: a number per leaf,
                   b: veins and shade between leaves, a: outline ramp
ginkgo_normal.png  rg: normal in the plane of the card, b: how much light gets through (little where leaves overlap)
ginkgo.json        cells: what is in them and which part is not empty; cuts: alpha threshold per mip level
"""
from pathlib import Path
import numpy as np
from PIL import Image
from leafpainter import Cell, assemble, coverage_thresholds, rotation, tight_box, to_bytes, write_json

HERE = Path(__file__).parent
SIZE, COLUMNS = 256, 4
TWIG = (0.0, 0.5, 0.16)
ROSETTE_FOOT = 0.42  # height in the cell of the point where a rosette is attached; shoots start at the bottom edge


def fan(rng, half=None, notch=None):
    """One leaf blade of radius 1: outline, surface and colour functions."""
    half = half or rng.uniform(0.9, 1.22)
    notch = rng.uniform(0.05, 0.42) if notch is None else notch
    width, off = rng.uniform(0.05, 0.1), rng.uniform(-0.08, 0.08)
    p = rng.uniform(0, 6.28, 6)
    cup, droop, wave = rng.uniform(-0.28, 0.28), rng.uniform(-0.25, 0.1), rng.uniform(0.02, 0.06)
    number = rng.uniform(0, 1)

    def margin(t):
        q = np.clip(np.abs(t) / half, 0, 1)
        ripple = 0.028 * np.sin(8 * t + p[0]) + 0.018 * np.sin(17 * t + p[1]) + 0.01 * np.sin(31 * t + p[2])
        return 1 + ripple - notch * np.exp(-((t - off) / width) ** 2) - 0.2 * q ** 5

    def polar(u, v):
        return np.arctan2(u, v), np.hypot(u, v)

    def outline(u, v):
        t, r = polar(u, v)
        side = half * (0.72 + 0.28 * np.clip(r * 1.6, 0, 1) ** 0.8)  # the sides hollow out toward the stalk
        return (r < margin(t)) & (np.abs(t) < side)

    def surface(u, v):
        t, r = polar(u, v)
        return cup * u * u + droop * v * v + wave * r * r * np.sin(6 * t + p[3])

    def colour(u, v, behind):
        t, r = polar(u, v)
        edge = np.clip(r / margin(t), 0, 1)
        veins = 0
        for step, k in enumerate((26, 52, 104)):  # every vein forks on its way out
            veins = veins + np.cos(t * k / half * 1.5 + p[4]) * np.clip(1 - np.abs(r - (0.25 + 0.33 * step)) * 3.2, 0, 1)
        blotch = 0.05 * np.sin(5 * u + p[5]) * np.sin(6 * v + p[2])
        shade = 0.86 + 0.07 * veins + blotch - 0.1 * np.exp(-r * 7) + 0.05 * behind
        return np.stack([edge, np.full_like(edge, number), shade], -1)

    return outline, surface, colour


def leaf(cell, rng, foot, direction, stalk, size, pitch=None, roll=None, lift=0.0, **shape):
    """A leaf on a thin curved stalk that starts at `foot`. direction 0 = up, + = right."""
    d, side = np.array([np.sin(direction), np.cos(direction)]), rng.uniform(-0.18, 0.18)
    s = np.linspace(0, 1, 7)[:, None]
    bend = np.array([d[1], -d[0]])[None] * (s ** 2) * side * stalk
    sag = np.array([[0, -1]]) * s ** 2 * stalk * 0.12
    path = np.hstack([np.asarray(foot)[None, :2] + d[None] * s * stalk + bend + sag, foot[2] + lift * s])
    cell.stem(path, (0.0085, 0.006), (0.04, 0.5, 0.92))
    pitch = rng.uniform(-0.95, 0.95) if pitch is None else pitch
    roll = rng.uniform(-0.9, 0.9) if roll is None else roll
    end = path[-1] - path[-2]
    cell.blade(path[-1], size, rotation(np.arctan2(end[0], end[1]) + rng.uniform(-0.25, 0.25), pitch, roll), *fan(rng, **shape))


def rosette(seed, count):
    """What grows from one spur: a handful of leaves around a knobbly stub."""
    rng = np.random.default_rng(seed)
    c = Cell(SIZE)
    y = ROSETTE_FOOT
    c.stem([[0, y - 0.05, 0], [0.004, y, 0]], (0.02, 0.026), TWIG)
    spread = np.linspace(-2.2, 2.2, count) + rng.uniform(-0.22, 0.22, count)
    for i in rng.permutation(count):
        leaf(c, rng, (0, y, 0), spread[i], rng.uniform(0.11, 0.21), rng.uniform(0.21, 0.25), lift=rng.uniform(-0.12, 0.14))
    for side in (-1, 1):
        leaf(c, rng, (0, y, 0.03), side * rng.uniform(0.1, 0.9), rng.uniform(0.12, 0.28), rng.uniform(0.21, 0.26), lift=0.16)
    # The youngest leaves have short stalks and fill the middle: without them a bunch looks like a ring from afar.
    for a in rng.uniform(0, 0.7) + np.array([-1.9, 0.1, 1.7]):
        leaf(c, rng, (0, y, 0.06), a, rng.uniform(0.015, 0.05), rng.uniform(0.15, 0.2), pitch=rng.uniform(0.4, 0.95), lift=0.24)
    return c


def shoot(seed, count, size=(0.19, 0.235), stalk=(0.08, 0.19)):
    """The end of a long shoot, leaves left and right along a thin twig."""
    rng = np.random.default_rng(seed)
    c = Cell(SIZE)
    s = np.linspace(0, 1, 12)
    lean = rng.uniform(-0.08, 0.08)
    twig = np.stack([lean * s ** 2 + 0.012 * np.sin(s * 9 + seed), s * 0.7, 0.03 * np.sin(s * 5)], -1)
    c.stem(twig, (0.012, 0.005), TWIG)
    for i in range(count):
        t = 0.14 + 0.86 * (i + rng.uniform(0.1, 0.9)) / count
        foot = np.array([np.interp(t, s, twig[:, k]) for k in range(3)])
        side = 1 if i % 2 else -1
        a = side * rng.uniform(0.5, 1.5) * (1 - 0.3 * t)
        leaf(c, rng, foot, a, rng.uniform(*stalk), rng.uniform(*size) * (1 - 0.1 * t), lift=rng.uniform(-0.12, 0.16))
    leaf(c, rng, twig[-1], rng.uniform(-0.3, 0.3), 0.05, size[1], lift=0.05)
    return c


def single(seed, notch):
    """One leaf seen from above, for the ground and the air."""
    rng = np.random.default_rng(seed)
    c = Cell(SIZE)
    s = np.linspace(0, 1, 7)
    path = np.stack([0.03 * np.sin(s * 3) * (1 if seed % 2 else -1), 0.05 + 0.38 * s, 0 * s], -1)
    c.stem(path, (0.012, 0.0085), (0.04, 0.5, 0.92))
    c.blade(path[-1], 0.47, rotation(rng.uniform(-0.06, 0.06), rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2)), *fan(rng, half=rng.uniform(1.0, 1.15), notch=notch))
    return c


def main():
    kinds, cells = [], []
    for i, n in enumerate((6, 5, 7, 6)):
        kinds.append('rosette'); cells.append(rosette(11 + i, n).finish())
    for i, n in enumerate((9, 10, 8, 11)):
        kinds.append('shoot'); cells.append(shoot(41 + i, n).finish())
    for i, n in enumerate((18, 20, 19, 22)):
        kinds.append('spray'); cells.append(shoot(71 + i, n, size=(0.14, 0.18), stalk=(0.06, 0.25)).finish())
    for i, n in enumerate((0.38, 0.12, 0.3, 0.2)):
        kinds.append('single'); cells.append(single(101 + i, n).finish())

    # Leaves further back in a bunch sit in shade; a little of that is painted in, the rest is real light.
    leaf_sheet = assemble(cells, COLUMNS, lambda c: np.dstack([c['data'][..., 0], c['data'][..., 1], c['data'][..., 2] * (0.62 + 0.38 * c['open']), c['alpha']]))
    normal_sheet = assemble(cells, COLUMNS, lambda c: np.dstack([c['normal'][..., 0] * 0.5 + 0.5, c['normal'][..., 1] * 0.5 + 0.5, np.clip(1.35 - 0.38 * c['layers'], 0.1, 1) * (c['data'][..., 0] > 0.02)]))
    Image.fromarray(to_bytes(leaf_sheet), 'RGBA').save(HERE / 'ginkgo_leaf.png', optimize=True)
    Image.fromarray(to_bytes(normal_sheet), 'RGB').save(HERE / 'ginkgo_normal.png', optimize=True)
    write_json(HERE / 'ginkgo.json', {
        'columns': COLUMNS, 'rows': -(-len(cells) // COLUMNS), 'size': SIZE,
        'cuts': coverage_thresholds(leaf_sheet[..., 3], 9),
        'cells': [{'kind': k, 'foot': [0.5, ROSETTE_FOOT if k == 'rosette' else 0.0], 'box': tight_box(c['alpha'])} for k, c in zip(kinds, cells)],
    })
    print('cover', [round(float((c['alpha'] > 0.5).mean()), 2) for c in cells])


if __name__ == '__main__':
    main()
