"""Random fields that repeat without a seam. Metres everywhere; x to the right, y up, row 0 is the top of the picture."""
import zlib

import numpy as np
from scipy import fft, ndimage
from scipy.spatial import cKDTree


def smooth(lo, hi, x):
    """0 below lo, 1 above hi, soft in between (lo may be larger than hi)."""
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


class Grid:
    """A square patch of `size` metres in n x n pixels that continues at its own opposite edge."""

    def __init__(self, name, n, size):
        self.name, self.n, self.size, self.px = name, n, float(size), size / n
        r = (np.arange(n, dtype=np.float32) + 0.5) * self.px
        self.x = np.broadcast_to(r, (n, n))
        self.y = np.broadcast_to((size - r)[:, None], (n, n))

    def rng(self, label):
        return np.random.default_rng(zlib.crc32(f'{self.name}/{label}'.encode()))

    def noise(self, label, coarse, fine=0.0, slope=1.0, stretch=1.0, angle=0.0):
        """Clouds with mean 0 and spread 1, made of features from `coarse` down to `fine` metres.
        slope 0: every size equally strong, 1: each halving of size halves the strength.
        stretch: how many times longer features are along `angle` (degrees, 0 = along x)."""
        n = self.n
        kx, ky = fft.rfftfreq(n, self.px)[None, :], fft.fftfreq(n, self.px)[:, None]
        c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        k = np.hypot((kx * c - ky * s) * stretch, kx * s + ky * c).astype(np.float32)
        k[0, 0] = 1
        gain = k ** -(1 + slope) / (1 + (1 / (coarse * k)) ** 8)
        if fine:
            gain *= np.exp(-((k * fine) ** 2))
        gain[0, 0] = 0
        white = self.rng(label).standard_normal((n, n), dtype=np.float32)
        f = fft.irfft2(fft.rfft2(white, workers=4) * gain, s=(n, n), workers=4)
        return (f / f.std()).astype(np.float32)

    def blur(self, f, metres):
        return ndimage.gaussian_filter(f, metres / self.px, mode='wrap')

    def read(self, f, dx, dy, order=1):
        """f as seen after moving every point by (dx, dy) metres."""
        rows, cols = np.mgrid[0:self.n, 0:self.n].astype(np.float32)
        return ndimage.map_coordinates(f, [rows - dy / self.px, cols + dx / self.px], order=order, mode='grid-wrap')

    def points(self, label, pitch, jitter=1.0):
        m = max(1, round(self.size / pitch))
        i, j = np.meshgrid(np.arange(m), np.arange(m))
        at = np.stack([i.ravel(), j.ravel()], 1) + 0.5 + jitter * (self.rng(label).random((m * m, 2)) - 0.5)
        return (at * self.size / m) % self.size

    def cells(self, label, pitch, jitter=1.0, dx=0.0, dy=0.0):
        """Irregular cells about `pitch` metres apart: distance to the centre, distance to the border, cell number, cell count.
        dx, dy bend the borders."""
        centres = self.points(label, pitch, jitter)
        at = np.stack([(self.x + dx).ravel(), (self.y + dy).ravel()], 1) % self.size
        d, i = cKDTree(centres, boxsize=self.size).query(at, k=2, workers=6)
        gap = centres[i[:, 0]] - centres[i[:, 1]]
        gap -= self.size * np.round(gap / self.size)
        border = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(np.hypot(gap[:, 0], gap[:, 1]), 1e-9))
        shape = (self.n, self.n)
        return d[:, 0].reshape(shape).astype(np.float32), border.reshape(shape).astype(np.float32), i[:, 0].reshape(shape), len(centres)

    def stamp(self, field, x, y, reach, draw):
        """Change a small neighbourhood: draw(old, dx, dy) gets metres from (x, y) and returns the new values."""
        r = int(np.ceil(reach / self.px))
        col, row = int(x / self.px), int((self.size - y) / self.px)
        span = np.arange(-r, r + 1)
        rows, cols = (row + span) % self.n, (col + span) % self.n
        dx = (col + span + 0.5) * self.px - x
        dy = self.size - (row + span + 0.5) * self.px - y
        window = np.ix_(rows, cols)
        field[window] = draw(field[window], dx[None, :], dy[:, None])

    def scatter(self, label, count, reach, draw, field=None):
        """Stamp `count` things at random places: draw(old, dx, dy, r) where r is a random generator."""
        field = np.zeros((self.n, self.n), np.float32) if field is None else field
        r = self.rng(label)
        for x, y in r.random((count, 2)) * self.size:
            self.stamp(field, x, y, reach, lambda old, dx, dy: draw(old, dx, dy, r))
        return field


def pits(g, label, pitch, share, smallest, largest, depth):
    """Little holes: about one per pitch x pitch, of which `share` are open."""
    d, _, cell, count = g.cells(label, pitch, dx=g.noise(label + ' bend', pitch, pitch / 6) * pitch * 0.05)
    r = g.rng(label + ' size')
    size = np.where(r.random(count) < share, smallest + (largest - smallest) * r.random(count) ** 3, 0)[cell]
    return np.where(size > 0, smooth(1.0, 0.35, d / np.maximum(size, 1e-6)), 0) * depth * np.minimum(size / largest * 1.6, 1)


def chips(g, coarse, edge, d, reach, outside=0.002):
    """Bites out of the rim of a unit, d metres inside its outline. The noise needs `edge` sigma at the rim but 3.4 further in,
    or every face fills up with craters."""
    needed = mix(3.4, edge, np.exp(-np.maximum(d, 0) / reach))
    return smooth(needed, needed + 0.6, g.noise('bite', coarse, 0.003, 0.8)) * (d > -outside)


def grains(g, label, size, dark=0.16):
    """Mineral grain: touching grains about `size` metres wide, each of one brightness, a share of them dark. Mean 0, spread 1.
    Photographs of stone have their strongest contrast here, in the smallest detail; clouds alone look painted."""
    _, _, cell, count = g.cells(label, size)
    r = g.rng(label + ' tone')
    tone = np.where(r.random(count) < dark, r.normal(-1.9, 0.6, count), r.normal(0.33, 0.7, count)).astype(np.float32)
    tone = g.blur(tone[cell], size * 0.15)
    return (tone - tone.mean()) / tone.std()


def round_edge(d, radius):
    """How far a rounded arris has dropped at distance d inside the outline; falls away steeply outside it."""
    inside = radius - np.sqrt(np.maximum(radius ** 2 - np.clip(radius - d, 0, radius) ** 2, 0))
    return inside + np.maximum(-d, 0) * 2.5


def set_in(top, bed, d, reach):
    """Units in their joints: which share of a pixel is unit, and the surface both make. The joint may creep over a broken edge, but from
    `reach` metres inside the outline it is always the unit: a block that sits deep must not vanish behind its own mortar."""
    inside = smooth(reach, 2 * reach, d)
    return np.maximum(smooth(-0.0002, 0.0006, top - bed), inside), mix(np.maximum(top, bed), top, inside)


class Courses:
    """Units laid in rows: which brick (or block, or flag) every pixel belongs to, and where in it.
    Row 0 is the lowest one; odd rows are shifted by `bond` units. The shader in recipes/surfaces.js counts the same way."""

    def __init__(self, g, width, height, bond=0.5):
        self.g, self.width, self.height, self.bond = g, width, height, bond
        self.columns, self.rows = round(g.size / width), round(g.size / height)
        if abs(self.columns * width - g.size) > 1e-6 or abs(self.rows * height - g.size) > 1e-6:
            raise ValueError(f'{g.name}: {width} x {height} does not fit a tile of {g.size} m')
        if bond and self.rows % 2:
            raise ValueError(f'{g.name}: a bond needs an even number of rows')
        row = np.floor(g.y / height).astype(int)
        along = g.x / width - (row % 2) * bond
        column = np.floor(along).astype(int) % self.columns
        self.id = row * self.columns + column
        self.count = self.rows * self.columns
        self.u = (along - np.floor(along) - 0.5) * width  # metres from the middle of the unit
        self.v = g.y - (row + 0.5) * height

    def each(self, label, spread=1.0, middle=0.0):
        """One normal random number per unit, as a field."""
        return self.values(np.clip(self.g.rng(label).standard_normal(self.count), -2.5, 2.5) * spread + middle)

    def some(self, label, share):
        """1 on a random share of the units, 0 on the others."""
        order = self.g.rng(label).permutation(self.count)
        return self.values((order < share * self.count).astype(float))

    def values(self, v):
        return np.asarray(v, np.float32)[self.id]

    def own(self, label, field):
        """The field cut into units and each piece taken from somewhere else, so nothing runs on across a joint."""
        r, n = self.g.rng(label), self.g.n
        down, right = r.integers(0, n, self.count), r.integers(0, n, self.count)
        rows, cols = np.ogrid[0:n, 0:n]
        return field[(rows + down[self.id]) % n, (cols + right[self.id]) % n]

    def inside(self, joint, corner=0.0, dx=0.0, dy=0.0, turn=0.0, trim=0.0):
        """Distance to the outline of a unit in metres, positive inside. dx, dy bend the outline; turn (radians) and
        trim (metres shorter) may differ per unit."""
        u, v = self.u + dx, self.v + dy
        u, v = u + turn * v, v - turn * u
        qx = np.abs(u) - (self.width - joint - trim) / 2 + corner
        qy = np.abs(v) - (self.height - joint - trim * 0.4) / 2 + corner
        return corner - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)
