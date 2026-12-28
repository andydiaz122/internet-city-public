"""Things put on wet: trowelled stucco and cast concrete."""
import numpy as np

from fields import Courses, Grid, grains, mix, pits, smooth
from output import average_to, cover, lay, linear, write
from relief import hollow, occlusion
from stone import tones


def trowel(g, label, count):
    """A hand with a steel float: every stroke flattens an arc of the plaster and leaves a low ridge along its edge.
    Returns the height and a tone that changes a little from stroke to stroke."""
    height = 0.0011 * g.noise(label + ' coat', 0.12, 0.012, 0.9)
    tone = np.zeros_like(height)
    scratch = g.rng(label + ' scratch').standard_normal(4096).astype(np.float32)
    r = g.rng(label)
    for x, y in r.random((count, 2)) * g.size:
        radius, half = r.uniform(0.25, 0.6), r.uniform(0.045, 0.075)
        turn, sweep, tilt, shade = r.uniform(0, 2 * np.pi), r.uniform(0.10, 0.20), r.normal(0, 0.006), r.normal(0, 1)
        strength = r.uniform(0.55, 0.95)
        reach = sweep + half
        ox, oy = np.cos(turn) * radius, np.sin(turn) * radius
        mask_of = {}

        def stroke(old, dx, dy):
            distance = np.hypot(dx + ox, dy + oy) - radius
            along = np.arctan2(dx * -np.sin(turn) + dy * np.cos(turn), radius + dx * np.cos(turn) + dy * np.sin(turn)) * radius
            ends = smooth(sweep, sweep * 0.55, np.abs(along))
            inside = smooth(half, half - 0.010, np.abs(distance)) * ends
            mask_of['m'] = inside
            line = scratch[((distance + 1) / g.px * 1.3).astype(int) % 4096] * 0.000040
            ridge = np.exp(-((np.abs(distance) - half) / 0.0022) ** 2) * ends * 0.00042
            return old * (1 - strength * inside) + inside * strength * (distance * tilt + line) + ridge
        g.stamp(height, x, y, reach, stroke)
        g.stamp(tone, x, y, reach, lambda old, dx, dy: mix(old, shade, mask_of['m'] * 0.8))
    return height, tone


def hairlines(g, label, pitch, share, width):
    """Shrinkage cracks: the borders of large bent cells, of which only some stretches open."""
    bend = 0.10 * pitch
    _, border, _, _ = g.cells(label, pitch, dx=g.noise(label + ' x', pitch * 0.5, 0.004, 0.9) * bend, dy=g.noise(label + ' y', pitch * 0.5, 0.004, 0.9) * bend)
    where = g.noise(label + ' where', pitch * 0.9, pitch * 0.1, 1.0)
    return smooth(width, width * 0.2, border) * smooth(0, 0.35, where - np.quantile(where, 1 - share))


def stucco():
    g = Grid('stucco', 2048, 2.4)
    height, stroke = trowel(g, 'trowel', 620)
    sand, grain = g.noise('sand', 0.0042, 0.0013, 0.1), g.noise('grain', 0.012, 0.0025, 0.4)
    crack = hairlines(g, 'cracks', 0.62, 0.14, 0.0021)
    holes = pits(g, 'pits', 0.026, 0.05, 0.0008, 0.0030, 0.0008)
    rough_patch = smooth(-0.4, 1.4, g.noise('open', 0.18, 0.02, 0.8))
    height = height + sand * 0.000095 * (0.6 + rough_patch) + grain * 0.00014 * rough_patch - crack * 0.0003 - holes
    shade = occlusion(g, height, 0.02)
    dust = np.clip(0.45 * np.maximum(hollow(g, height, 0.006), 0) * (0.5 + rough_patch), 0, 1)
    streak = np.maximum(g.noise('streak', 0.10, 0.006, 0.8, 8, 90), 0) * smooth(-0.6, 1.4, g.noise('streak where', 0.7, 0.1))
    wall = tones('#f3f1ec', (stroke, 0.020), (g.noise('cloud', 0.7, 0.05, 0.8), 0.030), (g.noise('warm', 0.5, 0.05), (0.004, 0, -0.012)),
                 (sand * (0.5 + rough_patch), 0.024), (grains(g, 'grit', 0.0026, 0.10) * (0.4 + rough_patch), 0.024), (grain * (0.3 + rough_patch), 0.012), (g.noise('fine', 0.0036, 0.0014, 0.0), 0.022), (streak, (-0.030, -0.034, -0.040)))
    wall = average_to(wall, [0.915, 0.902, 0.878])
    wall = wall * (1 - np.clip(crack * 0.34 + holes / 0.0008 * 0.25, 0, 1))[..., None]
    wall, own = cover(wall, np.ones_like(dust), linear('#8a8072'), dust * 0.20)
    rough = np.clip(0.90 + 0.03 * sand - 0.04 * smooth(0, 1.5, stroke), 0, 1)
    return write(g, strength=2.5, albedo=wall, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, drift=1.0)


def concrete():
    g = Grid('concrete', 2048, 2.4)
    c = Courses(g, 1.2, 1.2, 0)
    d = c.inside(0.0, 0.0, g.noise('edge x', 0.10, 0.006, 0.9) * 0.0007, g.noise('edge y', 0.10, 0.006, 0.9) * 0.0007)
    seam = smooth(0.0030, 0.0006, d)
    ox, oy = np.abs(c.u) - 0.3, np.abs(c.v) - 0.3
    hole = np.hypot(ox, oy)
    tie, rim = smooth(0.0150, 0.0095, hole), np.exp(-((hole - 0.0165) / 0.0022) ** 2)
    ply = c.own('ply', g.noise('ply', 0.022, 0.0022, 0.5, 26, 90))
    sand = g.noise('sand', 0.0045, 0.0013, 0.1)
    bubbles = pits(g, 'bubbles', 0.021, 0.30, 0.0007, 0.0050, 0.0022) * smooth(-0.3, 1.5, c.own('airy', g.noise('airy', 0.4, 0.05)))
    height = (c.each('step', 0.0006) + 0.0005 * g.noise('bow', 0.5, 0.06, 1.2) + 0.00005 * ply + 0.00004 * sand + 0.00010 * g.noise('lumps', 0.03, 0.004, 0.6)
              - bubbles - seam * 0.0012 - tie * 0.0048 + rim * 0.00012)
    shade = occlusion(g, height, 0.025)

    blot = c.own('blot', g.noise('blot', 0.55, 0.012, 0.75))
    tide_field = c.own('tide', g.noise('tide', 0.6, 0.02, 1.0))
    tide = smooth(0.10, 0.0, np.abs(tide_field - 0.55)) * smooth(-0.2, 1.0, g.noise('tide where', 0.4, 0.05))
    streak = np.maximum(c.own('streak', g.noise('streak', 0.09, 0.004, 0.8, 10, 90)), 0)
    below = np.maximum(np.where(oy < 0, -oy, 9), 0)
    rust = np.exp(-(np.abs(ox) / (0.006 + 0.03 * below)) ** 2) * np.exp(-below / 0.10) * (c.v < 0.3) * smooth(0.0, 1.4, g.noise('rusty', 0.4, 0.1) + 0.3)
    wall = tones('#a6a39b', (c.each('tone'), 0.045), (c.each('hue'), (0.004, 0, -0.008)), (blot, 0.075), (g.noise('mottle', 0.05, 0.005, 0.5), 0.030),
                 (ply, 0.018), (grains(g, 'small', 0.0024, 0.12), 0.075), (grains(g, 'large', 0.0052, 0.10), 0.045), (g.noise('fine', 0.0034, 0.0013, 0.0), 0.030), (tide, -0.09), (streak, -0.055), (seam, -0.20))
    wall = wall * (1 - 0.40 * np.clip(bubbles / 0.002, 0, 1))[..., None] * (1 - 0.10 * tie + 0.05 * rim)[..., None]
    wall = lay(wall, linear('#8a6248'), np.clip(rust * 0.35, 0, 0.5))
    wall = lay(wall, linear('#cfcac0'), smooth(1.2, 3.2, c.own('lime', g.noise('lime', 0.20, 0.004, 0.65, 2.5, 90))) * 0.30)
    wall = average_to(wall, [0.366, 0.358, 0.334])
    rough = np.clip(0.84 + 0.05 * blot + 0.03 * sand + 0.05 * tie, 0, 1)
    return write(g, strength=2.0, albedo=wall, height=height, occlusion=shade, roughness=rough, orm_size=1024, unit=[1.2, 1.2], bond=0,
                 mirror=True, vary={'tone': 0.07, 'hue': 0.004})
