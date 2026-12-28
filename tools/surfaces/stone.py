"""Dressed stone: limestone and brownstone fronts, plain trim, kerb granite."""
import numpy as np

from fields import Courses, Grid, chips, grains, mix, pits, round_edge, set_in, smooth
from output import average_to, lay, linear, write
from relief import hollow, occlusion


def tones(base, *layers):
    """base colour x (1 + sum of layers); a layer is (field, strength) or (field, (r, g, b) strengths)."""
    change = sum(np.asarray(f, np.float32)[..., None] * np.broadcast_to(np.asarray(k, np.float32), 3) for f, k in layers)
    return linear(base) * np.maximum(1 + change, 0.02)


def shells(g, label, count, largest=0.008):
    """Fossil bits: crescents, rings and slivers a few millimetres long. Positive where shell, a little negative in the mud beside it."""
    def draw(old, dx, dy, r):
        size, turn, squash = 0.0018 + (largest - 0.0018) * r.random() ** 2.5, r.random() * 6.3, 0.25 + 0.75 * r.random()
        x, y = dx * np.cos(turn) + dy * np.sin(turn), (dy * np.cos(turn) - dx * np.sin(turn)) / squash
        d, around = np.hypot(x, y), np.arctan2(y, x)
        line = smooth(0.0012, 0.0003, np.abs(d - size) * (0.5 + 0.5 * squash)) * smooth(0.6 + 2.6 * r.random(), 0.3, np.abs(around))
        body = smooth(size, size * 0.6, d) * r.choice([-0.5, 0, 0.5])
        new = (line + body) * r.uniform(0.35, 1)
        return np.where(np.abs(new) > np.abs(old), new, old)
    return g.scatter(label, count, largest + 0.002, draw)


def runs(g, c, label, reach):
    """Rain carries dirt down from the joint above: streaks that fade over `reach` metres."""
    streak = np.maximum(g.noise(label, 0.05, 0.004, 0.8, 9.0, 90) + 0.7 * g.noise(label + ' wide', 0.20, 0.04, 1.0, 4.0, 90), 0)
    below = c.height / 2 - c.v
    return streak * np.exp(-np.maximum(below - 0.004, 0) / reach)


def limestone_body(g, own, fossils, bedding=0.022, grit=1.0):
    """Indiana limestone, one bed: oolite grain, faint shells, a warm grey that shifts slowly. Returns relief (m) and layers of tone.
    grit makes the grain itself stronger."""
    grain, ooids = g.noise('grain', 0.0042, 0.0013, 0.0), g.noise('ooids', 0.0032, 0.0012, 0.0)
    sandy, crumb = grains(g, 'sandy', 0.0026, 0.12), g.noise('crumb', 0.014, 0.003, 0.2)
    fossil = own('shells', shells(g, 'shells', fossils))
    holes = pits(g, 'pits', 0.014, 0.035, 0.0005, 0.0026, 0.0008) * smooth(-0.2, 1.1, own('pitted', g.noise('pitted', 0.22, 0.02)))
    coarse = own('coarse', smooth(-0.6, 2.6, g.noise('coarse', 0.9, 0.2, 1.4)))  # some beds are a little sandier than others
    relief = 0.000040 * grit * grain * (1 + 0.5 * coarse) + 0.00002 * sandy + 0.00010 * grit * fossil - holes
    warm = np.maximum(own('buff', g.noise('buff', 0.40, 0.05, 1.0)), -0.4)
    layers = [(own('cloud', g.noise('cloud', 0.6, 0.05, 1.4)), 0.035), (warm, (0.012, 0.0, -0.026)), (g.noise('mottle', 0.025, 0.003, 0.45), 0.024 * grit),
              (own('bedding', g.noise('bedding', 0.05, 0.004, 0.6, 14, 5)), bedding), (grain, 0.026 * grit), (ooids, 0.046 * grit), (fossil, 0.20 * grit), (holes / 0.0009, -0.26),
              (sandy * (0.7 + 0.5 * coarse), 0.075), (crumb, 0.030)]
    return relief, layers


def limestone():
    g = Grid('limestone', 2048, 2.4)
    c = Courses(g, 0.8, 0.4)
    d = c.inside(0.005, 0.002, g.noise('edge x', 0.05, 0.006, 0.9) * 0.0005, g.noise('edge y', 0.05, 0.006, 0.9) * 0.0005)
    chip = chips(g, 0.022, 1.2, d, 0.007)
    saw = c.own('saw', g.noise('saw', 0.030, 0.0022, 0.35, 70)) * smooth(0.2, 1.0, c.each('sawn'))
    body, layers = limestone_body(g, c.own, 3000)
    face = (c.each('proud', 0.0005) + c.v * c.each('tilt', 0.0020) + c.u * c.each('lean', 0.0010) + 0.00020 * g.noise('flat', 0.3, 0.04, 1.2)
            + 0.000040 * saw + body - chip * 0.0020)
    bed = -0.0016 + 0.0004 * g.noise('mortar', 0.02, 0.0025, 0.5)
    on, height = set_in(face - round_edge(d, 0.0022), bed, d, 0.003)
    shade = occlusion(g, height, 0.02)

    dirt = np.clip(0.22 * np.clip(hollow(g, height, 0.004), 0, 1.5) + 0.7 * smooth(0.010, 0, d) * (0.5 + 0.5 * g.noise('edge dirt', 0.08, 0.01)), 0, 1)
    stone = tones('#cfc3aa', (c.each('tone'), 0.050), (np.maximum(c.each('hue'), -0.8), (0.016, 0.0, -0.034)), (saw, 0.016), *layers)
    stone = stone * (1 - 0.085 * np.clip(runs(g, c, 'runs', 0.11), 0, 2.5))[..., None]
    soot = smooth(-0.5, 3.0, g.noise('soot', 0.30, 0.02, 1.2, 3.5, 90))
    stone = lay(stone, linear('#7c7468'), dirt * 0.34 + soot * 0.10)
    stone = lay(stone, linear('#e2d9c6'), chip * 0.5)
    mortar = tones('#b3a893', (g.noise('sand', 0.004, 0.0012, 0.1), 0.10), (g.noise('old', 0.2, 0.02), 0.14)) * (0.62 + 0.38 * smooth(0.5, 0.95, shade))[..., None]
    albedo = average_to(lay(mortar, stone, on), [0.62, 0.548, 0.424])
    rough = np.clip(0.86 + 0.03 * g.noise('polish', 0.1, 0.01) + 0.04 * dirt, 0, 1)
    return write(g, strength=2.5, albedo=albedo, height=height, occlusion=shade, roughness=rough, blue=on, orm_size=1024, unit=[0.8, 0.4], bond=0.5,
                 mirror=True, vary={'tone': 0.05, 'hue': 0.014})


def stone_trim():
    g = Grid('stone_trim', 2048, 1.2)
    body, layers = limestone_body(g, lambda label, f: f, 3200, bedding=0.010, grit=1.9)
    # Rubbed smooth: only the sparkle of broken grains is left, the open pores and a few knocks.
    spar, pores = g.noise('spar', 0.0019, 0.0006, 0.0), pits(g, 'pores', 0.0055, 0.26, 0.0005, 0.0015, 0.0005)
    knocks = pits(g, 'knocks', 0.060, 0.12, 0.0015, 0.0060, 0.0014)
    height = 0.00022 * g.noise('flat', 0.25, 0.03, 1.1) + body + 0.000026 * spar - pores - knocks
    shade = occlusion(g, height, 0.012)
    stone = tones('#cdc2a9', (spar, 0.085), (pores / 0.0005, -0.30), (knocks / 0.0014, 0.10), *layers)
    streak = np.maximum(g.noise('streak', 0.10, 0.006, 1.1, 5, 90), 0)
    soot = smooth(-0.5, 3.0, g.noise('soot', 0.40, 0.03, 1.3))
    stone = stone * (1 - 0.030 * streak)[..., None]
    stone = lay(stone, linear('#7c7468'), 0.22 * np.clip(hollow(g, height, 0.004), 0, 1.5) + 0.08 * soot)
    albedo = average_to(stone, [0.605, 0.541, 0.431])
    rough = np.clip(0.80 + 0.03 * g.noise('polish', 0.1, 0.01) + 0.02 * spar, 0, 1)
    return write(g, strength=3.0, albedo=albedo, height=height, occlusion=shade, roughness=rough, quality=(88, 88, 84), orm_size=1024, drift=1.0)


def spalls(g, c, label, share):
    """Brownstone lets go in sheets, most often from a joint: a sharp broken edge on one side, feathered out on the other.
    Returns depth 0..2 (how many sheets are gone)."""
    edge = np.minimum(c.width / 2 - np.abs(c.u), c.height / 2 - np.abs(c.v))
    from_joint = np.exp(-edge / 0.05) * smooth(-0.6, 1.2, g.noise(label + ' joint', 0.30, 0.05))
    where = 0.9 * c.own(label, g.noise(label, 0.24, 0.0030, 0.95, 1.6)) + 1.9 * c.each(label) + 0.9 * from_joint  # few blocks, but those badly
    level = np.quantile(where, 1 - share)
    feather = mix(0.05, 0.75, smooth(-0.4, 1.0, g.noise(label + ' feather', 0.07, 0.01, 0.9)))
    first = smooth(0, feather, where - level)
    deeper = smooth(0.5, 0.62, g.noise(label + ' deeper', 0.06, 0.003, 0.75, 2.0)) * smooth(0.25, 0.60, where - level)
    return first + 0.8 * deeper


def brownstone():
    g = Grid('brownstone', 2048, 2.4)
    c = Courses(g, 1.2, 0.4)
    d = c.inside(0.004, 0.003, g.noise('edge x', 0.06, 0.006, 0.9) * 0.0007, g.noise('edge y', 0.06, 0.006, 0.9) * 0.0007)
    sand, lumps = g.noise('sand', 0.004, 0.0012, 0.0), g.noise('lumps', 0.05, 0.006, 0.9)
    small, large = grains(g, 'small', 0.0023), grains(g, 'large', 0.0048, 0.10)
    gone = spalls(g, c, 'spalls', 0.048)
    # Repairs in tinted cement: smoother, a little pinker, with a thin line around them.
    px, py = np.abs(c.u - c.each('patch x', 0.28)) - np.abs(c.each('patch w', 0.05, 0.13)), np.abs(c.v - c.each('patch y', 0.06)) - np.abs(c.each('patch h', 0.03, 0.09))
    outline = np.maximum(px, py) + 0.004 * g.noise('patch edge', 0.06, 0.006, 0.9)
    patched = c.some('patched', 0.25)
    patch, seam = smooth(0.0010, -0.0010, outline) * patched, smooth(0.0018, 0.0004, np.abs(outline)) * patched
    gone = gone * (1 - patch)
    raw = np.minimum(gone, 1)
    chip = chips(g, 0.030, 1.2, d, 0.009)
    holes = pits(g, 'pits', 0.019, 0.05, 0.0007, 0.0034, 0.0011) * (1 - patch)
    layers, crumb = g.noise('layers', 0.030, 0.0022, 0.5, 5, 4), g.noise('crumb', 0.012, 0.0014, 0.30)
    face = (c.each('proud', 0.0007) + c.v * c.each('tilt', 0.003) + 0.00045 * g.noise('wear', 0.25, 0.03, 1.1) + 0.00008 * lumps + 0.000035 * sand + 0.00004 * small
            + raw * (0.00022 * layers + 0.00020 * crumb) - holes - 0.0017 * gone - chip * 0.0022 - seam * 0.0006 + patch * 0.0004)
    bed = -0.0013 - 0.0014 * gone + 0.0004 * g.noise('mortar', 0.02, 0.0025, 0.5)
    top = face - round_edge(d, 0.003)
    on, height = set_in(top, bed, d, 0.004)
    shade = occlusion(g, height, 0.025)

    bedding = c.own('bedding', g.noise('bedding', 0.045, 0.004, 0.6, 16, 3))
    grit = g.noise('grit', 0.0030, 0.0012, 0.0)
    fresh = raw * smooth(-1.2, 1.0, c.each('fresh'))
    dirt = np.clip(0.30 * np.maximum(hollow(g, height, 0.005), 0) + 0.55 * smooth(0.010, 0, d) * (0.6 + 0.4 * g.noise('edge dirt', 0.1, 0.01)), 0, 1)
    stone = tones('#8b5f4a', (c.each('tone'), 0.055), (np.maximum(c.each('hue'), -1), (0.0, 0.020, 0.035)), (c.own('cloud', g.noise('cloud', 0.7, 0.05, 1.4)), 0.055),
                  (c.own('iron', g.noise('iron', 0.5, 0.05, 1.3)), (0.022, -0.004, -0.022)), (g.noise('mottle', 0.030, 0.003, 0.5), 0.038), (bedding, 0.034),
                  (small * (1 - 0.5 * patch), 0.120), (large * (1 - 0.6 * patch), 0.065), (grit, 0.050), (fresh, (0.13, 0.06, 0.03)), (raw * crumb, 0.05), (raw * layers, 0.04), (patch, (0.05, 0.07, 0.09)))
    mica = pits(g, 'mica', 0.0085, 0.07, 0.0005, 0.0012, 1.0)
    rain = np.clip(runs(g, c, 'runs', 0.16), 0, 2.5)
    stone = stone * (1 - 0.26 * mica - 0.30 * np.clip(holes / 0.0011, 0, 1) - 0.28 * seam - 0.12 * rain)[..., None]
    soot = smooth(-0.6, 3.0, g.noise('soot', 0.30, 0.02, 1.2, 3.5, 90))
    stone = lay(stone, linear('#45352e'), dirt * 0.42 + soot * 0.20)
    mortar = tones('#7f5a49', (sand, 0.10), (g.noise('old', 0.25, 0.02), (0.10, 0.13, 0.15))) * (0.6 + 0.4 * smooth(0.5, 0.95, shade))[..., None]
    albedo = average_to(lay(mortar, stone, np.maximum(on, raw * 0.8)), [0.215, 0.112, 0.078])
    rough = np.clip(0.88 + 0.03 * sand + 0.05 * raw - 0.05 * patch, 0, 1)
    return write(g, strength=2.0, albedo=albedo, height=height, occlusion=shade, roughness=rough, blue=on, orm_size=1024, unit=[1.2, 0.4], bond=0.5,
                 mirror=True, vary={'tone': 0.055, 'hue': 0.016})


def crystals(g, label, pitch, pick):
    """Grains that touch: pick(random generator, count) returns one value per grain."""
    _, border, cell, count = g.cells(label, pitch)
    return np.asarray(pick(g.rng(label + ' pick'), count), np.float32)[cell], border


def granite():
    g = Grid('granite', 1024, 0.8)
    # Pale feldspar and glassy quartz in big grains, black mica in small ones that gather in clouds.
    feldspar, border = crystals(g, 'feldspar', 0.0062, lambda r, n: np.where(r.random(n) < 0.36, r.normal(-0.30, 0.08, n), r.normal(0.16, 0.10, n)))
    second, _ = crystals(g, 'second', 0.0027, lambda r, n: r.normal(0, 0.09, n))
    warm, _ = crystals(g, 'warm', 0.0060, lambda r, n: np.where(r.random(n) < 0.12, 1.0, r.normal(0, 0.12, n)))
    mica, _ = crystals(g, 'mica', 0.0026, lambda r, n: r.random(n))
    mica = smooth(0.0, 0.05, 0.115 + 0.075 * g.noise('clouds', 0.018, 0.002, 0.5) - mica)
    mica = np.clip(g.blur(mica, 0.00035) * 1.1, 0, 1)
    hammer, picked = g.noise('hammer', 0.012, 0.002, 0.4), pits(g, 'pits', 0.012, 0.12, 0.0008, 0.0026, 0.0009)
    height = 0.00016 * hammer + 0.00030 * g.noise('flat', 0.2, 0.03, 1.1) + g.blur(feldspar, 0.0006) * 0.00020 - 0.00010 * mica - picked
    shade = occlusion(g, height, 0.012)
    stone = tones('#9d9c9c', (feldspar, 1.0), (second, 1.0), (warm, (0.10, 0.02, -0.06)), (g.noise('fine', 0.0025, 0.0015, 0.0), 0.05), (g.noise('cloud', 0.5, 0.05, 1.3), 0.025),
                  (smooth(0.0006, 0, border), -0.06), (picked / 0.0009, -0.25))
    stone = lay(stone, linear('#2c2c2f') * (1 + second)[..., None], mica * 0.90)
    dust = 0.25 * np.clip(hollow(g, height, 0.005), 0, 1) + 0.10 * smooth(-1, 3, g.noise('dust', 0.35, 0.04, 1.3))
    stone = lay(stone, linear('#6f6960'), dust)
    albedo = average_to(stone, [0.314, 0.312, 0.316])
    rough = np.clip(0.70 + 0.10 * np.clip(hollow(g, height, 0.004), -0.5, 1) - 0.25 * feldspar + 0.05 * mica + 0.3 * dust, 0, 1)
    return write(g, strength=2.0, albedo=albedo, height=height, occlusion=shade, roughness=rough, drift=1.0)
