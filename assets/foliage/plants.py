"""Small plants for window boxes, pots, planters, hedges, tree pits and walls: python3 assets/foliage/plants.py

plants_colour.png  rgb: colour (sRGB), a: outline ramp
plants_normal.png  rg: normal in the plane of the card, b: how much light gets through, a: 1 where the tint goes (petals, red ivy)
plants.json        cells: name, attachment point and the part that is not empty; cuts: alpha threshold per mip level
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline
from leafpainter import Cell, assemble, coverage_thresholds, rotation, tight_box, to_bytes, write_json

HERE = Path(__file__).parent
SIZE, COLUMNS = 512, 4
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def cell():
    return Cell(SIZE, oversample=3, channels=4)


def paint(colour, mask=0.0):
    """colour (..., 3) and the tint mask, as the four channels of a cell"""
    return np.concatenate([np.clip(colour, 0, 1), np.full((*np.shape(colour)[:-1], 1), mask)], -1)


def lance(rng, colour, width=0.3, base=0.75, tip=0.9, teeth=0, fold=0.35, curl=0.25, veins=7, vein=None, contrast=0.14, mask=0.0, rim=None):
    """A simple blade from (0,0) to (0,1). `base` and `tip` below 1 are round, above 1 drawn out."""
    colour = np.asarray(colour, float) * rng.uniform(0.86, 1.12)
    vein = colour * 1.35 + 0.05 if vein is None else np.asarray(vein, float)
    norm = (base / (base + tip)) ** base * (tip / (base + tip)) ** tip
    p, sway, twist = rng.uniform(0, 6.28, 4), rng.uniform(-0.12, 0.12), rng.uniform(-0.25, 0.25)

    def half(v):
        q = np.clip(v, 0, 1)
        w = width * q ** base * (1 - q) ** tip / norm
        return w * (1 + (0.09 * (np.mod(q * teeth, 1) - 0.5) if teeth else 0.02 * np.sin(q * 17 + p[0])))

    middle = lambda v: sway * np.clip(v, 0, 1) ** 2

    def outline(u, v):
        return (v > 0) & (v < 1) & (np.abs(u - middle(v)) < half(v))

    def surface(u, v):
        u = u - middle(v)
        return fold * np.sqrt(u * u + 1e-3) - curl * v * v + twist * u * v + 0.012 * np.cos((v - np.abs(u) * 1.1) * veins * 6.283)

    def paint_leaf(u, v, behind):
        a, h = np.abs(u - middle(v)), np.maximum(half(v), 1e-3)
        along = np.cos((v - a * 1.1) * veins * 6.283)
        c = colour * (1 + contrast * 0.5 * along + 0.12 * (v - 0.5) + 0.05 * np.sin(9 * u + p[1]) * np.sin(7 * v + p[2]))[..., None]
        line = np.clip(1.3 - a / (0.018 + 0.012 * (1 - v)), 0, 1) + 0.35 * np.clip(along - 0.75, 0, 1) * 4 * (a < h * 0.85)
        c = c + (vein - c) * np.clip(line, 0, 1)[..., None] * 0.7
        if rim is not None:
            c = c + (np.asarray(rim) - c) * np.clip((a / h - 0.72) * 5, 0, 1)[..., None]
        c = np.where(behind[..., None], c * 0.85 + 0.09, c)
        return paint(c, mask)

    return outline, surface, paint_leaf


def lobed(rng, colour, lobes, depth=0.5, sharp=1.6, vein=None, teeth=0.0, cup=0.2, mask=0.0):
    """Ivy and its relatives. lobes: [(angle, length)], the stalk joins at (0,0) and 0 is the tip."""
    colour = np.asarray(colour, float) * rng.uniform(0.84, 1.14)
    vein = colour + 0.22 if vein is None else np.asarray(vein, float)
    p, droop = rng.uniform(0, 6.28, 4), rng.uniform(0.0, 0.3)
    angles, lengths = np.array([a for a, _ in lobes]), np.array([l for _, l in lobes]) * rng.uniform(0.92, 1.08, len(lobes))
    gap = np.min(np.diff(np.sort(angles)))

    def margin(t):
        m = np.zeros_like(t)
        for a, l in zip(angles, lengths):
            m = np.maximum(m, l * (depth + (1 - depth) * np.clip(1 - np.abs(t - a) / (gap * 0.75), 0, 1) ** sharp))
        return m * (1 + teeth * np.sin(t * 34 + p[0]) + 0.02 * np.sin(t * 13 + p[1])) * np.clip((3.05 - np.abs(t)) * 2.2, 0.12, 1)

    def outline(u, v):
        return np.hypot(u, v) < margin(np.arctan2(u, v))

    def surface(u, v):
        t, r = np.arctan2(u, v), np.hypot(u, v)
        fold = sum(np.exp(-((t - a) / 0.16) ** 2) for a in angles)
        return -cup * r * r - droop * v * np.abs(v) - 0.05 * r * fold + 0.02 * r * np.sin(9 * t + p[2])

    def paint_leaf(u, v, behind):
        t, r = np.arctan2(u, v), np.hypot(u, v)
        c = colour * (1 + 0.1 * np.sin(6 * u + p[1]) * np.sin(5 * v + p[3]) + 0.16 * np.clip(r - 0.4, 0, 1))[..., None]
        line = np.zeros_like(r)
        for a, l in zip(angles, lengths):
            off = np.abs(np.sin(t - a)) * r
            line = np.maximum(line, np.clip(1.25 - off / (0.028 * np.clip(1.15 - r / l, 0.1, 1)), 0, 1) * (np.cos(t - a) > 0) * (r < l * 0.95))
            side = np.abs(np.mod((r * np.cos(t - a) - off * 1.3) * 6, 1) - 0.5) * 2
            line = np.maximum(line, 0.4 * np.clip((side - 0.86) * 9, 0, 1) * (off < 0.3 * l) * (np.cos(t - a) > 0))
        c = c + (vein - c) * (line * 0.75)[..., None]
        return paint(np.where(behind[..., None], c * 0.85 + 0.08, c), mask)

    return outline, surface, paint_leaf


IVY = [(0, 1.0), (-1.05, 0.78), (1.05, 0.78), (-2.05, 0.52), (2.05, 0.52)]
BOSTON = [(0, 1.0), (-0.85, 0.86), (0.85, 0.86)]


def path(points, n=16):
    """A smooth line through a few 3D points"""
    p = np.asarray(points, float)
    s, k = np.linspace(0, len(p) - 1, n), np.arange(len(p))
    return CubicSpline(k, p)(s) if len(p) > 2 else np.stack([np.interp(s, k, p[:, i]) for i in range(3)], -1)


def on(line, t):
    s = np.linspace(0, 1, len(line))
    at = np.array([np.interp(t, s, line[:, k]) for k in range(3)])
    d = np.array([np.interp(min(1, t + 0.03), s, line[:, k]) - np.interp(max(0, t - 0.03), s, line[:, k]) for k in range(3)])
    return at, np.arctan2(d[0], d[1])


def sprig(c, rng, line, make, size, pairs, wood='#5a4a35', radius=(0.008, 0.003), spread=1.0, stalk=0.02, start=0.12, taper=0.35):
    """Leaves in pairs along a stem, getting smaller toward the tip, and one at the end"""
    c.stem(line, radius, (*rgb(wood), 0))
    for i in range(pairs):
        t = start + (1 - start) * (i + rng.uniform(0.2, 0.8)) / pairs
        at, heading = on(line, t)
        for side in (-1, 1):
            a = heading + side * spread * rng.uniform(0.7, 1.2) * (1 - 0.35 * t)
            foot = at + np.array([np.sin(a) * stalk, np.cos(a) * stalk, rng.uniform(-0.02, 0.05)])
            c.stem([at, foot], radius[1], (*rgb(wood), 0))
            c.blade(foot, size * rng.uniform(0.8, 1.15) * (1 - taper * t), rotation(a, rng.uniform(-0.7, 0.9), rng.uniform(-0.8, 0.8)), *make(rng))
    at, heading = on(line, 1)
    c.blade(at, size * (1 - taper), rotation(heading, rng.uniform(-0.3, 0.5), rng.uniform(-0.5, 0.5)), *make(rng))


def box_sprig(seed):
    """Box: many small, leathery, round leaves"""
    rng, c = np.random.default_rng(seed), cell()
    greens = [rgb('#3f5a26'), rgb('#4c6a2c'), rgb('#5f7f35')]
    make = lambda r: lance(r, greens[r.integers(3)], width=0.27, base=0.55, tip=0.55, fold=0.3, curl=0.12, veins=9, contrast=0.05)
    young = lambda r: lance(r, rgb('#86a04a'), width=0.27, base=0.55, tip=0.55, fold=0.4, curl=0.1, veins=9, contrast=0.05)
    for i in range(11):
        a, reach = np.linspace(-1.15, 1.15, 11)[i] + rng.uniform(-0.1, 0.1), rng.uniform(0.62, 0.86)
        z = rng.uniform(-0.12, 0.14)
        tip = np.array([np.sin(a) * reach * 0.52, np.cos(a) * reach, z])
        line = path([[rng.uniform(-0.03, 0.03), 0, 0], tip * [0.62, 0.5, 0.8], tip])
        sprig(c, rng, line, young if rng.random() < 0.3 else make, 0.105, 9, spread=1.05, radius=(0.007, 0.003))
    return c


def laurel(seed, colour='#36552a', size=0.32, width=0.24, count=7):
    """Broad glossy leaves: cherry laurel, skimmia, rhododendron"""
    rng, c = np.random.default_rng(seed), cell()
    make = lambda r: lance(r, rgb(colour) * r.uniform(0.85, 1.25), width=width, base=0.8, tip=0.85, fold=0.28, curl=0.3, veins=8, contrast=0.1)
    for i in range(count):
        a = np.linspace(-0.95, 0.95, count)[i] + rng.uniform(-0.1, 0.1)
        reach, z = rng.uniform(0.4, 0.68), rng.uniform(-0.1, 0.12)
        tip = np.array([np.sin(a) * reach * 0.6, np.cos(a) * reach, z])
        line = path([[0, 0, 0], tip * [0.55, 0.5, 0.7], tip])
        sprig(c, rng, line, make, size, 3, spread=0.95, radius=(0.01, 0.005), start=0.3, taper=0.2)
    return c


def conifer(seed):
    """Dwarf cypress: flat feathery fans of tiny scales"""
    rng, c = np.random.default_rng(seed), cell()

    def feather(line, r0, depth):
        shade = rgb(['#3d5a3a', '#4b6b42', '#5d7e4e'][rng.integers(3)])
        for i in range(len(line) - 1):
            c.stem(line[i:i + 2], (r0 * (1 - i / len(line)) + 0.0035), (*(shade * rng.uniform(0.9, 1.2)), 0))
        if not depth:
            return
        for i in range(11 if depth == 2 else 7):
            t = 0.12 + 0.86 * (i + rng.uniform(0.2, 0.8)) / (11 if depth == 2 else 7)
            at, heading = on(line, t)
            a, l = heading + (1 if i % 2 else -1) * rng.uniform(0.5, 0.85), (0.3 if depth == 2 else 0.115) * (1.05 - 0.75 * t) * rng.uniform(0.8, 1.2)
            end = at + np.array([np.sin(a) * l, np.cos(a) * l, rng.uniform(-0.05, 0.06)])
            feather(path([at, (at + end) / 2 + [0, 0.012, 0.01], end], 7), r0 * 0.62, depth - 1)

    for a in np.linspace(-0.85, 0.85, 8):
        reach, z = rng.uniform(0.62, 0.9), rng.uniform(-0.12, 0.12)
        tip = np.array([np.sin(a) * reach * 0.55, np.cos(a) * reach, z])
        feather(path([[0, 0, 0], tip * [0.5, 0.52, 0.8], tip], 12), 0.0075, 2)
    return c


def ivy_leaf(colour, vein):
    return lambda r: lobed(r, rgb(colour) * r.uniform(0.8, 1.25), IVY, depth=0.52, vein=rgb(vein), cup=r.uniform(0.05, 0.3))


def ivy_trail(seed):
    """Hangs from its attachment point, so the cell is upside down: y runs down the shoot"""
    rng, c = np.random.default_rng(seed), cell()
    for x, reach in ((-0.2, 0.7), (0.02, 0.93), (0.22, 0.6), (-0.06, 0.42)):
        line = path([[x * 0.35, 0, 0], [x * 0.9 + rng.uniform(-0.05, 0.05), reach * 0.5, 0.05], [x + rng.uniform(-0.08, 0.08), reach, 0]])
        c.stem(line, (0.007, 0.004), (*rgb('#6a5a45'), 0))
        n = int(reach * 13)
        for i in range(n):
            at, heading = on(line, (i + rng.uniform(0.2, 0.8)) / n)
            a = heading + (1 if i % 2 else -1) * rng.uniform(0.7, 1.3)
            foot = at + np.array([np.sin(a) * 0.055, np.cos(a) * 0.055, rng.uniform(0.01, 0.09)])
            c.stem([at, foot], 0.0035, (*rgb('#7d8a55'), 0))
            c.blade(foot, rng.uniform(0.095, 0.135), rotation(a * 0.45 + rng.uniform(-0.4, 0.4), rng.uniform(-0.3, 0.6), rng.uniform(-0.5, 0.5)), *ivy_leaf('#33502c', '#9fb487')(rng), reach=1.15)
    return c


def ground_ivy(seed):
    """A patch of ivy seen from above"""
    rng, c = np.random.default_rng(seed), cell()
    for _ in range(46):
        a, q = rng.uniform(0, 6.28), np.sqrt(rng.uniform(0, 1)) * 0.36
        at = np.array([np.sin(a) * q, 0.5 + np.cos(a) * q, rng.uniform(-0.12, 0.12)])
        c.stem([at - [np.sin(a) * 0.06, np.cos(a) * 0.06, 0.04], at], 0.004, (*rgb('#6f7d4a'), 0))
        c.blade(at, rng.uniform(0.09, 0.14), rotation(a + rng.uniform(-0.8, 0.8), rng.uniform(-0.45, 0.45), rng.uniform(-0.45, 0.45)), *ivy_leaf(['#33502c', '#3e6033', '#2b4427'][rng.integers(3)], '#9fb487')(rng), reach=1.15)
    return c


def boston(seed, count):
    """Boston ivy on a wall: big shiny leaves, all hanging the same way, one over the other like tiles. Takes the tint."""
    rng, c = np.random.default_rng(seed), cell()
    hues = [np.array([1, 1, 1]), np.array([1.0, 0.72, 0.62]), np.array([1.0, 1.18, 0.8]), np.array([0.78, 0.6, 0.62])]
    for i in range(count):
        a, q = rng.uniform(0, 6.28), np.sqrt((i + 0.5) / count) * 0.37
        at = np.array([np.sin(a) * q, 0.55 + np.cos(a) * q * 0.95, 0.1 * (0.5 - (0.55 + np.cos(a) * q)) + rng.uniform(-0.04, 0.06)])
        shade = np.array([0.74, 0.7, 0.66]) * hues[rng.choice(4, p=[0.45, 0.25, 0.15, 0.15])]
        c.stem([at + [rng.uniform(-0.05, 0.05), 0.09, -0.03], at], 0.0045, (*rgb('#a9836a'), 1))
        c.blade(at, rng.uniform(0.13, 0.19), rotation(np.pi + rng.uniform(-0.55, 0.55), rng.uniform(-0.45, 0.25), rng.uniform(-0.4, 0.4)), *lobed(rng, shade, BOSTON, depth=0.6, sharp=1.2, teeth=0.05, vein=shade * 0.72, cup=rng.uniform(0.05, 0.25), mask=1.0), reach=1.15)
    return c


def petal(width=0.2, tip=0.45, colour=(0.95, 0.94, 0.92), curl=0.3, fold=0.2, mask=1.0):
    return lambda r: lance(r, np.asarray(colour) * r.uniform(0.92, 1.04), width=width, base=0.5, tip=tip, fold=fold, curl=curl, veins=0, contrast=0.0, vein=np.asarray(colour) * 0.88, mask=mask)


def pompom(c, rng, at, size, tilt=(0, 0)):
    """A chrysanthemum: rings of strap petals, short and upright in the middle, long and flat outside"""
    at = np.asarray(at, float)
    c.stem([at + [0, 0, size * 0.1], at + [0, 0.001, size * 0.12]], size * 0.13, (0.8, 0.76, 0.66, 1))
    for ring, (n, length, lift) in enumerate(((17, 1.0, 0.12), (15, 0.86, 0.42), (13, 0.7, 0.72), (10, 0.52, 0.95), (8, 0.36, 1.1))):
        for i in range(n):
            a = 6.283 * (i + 0.5 * (ring % 2) + rng.uniform(-0.15, 0.15)) / n
            tone = 1.0 - 0.035 * ring
            foot = at + np.array([np.sin(a), np.cos(a), 0]) * size * 0.06 + [0, 0, size * 0.09 * ring]
            c.blade(foot + [tilt[0] * ring * size * 0.05, tilt[1] * ring * size * 0.05, 0], size * length * 0.52, rotation(a, lift * rng.uniform(0.8, 1.15), rng.uniform(-0.3, 0.3)), *petal(0.17, 0.4, np.array([0.95, 0.93, 0.9]) * tone, curl=-0.35)(rng))


def mums(seed, heads, size, dome):
    """Chrysanthemums, the plant of the season: a cushion of heads over dark lobed leaves"""
    rng, c = np.random.default_rng(seed), cell()
    leaf = lambda r: lobed(r, rgb('#46602f'), [(0, 1.0), (-0.8, 0.72), (0.8, 0.72), (-1.6, 0.5), (1.6, 0.5)], depth=0.6, sharp=1.0, teeth=0.05, vein=rgb('#7c9055'))
    for _ in range(26):
        x, y = rng.uniform(-0.36, 0.36), rng.uniform(0.06, 0.62 if dome else 0.85)
        c.blade((x, y, rng.uniform(-0.22, -0.02)), rng.uniform(0.09, 0.14), rotation(np.arctan2(x, 0.4) + rng.uniform(-0.7, 0.7), rng.uniform(-0.3, 0.6), rng.uniform(-0.5, 0.5)), *leaf(rng), reach=1.15)
    placed = []
    for _ in range(900):
        if len(placed) == heads:
            break
        x, y = rng.uniform(-0.36, 0.36), rng.uniform(0.3 if dome else 0.14, 0.86)
        if dome and (x / 0.4) ** 2 + ((y - 0.32) / 0.56) ** 2 > 1 or any(np.hypot(x - px, y - py) < size * 0.74 for px, py in placed):
            continue
        placed.append((x, y))
    for x, y in placed:
        s = size * rng.uniform(0.72, 1.08)
        c.stem([[x * 0.6, y - 0.2, -0.1], [x, y, 0]], 0.005, (*rgb('#5d7038'), 0))
        pompom(c, rng, (x, y, rng.uniform(0, 0.12)), s, (x, y - 0.5))
    return c


def asters(seed, heads=22, size=0.15):
    """Michaelmas daisies: thin rays round a yellow eye"""
    rng, c = np.random.default_rng(seed), cell()
    leaf = lambda r: lance(r, rgb('#4d6a37'), width=0.12, base=0.7, tip=1.0, fold=0.3, curl=0.3, veins=5, contrast=0.06)
    placed = []
    for _ in range(1500):
        if len(placed) == heads:
            break
        x, y = rng.uniform(-0.4, 0.4), rng.uniform(0.34, 0.9)
        if (x / 0.44) ** 2 + ((y - 0.4) / 0.52) ** 2 < 1 and all(np.hypot(x - px, y - py) > size * 0.66 for px, py in placed):
            placed.append((x, y))
    for x, y in placed:
        line = path([[x * 0.15, 0, -0.05], [x * 0.6, y * 0.55, -0.06], [x, y, 0]])
        c.stem(line, (0.006, 0.0035), (*rgb('#5c6b3c'), 0))
        for t in rng.uniform(0.15, 0.9, 5):
            at, heading = on(line, t)
            c.blade(at, rng.uniform(0.1, 0.15), rotation(heading + rng.choice([-1, 1]) * rng.uniform(0.5, 1.1), rng.uniform(-0.3, 0.6), rng.uniform(-0.6, 0.6)), *leaf(rng))
    for x, y in placed:
        s, z, tip, turn = size * rng.uniform(0.75, 1.1), rng.uniform(0.02, 0.16), rng.uniform(-0.5, 0.5, 2), rng.uniform(0, 1)
        n = rng.integers(15, 21)
        for i in range(n):
            a = 6.283 * (i + turn) / n
            c.blade((x, y, z), s * 0.52 * (1 - 0.35 * abs(tip @ [np.sin(a), np.cos(a)])), rotation(a, 0.15 + tip @ [np.sin(a), np.cos(a)], rng.uniform(-0.3, 0.3)), *petal(0.12, 0.5, curl=0.1)(rng))
        for _ in range(26):
            q, a = np.sqrt(rng.uniform(0, 1)) * s * 0.12, rng.uniform(0, 6.28)
            p = np.array([x + np.sin(a) * q, y + np.cos(a) * q, z + 0.02])
            c.stem([p, p + [0, 0.001, 0.004]], s * 0.028, (*(rgb('#e2a820') * rng.uniform(0.75, 1.1)), 0))
    return c


def heather(seed):
    """Spikes of tiny bells, takes the tint"""
    rng, c = np.random.default_rng(seed), cell()
    for a in np.linspace(-0.75, 0.75, 17) + rng.uniform(-0.05, 0.05, 17):
        reach, z = rng.uniform(0.6, 0.95), rng.uniform(-0.14, 0.14)
        line = path([[a * 0.05, 0, 0], [np.sin(a) * reach * 0.24, reach * 0.5, z * 0.6], [np.sin(a) * reach * 0.6, np.cos(a * 0.6) * reach, z]], 20)
        c.stem(line, (0.005, 0.003), (*rgb('#5b5136'), 0))
        for t in np.arange(0.1, 1, 0.011):
            at, heading = on(line, t)
            side = rng.choice([-1, 1]) * rng.uniform(0.3, 1.2)
            if t > 0.42 and rng.random() < 0.85:
                end = at + np.array([np.sin(heading + side), np.cos(heading + side) * 0.6, rng.uniform(0, 0.6)]) * 0.017
                c.stem([at, end], (0.0065 * (1.2 - 0.6 * t), 0.0045), (*(np.array([0.92, 0.9, 0.92]) * rng.uniform(0.65, 1.05)), 1))
            else:
                end = at + np.array([np.sin(heading + side), np.cos(heading + side), 0.2]) * 0.026
                c.stem([at, end], (0.0035, 0.0015), (*(rgb('#5a7040') * rng.uniform(0.8, 1.2)), 0))
    return c


def grass(seed, colours=('#8f8a4a', '#a89a58', '#6f7d3e', '#c2ab6b')):
    """An arching tuft of sedge, already going straw-coloured"""
    rng, c = np.random.default_rng(seed), cell()
    for _ in range(105):
        a, reach, z = rng.normal(0, 0.5), rng.uniform(0.5, 1.0), rng.uniform(-0.2, 0.2)
        a = np.clip(a, -1.15, 1.15)
        fall = rng.uniform(0, 0.45) * abs(a)
        line = path([[a * 0.045, 0, z * 0.1], [np.sin(a) * reach * 0.22, reach * 0.55, z * 0.6], [np.sin(a) * reach * 0.5, reach * (0.92 - fall), z]], 14)
        shade = rgb(colours[rng.integers(len(colours))]) * rng.uniform(0.75, 1.15)
        c.stem(line, (0.006, 0.0018), (*shade, 0))
    return c


def fern(seed):
    """Three fronds"""
    rng, c = np.random.default_rng(seed), cell()
    make = lambda r: lance(r, rgb('#567a36') * r.uniform(0.85, 1.15), width=0.1, base=0.35, tip=0.8, teeth=11, fold=0.25, curl=0.3, veins=11, contrast=0.1)
    for a, reach, z in ((-0.62, 0.78, -0.06), (0.58, 0.8, -0.03), (0.03, 0.97, 0.06), (-0.98, 0.52, 0.09), (1.0, 0.5, 0.1)):
        line = path([[a * 0.03, 0, 0], [np.sin(a) * reach * 0.36, reach * 0.55, z + 0.04], [np.sin(a) * reach * 0.62, np.cos(a) * reach * 0.98, z]], 22)
        c.stem(line, (0.007, 0.003), (*rgb('#7a6a3a'), 0))
        for i in range(30):
            t = 0.12 + 0.87 * i / 30
            at, heading = on(line, t)
            size = 0.24 * reach * np.sin(np.pi * (0.16 + 0.82 * t)) ** 0.8
            for side in (-1, 1):
                c.blade(at, size * rng.uniform(0.92, 1.06), rotation(heading + side * 1.12, rng.uniform(-0.25, 0.35), side * 0.25), *make(rng))
    return c


def cover(seed):
    """Pachysandra and periwinkle: whorls of leaves, seen from above and a little from the side"""
    rng, c = np.random.default_rng(seed), cell()
    for x, y, s, z in ((-0.2, 0.3, 0.22, 0.0), (0.2, 0.28, 0.22, 0.02), (0.0, 0.52, 0.25, 0.1), (-0.24, 0.66, 0.2, 0.03), (0.23, 0.63, 0.21, 0.05), (0.02, 0.8, 0.17, 0.0), (0.0, 0.2, 0.18, 0.06)):
        shade = rgb(['#3f6230', '#4c7137', '#365628'][rng.integers(3)])
        for ring, (n, k, lift) in enumerate(((8, 1.0, 0.1), (6, 0.66, 0.6), (4, 0.36, 0.95))):
            for i in range(n):
                a = 6.283 * (i + 0.5 * ring + rng.uniform(-0.15, 0.15)) / n
                c.blade((x, y, z + 0.03 * ring), s * k * rng.uniform(0.85, 1.1), rotation(a, lift + rng.uniform(-0.15, 0.15), rng.uniform(-0.3, 0.3)), *lance(rng, shade * (1 + 0.18 * ring), width=0.2, base=1.1, tip=0.6, teeth=0, fold=0.35, curl=0.28, veins=6, contrast=0.08))
    return c


def kale(seed):
    """Ornamental cabbage: ruffled grey-green outside, the tint in its heart"""
    rng, c = np.random.default_rng(seed), cell()
    for ring, (n, k, lift, tone, mask) in enumerate(((11, 0.43, 0.05, '#6f8a68', 0), (10, 0.37, 0.3, '#86a07c', 0), (9, 0.3, 0.55, '#d8d2d4', 1), (8, 0.22, 0.85, '#efe6ea', 1), (6, 0.14, 1.1, '#ffffff', 1))):
        for i in range(n):
            a = 6.283 * (i + 0.5 * (ring % 2) + rng.uniform(-0.12, 0.12)) / n
            out, surf, col = lance(rng, rgb(tone), width=0.46, base=0.6, tip=0.32, teeth=0, fold=0.1, curl=-0.35, veins=5, vein=rgb('#e9ecd8') if not mask else rgb('#fbf4f6'), contrast=0.1, mask=mask)
            p = rng.uniform(0, 6.28)
            ruffled = lambda u, v, out=out, p=p: out(u * (1 + 0.1 * np.sin(v * 26 + p)), v * (1 + 0.05 * np.sin(u * 24 + p)))
            waves = lambda u, v, surf=surf, p=p: surf(u, v) + 0.07 * np.clip(v, 0, 1) * np.sin(u * 17 + p) + 0.05 * np.abs(u) * np.sin(v * 21 + p)
            c.blade((0, 0.5, 0.045 * ring), k * 1.02, rotation(a, lift, rng.uniform(-0.15, 0.15)), ruffled, waves, col)
    return c


CELLS = [
    ('box', lambda: box_sprig(5)), ('laurel', lambda: laurel(8)), ('conifer', lambda: conifer(9)), ('burgundy', lambda: laurel(12, '#5a2a33', 0.26, 0.3, 9)),
    ('ivytrail', lambda: ivy_trail(21)), ('ivy', lambda: ground_ivy(22)), ('boston', lambda: boston(23, 30)), ('bostonthin', lambda: boston(24, 13)),
    ('mums', lambda: mums(31, 13, 0.23, True)), ('mumstop', lambda: mums(32, 17, 0.23, False)), ('asters', lambda: asters(33)), ('heather', lambda: heather(34)),
    ('grass', lambda: grass(41)), ('fern', lambda: fern(42)), ('cover', lambda: cover(43)), ('kale', lambda: kale(44)),
]
ABOVE = {'ivy', 'boston', 'bostonthin', 'mumstop', 'cover', 'kale'}  # these are held by their middle


def finished(i):
    return CELLS[i][1]().finish()


def main():
    with ProcessPoolExecutor(8) as pool:
        cells = list(pool.map(finished, range(len(CELLS))))
    def shade(c):  # petals are thin and bounce light between them, leaves are not
        least = 0.5 + 0.25 * c['data'][..., 3]
        return (least + (1 - least) * c['open'])[..., None]

    colour = assemble(cells, COLUMNS, lambda c: np.dstack([c['data'][..., :3] * shade(c), c['alpha']]))
    normal = assemble(cells, COLUMNS, lambda c: np.dstack([c['normal'][..., 0] * 0.5 + 0.5, c['normal'][..., 1] * 0.5 + 0.5, np.clip(1.25 - 0.3 * c['layers'], 0.08, 1), 0.25 + 0.75 * c['data'][..., 3]]))
    Image.fromarray(to_bytes(colour), 'RGBA').save(HERE / 'plants_colour.png', optimize=True)
    Image.fromarray(to_bytes(normal), 'RGBA').save(HERE / 'plants_normal.png', optimize=True)
    write_json(HERE / 'plants.json', {
        'columns': COLUMNS, 'rows': -(-len(cells) // COLUMNS), 'size': SIZE, 'cuts': coverage_thresholds(colour[..., 3], 10),
        'cells': {name: {'index': i, 'foot': [0.5, 0.5 if name in ABOVE else 0.0], 'box': tight_box(c['alpha'], 4)} for i, ((name, _), c) in enumerate(zip(CELLS, cells))},
    })
    print('cover', {name: round(float((c['alpha'] > 0.5).mean()), 2) for (name, _), c in zip(CELLS, cells)})


if __name__ == '__main__':
    main()
