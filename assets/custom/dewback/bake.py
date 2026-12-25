"""Paints the sculpted dewback's skin (src/content/models/dewback-sculpted.js)
from Mark's sheet.

    python assets/custom/dewback/bake.py

Needs Python 3 with Pillow and numpy, and Node (to read the model's shape and
the game's palette). Writes skin-sculpted.png next to
this file.

The model's surface comes as patches: grids of points, each with a rectangle
of the skin. For every texel of a patch this works out where it is on the
beast and which way it faces, and takes the sheet's view that sees it best:
the side view for the flanks, the front for the face and the fronts of the
forelegs, the back for the tail's top and the backs of the hind legs. Where
a view sees it nearly edge on (along the spine and the belly, from the side)
the picture is let out a little, so it isn't drawn as stripes. The small
parts (pouches, horn, bedroll, toes) wear pieces of the sheet.

The skin is then drawn in the game's palette, mixing neighbouring texels
(ordered dithering): it has no hide green, but its olives and tans mixed come
near. (Its few real greens are left out: they stay as bright in the shade,
and showed as speckles.)
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sheetcut import ROOT, grow, inpaint, load, palette  # noqa: E402

# The sheet's scale and where each view's origin is on it: the side view's
# middle and ground (it faces left), the front's and the back's.
PX = 115.2
SIDE = (313.5, 826)
FRONT = (150, 260)
BACK = (151, 546)
# The colours are pushed up a little, as the palette mutes them and the model's
# own shading darkens them.
SATURATION = 1.12
GAIN = 1.14
# Patches are painted this many times finer than the skin, then shrunk (so thin
# things on the sheet, the bridle and the mouth, aren't missed between texels)
# and sharpened by this much.
FINER = 4
SHARPEN = 0.5
# The dark outline round each view is about two pixels thick.
OUTLINE = 3
# Circles the sheet has on its hind ankles, from behind: painted over.
ANKLES = [(103, 531, 8), (199, 523, 9)]
# The columns of the side view's near legs, and of the belly between them that
# goes behind them on the body.
LEGS = [(192, 256), (322, 406)]
BELLY = (302, 323)


def key(rgb, outline=OUTLINE):
    """The sheet off its blue: where it's painted, and the paint with no blue
    left in it. (sheetcut.key also holds green down to red's level, for people;
    it would turn this hide grey.)"""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    painted = b - np.maximum(r, g) < 30
    for x, y, rad in ANKLES:
        yy, xx = np.mgrid[:rgb.shape[0], :rgb.shape[1]]
        painted &= (xx - x) ** 2 + (yy - y) ** 2 > rad * rad
    out = rgb.copy()
    out[..., 2] = np.minimum(b, np.minimum(r, g) + 6)
    known = painted & ~grow(~painted, outline)
    # (Only as far past the paint as anything reads.)
    out = out.astype(np.float32)
    for y0, y1 in ((0, 288), (288, 576), (576, 864)):
        k = known[y0:y1]
        out[y0:y1] = inpaint(out[y0:y1], k, ~k & grow(painted[y0:y1], 14))
    return out


def shape():
    """The model's patches, pieces and skin size, from its own module."""
    url = (ROOT / 'src/content/models/dewback-sculpted.js').as_uri()
    js = f"import {{ PATCHES, PIECES, SKIN }} from '{url}'; console.log(JSON.stringify({{ PATCHES, PIECES, SKIN }}))"
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, check=True).stdout)


def sample(img, x, y):
    """The picture's colour at (x, y), between pixels."""
    x = np.clip(x, 0, img.shape[1] - 1.001)
    y = np.clip(y, 0, img.shape[0] - 1.001)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - i)[..., None], (y - j)[..., None]
    return (img[j, i] * (1 - fx) + img[j, i + 1] * fx) * (1 - fy) + (img[j + 1, i] * (1 - fx) + img[j + 1, i + 1] * fx) * fy


def spread(p):
    """A patch's texels: where each is (h, w, 3), and the way it faces."""
    _, _, w, h = p['rect']
    grid = np.array(p['grid'], float)  # rows along u, points along v
    w, h = w * FINER, h * FINER
    us, vs = np.linspace(0, 1, w), np.linspace(0, 1, h)
    along = np.stack([[np.interp(us, p['u'], grid[:, j, k]) for j in range(grid.shape[1])] for k in range(3)], -1)
    pos = np.stack([[np.interp(vs, p['v'], along[:, i, k]) for i in range(w)] for k in range(3)], -1).transpose(1, 0, 2)
    n = np.cross(np.gradient(pos, axis=0), np.gradient(pos, axis=1))
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
    # Rounded off, as the facets are when they're lit.
    for _ in range(12):
        q = np.pad(n, ((1, 1), (1, 1), (0, 0)), 'edge')
        n = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:] + 2 * n) / 6
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
    return pos, n


def ramp(v, a, b):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def let_out(pos, amount):
    """Heights to read the side view at: as they are at the widest, and near the
    spine and the belly further in by up to `amount`, so the rows there
    aren't drawn out."""
    y, z = pos[..., 1], pos[..., 2]
    wide = np.argmax(y, axis=0)
    out = z.copy()
    for i in range(z.shape[1]):
        step = np.hypot(np.diff(y[:, i]), np.diff(z[:, i]))
        a = np.concatenate([[0], np.cumsum(step)])
        k = wide[i]
        if a[k] > 0:
            t = np.clip(a / a[k], 0, 1)
            out[:, i] -= amount[i] * 6.75 * t * (1 - t) ** 2
        low = a[-1] - a[k]
        if low > 0:
            t = np.clip((a[-1] - a) / low, 0, 1)
            out[:, i] += 0.7 * amount[i] * 6.75 * t * (1 - t) ** 2
    return out


def shrink(rgb):
    """A patch painted FINER, at the skin's own size."""
    h, w = rgb.shape[0] // FINER, rgb.shape[1] // FINER
    out = rgb.reshape(h, FINER, w, FINER, 3).mean((1, 3))
    q = np.pad(out, ((1, 1), (1, 1), (0, 0)), 'edge')
    soft = (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:] + 4 * out) / 8
    return np.clip(out + SHARPEN * 2 * (out - soft), 0, 255)


def blend(layers):
    total = sum(w for w, _ in layers) + 1e-9
    return sum(w[..., None] * c for w, c in layers) / total[..., None]


def body(p, img):
    pos, n = spread(p)
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
    head = ramp(x, 1.24, 1.42)
    zs = let_out(pos, 0.11 * (1 - ramp(x[0], 1.2, 1.5)) * ramp(x[0], -2.2, -1.2))
    px, py = SIDE[0] - PX * x, SIDE[1] - PX * zs
    side = sample(img, px, py)
    # Behind the near legs, below the shoulder: belly, there and back across it.
    span = BELLY[1] - BELLY[0]
    belly = sample(img, BELLY[0] + np.abs((px - BELLY[0]) % (2 * span) - span), py)
    hide = sum(ramp(px, a - 6, a + 6) * (1 - ramp(px, b - 6, b + 6)) for a, b in LEGS) * (1 - ramp(z, 0.7, 0.95))
    side = side * (1 - hide[..., None]) + belly * hide[..., None]
    front = sample(img, FRONT[0] - PX * y, FRONT[1] - PX * z)
    back = sample(img, BACK[0] + PX * y, BACK[1] - PX * z)
    tail = 1 - ramp(x, -1.15, -0.85)
    level = np.abs(n[..., 2]) ** 2 * (0.15 * (1 - head) * (1 - tail) + 0.004)
    return blend([
        (np.abs(n[..., 1]) ** 5 + level, side),
        (np.maximum(n[..., 0], 0) ** 4 * head * 1.6, front),
        (np.maximum(-n[..., 0], 0) ** 3 * tail * (n[..., 2] > -0.1), back),
    ])


def leg(p, img, origin, turn, limit):
    """A leg: the side view outside and in, `origin`'s view before and behind.
    Both are read a little inside the painted leg's edges."""
    pos, n = spread(p)
    mid = pos.mean(0, keepdims=True)
    x = mid[..., 0] + 0.88 * (pos[..., 0] - mid[..., 0])
    y = np.clip(mid[..., 1] + 0.8 * (pos[..., 1] - mid[..., 1]), *limit)
    side = sample(img, SIDE[0] - PX * x, SIDE[1] - PX * np.maximum(pos[..., 2], 0.08))
    ends = sample(img, origin[0] + turn * PX * y, origin[1] - PX * np.maximum(pos[..., 2], 0.2))
    low = 1 - ramp(pos[..., 2], 0.42, 0.62)
    out = blend([(np.abs(n[..., 1]) ** 3 + 0.02, side), (np.abs(n[..., 0]) ** 3 * low, ends)])
    # The inside of the leg is in the body's shade.
    return out * (1 - 0.18 * ramp(-n[..., 1], 0, 0.8))[..., None]


def seat(p, img):
    pos, _ = spread(p)
    top = pos[0, :, 2]
    # Down from its edge on the sheet, evenly, as its top is seen edge on.
    v = np.linspace(0, 1, pos.shape[0])[:, None]
    zs = (top - 0.05) - v * (top - 0.05 - pos[-1, :, 2] - 0.03)
    return sample(img, SIDE[0] - PX * pos[..., 0], SIDE[1] - PX * zs)


def crop(rgb, box, size, turn=False):
    c = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).crop(box)
    if turn:
        c = c.transpose(Image.ROTATE_90)
    return np.asarray(c.resize(size, Image.LANCZOS), float)


def pieces(rects, img, thin, raw):
    """The small parts' rectangles, from boxes of the sheet."""
    out = {}

    def put(name, box, src=img, **kw):
        out[name] = crop(src, box, tuple(rects[name][2:]), **kw)

    put('pouch', (316, 636, 351, 667))
    put('strap', (281, 725, 297, 770), turn=True)
    put('rollEnd', (342, 614, 369, 641), raw)
    put('roll', (113, 338, 190, 358), raw)
    put('horn', (129, 307, 173, 335), thin)
    put('hornSide', (228, 592, 243, 628))
    put('leather', (268, 627, 312, 645))
    put('toe', (190, 780, 214, 798))
    put('muzzle', (135, 158, 150, 212))
    w, h = rects['toe'][2:]
    across = np.abs(np.linspace(-1, 1, h))[:, None, None]
    out['toe'] = out['toe'] * [0.92, 1.0, 0.72] * (0.95 - 0.4 * across ** 2)
    w, h = rects['claw'][2:]
    k = np.linspace(0, 1, w)[None, :, None]
    out['claw'] = np.broadcast_to(np.array([178, 168, 132]) * (1 - k) + np.array([112, 102, 76]) * k, (h, w, 3))
    return out


def dither(rgb, colours, strength=0.45, n=4):
    """The picture in the palette's colours: for each texel, `n` picks that
    average out near its colour (each making up `strength` of the error so
    far), one of them chosen by a 4 x 4 pattern."""
    weight = np.sqrt([0.35, 0.5, 0.15])
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])
    h, w = rgb.shape[:2]
    flat, same = np.unique(rgb.reshape(-1, 3).round().astype(int) // 3 * 3 + 1, axis=0, return_inverse=True)
    flat, same = flat.astype(float), same.reshape(-1)
    err = np.zeros_like(flat)
    picks = []
    for _ in range(n):
        want = np.clip(flat + strength * err, 0, 255)
        a, b = want * weight, colours * weight
        i = ((a ** 2).sum(1)[:, None] - 2 * a @ b.T + (b ** 2).sum(1)[None]).argmin(1)
        picks.append(i)
        err += flat - colours[i]
    picks = np.stack(picks, 1)
    light = (colours @ [0.3, 0.59, 0.11])[picks]
    picks = np.take_along_axis(picks, light.argsort(1, kind='stable'), 1)
    t = np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w].reshape(-1) * n // 16
    return colours[picks[same, t]].reshape(h, w, 3)


def suits(c):
    """Whether a palette colour belongs on the beast: not a bright green, a
    blue or a mustard, which would only come in as odd specks."""
    r, g, b = c
    return g - max(r, b) <= 45 and b <= min(g + 2, r + 14) and not (r > 70 and g > 0.7 * r and b < 0.45 * r)


def main():
    model = shape()
    w, h = model['SKIN']
    # (The views it reads are all in the sheet's left half.)
    raw = load(HERE / 'sheet.jpg')[:, :600]
    img, thin = key(raw), key(raw, 1)
    P, R = model['PATCHES'], model['PIECES']
    out = np.zeros((h, w, 3))

    def place(rect, pixels):
        x, y, pw, ph = rect
        if pixels.shape[:2] != (ph, pw):
            pixels = shrink(pixels)
        out[y:y + ph, x:x + pw] = pixels

    place(P['body']['rect'], body(P['body'], img))
    place(P['front']['rect'], leg(P['front'], img, FRONT, -1, (0.32, 0.62)))
    place(P['hind']['rect'], leg(P['hind'], img, BACK, 1, (0.3, 0.6)))
    place(P['seat']['rect'], seat(P['seat'], img))
    for name, pixels in pieces(R, img, thin, raw).items():
        place(R[name], pixels)
    lit, _, _ = palette()
    lit = np.array([c for c in lit if suits(c)])
    grey = (out @ [0.3, 0.59, 0.11])[..., None]
    out = np.clip((grey + (out - grey) * SATURATION) * GAIN, 0, 255)
    path = HERE / 'skin-sculpted.png'
    Image.fromarray(dither(out, lit).astype(np.uint8)).save(path)
    print(f'Wrote {path.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
