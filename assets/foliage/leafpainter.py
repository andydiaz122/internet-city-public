"""Paints leaves, stems and petals into atlas cells, offline.

Every leaf is a curved surface posed in 3D and drawn through a depth buffer, so overlapping leaves hide each other,
each keeps its own normal, and foreshortened ones look foreshortened. A cell is a square seen from the front:
x -0.5..0.5 to the right, y 0..1 upwards from the point where the spray is attached, z toward the viewer.
"""
import json
import numpy as np
from scipy import ndimage

SPREAD = 5.0  # texels on either side of an outline over which alpha ramps from 0 to 1


def rotation(turn=0.0, pitch=0.0, roll=0.0):
    """Leaf frame to cell frame: roll about the midrib, pitch the tip toward the viewer, then turn in the picture (0 = up, + = right)."""
    cz, sz, cx, sx, cy, sy = np.cos(-turn), np.sin(-turn), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    return rz @ rx @ ry


class Cell:
    def __init__(self, size=256, oversample=4, channels=3):
        self.size, self.k = size, oversample
        n = self.n = size * oversample
        self.z = np.full((n, n), -1e9, np.float32)
        self.data = np.zeros((n, n, channels), np.float32)
        self.normal = np.zeros((n, n, 3), np.float32)
        self.normal[..., 2] = 1
        self.layers = np.zeros((n, n), np.float32)

    def _window(self, x0, x1, y0, y1):
        n = self.n
        i0, i1 = max(0, int((x0 + 0.5) * n) - 2), min(n, int((x1 + 0.5) * n) + 3)
        j0, j1 = max(0, int((1 - y1) * n) - 2), min(n, int((1 - y0) * n) + 3)
        if i1 <= i0 or j1 <= j0:
            return None
        x = (np.arange(i0, i1) + 0.5) / n - 0.5
        y = 1 - (np.arange(j0, j1) + 0.5) / n
        return (slice(j0, j1), slice(i0, i1)), *np.meshgrid(x, y)

    def _put(self, at, inside, z, normal, values):
        front = inside & (z > self.z[at])
        self.layers[at] += inside
        self.z[at] = np.where(front, z, self.z[at])
        self.normal[at] = np.where(front[..., None], normal, self.normal[at])
        self.data[at] = np.where(front[..., None], values, self.data[at])

    def blade(self, base, size, pose, outline, surface, colour, reach=1.25):
        """outline(u, v) -> inside; surface(u, v) -> height in leaf units; colour(u, v, seen_from_behind) -> channels. The leaf starts at (0,0) and points along +v."""
        base = np.asarray(base, float)
        corners = np.array([[sx * reach, sy, 0] for sx in (-1, 1) for sy in (-0.4, reach)]) @ pose.T * size + base
        w = self._window(corners[:, 0].min(), corners[:, 0].max(), corners[:, 1].min(), corners[:, 1].max())
        if w is None:
            return
        at, x, y = w
        a = pose[:2, :2]
        det = np.linalg.det(a)
        if abs(det) < 0.06:
            return
        inv = np.linalg.inv(a)
        px, py = (x - base[0]) / size, (y - base[1]) / size
        h = np.zeros_like(px)
        for _ in range(4):  # the curvature moves the outline a little, so solve for the point on the curved surface
            qx, qy = px - h * pose[0, 2], py - h * pose[1, 2]
            u, v = inv[0, 0] * qx + inv[0, 1] * qy, inv[1, 0] * qx + inv[1, 1] * qy
            h = np.clip(surface(u, v), -0.6, 0.6)
        inside = outline(u, v)
        if not inside.any():
            return
        e = 1e-3
        hu, hv = (surface(u + e, v) - surface(u - e, v)) / (2 * e), (surface(u, v + e) - surface(u, v - e)) / (2 * e)
        nl = np.stack([-hu, -hv, np.ones_like(hu)], -1)
        nl /= np.linalg.norm(nl, axis=-1, keepdims=True)
        normal = nl @ pose.T
        behind = normal[..., 2] < 0
        normal = np.where(behind[..., None], -normal, normal)
        z = base[2] + size * (u * pose[2, 0] + v * pose[2, 1] + h * pose[2, 2])
        self._put(at, inside, z, normal, colour(u, v, behind))

    def stem(self, points, radius, values):
        """A round stalk through 3D points; radius may taper: (start, end)."""
        p = np.asarray(points, float)
        r0, r1 = radius if isinstance(radius, tuple) else (radius, radius)
        n = len(p) - 1
        for i in range(n):
            a, b = p[i], p[i + 1]
            ra, rb = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
            m = max(ra, rb)
            w = self._window(min(a[0], b[0]) - m, max(a[0], b[0]) + m, min(a[1], b[1]) - m, max(a[1], b[1]) + m)
            if w is None:
                continue
            at, x, y = w
            d = b[:2] - a[:2]
            t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / max(d @ d, 1e-9), 0, 1)
            dx, dy = x - (a[0] + d[0] * t), y - (a[1] + d[1] * t)
            r = ra + (rb - ra) * t
            q = np.hypot(dx, dy) / r
            nz = np.sqrt(np.clip(1 - q * q, 0, 1))
            normal = np.stack([dx / r, dy / r, np.maximum(nz, 0.05)], -1)
            normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
            self._put(at, q < 1, a[2] + (b[2] - a[2]) * t + nz * r, normal, np.broadcast_to(np.asarray(values, float), (*q.shape, self.data.shape[2])))

    def finish(self):
        """Down to texture size: channels, normals, how open each spot is (1) or tucked under its neighbours (0), leaf layers, alpha ramp."""
        k, inside = self.k, self.z > -1e8
        z = np.where(inside, self.z, 0)
        cover = inside.astype(np.float32)
        shade = np.zeros_like(z)
        for sigma in (0.012, 0.035):
            s = sigma * self.n
            near = ndimage.gaussian_filter(z * cover, s) / np.maximum(ndimage.gaussian_filter(cover, s), 1e-3)
            shade += np.clip((near - self.z) / (sigma * 2.2), 0, 1) * 0.5
        open_ = np.where(inside, 1 - shade, 1)
        distance = np.where(inside, ndimage.distance_transform_edt(inside), -ndimage.distance_transform_edt(~inside)) / k
        nearest = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True) if inside.any() else None
        spread = lambda a: a if nearest is None else a[nearest[0], nearest[1]]  # colour reaches past the outline, so filtering never picks up background
        shrink = lambda a: a.reshape(self.size, k, self.size, k, -1).mean((1, 3))
        alpha = np.clip(0.5 + shrink(distance)[..., 0] / (2 * SPREAD), 0, 1)
        normal = shrink(spread(self.normal))
        normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-6)
        return {
            'data': shrink(spread(self.data)), 'normal': normal, 'open': shrink(spread(open_))[..., 0],
            'layers': shrink(spread(self.layers))[..., 0], 'alpha': alpha,
        }


def assemble(cells, columns, build):
    size = cells[0]['alpha'].shape[0]
    rows = -(-len(cells) // columns)
    sheet = None
    for i, c in enumerate(cells):
        tile = build(c)
        if sheet is None:
            sheet = np.zeros((rows * size, columns * size, tile.shape[2]), np.float32)
        r, q = divmod(i, columns)
        sheet[r * size:(r + 1) * size, q * size:(q + 1) * size] = tile
    return sheet


def coverage_thresholds(alpha, levels):
    """The alpha at which to cut every mip level, so a spray keeps covering the same area as it gets smaller."""
    a = np.round(alpha * 255).astype(np.float64)
    want = (a > 127.5).mean()
    cuts = []
    for level in range(levels):
        if level:
            a = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3))
        cuts.append(round(float(np.quantile(a, 1 - want)) / 255, 4) if level else 0.5)
    return cuts


def tight_box(alpha, margin=2):
    """Part of the cell that is not empty, as [left, bottom, right, top] in cell units (0..1)."""
    n = alpha.shape[0]
    ys, xs = np.where(alpha > 0.35)
    x0, x1, y0, y1 = max(0, xs.min() - margin), min(n, xs.max() + 1 + margin), max(0, ys.min() - margin), min(n, ys.max() + 1 + margin)
    return [round(x0 / n, 4), round(1 - y1 / n, 4), round(x1 / n, 4), round(1 - y0 / n, 4)]


def to_bytes(a):
    return np.clip(np.round(a * 255), 0, 255).astype(np.uint8)


def write_json(path, value):
    with open(path, 'w') as f:
        json.dump(value, f, indent=1)
        f.write('\n')
