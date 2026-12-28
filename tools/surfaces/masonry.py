"""Brick, painted brick and glazed shop tiles."""
import numpy as np

from fields import Courses, Grid, chips, grains, mix, pits, round_edge, set_in, smooth
from output import average_to, cover, lay, linear, write
from relief import hollow, occlusion
from stone import tones

COURSE = 0.075  # 65 mm brick and a 10 mm joint
LENGTH = 0.225
JOINT = 0.010


def creases(g, c, label, share):
    """Folds the clay kept from being thrown into the mould: a few curved lines on some bricks, each brick its own direction."""
    lines = np.zeros((g.n, g.n), np.float32)
    kind = c.values(g.rng(label).integers(0, 3, c.count))
    for i, angle in enumerate((-32, 8, 38)):
        f = np.abs(g.noise(f'{label} {angle}', 0.06, 0.005, 1.2, 3.0, angle))
        lines = np.where(kind == i, smooth(0.06, 0.0, f), lines)
    where = smooth(0.5, 1.3, g.noise(label + ' where', 0.06, 0.02))
    return lines * where * c.some(label + ' share', share)


def brick_wall(g, broken=1.0):
    """The wall before anybody paints it: height in metres and the masks that belong to it."""
    c = Courses(g, LENGTH, COURSE)
    bend_x = g.noise('edge x', 0.04, 0.005, 1.0) * 0.0008
    bend_y = g.noise('edge y', 0.06, 0.005, 1.0) * 0.0010
    d = c.inside(JOINT, 0.0055, bend_x + c.each('shift x', 0.0009), bend_y + c.each('shift y', 0.0008),
                 c.each('turn', 0.0050), c.each('trim', 0.0018, 0.0006))
    sand = g.noise('sand', 0.004, 0.0011, 0.2)
    lumps = g.noise('lumps', 0.030, 0.004, 0.9, 1.7)
    folds = creases(g, c, 'fold', 0.40)
    holes = pits(g, 'pits', 0.019, 0.34, 0.0007, 0.0032, 0.0014) * smooth(0.3, 1.5, c.each('porous'))
    chip = chips(g, 0.020, 0.80 - 0.35 * c.each('battered'), d, 0.0045) * broken
    top = (c.each('proud', 0.0008) + c.u / LENGTH * c.each('tilt u', 0.0012) + c.v / COURSE * c.each('tilt v', 0.0010)
           + lumps * 0.00030 * (1 + 0.35 * c.each('lumpy')) + sand * 0.000075 - folds * 0.0007 - holes
           - chip * (0.0017 + 0.0006 * g.noise('broken', 0.006, 0.0012, 0.5)))
    body = top - round_edge(d, 0.0034)

    grit = g.noise('grit', 0.0035, 0.0010, 0.1)
    eroded = smooth(0.4, 1.6, g.noise('eroded', 0.35, 0.05))
    mortar = (-0.0036 - 0.0020 * eroded + 0.0009 * g.noise('trowel', 0.03, 0.004, 0.8, 2.0) + 0.00026 * grit
              - pits(g, 'mortar holes', 0.011, 0.30, 0.0008, 0.0024, 0.0018))
    smear = smooth(2.0, 2.5, g.noise('smear', 0.03, 0.002, 0.7, 1.8) + 0.9 * np.exp(-np.maximum(d, 0) / 0.004)) * c.some('smeared', 0.3)
    on_brick, height = set_in(body, mortar, d, 0.004)
    height = height + smear * on_brick * 0.0003
    return dict(courses=c, inside=d, height=height, brick=on_brick, smear=smear * on_brick, chip=chip * on_brick, sand=sand, grit=grit,
                lumps=lumps, holes=holes, folds=folds)


def brick():
    g = Grid('brick', 2048, 1.35)
    w = brick_wall(g)
    c, on, sand = w['courses'], w['brick'], w['sand']
    shade = occlusion(g, w['height'], 0.02)

    # Fire and clay: every brick had its own place in the kiln, and no brick is one colour from end to end.
    burnt, pale = c.some('burnt', 0.13), c.some('pale', 0.14)
    drift = 0.75 * g.noise('drift', 0.11, 0.02, 1.0, 1.4) + 0.85 * c.each('drift')
    blush = 0.8 * g.noise('blush', 0.07, 0.015, 1.0, 1.3) + 0.7 * c.each('blush')
    light = 0.15 * c.each('tone') + 0.060 * drift + 0.035 * g.noise('mottle', 0.03, 0.004, 0.7) + 0.030 * g.noise('grain', 0.0045, 0.0012, 0.0)
    light += (0.105 * grains(g, 'small', 0.0020) + 0.070 * grains(g, 'large', 0.0042, 0.12)) * (1 + 0.3 * c.each('gritty'))
    light += 0.02 * sand - 0.52 * burnt * smooth(-1.6, 0.6, drift + 0.6) + 0.14 * pale
    colour = np.exp(np.stack([light + 0.02 * blush, light + 0.12 * blush + 0.07 * pale, light + 0.06 * blush + 0.09 * burnt], -1))
    band = smooth(0.030, 0.010, np.abs(c.u - c.each('band at', 0.05) + 0.004 * w['lumps'])) * c.some('banded', 0.20)
    colour *= mix(1, 0.74, band * 0.8)[..., None]
    specks = pits(g, 'iron', 0.013, 0.07, 0.0004, 0.0013, 1.0)
    colour *= (1 - 0.45 * specks)[..., None] * mix(1.0, 1.08, w['chip'])[..., None]
    colour *= (1 - 0.34 * np.clip(w['holes'] / 0.0012, 0, 1) - 0.25 * w['folds'])[..., None]
    # Soot stays in the hollows and under the lower arris; rain keeps the faces clean.
    lower = smooth(-0.022, -0.033, c.v + 0.002 * w['lumps'])
    soot = np.clip(0.45 * np.maximum(hollow(g, w['height'], 0.004), 0) + 0.25 * smooth(0.006, 0.0, w['inside']) + 0.55 * lower * (0.7 + 0.3 * c.each('sooty')), 0, 0.85)
    colour *= (1 - 0.55 * soot)[..., None]
    colour = average_to(colour, [0.74] * 3, on)

    # A grey film of weather and a little lime take some of the brick's own colour away.
    film = np.clip(0.16 + 0.15 * g.noise('film', 0.13, 0.012, 0.9) + 0.10 * c.each('film') + 0.03 * g.noise('film grain', 0.005, 0.0013, 0.1), 0, 0.6)
    bloom = smooth(1.6, 3.0, g.noise('bloom', 0.10, 0.006, 0.8)) * 0.16
    surface, own = cover(colour, np.ones_like(film), linear('#6f6860') * (1 + 0.06 * sand)[..., None], film)
    surface, own = cover(surface, own, linear('#c9c3b8'), bloom)
    surface, own = cover(surface, own, linear('#a89e8c') * (1 + 0.1 * w['grit'])[..., None], w['smear'] * 0.8)

    bed = linear('#8f8574') * (1 + 0.08 * g.noise('mortar tone', 0.05, 0.004, 0.6) + 0.10 * w['grit'] + 0.12 * g.noise('mortar age', 0.4, 0.06))[..., None]
    bed = bed * (0.55 + 0.45 * smooth(0.45, 0.95, shade))[..., None]
    crumbs = pits(g, 'lime crumbs', 0.008, 0.16, 0.0005, 0.0018, 1.0) * (1 - on)
    bed = lay(bed, linear('#cfc8ba'), crumbs * 0.8)
    albedo, own = cover(surface, own, bed, 1 - on)
    rough = mix(0.96, np.clip(0.86 + 0.04 * sand - 0.06 * burnt + 0.05 * w['chip'], 0, 1), on)
    return write(g, albedo=albedo, height=w['height'], occlusion=shade, roughness=rough, blue=own, tint=True,
                 gain=1.3, unit=[LENGTH, COURSE], bond=0.5, vary={'tone': 0.08, 'hue': 0.02})


def brick_painted():
    g = Grid('brick_painted', 2048, 1.8)
    w = brick_wall(g, broken=0.8)
    c = w['courses']
    # Many coats fill the grain and half the joint, and round every arris.
    coat = g.blur(w['height'], 0.0016) * 0.80 + g.blur(w['height'], 0.006) * 0.12
    brush = g.noise('brush', 0.0050, 0.0016, 0.2, 16, 4) * (0.6 + 0.4 * g.noise('pass', 0.07, 0.015, 0.8, 3, 0))
    old = 0.8 * g.noise('old', 0.05, 0.003, 0.8) + 0.6 * g.noise('old where', 0.4, 0.05)
    scar = g.blur(smooth(0.0, 0.12, old - np.quantile(old, 0.93)), 0.0012)
    weak = 0.7 * g.noise('weak', 0.030, 0.0022, 0.7) + 0.95 * g.noise('weak where', 0.30, 0.05, 0.9) + 0.6 * np.exp(-np.abs(w['inside']) / 0.004)
    level = np.quantile(weak, 0.990)
    flake, deep = smooth(level, level + 0.05, weak), smooth(level + 0.25, level + 0.32, weak)
    lift = smooth(level - 0.22, level, weak) * (1 - flake)
    height = coat + 0.000030 * brush + 0.000035 * w['lumps'] - 0.00012 * scar + 0.00012 * lift - 0.00030 * flake - 0.00035 * deep
    height = np.where(deep > 0.5, np.minimum(height, w['height'] * 0.6 + coat * 0.4), height)
    shade = occlusion(g, height, 0.02)

    paint = tones('#f4f2ed', (c.each('tone'), 0.010), (g.noise('cloud', 0.6, 0.04, 0.8), 0.020), (brush, 0.007), (g.noise('chalk', 0.10, 0.006, 0.7), 0.010),
                  (np.maximum(g.noise('streak', 0.08, 0.005, 0.8, 8, 90), 0), (-0.022, -0.026, -0.032)), (scar, -0.012))
    paint = average_to(paint, [0.905, 0.893, 0.868])
    dust = np.clip(0.55 * np.maximum(hollow(g, height, 0.006), 0) + 0.35 * smooth(0.002, -0.004, w['inside']), 0, 1)
    paint, own = cover(paint, np.ones_like(dust), linear('#8d8475'), dust * 0.16)
    paint, own = cover(paint, own, linear('#8f8476') * (1 + 0.06 * w['sand'])[..., None], flake * 0.92)
    clay = lay(linear('#a5998a') * (1 + 0.10 * w['grit'])[..., None], linear('#8d5a45') * (1 + 0.12 * c.each('clay') + 0.06 * w['sand'])[..., None], w['brick'])
    paint, own = cover(paint, own, clay, deep)
    rough = np.clip(0.58 + 0.03 * brush + 0.05 * g.noise('gloss', 0.2, 0.02) + 0.28 * flake + 0.1 * dust, 0, 1)
    return write(g, strength=2.0, albedo=paint, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, quality=(90, 88, 86),
                 unit=[LENGTH, COURSE], bond=0.5, vary={'tone': 0.012, 'hue': 0.004})


def glazed_tile():
    g = Grid('glazed_tile', 2048, 1.2)  # 256 x 128 px a tile: joints this fine and regular must fall on whole pixels in every mip level
    c = Courses(g, 0.15, 0.075)
    d = c.inside(0.0028, 0.0012, c.each('shift x', 0.00015), c.each('shift y', 0.00015), c.each('turn', 0.0014))
    # Pressed by hand: every tile sits a little differently and its glaze is thinnest at the edge.
    top = (c.each('step', 0.00025) + c.u * c.each('tilt u', 0.0055) + c.v * c.each('tilt v', 0.0070) + 0.00012 * g.noise('wave', 0.050, 0.018, 1.3)
           - 0.00045 * (np.abs(c.u) / 0.075) ** 4 - 0.00045 * (np.abs(c.v) / 0.0375) ** 4)
    corner = np.hypot(c.width / 2 - np.abs(c.u), c.height / 2 - np.abs(c.v)) + 0.0016 * g.noise('bite', 0.008, 0.0016, 0.7)
    broken = c.some('broken', 0.045) * (np.sign(c.u) == np.sign(c.each('side'))) * (np.sign(c.v) == np.sign(c.each('end')))
    chip = smooth(0.0095, 0.0085, corner) * broken * (d > 0)
    grout = -0.0021 + 0.00014 * g.noise('grout', 0.004, 0.0015, 0.1)
    tile = np.maximum(top - round_edge(d, 0.0011), -0.0018) - chip * 0.0009
    on = smooth(-0.0003, 0.0004, d)
    height = mix(grout, tile, on)
    shade = occlusion(g, height, 0.008)
    _, border, _, _ = g.cells('craze', 0.0135, dx=g.noise('craze x', 0.02, 0.004) * 0.0016, dy=g.noise('craze y', 0.02, 0.004) * 0.0016)
    craze = smooth(0.0011, 0.0002, border) * smooth(0.5, 1.6, c.each('crazed') + 0.5 * g.noise('craze where', 0.06, 0.01))
    glaze = tones('#f5f4ee', (c.each('tone'), 0.022), (c.each('hue'), (0.006, 0, -0.012)), (g.noise('pool', 0.03, 0.006, 0.8), 0.010), (smooth(0.006, 0.0, d), 0.02))
    glaze = average_to(glaze, [0.915, 0.908, 0.884])
    glaze = glaze * (1 - 0.10 * craze)[..., None]
    glaze, own = cover(glaze, np.ones_like(on), linear('#8d7359'), chip)
    joint = linear('#827c71') * (1 + 0.10 * g.noise('sand', 0.004, 0.0015, 0.1) + 0.14 * g.noise('stain', 0.15, 0.01, 0.8))[..., None] * (0.6 + 0.4 * shade)[..., None]
    albedo, own = cover(glaze, own, joint, 1 - on)
    rough = mix(0.88, np.clip(0.13 + 0.03 * g.noise('film', 0.10, 0.01, 0.8) + 0.5 * chip + 0.05 * craze, 0.05, 1), on)
    return write(g, albedo=albedo, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, quality=(90, 92, 90), orm_size=1024, strength=4.0, unit=[0.15, 0.075], bond=0.5,
                 vary={'tone': 0.02, 'hue': 0.006})
