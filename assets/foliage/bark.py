"""Furrowed ginkgo bark that repeats without a seam: python3 assets/foliage/bark.py

One tile is 1 m around the trunk by 2 m up it (1024 x 2048).
bark_albedo.jpg, bark_normal.jpg, bark_orm.jpg (r: shade in the furrows, g: roughness, b: height)
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).parent
W, H = 1024, 2048
METRES = (1.0, 2.0)
rng = np.random.default_rng(7)
X, Y = np.meshgrid((np.arange(W) + 0.5) / W * METRES[0], (np.arange(H) + 0.5) / H * METRES[1])


def clouds(size_x, size_y, slope=1.6):
    """Seamless noise whose features are about size_x by size_y metres. Mean 0, spread 1."""
    fx, fy = np.meshgrid(np.fft.fftfreq(W, METRES[0] / W), np.fft.fftfreq(H, METRES[1] / H))
    f = np.hypot(fx * size_x, fy * size_y)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((H, W))) * np.where(f > 0, 1 / (1 + f ** (2 * slope)), 0)).real
    return (a - a.mean()) / a.std()


def furrows(field):
    """Distance in metres to the nearest zero line of a noise field: long lines that fork and rejoin when the noise is stretched."""
    gx = (np.roll(field, -1, 1) - np.roll(field, 1, 1)) / (2 * METRES[0] / W)
    gy = (np.roll(field, -1, 0) - np.roll(field, 1, 0)) / (2 * METRES[1] / H)
    slope = np.sqrt(ndimage.gaussian_filter(gx * gx + gy * gy, 6, mode='wrap'))
    return np.abs(field) / np.maximum(slope, 1e-3)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    deep = furrows(clouds(0.042, 0.42, 1.9) + 0.1 * clouds(0.012, 0.06))
    fine = furrows(clouds(0.022, 0.16, 1.9) + 0.12 * clouds(0.007, 0.03))
    across = furrows(clouds(0.05, 0.022, 1.8) + 0.15 * clouds(0.01, 0.008))
    ragged = 0.0011 * clouds(0.008, 0.03)
    ridge = smooth(0.0008, 0.0085, deep + ragged)
    split = smooth(0.0002, 0.0036, fine + 0.6 * ragged)
    crack = smooth(0.0001, 0.0014, across + 0.3 * ragged)
    crown = np.clip(deep / 0.02, 0, 1) ** 0.6
    tone = smooth(-1.2, 1.2, clouds(0.03, 0.22))
    grain = clouds(0.0035, 0.03)
    crust = clouds(0.006, 0.009, 1.2)
    height = 0.0115 * ridge * (0.68 + 0.32 * crown) + 0.0034 * (split - 1) * ridge + 0.0012 * (crack - 1) * ridge + 0.0006 * grain * ridge + 0.0005 * crust

    patch = clouds(0.12, 0.17, 2.0) + 0.55 * clouds(0.012, 0.012, 1.2) + 0.4 * clouds(0.03, 0.04)
    lichen = smooth(1.35, 1.75, patch) * smooth(0.55, 0.9, ridge)
    moss = smooth(1.5, 2.2, clouds(0.2, 0.35) + 0.5 * clouds(0.012, 0.02)) * (1 - 0.7 * ridge)
    height = height + 0.0008 * lichen * (0.6 + 0.4 * crust.clip(-1, 1))

    step = (METRES[0] / W, METRES[1] / H)
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * step[0])
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * step[1])
    n = np.stack([-dx * 0.8, dy * 0.8, np.ones_like(dx)], -1)  # picture rows run down, green points up
    n /= np.linalg.norm(n, axis=-1, keepdims=True)

    shade = np.ones_like(height)
    for metres, weight in ((0.004, 60), (0.012, 34)):
        shade -= np.clip((ndimage.gaussian_filter(height, metres / step[0], mode='wrap') - height) * weight, 0, 0.5)
    shade = np.clip(shade, 0.15, 1)

    mix = lambda a, b, t: a + (np.asarray(b) - a) * t[..., None]
    top = np.array([0.50, 0.455, 0.395])
    colour = mix(np.broadcast_to(np.array([0.20, 0.155, 0.12]), (H, W, 3)), top, ridge)
    colour = colour * (1 + 0.24 * (tone - 0.5) * ridge + 0.05 * grain * ridge + 0.05 * clouds(0.25, 0.5) + 0.035 * crust)[..., None]
    colour = mix(colour, [0.33, 0.255, 0.195], np.maximum(1 - split, (1 - crack) * 0.6) * ridge * 0.6)
    colour = mix(colour, [0.62, 0.64, 0.53], lichen * 0.72)
    colour = mix(colour, [0.33, 0.36, 0.20], moss * 0.5)
    gold = smooth(2.0, 2.3, clouds(0.03, 0.03, 2.0) + 0.4 * crust) * lichen
    colour = mix(colour, [0.72, 0.56, 0.22], gold * 0.6)
    colour = colour * (0.72 + 0.28 * shade)[..., None]

    rough = 0.95 - 0.08 * ridge + 0.03 * lichen
    level = (height - height.min()) / (height.max() - height.min())
    save = lambda a, name, q: Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8), 'RGB').save(HERE / name, quality=q, subsampling=0)
    save(colour, 'bark_albedo.jpg', 88)
    save(n * 0.5 + 0.5, 'bark_normal.jpg', 90)
    save(np.stack([shade, rough, level], -1), 'bark_orm.jpg', 86)
    print('mean colour', colour.mean((0, 1)).round(3), 'depth mm', round((height.max() - height.min()) * 1000, 1))


if __name__ == '__main__':
    main()
