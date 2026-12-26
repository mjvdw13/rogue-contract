"""Builds Greedo's sprite sheet from three sheets of poses on blue:
pistol.png and hands.png (painted pixel art, with and without his pistol out)
and walk.jpg (a wide strip with a real walk).

    python assets/custom/greedo/cut.py [--preview <png>]

Needs Python 3 with Pillow and numpy, and Node (to read the game's palette).
The shared steps are in ../sheetcut.py and ../figure.py. Writes
assets/sprites/monsters/greedo.png, in the frame order of
src/content/monsters/greedo.js: 0-5 walk, 6 aim, 7 fire, 8 pain, 9-12 death;
then the walk from the other views, six frames each (13-18 front
three-quarter, 19-24 side, 25-30 back three-quarter, 31-36 back); 37-41
standing, from all five views; 42-45 pain from the other views; 46-50
standing, breathed out, from all five; then aiming (51-54) and firing
(55-58) from the other views.

The pixel sheets have a good body for every view, but slide along on one
frozen stride; the strip has the strides, but its bodies wear other vests.
So each view has one body off the pixel sheets over the strip's legs,
recoloured to match.
"""
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from figure import K, Poses, finish, flash, puppets  # noqa: E402
from sheetcut import ROOT, save  # noqa: E402

OUT = ROOT / 'assets/sprites/monsters/greedo.png'

HEIGHT = 1.74  # a stormtrooper is 1.76


def p(r, i, hem=None, narrow=1, mirror=None, dx=0):
    return ('pistol', r, i, mirror) if hem is None else ('pistol', r, i, mirror, hem, narrow, dx)


def h(r, i, hem, narrow=1, mirror=None, dx=0):
    return ('hands', r, i, mirror, hem, narrow, dx)


def w(i, hem, narrow=1, mirror=None, dx=0):
    return ('walk', 0, i, mirror, hem, narrow, dx)


# Where his head is in a pose, [x0, y0, x1, y1] (standing, unless listed).
HEAD = (90, 8, 150, 54)
HEADS = {(3, 2): (104, 44, 142, 86), (1, 9): (98, 44, 136, 80), (1, 10): (96, 58, 136, 92), (1, 11): (86, 104, 126, 127), (1, 12): (50, 144, 82, 186)}


class Pistol(Poses):
    """His own sheet, with the head told from the clothes: at the game's size
    both are the same grey green. The skin goes greener, and the eyes, which
    have a painted shine, go dark."""

    def pose(self, r, i, mirror=None, solid=False):
        img, glow = super().pose(r, i, mirror, solid)
        x0, y0, x1, y1 = (v * K for v in HEADS.get((r, i), HEAD))
        head = img[y0:y1, x0:x1]
        red, green, blue = head[..., 0], head[..., 1], head[..., 2]
        skin = (green > red * 1.05) & (green > blue)
        eyes = (green <= red * 1.05) & (red < 150 * head[..., 3]) | (np.abs(red - blue) < 25) & (green < red * 1.05)
        head[skin, :3] *= [0.72, 1.0, 0.8]
        head[eyes, :3] *= 0.3
        return img, glow


VIEWS = {
    'front': dict(
        body=p(0, 3), hem=128, keep=[[(80, 100), (102, 100), (102, 140), (80, 140)], [(140, 100), (160, 100), (160, 134), (140, 134)]],
        stand=p(0, 3, 128),
        legs=[w(3, 128), w(1, 128, 1, 'm'), w(0, 128, 1, 'm'), w(3, 128, 1, 'm'), w(1, 128), w(0, 128)]),
    'frontSide': dict(
        body=p(3, 8), hem=112, stand=p(3, 7, 112), brace=p(3, 8, 112), muzzle=(72, 54),
        drop=[[(50, 40), (73, 40), (73, 64), (50, 64)]],
        legs=[w(9, 124), w(6, 124), w(5, 124), w(7, 124), w(4, 124), w(4, 124, 0.72)]),
    'side': dict(
        body=p(2, 3), hem=118, stand=p(3, 9, 118), brace=p(2, 7, 118), muzzle=(60, 77),
        legs=[w(9, 124), w(10, 124), w(10, 124, 0.72), w(11, 124), w(8, 124), w(8, 124, 0.72)]),
    'backSide': dict(
        body=p(2, 8), hem=118, stand=p(2, 9, 118), brace=p(2, 8, 118), muzzle=(68, 77),
        under=(p(2, 3), [(56, 66), (97, 66), (97, 88), (56, 88)], (8, 0)),
        legs=[w(14, 122), w(13, 122), w(13, 122, 0.72), w(12, 122), p(2, 8, 118), p(2, 8, 118, 0.72)]),
    'back': dict(
        body=p(3, 10), hem=118, keep=[[(136, 100), (150, 100), (150, 142), (139, 142)]], stand=p(3, 10, 118), brace=p(3, 10, 118),
        legs=[w(19, 124), w(18, 124), w(17, 124), w(19, 124, 1, 'm'), w(18, 124, 1, 'm'), w(17, 124, 1, 'm')]),
}

SPEC = dict(
    views=VIEWS,
    acts=[p(1, 6), p(1, 7), p(3, 2), p(1, 9), p(1, 10), p(1, 11), p(1, 12)],
    front_flash=(120, 60),
    flash=lambda at, view: flash(at, view, [(230, 60, 20), (255, 170, 30), (255, 250, 200)], 0.9),
    match=True,
)

# The palette is short of muted greens, so his skin is mixed from the darker
# colours of these ramps (this many; the brighter ones glare), and his
# clothes are kept off the blue.
LOOK = dict(skin=1, mix=dict(olive=8, teal=3, toxic=3), mixing=0.8, mixed=1.5, lift=0.35, blue=0.72, colour=0.42, mean=64, tones=(11, 160), specks=8)


def main():
    sheets = dict(
        pistol=Pistol(HERE / 'pistol.png', (0, 20, 240), [180, 187, 178, 183, 180], green=True),
        hands=Poses(HERE / 'hands.png', (0, 20, 230), [174, 187, 178, 183, 180], green=True),
        walk=Poses(HERE / 'walk.jpg', (0, 94, 255), 238, green=True),
    )
    frames, glow = puppets(sheets, SPEC)
    save(finish(frames, HEIGHT, LOOK, glow), OUT, len(frames))


if __name__ == '__main__':
    main()
