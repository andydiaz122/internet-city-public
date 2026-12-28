"""Turns computed maps into assets/surfaces/<name>/{albedo,normal,orm}.jpg and surface.json."""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageFile

import relief

SURFACES = Path(__file__).resolve().parents[2] / 'assets' / 'surfaces'
LUMINANCE = np.array([0.2126, 0.7152, 0.0722], np.float32)


def linear(colour):
    """'#c8b08a' or an sRGB array 0..1 to linear light."""
    if isinstance(colour, str):
        colour = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = np.asarray(colour, np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def display(light):
    c = np.clip(light, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def lay(base, colour, amount):
    """Cover `base` (h, w, 3) with a colour, `amount` 0..1 per pixel."""
    a = np.clip(np.asarray(amount, np.float32), 0, 1)
    a = a[..., None] if a.ndim == 2 else a
    return base * (1 - a) + np.asarray(colour, np.float32) * a


def cover(albedo, mask, colour, amount):
    """Lay something that keeps its own colour (rust, mortar, grime) over a surface that will be tinted later. The new mask is the
    share of the light that still comes from the tinted part, so the result is right under every tint."""
    a = np.clip(np.asarray(amount, np.float32), 0, 1)
    out = lay(albedo, colour, a)
    tinted = (albedo @ LUMINANCE) * mask * (1 - a)
    return out, np.clip(tinted / np.maximum(out @ LUMINANCE, 1e-4), 0, 1)


def average_to(albedo, target, mask=None):
    """Scale every channel so the surface averages exactly `target` (linear light), counted where mask is 1."""
    w = np.ones(albedo.shape[:2], np.float32) if mask is None else mask
    for _ in range(4):  # clipping at white pulls the average down, so go round a few times
        now = (np.clip(albedo, 0, 1) * w[..., None]).sum((0, 1)) / w.sum()
        albedo = albedo * (np.asarray(target, np.float32) / now)
    return albedo


def picture(values, grain):
    """8 bit, with a little dither so slow gradients do not band."""
    return np.clip(np.round(values * 255 + (grain - 0.5)), 0, 255).astype(np.uint8)


ImageFile.MAXBLOCK = 1 << 25  # Pillow reserves one byte per pixel, and rough ground needs more


def steps(quality):
    """Rounding steps for JPEG, flatter than the standard ones: those blur slopes and grain, and turn soft hues into coloured squares.
    Measured on the brick normals: the same error in 20 % fewer bytes."""
    finest = (100 - quality) / 2
    return [int(np.clip(round(finest * (1 + 0.35 * (i + j))), 1, 255)) for j in range(8) for i in range(8)]


def save(image, path, quality, subsampling, hue=None):
    part = path.with_name(f'.{path.name}.{os.getpid()}.part')
    image.save(part, 'JPEG', qtables=[steps(quality), steps(hue or quality)], subsampling=subsampling, optimize=True)
    os.replace(part, path)


def write(g, *, albedo, height, occlusion, roughness, blue=None, tint=False, normal_scale=1.0, quality=(88, 88, 85),
          orm_size=None, strength=1.0, **fields):
    """albedo in linear light; `blue` is the tint mask when tint=True, else what belongs to the units rather than the joints.
    The tint mask is stored as reflectance (mask x brightness): the shader divides by the albedo again, and the quotient stays right
    when the graphics chip blurs both pictures. A plain mask gives every chip a white rim and every far wall a pale veil.
    strength > 1 stores the slopes exaggerated and normalScale takes it back: 8 bits hold no slope below half a degree, and on
    anything glossy that shows as islands in the reflection.
    The images go first and surface.json last, because other builders bundle this folder while it is being written."""
    folder = SURFACES / g.name
    folder.mkdir(parents=True, exist_ok=True)
    grain = g.rng('dither').random((g.n, g.n, 3), dtype=np.float32)
    save(Image.fromarray(picture(display(albedo), grain)), folder / 'albedo.jpg', quality[0], 2, hue=94)
    save(Image.fromarray(picture(relief.normals(g, height, strength) * 0.5 + 0.5, grain)), folder / 'normal.jpg', quality[1], 0)
    third = np.ones_like(roughness) if blue is None else blue
    if tint:
        third = third * (np.clip(albedo, 0, 1) @ LUMINANCE)
    orm = Image.fromarray(picture(np.stack([occlusion, roughness, third], -1), grain))
    if orm_size and orm_size != g.n:
        orm = orm.resize((orm_size, orm_size), Image.Resampling.BOX)
    save(orm, folder / 'orm.jpg', quality[2], 0)
    weight = blue if tint and blue is not None else np.ones_like(roughness)
    mean = (np.clip(albedo, 0, 1) * weight[..., None]).sum((0, 1)) / weight.sum() * fields.get('gain', 1)
    info = {
        'tile': g.size, 'albedo': 'albedo.jpg', 'normal': 'normal.jpg', 'orm': 'orm.jpg', **({'tintMask': True, 'maskAs': 'reflectance'} if tint else {}),
        'normalScale': normal_scale / strength, 'metalness': 0, 'roughness': 1, **fields,
        'average': [round(float(v), 4) for v in mean], 'source': 'generated by tools/surfaces',
    }
    text = json.dumps(info, indent=1)
    part = folder / f'.surface.json.{os.getpid()}.part'
    part.write_text(text + '\n')
    os.replace(part, folder / 'surface.json')
    size = sum((folder / f).stat().st_size for f in ('albedo.jpg', 'normal.jpg', 'orm.jpg'))
    return size, info['average']
