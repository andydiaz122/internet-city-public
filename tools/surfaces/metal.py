"""Painted and bare metal. For bare metal the picture is the colour of the reflection.
Roughness must stay in a narrow band on bare metal and on glossy or dark paint: the lighting mixes a sharp and a blurred picture of the street by
roughness, and where the reflection is most of what one sees, a wide band turns into leopard skin. So wear shows in the colour instead."""
import numpy as np

from fields import Grid, grains, mix, pits, smooth
from output import average_to, cover, lay, linear, write
from relief import hollow, occlusion
from stone import tones


def metal_painted():
    g = Grid('metal_painted', 1024, 0.9)
    # Orange peel on top, and under it the soft steps of every earlier coat that chipped and was painted over.
    peel, cast = g.noise('peel', 0.0060, 0.0026, 0.0), g.noise('cast', 0.07, 0.010, 1.1)
    old = 0.8 * g.noise('old', 0.10, 0.004, 0.9) + 0.5 * g.noise('old where', 0.4, 0.06)
    scar = smooth(0.0, 0.10, old - np.quantile(old, 0.90)) + smooth(0.0, 0.10, old - np.quantile(old, 0.975))
    scar = g.blur(scar, 0.0011)
    weak = 0.8 * g.noise('weak', 0.035, 0.0022, 0.7) + 0.9 * g.noise('weak where', 0.35, 0.05)
    level = np.quantile(weak, 0.9987)
    chip = smooth(level, level + 0.07, weak)
    halo = smooth(level - 0.55, level + 0.1, g.blur(weak, 0.0012))
    specks = pits(g, 'specks', 0.022, 0.035, 0.0004, 0.0013, 1.0) * smooth(-0.2, 1.4, g.noise('specks where', 0.3, 0.05))
    height = 0.0000085 * peel + 0.00004 * cast - 0.00013 * scar - 0.00022 * chip + 0.00005 * specks
    shade = occlusion(g, height, 0.006)
    paint = tones('#f6f5f2', (g.noise('cloud', 0.4, 0.04, 0.8), 0.012), (g.noise('chalk', 0.2, 0.01, 0.7), 0.008), (scar, -0.010), (peel, 0.003))
    paint = average_to(paint, [0.915, 0.910, 0.892])
    grime = np.clip(0.6 * np.maximum(hollow(g, height, 0.004), 0), 0, 1)
    paint, own = cover(paint, np.ones_like(chip), linear('#857c70'), grime * 0.06)
    paint, own = cover(paint, own, linear('#8a5030'), np.clip(halo * 0.16 + specks * 0.75, 0, 0.9))
    rust = tones('#5b3423', (g.noise('rust', 0.006, 0.0012, 0.3), (0.22, 0.25, 0.25)))
    paint, own = cover(paint, own, rust, chip)
    rough = np.clip(0.40 + 0.008 * g.noise('gloss', 0.30, 0.06, 1.2) + 0.006 * peel + 0.45 * np.maximum(chip, specks), 0, 1)
    return write(g, albedo=paint, height=height, occlusion=shade, roughness=rough, blue=own, tint=True, quality=(92, 92, 88), strength=4.0, drift=1.0)


def iron():
    g = Grid('iron', 1024, 0.6)
    hammer, _, cell, count = g.cells('hammer', 0.016, dx=g.noise('bend', 0.02, 0.004) * 0.002)
    dent = -np.exp(-(hammer / 0.0075) ** 2) * g.rng('blows').uniform(0.2, 1.0, count).astype(np.float32)[cell]
    skin, brush = g.noise('skin', 0.0035, 0.0010, 0.3), g.noise('brush', 0.0040, 0.0012, 0.2, 14, 80)
    weak = 0.8 * g.noise('weak', 0.018, 0.0016, 0.6) + 0.8 * g.noise('weak where', 0.22, 0.03)
    level = np.quantile(weak, 0.990)
    chip = smooth(level, level + 0.12, weak)
    height = 0.00007 * dent + 0.000014 * skin + 0.000012 * brush - 0.00010 * chip + 0.00004 * chip * g.noise('scale', 0.004, 0.0010, 0.3)
    shade = occlusion(g, height, 0.006)
    paint = tones('#212225', (g.noise('cloud', 0.2, 0.02, 0.8), 0.07), (skin, 0.05), (dent, -0.02))
    dust = np.clip(0.55 * smooth(-0.3, 2.4, g.noise('dust', 0.05, 0.003, 0.7, 6, 90)) + 0.15 * np.maximum(hollow(g, height, 0.004), 0), 0, 1)
    paint = lay(paint, linear('#6a655e'), dust * 0.055)
    paint = lay(paint, tones('#46291c', (g.noise('rust', 0.005, 0.0010, 0.3), (0.28, 0.30, 0.3))), chip * 0.70)
    paint = average_to(paint, [0.0195, 0.0190, 0.0200])
    rough = np.clip(0.44 + 0.010 * g.noise('gloss', 0.25, 0.04, 1.0) + 0.012 * skin + 0.35 * chip + 0.03 * dust, 0, 1)
    return write(g, albedo=paint, height=height, occlusion=shade, roughness=rough, quality=(90, 90, 86), strength=3.0, drift=1.0)


def scratches(g, label, count, longest, width=0.00022):
    """Thin straight scratches in every direction."""
    def draw(old, dx, dy, r):
        turn, half = r.uniform(0, np.pi), longest * r.uniform(0.15, 1) ** 2 / 2
        along, off = dx * np.cos(turn) + dy * np.sin(turn), dy * np.cos(turn) - dx * np.sin(turn)
        off = off + r.normal(0, 3) * along ** 2
        return np.maximum(old, smooth(width * 1.6 + g.px * 0.7, 0, np.abs(off)) * smooth(half, half * 0.6, np.abs(along)) * r.uniform(0.25, 1))
    return g.scatter(label, count, longest / 2 + 0.001, draw)


def brass():
    g = Grid('brass', 1024, 0.4)
    # Hands keep it bright; where nobody touches it, it goes brown in soft clouds. No hard borders anywhere.
    dull = smooth(-2.0, 2.8, g.noise('dull', 0.30, 0.05, 1.8))
    fine, rub = scratches(g, 'fine', 700, 0.035), g.noise('rub', 0.0030, 0.0008, 0.2, 9, 25)
    haze = g.noise('haze', 0.02, 0.0016, 0.6)
    spots = smooth(2.3, 3.2, g.noise('spots', 0.008, 0.0012, 0.5) + 0.5 * dull)
    height = 0.000004 * rub - 0.000010 * fine + 0.000035 * g.noise('dents', 0.09, 0.03, 1.4) - 0.000008 * spots
    metal = tones('#e0b566', (haze, 0.012), (fine, 0.04), (rub, 0.010), (dull, (-0.17, -0.23, -0.30)))
    metal = average_to(lay(metal, linear('#5a4226'), spots * 0.45), [0.660, 0.385, 0.115])
    rough = np.clip(0.19 + 0.030 * dull + 0.006 * haze + 0.006 * rub + 0.03 * fine + 0.06 * spots, 0.06, 1)
    return write(g, albedo=metal, height=height, occlusion=np.ones_like(haze), roughness=rough, metalness=1, quality=(92, 98, 92), strength=8.0, drift=1.0)


def steel():
    g = Grid('steel', 1024, 0.6)
    line = 0.7 * g.noise('line', 0.0022, 0.0009, 0.0, 90, 0) + 0.5 * g.noise('line 2', 0.008, 0.0012, 0.3, 60, 0)
    smudge = smooth(-0.5, 2.6, g.noise('smudge', 0.16, 0.012, 1.0))
    fine = scratches(g, 'fine', 70, 0.06)
    height = 0.0000060 * line - 0.000008 * fine + 0.00005 * g.noise('bow', 0.25, 0.08, 1.4)
    metal = tones('#c9cbce', (line, 0.034), (g.noise('band', 0.030, 0.004, 0.6, 40, 0), 0.028), (g.noise('cloud', 0.3, 0.03, 0.8), 0.014), (fine, 0.06), (smudge, -0.07))
    metal = average_to(metal, [0.570, 0.576, 0.590])
    rough = np.clip(0.34 + 0.006 * line + 0.008 * smudge + 0.02 * fine, 0.06, 1)
    return write(g, albedo=metal, height=height, occlusion=np.ones_like(line), roughness=rough, metalness=1, quality=(92, 98, 92), strength=8.0, drift=[3.0, 0.5])


def copper_patina():
    g = Grid('copper_patina', 1024, 1.2)
    # Rain draws it: thin runs as long as an arm, darker where the green has not taken, chalky where it is thick.
    streak = (0.75 * g.noise('streak', 0.014, 0.0022, 0.4, 50, 90) + 0.65 * g.noise('wide', 0.07, 0.010, 0.9, 9, 90))
    streak = streak * (0.55 + 0.45 * smooth(-1, 1, g.noise('streak where', 0.35, 0.05)))
    powder = grains(g, 'powder', 0.0032, 0.10)
    crust, cloud = g.noise('crust', 0.012, 0.0014, 0.4), g.noise('cloud', 0.45, 0.04, 1.2)
    washed = smooth(0.6, 2.4, 0.9 * streak + 0.6 * g.noise('washed', 0.40, 0.04, 1.2))
    dark = smooth(0.7, 2.4, 0.6 * g.noise('dark', 0.16, 0.004, 0.75, 5.0, 90) - 1.0 * streak)
    height = 0.000045 * crust * (1 - washed) + 0.00005 * g.noise('sand', 0.0045, 0.0014, 0.1) + 0.0006 * g.noise('oilcan', 0.35, 0.06, 1.2) + 0.00003 * streak
    shade = occlusion(g, height, 0.008)
    skin = tones('#7fae9c', (cloud, (0.045, 0.030, 0.034)), (streak, (0.085, 0.060, 0.064)), (crust, 0.045), (g.noise('blue', 0.25, 0.02, 0.8), (-0.022, 0.0, 0.026)),
                 (powder, 0.085), (g.noise('fine', 0.0045, 0.0015, 0.0), 0.030))
    skin = lay(skin, linear('#a9c9b8'), smooth(0.9, 2.6, g.noise('pale', 0.05, 0.003, 0.6, 16, 90)) * 0.40)
    skin = lay(skin, linear('#4f5b48'), dark * 0.42)
    skin = lay(skin, tones('#5c4231', (crust, 0.12)), washed * 0.34)
    skin = average_to(skin, [0.185, 0.335, 0.268])
    rough = np.clip(0.72 + 0.05 * crust - 0.18 * washed, 0, 1)
    return write(g, albedo=skin, height=height, occlusion=shade, roughness=rough, metalness=0.0, quality=(90, 88, 86), drift=[0.5, 1.0])
