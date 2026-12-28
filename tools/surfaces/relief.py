"""What light makes of a height field (metres): slopes, shade in the hollows, worn edges."""
import numpy as np


def normals(g, height, strength=1.0):
    """Unit normals, x right, y up, z out of the wall."""
    k = strength / (2 * g.px)
    nx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * k
    ny = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * k
    length = np.sqrt(nx * nx + ny * ny + 1)
    return np.stack([nx / length, ny / length, 1 / length], -1).astype(np.float32)


def occlusion(g, height, reach=0.03, directions=10, depth=1.0):
    """Share of the sky each point sees over its own surroundings up to `reach` metres away (1 = open)."""
    steps = np.unique(np.round(np.geomspace(1, max(2, reach / g.px), 8)).astype(int))
    seen = np.zeros_like(height)
    for a in np.arange(directions) * 2 * np.pi / directions:
        rise = np.zeros_like(height)
        for s in steps:
            dc, dr = int(round(np.cos(a) * s)), int(round(np.sin(a) * s))
            far = np.hypot(dc, dr) * g.px
            if far:
                np.maximum(rise, (np.roll(height, (dr, dc), (0, 1)) - height) * (depth / far), out=rise)
        seen += 1 / (1 + rise * rise)
    return seen / directions


def hollow(g, height, width):
    """Positive in hollows, negative on edges and bumps about `width` metres wide; about -1..1."""
    d = g.blur(height, width) - height
    return np.clip(d / (2 * d.std() + 1e-12), -1.5, 1.5)
