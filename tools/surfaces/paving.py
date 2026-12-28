"""What people walk on: flags of warm stone, New York bluestone, Belgian block."""
import numpy as np

from fields import Courses, Grid, chips, grains, mix, pits, round_edge, set_in, smooth
from output import average_to, lay, linear, write
from relief import hollow, occlusion
from stone import tones


def gum(g, label, pitch, share):
    """Old chewing gum: flat dark discs trodden into every city pavement."""
    bend = g.noise(label + ' bend', 0.02, 0.003, 0.8) * 0.0016
    d, _, cell, count = g.cells(label, pitch, dx=bend)
    r = g.rng(label + ' size')
    size = np.where(r.random(count) < share, r.uniform(0.006, 0.014, count), 0)[cell]
    fade = r.uniform(0.35, 1.0, count).astype(np.float32)[cell]
    return np.where(size > 0, smooth(1.0, 0.75, d / np.maximum(size, 1e-6)), 0) * fade


def joint_dirt(g, d, reach):
    return smooth(reach, 0, d) * (0.55 + 0.45 * smooth(-1, 1, g.noise('joint dirt', 0.06, 0.006, 0.8)))


def paving_stone():
    g = Grid('paving_stone', 2048, 2.4)
    c = Courses(g, 0.6, 0.6)
    d = c.inside(0.006, 0.003, g.noise('edge x', 0.05, 0.004, 0.7) * 0.0008, g.noise('edge y', 0.05, 0.004, 0.7) * 0.0008, c.each('turn', 0.0010))
    chip = chips(g, 0.028, 0.9, d, 0.010)
    sand, picked = g.noise('sand', 0.0045, 0.0013, 0.1), g.noise('picked', 0.008, 0.0020, 0.3)
    small, large = grains(g, 'small', 0.0022), grains(g, 'large', 0.0046, 0.10)
    coarse = 0.55 + 0.75 * smooth(-1.2, 1.6, c.each('coarse'))  # some flags show their grain more than others
    wear = smooth(-1.0, 1.4, c.own('wear', g.noise('wear', 0.35, 0.04, 1.0)))
    layers = c.own('layers', g.noise('layers', 0.16, 0.006, 0.9, 2.2, 20))
    holes = pits(g, 'pits', 0.0075, 0.045, 0.0005, 0.0018, 0.0004) * smooth(-0.3, 1.0, c.own('pitted', g.noise('pitted', 0.20, 0.02)))
    rough_part = mix(1.0, 0.45, wear)
    face = (c.each('step', 0.0009) + c.u * c.each('tilt u', 0.0028) + c.v * c.each('tilt v', 0.0028) + 0.0007 * c.own('bow', g.noise('bow', 0.4, 0.05, 1.2))
            + 0.00007 * picked * rough_part + (0.00004 * sand + 0.00006 * small * coarse) * rough_part + 0.00012 * layers - holes - chip * 0.003)
    bed = -0.0036 + 0.0007 * g.noise('fill', 0.03, 0.003, 0.6) + 0.0002 * sand
    stone_top = face - round_edge(d, 0.0035)
    on, height = set_in(stone_top, bed, d, 0.004)
    shade = occlusion(g, height, 0.025)

    band = np.sin(9 * layers + 2.5 * c.own('swirl', g.noise('swirl', 0.3, 0.03, 1.0)))
    spot = gum(g, 'gum', 0.16, 0.16) * on
    stone = tones('#b9b0a0', (c.each('tone'), 0.085), (c.each('hue'), (0.030, 0.0, -0.045)), (c.own('cloud', g.noise('cloud', 0.6, 0.04, 1.3)), 0.028),
                  (layers, (0.014, 0.008, 0.0)), (band * c.each('banded', 0.5, 0.6), (0.012, 0.006, -0.004)), (small * coarse, 0.19), (large * coarse, 0.13),
                  (np.maximum(large, 0) * coarse, (0.03, 0.0, -0.05)), (g.noise('fine', 0.0036, 0.0013, 0.0), 0.060), (g.noise('mottle', 0.03, 0.004, 0.5), 0.030), (wear, 0.04))
    specks = pits(g, 'specks', 0.010, 0.10, 0.0006, 0.0018, 1.0)
    stone = stone * (1 - 0.20 * specks - 0.34 * np.clip(holes / 0.0008, 0, 1))[..., None]
    dirt = np.clip(0.55 * joint_dirt(g, d, 0.022) + 0.42 * np.maximum(hollow(g, height, 0.005), 0), 0, 1)
    stone = lay(stone, linear('#6a6155'), dirt * 0.55)
    stone = lay(stone, linear('#4a4640'), spot * 0.62)
    fill = tones('#6b6256', (sand, 0.18), (g.noise('fill tone', 0.12, 0.01), 0.15)) * (0.55 + 0.45 * smooth(0.45, 0.95, shade))[..., None]
    albedo = average_to(lay(fill, stone, on), [0.470, 0.432, 0.366])
    rough = np.clip(0.84 - 0.12 * wear + 0.04 * sand + 0.05 * dirt - 0.08 * spot, 0, 1)
    return write(g, strength=2.0, albedo=albedo, height=height + spot * 0.0004, occlusion=shade, roughness=rough, blue=on, orm_size=1024, unit=[0.6, 0.6], bond=0.5,
                 mirror=True, vary={'tone': 0.08, 'hue': 0.025})


def bluestone():
    g = Grid('bluestone', 2048, 2.7)
    c = Courses(g, 0.9, 0.9, 0)
    d = c.inside(0.009, 0.004, g.noise('edge x', 0.08, 0.004, 0.7) * 0.0012, g.noise('edge y', 0.08, 0.004, 0.7) * 0.0012, c.each('turn', 0.0010))
    chip = chips(g, 0.032, 0.8, d, 0.012, 0.003)
    # Split along its bed: a few thin sheets have come away, with an edge that is sharp in one place and worn off in the next.
    bed_field = c.own('bed', g.noise('bed', 0.55, 0.005, 0.95, 1.7, 25))
    cleft = np.zeros_like(bed_field)
    for i, (level, thick) in enumerate(((-1.0, 1.0), (-0.1, 0.6), (0.8, 1.1))):
        worn = smooth(1.1, -0.5, c.own(f'worn {i}', g.noise(f'worn {i}', 0.14, 0.02, 1.0)))
        cleft += thick * smooth(0, mix(0.05, 0.9, worn), bed_field - level - c.each(f'level {i}', 0.3))
    small, large = grains(g, 'small', 0.0021, 0.12), grains(g, 'large', 0.0050, 0.08)
    sand, ripple = g.noise('sand', 0.0045, 0.0015, 0.1), c.own('ripple', g.noise('ripple', 0.05, 0.006, 0.8, 2.5, 25))
    riven = c.some('riven', 0.6) * 0.8 + 0.2
    face = (c.each('step', 0.0012) + c.u * c.each('tilt u', 0.0024) + c.v * c.each('tilt v', 0.0024) + 0.00130 * cleft * riven
            + 0.00026 * ripple * riven + 0.00003 * sand + 0.00006 * small - chip * 0.0035
            - pits(g, 'pits', 0.010, 0.022, 0.0004, 0.0014, 0.00025) * smooth(0.2, 1.4, c.own('pitted', g.noise('pitted', 0.25, 0.02))))
    top = face - round_edge(d, 0.005)
    bed = -0.0050 + 0.0010 * g.noise('fill', 0.03, 0.003, 0.6) + 0.00025 * sand
    on, height = set_in(top, bed, d, 0.006)
    shade = occlusion(g, height, 0.025)

    # Iron in the stone turns some flags plum or rust, never evenly.
    plum = smooth(-0.2, 1.8, 0.55 * c.own('plum', g.noise('plum', 0.6, 0.006, 0.7, 2.2, 25)) + 1.1 * c.each('plum'))
    rust = smooth(0.3, 2.6, 0.75 * c.own('rust', g.noise('rust', 0.5, 0.004, 0.55, 2.6, 25)) + 1.0 * c.each('rust'))
    spot = gum(g, 'gum', 0.17, 0.16) * on
    stone = tones('#7f8a94', (c.each('tone'), 0.085), (c.own('cloud', g.noise('cloud', 0.7, 0.04, 1.3)), 0.040), ((cleft - 1.3) * riven, 0.035), (ripple, 0.016),
                  (small, 0.135), (large, 0.075), (np.maximum(large, 0), (0.0, 0.006, 0.02)), (g.noise('mottle', 0.03, 0.004, 0.5), 0.030), (g.noise('fine', 0.0036, 0.0013, 0.0), 0.040), (c.own('green', g.noise('green', 0.5, 0.05)), (-0.02, 0.008, -0.012)))
    stone = lay(stone, linear('#80737a') * (1 + 0.04 * ripple + 0.14 * small)[..., None], plum * 0.52)
    stone = lay(stone, linear('#93745a') * (1 + 0.05 * ripple + 0.14 * small)[..., None], rust * 0.42)
    damp = smooth(0.8, 2.8, g.noise('damp', 0.35, 0.02, 1.2))
    dirt = np.clip(0.5 * joint_dirt(g, d, 0.03) + 0.35 * np.maximum(hollow(g, height, 0.006), 0), 0, 1)
    stone = stone * (1 - 0.16 * damp)[..., None]
    stone = lay(stone, linear('#524d48'), dirt * 0.55)
    stone = lay(stone, linear('#3a3a3b'), spot * 0.55)
    fill = tones('#3b3935', (sand, 0.2), (g.noise('fill tone', 0.12, 0.01), 0.18)) * (0.5 + 0.5 * smooth(0.45, 0.95, shade))[..., None]
    albedo = average_to(lay(fill, stone, on), [0.215, 0.236, 0.258])
    rough = np.clip(0.76 + 0.05 * sand + 0.05 * ripple - 0.10 * damp - 0.05 * spot + 0.08 * dirt, 0, 1)
    return write(g, strength=2.0, albedo=albedo, height=height + spot * 0.0004, occlusion=shade, roughness=rough, blue=on, orm_size=1024, unit=[0.9, 0.9], bond=0,
                 mirror=True, vary={'tone': 0.12, 'hue': 0.028})


def cobble():
    g = Grid('cobble', 2048, 1.6)
    c = Courses(g, 0.2, 0.1)
    d = c.inside(0.011, 0.016, g.noise('edge x', 0.07, 0.008, 1.1) * 0.0024 + c.each('shift x', 0.0036), g.noise('edge y', 0.07, 0.008, 1.1) * 0.0024 + c.each('shift y', 0.0020),
                 c.each('turn', 0.020), c.each('trim', 0.0080, 0.006))
    lumps, sand = g.noise('lumps', 0.045, 0.005, 0.9), g.noise('sand', 0.0040, 0.0012, 0.1)
    # Tops are worn into cushions by a century of wheels.
    dome = 0.0085 * (1 - np.exp(-np.maximum(d, 0) / 0.011)) - np.maximum(-d, 0) * 1.6
    cushion = 0.0055 * (1 - (1 - np.clip(d / 0.042, 0, 1)) ** 2)
    chip = chips(g, 0.030, 1.0, d, 0.013)
    small, large = grains(g, 'small', 0.0021, 0.24), grains(g, 'large', 0.0048, 0.20)
    top = (dome + cushion + c.each('step', 0.0020) + c.u * c.each('tilt u', 0.012) + c.v * c.each('tilt v', 0.018) + 0.0008 * lumps + 0.00004 * sand
           + 0.00007 * small + 0.00010 * large - chip * 0.0028 - pits(g, 'pits', 0.010, 0.05, 0.0005, 0.0022, 0.0006))
    fill = 0.0002 + 0.0011 * g.noise('fill', 0.04, 0.004, 0.7) + 0.0004 * g.noise('fill sand', 0.004, 0.0014, 0.1)
    on, height = set_in(top, fill, d, 0.004)
    shade = occlusion(g, height, 0.03, 12)

    kind = c.values(g.rng('kind').choice(4, c.count, p=[0.46, 0.24, 0.18, 0.12]))
    base = np.choose(kind.astype(int)[..., None], [linear('#77777a'), linear('#6a6d72'), linear('#84786f'), linear('#5c5a5a')])
    stone = base * np.maximum(1 + 0.10 * c.each('tone') + 0.27 * small + 0.18 * large + 0.04 * lumps + 0.04 * g.noise('cloud', 0.10, 0.01, 0.8), 0.1)[..., None]
    polish = smooth(0.0045, 0.0085, dome) * (1 - chip)
    stone = stone * mix(0.80, 1.07, polish)[..., None]
    dirt = np.clip(smooth(0.010, 0.0, d) * 0.9 + 0.35 * np.maximum(hollow(g, height, 0.006), 0), 0, 1)
    stone = lay(stone, linear('#4a433a'), dirt * 0.65)
    ground = tones('#5e5548', (g.noise('fill sand', 0.004, 0.0014, 0.1), 0.24), (g.noise('fill tone', 0.12, 0.008), 0.18)) * (0.45 + 0.55 * smooth(0.35, 0.9, shade))[..., None]
    moss = smooth(1.0, 2.0, g.noise('moss', 0.22, 0.006, 0.8)) * (1 - on)
    ground = lay(ground, linear('#4a5230'), moss * 0.6)
    albedo = average_to(lay(ground, stone, on), [0.156, 0.147, 0.137])
    rough = np.where(on > 0.5, np.clip(0.80 - 0.26 * polish + 0.05 * sand, 0, 1), 0.95)
    return write(g, albedo=albedo, height=height, occlusion=shade, roughness=rough, blue=on, orm_size=1024, unit=[0.2, 0.1], bond=0.5,
                 vary={'tone': 0.12, 'hue': 0.03})
