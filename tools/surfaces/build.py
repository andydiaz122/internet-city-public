"""Makes the generated surfaces.   python3 tools/surfaces/build.py [name ...]   (no names: all of them)"""
import importlib
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

WHERE = {
    'masonry': ['brick', 'brick_painted', 'glazed_tile'],
    'stone': ['limestone', 'brownstone', 'stone_trim', 'granite'],
    'plaster': ['stucco', 'concrete'],
    'paving': ['paving_stone', 'bluestone', 'cobble'],
    'ground': ['soil', 'road_paint', 'roof'],
    'timber': ['wood_painted', 'wood_varnished', 'plywood'],
    'metal': ['metal_painted', 'iron', 'steel', 'brass', 'copper_patina'],
    'cloth': ['fabric'],
}
MODULE = {name: module for module, names in WHERE.items() for name in names}


def make(name):
    start = time.time()
    size, average = getattr(importlib.import_module(MODULE[name]), name)()
    return f'{name:16s} {size / 1e6:5.2f} MB  average {average}  {time.time() - start:.0f} s'


if __name__ == '__main__':
    names = sys.argv[1:] or list(MODULE)
    with ProcessPoolExecutor(3) as pool:  # each one already uses several cores
        for line in pool.map(make, names):
            print(line, flush=True)
    folder = Path(__file__).resolve().parents[2] / 'assets/surfaces'
    print(f'{sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()) / 1e6:.1f} MB in assets/surfaces')
