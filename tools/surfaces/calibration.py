"""A dome, a groove, an arrow and the word UP, to prove in the lab (?calibrate=1) which way up pictures are and that bumps are bumps."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

import relief
from fields import Grid, smooth
from output import SURFACES, picture

if __name__ == '__main__':
    g = Grid('calibration', 1024, 1.0)
    sheet = Image.new('L', (g.n, g.n), 0)
    pen = ImageDraw.Draw(sheet)
    pen.text((560, 90), 'UP', fill=255, font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 260))
    pen.polygon([(250, 80), (150, 260), (350, 260)], fill=255)
    pen.rectangle([215, 260, 285, 440], fill=255)
    marks = np.asarray(sheet, np.float32) / 255
    dome = 0.05 * np.sqrt(np.clip(1 - (np.hypot(g.x - 0.3, g.y - 0.3) / 0.18) ** 2, 0, 1))
    groove = -0.01 * smooth(0.02, 0.0, np.abs(g.x - 0.75)) * (g.y < 0.5)
    height = dome + groove + 0.004 * g.blur(marks, 0.002)
    out = SURFACES.parents[1] / 'docs/shots/lab/materials/calibration'
    out.mkdir(parents=True, exist_ok=True)
    grey = np.stack([0.6 - 0.45 * marks] * 3, -1)
    half = np.full((g.n, g.n, 3), 0.5, np.float32)
    orm = np.stack([relief.occlusion(g, height), np.full_like(height, 0.8), np.ones_like(height)], -1)
    for name, values in {'albedo': grey, 'normal': relief.normals(g, height) * 0.5 + 0.5, 'orm': orm}.items():
        Image.fromarray(picture(values, half)).save(out / f'{name}.jpg', quality=95, subsampling=0)
