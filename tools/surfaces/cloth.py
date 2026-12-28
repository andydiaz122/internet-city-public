"""Awning canvas."""
import numpy as np

from fields import Grid, smooth
from output import average_to, cover, linear, write
from relief import occlusion
from stone import tones


def fabric():
    g = Grid('fabric', 1024, 0.36)
    threads = 200  # per tile and direction: 1.8 mm apart, a heavy duck; finer ones vanish at arm's length
    r = g.rng('threads')
    bend_x, bend_y = g.noise('bend x', 0.05, 0.004, 0.8) * 0.00030, g.noise('bend y', 0.05, 0.004, 0.8) * 0.00030
    across, up = (g.x + bend_x) / g.size * threads, (g.y + bend_y) / g.size * threads
    warp, weft = np.floor(across).astype(int) % threads, np.floor(up).astype(int) % threads
    over = ((warp + weft) % 2).astype(np.float32)  # plain weave: each thread goes over one, under one
    fu, fv = across - np.floor(across) - 0.5, up - np.floor(up) - 0.5
    fat_warp, fat_weft = r.normal(1, 0.10, threads).astype(np.float32)[warp], r.normal(1, 0.10, threads).astype(np.float32)[weft]
    warp_top = np.sqrt(np.maximum(1 - (fu * 2.1 / fat_warp) ** 2, 0)) * (0.55 + 0.45 * np.cos(fv * np.pi))
    weft_top = np.sqrt(np.maximum(1 - (fv * 2.1 / fat_weft) ** 2, 0)) * (0.55 + 0.45 * np.cos(fu * np.pi))
    weave = np.where(over > 0.5, np.maximum(warp_top, weft_top * 0.45), np.maximum(weft_top, warp_top * 0.45))
    height = 0.00026 * weave + 0.00016 * g.noise('slack', 0.08, 0.012, 1.0)
    shade = occlusion(g, height, 0.0022, 8)
    tone = np.where(over > 0.5, r.normal(0, 1, threads)[warp], r.normal(0, 1, threads)[weft]).astype(np.float32)
    cloth = tones('#f4f2ec', (weave - weave.mean(), 0.20), (tone, 0.055), (g.noise('fade', 0.18, 0.02, 0.8), 0.010), (g.noise('fluff', 0.002, 0.0008, 0.1), 0.012))
    cloth = average_to(cloth, [0.890, 0.880, 0.855])
    stain = smooth(0.9, 2.6, g.noise('stain', 0.15, 0.006, 0.8))
    cloth, own = cover(cloth, np.ones_like(stain), linear('#7d7568'), stain * 0.05 + 0.10 * smooth(0.75, 0.35, shade))
    return write(g, albedo=cloth, height=height, occlusion=0.25 + 0.75 * shade, roughness=np.clip(0.93 + 0.02 * tone, 0, 1), blue=own, tint=True,
                 quality=(86, 84, 82), drift=1.0)
