"""Builds the Jawa's sprite sheet from sheet.png (painted pixel-art poses on
a blue backdrop).

    python assets/custom/jawa/cut.py [--preview <png>]

Needs Python 3 with Pillow and numpy, and Node (to read the game's palette).
The shared steps are in ../sheetcut.py and ../figure.py. Writes
assets/sprites/monsters/jawa.png, in the frame order of
src/content/monsters/jawa.js: 0-5 walk, 6 aim, 7 fire, 8 pain, 9-12 death;
then the walk from the other views, six frames each (13-18 front
three-quarter, 19-24 side, 25-30 back three-quarter, 31-36 back); 37-41
standing, from all five views; 42-45 pain from the other views; 46-50
standing, breathed out, from all five; then aiming (51-54) and firing
(55-58) from the other views.

The sheet draws him a head taller standing than walking, and his standing
three-quarter and side views are the front again. So each view has one upper
body, over the robe of a walking pose or of the standing one. The front
three-quarter body is his aiming pose, turned over to face left like the
others.
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from figure import Poses, finish, flash, puppets  # noqa: E402
from sheetcut import ROOT, save  # noqa: E402

OUT = ROOT / 'assets/sprites/monsters/jawa.png'

# Jawas come up to a stormtrooper's chest: 1.25 units (a trooper is 1.76).
HEIGHT = 1.25


def eyes(rgb):
    """His eyes (and the sheet's own muzzle flash) glow in the dark."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (r > 220) & (g > 120) & (b < 120)


def s(r, i, hem=None, narrow=1, mirror=None):
    return ('sheet', r, i, mirror) if hem is None else ('sheet', r, i, mirror, hem, narrow)


VIEWS = {
    'front': dict(
        body=s(0, 3), hem=134, stand=s(3, 6, 132),
        legs=[s(0, 3, 134, 1, 'm'), s(0, 1, 134), s(0, 5, 134), s(0, 3, 134), s(0, 1, 134, 1, 'm'), s(0, 5, 134, 1, 'm')]),
    'frontSide': dict(
        body=s(3, 0, mirror='m'), hem=140, rise=24, stand=s(3, 6, 132), brace=s(0, 7, 136), muzzle=(80, 104),
        legs=[s(0, 6, 136), s(0, 7, 136), s(0, 11, 136), s(2, 3, 128), s(0, 10, 136), s(2, 5, 128)]),
    'side': dict(
        body=s(0, 8), hem=134, rise=9, stand=s(3, 6, 132), brace=s(0, 7, 136), muzzle=(54, 97),
        legs=[s(0, 6, 136), s(0, 7, 136), s(0, 11, 136), s(2, 3, 128), s(0, 10, 136), s(2, 5, 128)]),
    'backSide': dict(
        body=s(2, 6), hem=128, rise=8, stand=s(3, 9, 126), brace=s(2, 7, 134), muzzle=(68, 90),
        under=(s(0, 8), [(40, 84), (86, 84), (86, 106), (40, 106)], (14, -6)),
        legs=[s(2, 9, 130), s(2, 7, 134), s(2, 11, 130), s(2, 10, 130), s(2, 6, 128), s(2, 11, 130)]),
    'back': dict(
        body=s(1, 0), hem=124, stand=s(3, 9, 126), brace=s(1, 0, 124),
        legs=[s(1, 0, 124), s(1, 4, 124), s(1, 1, 124), s(1, 0, 124, 1, 'm'), s(1, 4, 124, 1, 'm'), s(1, 1, 124, 1, 'm')]),
}

SPEC = dict(
    views=VIEWS,
    # Aim, fire, pain (a hunch: the sheet's own turns its back), and the death.
    acts=[s(1, 7), s(1, 7), s(1, 8), s(1, 9), s(1, 10), s(1, 11), s(1, 12)],
    front_flash=(146, 94),
    # An ion blaster's flash, blue like its bolts.
    flash=lambda at, view: flash(at, view, [(40, 90, 255), (120, 190, 255), (255, 255, 255)], 0.8),
    recoil=-9,
    waddle=2.5,
    shade_feet=193,
)

# His face is a black hole in the hood and his robe already strong in colour.
LOOK = dict(mean=62, tones=(9, 140), light=(0.03, 0.09), skin=1, specks=8)


def main():
    sheets = dict(sheet=Poses(HERE / 'sheet.png', (0, 2, 253), [208, 208, 208, 214], glows=eyes))
    frames, glow = puppets(sheets, SPEC)
    save(finish(frames, HEIGHT, LOOK, glow), OUT, len(frames))


if __name__ == '__main__':
    main()
