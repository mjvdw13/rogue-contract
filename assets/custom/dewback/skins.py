"""Cuts the dewback sheet's side, front and back views into skins for the
3D dewback (src/content/models/dewback.js), which projects each one onto
the faces that look its way.

    python assets/custom/dewback/skins.py

Needs Python 3 with Pillow and numpy. Writes skin-side.png (256 x 128),
skin-front.png and skin-back.png (256 x 256) next to this file. Each is a
box of the sheet, the backdrop filled in with the colour of the nearest
painted pixel (so a face's edge that strays past the silhouette doesn't turn
blue), and the dark outline round the silhouette taken off first (the model
has its own edges). The boxes and the sheet's scale must match VIEWS in
models/dewback.js.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sheetcut import grow, inpaint, key, load  # noqa: E402

SOURCE = HERE / 'sheet.jpg'
BACKDROP = (1, 54, 248)

# Each skin: its box on the sheet [x0, y0, x1, y1] and its size. The side
# view is the bottom row's left (facing left, head first); the front and
# back the first column's top two.
SKINS = {
    'side': ((41, 568, 585, 840), (256, 128)),
    'front': ((22, 8, 278, 264), (256, 256)),
    'back': ((23, 294, 279, 550), (256, 256)),
}

# The outline round the silhouette is about two pixels thick.
OUTLINE = 3

# The palette mutes the hide's green; push it back up a little.
SATURATION = 1.2


def skin(rgb, alpha, box, size):
    x0, y0, x1, y1 = box
    rgb, alpha = rgb[y0:y1, x0:x1], alpha[y0:y1, x0:x1]
    painted = alpha > 0.5
    # Take the outline off: pixels within OUTLINE of the backdrop.
    edge = grow(~painted, OUTLINE)
    filled = inpaint(rgb, painted & ~edge, ~painted | edge)
    grey = filled.mean(axis=2, keepdims=True)
    filled = np.clip(grey + (filled - grey) * SATURATION, 0, 255)
    return Image.fromarray(filled.astype(np.uint8)).resize(size, Image.LANCZOS)


def main():
    rgb = load(SOURCE)
    alpha, fg = key(rgb, BACKDROP)
    for name, (box, size) in SKINS.items():
        out = HERE / f'skin-{name}.png'
        skin(fg, alpha, box, size).save(out)
        print(f'Wrote {out.relative_to(HERE.parents[2])}')


if __name__ == '__main__':
    main()
