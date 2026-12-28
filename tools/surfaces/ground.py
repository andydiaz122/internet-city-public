"""Loose and rough ground: soil in the tree pits, paint on the road, tar roofs."""
import numpy as np

from fields import Grid, mix, pits, smooth
from output import average_to, cover, lay, linear, write
from relief import hollow, occlusion
from stone import tones


def stones(g, label, pitch, share, smallest, largest, thinned=None):
    """Pebbles lying on a surface: rounded humps with their own number, more small ones than large ones. Where the field `thinned` rises
    to 1 whole stones are missing. Returns height, mask and a random value per stone."""
    bend = pitch * 0.10
    d, border, cell, count = g.cells(label, pitch, dx=g.noise(label + ' x', pitch, pitch / 5) * bend, dy=g.noise(label + ' y', pitch, pitch / 5) * bend)
    r = g.rng(label + ' size')
    size = np.where(r.random(count) < share, smallest + (largest - smallest) * r.random(count) ** 1.6, 0)
    if thinned is not None:
        x, y = (g.points(label, pitch) / g.px).astype(int).T
        size = np.where(r.random(count) < thinned[np.clip(g.n - 1 - y, 0, g.n - 1), np.clip(x, 0, g.n - 1)], 0, size)
    size = size.astype(np.float32)[cell]
    reach = np.minimum(size, d + border)  # neighbours never overlap
    t = np.clip(1 - (d / np.maximum(reach, 1e-6)) ** 2, 0, 1) * (size > 0)
    return np.sqrt(t) * reach * 0.75, smooth(0.02, 0.12, t), r.random(count).astype(np.float32)[cell]


def leaves(g, label, count, small, large):
    """Torn bits of leaf: pointed ovals with a midrib. Returns mask, a random value per bit and the rib line."""
    which, rib, mask = (np.zeros((g.n, g.n), np.float32) for _ in range(3))
    r = g.rng(label)
    for x, y in r.random((count, 2)) * g.size:
        length, turn, value, bite = small + (large - small) * r.random() ** 2, r.uniform(0, 6.3), r.random(), r.uniform(-0.6, 0.9)
        wide = length * r.uniform(0.28, 0.5)

        def shape(dx, dy):
            a, b = dx * np.cos(turn) + dy * np.sin(turn), dy * np.cos(turn) - dx * np.sin(turn)
            b = b + 0.12 * length * np.sin(a / length * 5 + value * 6)
            edge = wide * np.maximum(1 - (a / length) ** 2, 0) - np.abs(b)
            return smooth(0, 0.0012, np.minimum(edge, (bite + 0.6) * length - a)), smooth(0.0007, 0.0002, np.abs(b))
        for field, pick in ((which, lambda o, m, l: np.where(m > 0.5, value, o)), (rib, lambda o, m, l: np.where(m > 0.5, l, o)), (mask, lambda o, m, l: np.maximum(o, m))):
            g.stamp(field, x, y, large * 1.1, lambda old, dx, dy: pick(old, *shape(dx, dy)))
    return mask, which, rib


def soil():
    g = Grid('soil', 1024, 1.0)
    clods, clod, tone = stones(g, 'clods', 0.028, 0.55, 0.004, 0.021)
    crumbs, crumb, tone2 = stones(g, 'crumbs', 0.0105, 0.70, 0.0016, 0.0085)
    dust = stones(g, 'dust', 0.0055, 0.75, 0.0010, 0.0036)[0]
    grit, pebble, tone3 = stones(g, 'grit', 0.030, 0.16, 0.003, 0.0075)
    earth = 0.005 * g.noise('earth', 0.16, 0.006, 0.75) + 0.0006 * g.noise('fine', 0.007, 0.002, 0.2)
    height = earth + np.maximum(clods * 0.8 + 0.0009 * g.noise('rough', 0.009, 0.002, 0.3), np.maximum(crumbs * 0.8, dust * 0.7))
    height = np.maximum(height, earth + grit * 1.1 + 0.001 * (pebble > 0))
    leaf, kind, rib = leaves(g, 'leaves', 95, 0.007, 0.036)
    top = g.blur(height, 0.008) + 0.0035 + 0.0012 * g.noise('curl', 0.02, 0.006, 0.8)
    leaf = leaf * smooth(-0.004, 0.001, top - height)
    height = np.where(leaf > 0.5, np.maximum(top, height * 0.3 + top * 0.7) + rib * 0.0004, height)
    shade = occlusion(g, height, 0.03, 12, 1.0)
    ground = tones('#3a2c22', (tone - 0.5, 0.30 * 1.0), (tone2 - 0.5, 0.35), (g.noise('damp', 0.3, 0.02, 0.8), 0.20), (g.noise('dry', 0.05, 0.004, 0.4), (0.12, 0.10, 0.08)), (g.noise('grain', 0.004, 0.002, 0.0), 0.12))
    ground = ground * (0.45 + 0.62 * smooth(0.25, 0.95, shade))[..., None]
    ground = lay(ground, linear('#665e54') * (0.6 + 0.6 * tone3)[..., None], pebble * 0.70)
    litter = np.choose(np.minimum((kind * 5).astype(int), 4)[..., None], [linear('#5f4527'), linear('#4a3120'), linear('#75592f'), linear('#3e2b1d'), linear('#563722')])
    ground = lay(ground, litter * (1 + 0.35 * rib + 0.12 * g.noise('leaf tone', 0.01, 0.002, 0.5))[..., None] * (0.55 + 0.45 * shade)[..., None], leaf * 0.9)
    albedo = average_to(ground, [0.050, 0.0325, 0.0205])
    rough = np.clip(0.95 - 0.12 * leaf, 0, 1)
    return write(g, normal_scale=0.45, albedo=albedo, height=height, occlusion=shade, roughness=rough, quality=(88, 86, 84), drift=1.0)


def road_paint():
    g = Grid('road_paint', 1024, 1.2)
    pebbles, stone, tone = stones(g, 'aggregate', 0.0085, 0.92, 0.0025, 0.0058)
    road = 0.0006 * g.noise('road', 0.05, 0.006, 0.8) + pebbles * 0.34
    # Tyres take the paint off the highest stones first, so a worn place shows single stones; the rest goes along cracks.
    film = 0.0013 + g.blur(road, 0.0045) * 0.75 + road * 0.25
    thin = 1.2 * pebbles / 0.0044 * (0.55 + 0.9 * tone) + 0.17 * np.tanh(g.noise('traffic', 0.50, 0.08, 1.4)) + 0.13 * g.noise('scuff', 0.012, 0.002, 0.4)
    _, border, _, _ = g.cells('crack', 0.13, dx=g.noise('crack x', 0.05, 0.003, 0.8) * 0.012, dy=g.noise('crack y', 0.05, 0.003, 0.8) * 0.012)
    crack = smooth(0.0022, 0.0006, border - 0.0012 * g.noise('crack width', 0.08, 0.01)) * smooth(-0.6, 0.5, g.noise('crack where', 0.25, 0.03))
    level = np.quantile(thin, 0.915)
    gone = np.maximum(smooth(level, level + 0.12, thin), crack)
    height = np.where(gone > 0.5, road, np.maximum(film, road))
    shade = occlusion(g, height, 0.012)
    paint = tones('#f0eee6', (g.noise('cloud', 0.3, 0.02, 0.8), 0.030), (g.noise('tyre', 0.02, 0.003, 0.6, 5, 90), 0.018), (g.noise('grain', 0.004, 0.0016, 0.0), 0.022))
    paint = lay(paint, linear('#8b8880'), 0.24 * smooth(-0.4, 2.2, g.noise('dirt', 0.12, 0.004, 0.6)) + 0.15 * np.clip(hollow(g, height, 0.004), 0, 1))
    paint = average_to(paint, [0.760, 0.745, 0.690])
    tar = tones('#5b5a58', (tone - 0.5, 0.75 * 1.0), (stone - 0.5, 0.45), (g.noise('tar', 0.004, 0.0016, 0.0), 0.12))
    albedo, own = cover(paint, np.ones_like(gone), tar * (0.55 + 0.45 * shade)[..., None], gone)
    rough = np.clip(mix(0.62 + 0.05 * g.noise('gloss', 0.1, 0.01, 0.7), 0.90, gone), 0, 1)
    return write(g, albedo=albedo, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, quality=(90, 88, 88), drift=1.0)


def roof():
    g = Grid('roof', 1024, 1.6)
    bare = smooth(0.7, 2.6, g.noise('bare', 0.55, 0.05, 1.2))
    big, stone, tone = stones(g, 'gravel', 0.0135, 0.96, 0.0040, 0.0105, bare)
    small, chip, tone2 = stones(g, 'chips', 0.0075, 0.85, 0.0018, 0.0048, 0.7 * bare)
    tar = 0.0022 * g.noise('tar', 0.12, 0.012, 1.0) + 0.0002 * g.noise('skin', 0.008, 0.002, 0.3)
    height = tar + np.maximum(big, small * 0.8)
    shade = occlusion(g, height, 0.02)
    pitch = tones('#3b3835', (g.noise('sheen', 0.10, 0.01, 0.8), 0.16), (g.noise('dust', 0.3, 0.01, 0.7), (0.20, 0.18, 0.15)))
    kinds = np.choose(np.minimum((tone * 4).astype(int), 3)[..., None], [linear('#5f5c59'), linear('#4a4746'), linear('#726a60'), linear('#565452')])
    kinds2 = linear('#4d4a47') * (0.6 + 0.9 * tone2)[..., None]
    surface = lay(pitch, kinds2, chip * 0.8)
    surface = lay(surface, kinds * (0.8 + 0.4 * (tone * 7.3 % 1))[..., None], stone * 0.9)
    surface = surface * (0.5 + 0.5 * smooth(0.3, 0.95, shade))[..., None]
    albedo = average_to(surface, [0.0725, 0.0672, 0.0615])
    rough = np.clip(mix(0.93, 0.62, bare) + 0.04 * g.noise('gloss', 0.1, 0.01), 0, 1)
    return write(g, normal_scale=0.65, albedo=albedo, height=height, occlusion=shade, roughness=rough, quality=(88, 86, 84), drift=1.0)
