"""Wood. The grain always runs upright (along v)."""
import numpy as np

from fields import Grid, mix, smooth
from output import average_to, cover, lay, linear, write
from relief import hollow, occlusion
from stone import tones

# Neighbouring pieces meet along the grain, like boards; round borders would cut through it. Where knots or chips would give the
# repeat away, a piece ends before its picture starts over.
LONG, SHORT = [0.45, 1.1], [0.5, 0.8]


def around(g, x, y):
    """Offsets from (x, y) that go the short way round the tile."""
    half = g.size / 2
    return (g.x - x + half) % g.size - half, (g.y - y + half) % g.size - half


def grain(g, label, width, wander=1.0, knots=()):
    """Growth rings where a plank cuts through them: 0 in soft spring wood, rising to 1 at the hard summer line.
    Rings are level lines of a slow surface that is stretched along the plank; every knot pushes them aside."""
    slow = g.noise(label + ' slow', 0.30, 0.06, 1.4, 6.0, 90) * 2.6 + g.noise(label + ' wave', 0.10, 0.02, 1.1, 8.0, 90) * 0.40
    level = g.x / g.size * round(g.size / width) + wander * slow + 0.10 * g.noise(label + ' ragged', 0.012, 0.002, 0.6, 22, 90)
    for x, y, size in knots:
        dx, dy = around(g, x, y)
        push = np.exp(-(np.abs(dy) / (size * 5.0)) ** 1.5) * np.exp(-np.abs(dx) / (size * 3.0))
        level = level + np.tanh(dx / (size * 0.6)) * push * size / width * 1.6
    ring = level - np.floor(level)
    return smooth(0.0, 0.85, ring) * smooth(1.0, 0.94, ring)


def knot(g, x, y, size, label):
    """Discs of dark wood with their own fine rings and a dry crack: returns how much is knot, its rings, its crack."""
    dx, dy = around(g, x, y)
    d = np.hypot(dx, dy * 0.72) / size + 0.045 * g.noise(label + ' edge', size * 1.6, size * 0.5, 1.0)
    turn = np.arctan2(dy, dx) + 0.25 * g.noise(label + ' star', 0.02, 0.003, 0.8)
    crack = smooth(0.10, 0.02, np.abs(np.sin(turn * 1.5 + x * 40))) * smooth(0.8, 0.2, d)
    return smooth(1.10, 0.86, d), 0.5 + 0.5 * np.sin(d * 24), crack, np.exp(-((d - 1.02) / 0.13) ** 2)


def fibres(g, label, length=30):
    return g.noise(label, 0.0032, 0.0011, 0.3, length, 90)


def wood_painted():
    g = Grid('wood_painted', 1024, 1.0)
    ring, fibre = grain(g, 'grain', 0.014), fibres(g, 'fibre')
    # Brush marks: long, uneven, and each pass a few centimetres wide.
    brush = g.noise('brush', 0.0060, 0.0018, 0.2, 40, 90) * (0.6 + 0.4 * g.noise('pass', 0.05, 0.01, 0.8, 8, 90))
    sag = g.noise('sag', 0.13, 0.035, 1.3, 5, 90)
    # Paint lets go along the grain, in slivers, where somebody knocked or the sun dried it.
    weak = 0.85 * g.noise('weak', 0.030, 0.0018, 0.55, 5.5, 90) + 0.75 * g.noise('knocks', 0.30, 0.05, 1.0) + 0.10 * ring
    level = np.quantile(weak, 0.9982)
    chip, lip = smooth(level, level + 0.05, weak), smooth(level - 0.30, level, weak)
    bare = smooth(level + 0.18, level + 0.26, weak)
    check = smooth(2.4, 3.4, g.noise('check', 0.0040, 0.0013, 0.1, 50, 90) + 0.5 * g.noise('check where', 0.25, 0.05))
    height = 0.000055 * ring + 0.000020 * fibre + 0.000034 * brush + 0.00009 * sag + 0.00007 * lip * (1 - chip) - 0.00026 * chip - 0.00016 * bare - 0.00022 * check
    shade = occlusion(g, height, 0.008)
    paint = tones('#f6f5f1', (brush, 0.012), (ring, -0.014), (g.noise('cloud', 0.4, 0.04, 0.8), 0.016), (np.maximum(g.noise('yellowed', 0.5, 0.06), 0), (0.0, -0.002, -0.014)), (fibre, 0.006))
    paint = average_to(paint, [0.915, 0.908, 0.885])
    grime = np.clip(0.5 * np.maximum(hollow(g, height, 0.003), 0), 0, 1) * smooth(-0.3, 1.5, g.noise('handled', 0.3, 0.03))
    paint = paint * (1 - 0.34 * check)[..., None]
    paint, own = cover(paint, np.ones_like(chip), linear('#6f675b'), grime * 0.08)
    paint, own = cover(paint, own, linear('#857b6d'), chip * 0.88)
    paint, own = cover(paint, own, tones('#6d5f4f', (fibre, 0.12), (ring, -0.22)), bare)
    rough = np.clip(0.44 + 0.012 * brush + 0.010 * g.noise('gloss', 0.25, 0.05, 1.0) + 0.30 * chip + 0.06 * grime, 0, 1)  # why so even: see metal.py
    return write(g, albedo=paint, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, quality=(92, 90, 88), strength=3.0, drift=SHORT)


def wood_varnished():
    g = Grid('wood_varnished', 1024, 0.8)
    ring, fibre = grain(g, 'grain', 0.016, 1.5), fibres(g, 'fibre', 44)
    ribbon = g.noise('ribbon', 0.034, 0.004, 0.7, 30, 90)  # mahogany's stripes: the fibres lean one way, then the other
    pore = smooth(0.9, 2.4, g.noise('pore', 0.0017, 0.0008, 0.0, 28, 90) + 0.7 * (0.45 - ring))  # hair-thin, crowded in the spring wood
    rub = smooth(1.0, 3.0, g.noise('rub', 0.30, 0.03, 0.9, 1.5, 90))
    height = 0.000012 * ring - 0.000045 * pore + 0.000006 * fibre + 0.00012 * g.noise('flat', 0.15, 0.03, 1.2)
    shade = occlusion(g, height, 0.004)
    wood = tones('#7a4a28', (ring, (-0.30, -0.37, -0.44)), (ribbon, (0.10, 0.12, 0.13)), (fibre, (0.055, 0.065, 0.075)),
                 (g.noise('tone', 0.45, 0.06, 1.0, 2.5, 90), (0.07, 0.09, 0.10)))
    wood = wood * (1 - 0.36 * pore)[..., None] * (1 + 0.16 * rub)[..., None]
    wood = average_to(wood, [0.200, 0.080, 0.030])
    rough = np.clip(0.28 + 0.008 * ribbon + 0.008 * g.noise('gloss', 0.25, 0.05, 1.0) + 0.08 * rub + 0.10 * pore, 0.05, 1)  # why so even: see metal.py
    return write(g, albedo=wood, height=height, occlusion=shade, roughness=rough, quality=(92, 90, 88), strength=4.0, drift=LONG)


def plywood():
    g = Grid('plywood', 1024, 1.22)
    # Peeled from a turning log, so the rings wander in wide flames; loose knots are cut out and plugged at the mill.
    knots = [(0.21, 0.93, 0.021), (0.80, 0.41, 0.016), (0.55, 0.14, 0.011)]
    ring = grain(g, 'grain', 0.038, 2.3, knots)
    fibre, long = fibres(g, 'fibre', 26), g.noise('long', 0.012, 0.002, 0.5, 30, 90)
    check = smooth(2.5, 3.4, g.noise('check', 0.0040, 0.0016, 0.1, 34, 90))
    height = 0.00006 * ring + 0.00003 * fibre + 0.00004 * long - 0.00028 * check + 0.0005 * g.noise('flat', 0.3, 0.05, 1.2)
    wood = tones('#c9a676', (ring, (-0.24, -0.35, -0.47)), (long, (0.045, 0.055, 0.07)), (fibre, 0.045), (g.noise('tone', 0.45, 0.05, 0.9, 2.0, 90), (0.04, 0.05, 0.06)),
                 (g.noise('weather', 0.5, 0.02, 0.8, 2.5, 90), (0.03, 0.04, 0.05)))
    for i, (x, y, size) in enumerate(knots):
        disc, rings, crack, rim = knot(g, x, y, size, f'knot {i}')
        wood = lay(wood, tones('#8a5a34', (rings - 0.5, 0.42), (fibre, 0.05), (crack, -0.6)), disc * 0.82)
        wood = wood * (1 - 0.45 * rim)[..., None]
        height = height - 0.00012 * disc - 0.0004 * crack
    for i, (x, y) in enumerate([(0.93, 0.82), (0.38, 0.55)]):
        dx, dy = around(g, x, y)
        plug = 0.021 - np.hypot(dx * 1.0, np.maximum(np.abs(dy) - 0.022, 0)) - 0.10 * np.maximum(np.abs(dy) - 0.022, 0)
        inside, line = smooth(-0.0004, 0.0008, plug), np.exp(-(plug / 0.0010) ** 2)
        wood = lay(wood, tones('#cda877', (np.roll(ring, 300 + 170 * i, 1), (-0.13, -0.20, -0.28)), (np.roll(fibre, 90, 1), 0.05)) * 1.03, inside * 0.95)
        wood = wood * (1 - 0.48 * line)[..., None]
        height = height - 0.00030 * line
    shade = occlusion(g, height, 0.006)
    wood = average_to(wood * (1 - 0.34 * check)[..., None], [0.560, 0.380, 0.196])
    rough = np.clip(0.78 + 0.03 * fibre - 0.05 * ring, 0, 1)
    return write(g, albedo=wood, height=height, occlusion=shade, roughness=rough, quality=(90, 88, 86), drift=SHORT)
