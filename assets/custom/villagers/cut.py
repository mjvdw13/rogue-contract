"""Cuts the five villager sprite sheets (painted pixel-art poses on a blue or
magenta backdrop) into the game's villager sprite sheets, mending what the
sheets got wrong on the way.

    python assets/custom/villagers/cut.py [--only <id>] [--preview <png>]

Needs Python 3 with Pillow and numpy, and Node (to read the game's palette).
The shared steps are in ../sheetcut.py. Writes assets/sprites/npcs/<id>.png,
in the frame order of src/content/npcs/villagers.js: 0-5 walk, 6 stand, 7-8
flinch, 9 hunch (pain), 10-13 a fall-back death; then the walk from the
other views, six frames each (14-19 front three-quarter, 20-25 side, 26-31
back three-quarter, 32-37 back), the stand from them (38-41), the hunch from
them (42-45), and the stand breathing out, from all five (46-50).

Every sheet has the same layout of 48 poses in four rows
(sheetcut.LAYOUT), so the poses are found rather than measured by hand
(sheetcut.find_poses). But the sheets drew many of them wrong: the drifter
and the hermit slide along on one frozen stride, the boy holds a rifle that
isn't there, and fronts and backs are mixed up. So most frames are built, not
cut: one body per view (so a head or a hem never flickers), its arms swung
from the shoulder, over the legs of a walk pose. The drifter and the hermit
walk on the boy's legs, recoloured: he wears the same trousers and wraps.

All six walk frames keep one timing in every view, so turning doesn't change
step: 0 the left leg swinging through, 1 the left foot landing in front, 2
the right pushing off, and 3-5 the same with the legs changed over.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sheetcut import LUMA, ROOT, blur3, find_poses, grow, inpaint, key, load, palette, resample, save, snap  # noqa: E402

# Poses are worked on at one size: standing, a villager is 200 units tall on
# a canvas of 240 x 216, feet at 212 and head over 120, drawn at K pixels a
# unit. Every measurement below is in those units.
K = 2
TALL, WIDE, HIGH, BASE = 200, 240, 216, 212

VIEWS = ['front', 'frontSide', 'side', 'backSide', 'back']
STAND = dict(zip(VIEWS, [(3, 6), (3, 7), (3, 8), (3, 9), (3, 10)]))

# The walk's legs in each view, by the timing above. 'm' is the pose
# mirrored: the front and back walks repeat their one good half-stride, as
# some sheets drew the other half from the wrong side.
LEGS = {
    'front': [(0, 3, 'm'), (0, 1), (0, 2), (0, 3), (0, 1, 'm'), (0, 2, 'm')],
    'frontSide': [(0, i) for i in range(6, 12)],
    'side': [(2, i) for i in range(6)],
    'backSide': [(2, i) for i in range(6, 12)],
    'back': [(1, 3, 'm'), (1, 4, 'm'), (1, 2), (1, 3), (1, 4), (1, 2, 'm')],
}

# How far forward the left leg is at each frame (the left arm is as far back).
STRIDE = [0.4, 1, 0.6, -0.4, -1, -0.6]


def arm(side, outline, pivot, body=None, swing=0, behind=False, of=None, move=(0, 0), turn=0):
    """An arm of a view: whose `side` ('left', 'right'), its `outline` on the
    stand, and the shoulder it swings from. `body` is how far the body goes
    on under it (an x range), painted in where the arm swings off it.
    `swing`: degrees at a full stride, 0 for an arm seen end on (it
    shortens instead). `of`: another view to take the arm from (its outline
    there), moved and turned into place."""
    return dict(side=side, outline=outline, pivot=pivot, body=body, swing=swing, behind=behind, of=of, move=move, turn=turn)


def pair(left, right, top=52):
    """Both arms of a front or back view: the viewer's left one is all that's
    left of the line `left` (x at the shoulder, x at the hand), and so on."""
    a = [(60, top), (left[0], top), (left[0], 80), (left[1], 104), (left[1], 134), (60, 134)]
    b = [(180, top), (right[0], top), (right[0], 80), (right[1], 104), (right[1], 134), (180, 134)]
    return a, b


def fronts(left, right, top=52):
    a, b = pair(left, right, top)
    return [arm('right', a, (left[0] - 6, top)), arm('left', b, (right[0] + 6, top))]


def backs(left, right, top=52):
    a, b = pair(left, right, top)
    return [arm('left', a, (left[0] - 6, top)), arm('right', b, (right[0] + 6, top))]


# The boy's own hanging arm, off his front view: his other views hold it up.
BOY_ARM = [(143, 60), (147, 53), (165, 60), (165, 129), (149, 129), (148, 112), (144, 100)]
BOY_BACK_ARMS = pair((97, 97), (145, 147), 56)

# Each villager: its sheet, its backdrop colour, how tall it stands (a
# stormtrooper is 1.76), then for the views built from parts, its `hem`
# (where the legs start) and `arms`; `wipe` lists shapes to clear first,
# as (shape, None), or to paint over with the cloth and belt of another
# view, as (shape, (view, move)). `legs`: whose legs it walks on,
# with their hem and how much to narrow them. `frames`: the flinch, hunch and death poses.
FRAMES = [(1, 6), (1, 7), (3, 0), (1, 9), (1, 10), (1, 11), (1, 12)]
VILLAGERS = {
    'villager-boy': dict(
        sheet='boy.jpg', backdrop=(2, 62, 254), height=1.25, frames=FRAMES,
        hem=dict(front=132, frontSide=131, side=129, backSide=126, back=128),
        arms=dict(
            front=fronts((99, 95), (143, 148), 56),
            frontSide=[
                arm('right', [(80, 62), (99, 62), (98, 100), (95, 126), (80, 126)], (100, 58), swing=9, behind=True),
                arm('left', BOY_ARM, (150, 58), swing=14, of='front', move=(-9, -1), turn=-4),
            ],
            side=[arm('left', BOY_ARM, (150, 58), swing=22, of='front', move=(-26, 0), turn=-7)],
            backSide=[
                arm('left', BOY_BACK_ARMS[0], (95, 60), swing=13, of='back', move=(5, 0)),
                arm('right', BOY_BACK_ARMS[1], (149, 60), swing=9, of='back', move=(-3, 0), behind=True),
            ],
            back=backs((97, 97), (145, 147), 56),
        ),
        wipe=dict(
            frontSide=[
                ([(97, 77), (152, 77), (152, 104), (97, 104)], None),
                ([(99, 76), (143, 76), (143, 105), (99, 105)], ('front', (-1, 0))),
            ],
            side=[
                ([(78, 74), (104, 74), (103, 100), (78, 100)], None),
                ([(112, 54), (107, 63), (104, 76), (102, 104), (138, 104), (139, 78), (137, 56), (128, 52)], ('back', (0, 3))),
            ],
            backSide=[([(80, 54), (99, 54), (101, 99), (80, 99)], None), ([(147, 62), (160, 62), (160, 98), (145, 98)], None)],
        )),
    'villager-woman': dict(
        # Her guard poses have a beard, so she flinches with others.
        sheet='woman.jpg', backdrop=(176, 40, 142), height=1.64, frames=[(3, 0), (1, 8), (3, 1), (1, 9), (1, 10), (1, 11), (1, 12)],
        hem=dict(front=138, back=130),
        arms=dict(front=fronts((97, 95), (147, 149), 56), back=backs((96, 96), (149, 149), 56))),
    'villager-man': dict(
        sheet='man.jpg', backdrop=(0, 5, 254), height=1.76, frames=FRAMES,
        hem=dict(front=128, back=123),
        arms=dict(front=fronts((93, 92), (149, 151), 48), back=backs((95, 93), (145, 151), 48))),
    'villager-adventurer': dict(
        sheet='adventurer.png', backdrop=(2, 80, 215), height=1.68, frames=FRAMES,
        hem=dict(front=122, frontSide=122, side=121, backSide=119, back=120), legs=('villager-boy', 132, 0.86),
        arms=dict(
            front=fronts((101, 99), (138, 143)),
            frontSide=[
                arm('right', [(85, 78), (102, 78), (101, 100), (100, 124), (85, 124)], (106, 56), swing=9, behind=True),
                arm('left', [(130, 62), (132, 54), (140, 52), (150, 60), (150, 122), (133, 122), (135, 104), (131, 84)], (136, 58), body=(100, 136), swing=14),
            ],
            side=[arm('left', [(119, 60), (122, 54), (130, 52), (145, 60), (145, 122), (123, 122), (124, 109), (128, 100), (126, 80)], (127, 58), body=(104, 132), swing=22)],
            backSide=[
                arm('left', [(85, 52), (103, 52), (104, 70), (101, 92), (99, 122), (85, 122)], (103, 58), swing=13),
                arm('right', [(138, 52), (155, 52), (155, 122), (140, 122), (140, 92), (137, 70)], (138, 58), swing=9, behind=True),
            ],
            back=backs((104, 99), (137, 141)),
        ),
        wipe=dict(side=[([(95, 101), (106, 101), (107, 122), (95, 122)], None)])),
    'villager-wanderer': dict(
        sheet='wanderer.png', backdrop=(0, 77, 214), height=1.78, frames=FRAMES,
        hem=dict(front=124, frontSide=122, side=122, backSide=119, back=122), legs=('villager-boy', 132, 0.96),
        arms=dict(
            front=fronts((100, 96), (142, 146)),
            frontSide=[
                arm('right', [(80, 60), (100, 60), (99, 90), (97, 121), (80, 121)], (101, 56), swing=9, behind=True),
                arm('left', [(134, 60), (138, 53), (148, 52), (156, 62), (156, 122), (132, 122), (134, 106), (137, 100)], (143, 58), body=(100, 142), swing=14),
            ],
            side=[arm('left', [(122, 60), (124, 53), (134, 51), (145, 60), (145, 121), (122, 121), (123, 107), (127, 101)], (132, 58), body=(103, 136), swing=22)],
            backSide=[
                arm('left', [(80, 50), (99, 50), (100, 70), (99, 104), (97, 121), (80, 121)], (97, 56), swing=13),
                arm('right', [(143, 50), (160, 50), (160, 121), (145, 121), (142, 100), (141, 70)], (143, 56), swing=9, behind=True),
            ],
            back=backs((101, 99), (141, 144)),
        ),
        wipe=dict(side=[([(92, 103), (102, 103), (102, 122), (92, 122)], None)])),
}

# The Dark Forces look, measured on the living enemies' sheets (the officer,
# the Gran, the Trandoshan, the Gamorrean, the commando): no drawn outline (a
# contour pixel is 0.85 to 1 times as bright as the one two in from it, where
# the hermit's sheet had 0.6), forms shaded round, dark overall (a mean
# brightness of 37 to 70 of 255) with few bright pixels, strong colour, and
# crisp to the pixel. Every villager is brought to the same figures, whatever
# its sheet was like: some were drawn with black outlines, some are soft.
LOOK = dict(
    widen=1.15,  # stocky, as they are
    contour=3.5,  # units of the drawn outline (and the backdrop's fringe) painted over from inside
    lift=0.7,  # how far thin dark lines ease toward the colour round them
    round=(0.86, 4),  # how dark the forms' edges fall, and over how many pixels
    light=(0.03, 0.14),  # more light from the viewer's left, and from above
    crisp=0.31,  # fine detail against the whole spread of brightness (theirs: 0.30 to 0.37)
    tones=(12, 176),  # the 3rd and 97th percentiles of brightness
    mean=70,
    colour=0.44,  # mean saturation
    skin=1.15,  # faces and hands this much brighter, as they stand out on theirs
    cover=0.45,  # how covered a pixel must be to be drawn
)


def shape(points):
    """A polygon (in canvas units) as a mask."""
    im = Image.new('L', (WIDE * K, HIGH * K))
    ImageDraw.Draw(im).polygon([(x * K, y * K) for x, y in points], fill=1)
    return np.asarray(im).astype(bool)


def resize(img, w, h):
    """An RGBA float array scaled to w x h."""
    f = Image.BOX if h < img.shape[0] or w < img.shape[1] else Image.BILINEAR
    return np.stack([np.asarray(Image.fromarray(img[..., c].astype(np.float32)).resize((w, h), f)) for c in range(4)], -1)


def turned(img, degrees, pivot, stretch=1.0, move=(0, 0)):
    """A layer turned about a point (clockwise is positive, so a hanging
    arm's hand goes to the viewer's left), stretched down from it and moved."""
    a = np.radians(degrees)
    c, s = np.cos(a), np.sin(a)
    px, py = pivot[0] * K, pivot[1] * K
    ox, oy = px + move[0] * K, py + move[1] * K
    # Only the box it lands in is worked out.
    out = np.zeros_like(img)
    ys, xs = np.nonzero(img[..., 3].any(1))[0], np.nonzero(img[..., 3].any(0))[0]
    if not len(ys):
        return out
    x = np.array([xs[0], xs[-1] + 1, xs[0], xs[-1] + 1]) - px
    y = (np.array([ys[0], ys[0], ys[-1] + 1, ys[-1] + 1]) - py) * stretch
    tx, ty = c * x - s * y + ox, s * x + c * y + oy
    x0, x1 = max(0, int(tx.min()) - 2), min(WIDE * K, int(tx.max()) + 3)
    y0, y1 = max(0, int(ty.min()) - 2), min(HIGH * K, int(ty.max()) + 3)
    ox, oy = ox - x0, oy - y0
    m = (c, s, px - c * ox - s * oy, -s / stretch, c / stretch, py + (s * ox - c * oy) / stretch)
    for k in range(4):
        out[y0:y1, x0:x1, k] = np.asarray(Image.fromarray(img[..., k]).transform((x1 - x0, y1 - y0), Image.AFFINE, m, Image.BILINEAR))
    return out


def over(under, top):
    """Layers are premultiplied RGBA, alpha 0 to 1."""
    return top + under * (1 - top[..., 3:])


class Sheet:
    """A villager's sheet: its poses, each on a canvas of its own."""

    def __init__(self, id):
        spec = VILLAGERS[id]
        self.alpha, self.rgb = key(load(HERE / spec['sheet']), spec['backdrop'])
        self.rows = find_poses(self.alpha >= 0.5)
        ys = np.nonzero(self.rows[3][6].any(1))[0]
        self.scale = TALL * K / (ys.max() + 1 - ys.min())
        self.contour = round(LOOK['contour'] * K / self.scale) + 1

    def pose(self, r, i, mirror=None, solid=False):
        """Pose i of row r, `mirror`ed left to right if asked."""
        return self._pose(r, i, mirror, solid).copy()

    @lru_cache(None)
    def _pose(self, r, i, mirror, solid):
        mask = self.rows[r][i]
        ys, xs = np.nonzero(mask)
        box = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        mask, rgb, alpha = mask[box], self.rgb[box], np.where(mask, self.alpha, 0)[box]
        if solid:
            # A dead pose: thin sticks (a stray line, a rifle's end) go.
            core = ~grow(np.pad(~mask, 3, constant_values=True), 6)
            keep = grow(core, 7)[3:-3, 3:-3]
            alpha = alpha * keep
        # The drawn outline, and any backdrop bled into it, takes the colour
        # inside it. (Where a finger is all outline, it keeps its middle.)
        deep = [mask]
        for _ in range(self.contour):
            deep.append(~grow(np.pad(~deep[-1], 1, constant_values=True), 1)[1:-1, 1:-1])
        inner = deep[-1]
        for d in reversed(deep[1:-1]):
            inner = inner | (d & ~grow(inner, self.contour + 2))
        if inner.any():
            rgb = inpaint(rgb, inner, mask & ~inner)
        img = np.concatenate([rgb * alpha[..., None], alpha[..., None]], -1)
        if mirror:
            img = img[:, ::-1]
        img = resize(img, round(img.shape[1] * self.scale), round(img.shape[0] * self.scale))
        head = img[:70 * K, :, 3].sum(0) if not solid else img[..., 3].sum(0)
        cx = int((head * np.arange(len(head))).sum() / head.sum())
        out = np.zeros((HIGH * K, WIDE * K, 4), np.float32)
        x0, y0 = WIDE * K // 2 - cx, BASE * K - img.shape[0]
        a, b = max(0, -x0), min(img.shape[1], WIDE * K - x0)
        out[y0:y0 + img.shape[0], x0 + a:x0 + b] = img[:, a:b]
        return out


def paint_body(img, hole, body):
    """Paints the body over a hole in it, within `body` (left and right x),
    from the cloth beside it, turned over so the folds meet, a little
    darker (it's in the arm's shadow)."""
    left, right = body[0] * K, body[1] * K
    out = img.copy()
    out[hole] = 0
    for y in np.nonzero(hole[:, left:right].any(1))[0]:
        xs = np.nonzero(hole[y, left:right])[0] + left
        rest = np.nonzero(~hole[y, left:right] & (img[y, left:right, 3] > 0.9))[0] + left
        if not len(rest):
            continue
        # Reflected about the hole's edge, bouncing within the cloth there is.
        a, b = rest.min(), rest.max()
        n = b - a + 1
        d = np.where(xs > b, xs - b - 1, np.where(xs < a, a - 1 - xs, 0)) % (2 * n)
        d = np.where(d >= n, 2 * n - 1 - d, d)
        out[y, xs] = img[y, np.where(xs > b, b - d, np.where(xs < a, a + d, xs))] * [0.85, 0.85, 0.85, 1]
        inside = (xs >= a) & (xs <= b)
        if inside.any():
            for c in range(3):
                out[y, xs[inside], c] = np.interp(xs[inside], rest, img[y, rest, c])
            out[y, xs[inside], 3] = 1
    return out


class Body:
    """A villager in one view, as parts: legs, body and arms."""

    def __init__(self, sheet, spec, view, legs_sheet):
        self.view, self.hem = view, spec['hem'][view]
        stand = sheet.pose(*STAND[view])
        for points, patch in spec.get('wipe', {}).get(view, []):
            stand[shape(points)] = 0
            if patch:
                view_from, move = patch
                stand += turned(sheet.pose(*STAND[view_from]), 0, (0, 0), move=move) * shape(points)[..., None]
        self.arms = []
        trunk = stand.copy()
        for a in spec['arms'][view]:
            mask = shape(a['outline'])
            source = sheet.pose(*STAND[a['of']]) if a['of'] else stand
            self.arms.append((a, source * mask[..., None]))
            if not a['of']:
                trunk = paint_body(trunk, mask, a['body']) if a['body'] else trunk * ~mask[..., None]
        self.legs_stand = trunk.copy()
        self.legs_stand[:self.hem * K] = 0
        trunk[self.hem * K:] = 0
        self.trunk = trunk
        # The legs' poses, and the hem they hang from.
        source, self.legs_hem, self.narrow = legs_sheet
        self.legs = [source.pose(*p) for p in LEGS[view]]
        self.tint = None
        if spec.get('legs'):
            self.tint = (tones(self.legs, self.legs_hem + 8), tones([sheet.pose(*STAND[view])], self.hem + 4))
        if self.legs_hem is None:
            self.legs_hem = self.hem

    def walk_legs(self, k):
        """The legs of walk frame k and how far the body sinks with them."""
        img = self.legs[k]
        top = np.nonzero(img[..., 3].max(1) > 0.5)[0].min() / K
        sink = max(0.0, top - (BASE - TALL)) * 0.7
        hem = self.hem + sink
        legs = np.zeros_like(img)
        cut = round((self.legs_hem + max(0.0, top - (BASE - TALL)) + 3) * K)
        y0, y1 = round((hem - 3) * K), BASE * K
        part = resize(img[cut:y1], WIDE * K, y1 - y0)
        if self.tint:
            (m0, s0), (m1, s1) = self.tint
            a = part[..., 3:]
            colour = part[..., :3] / np.maximum(a, 0.01)
            colour = np.clip((colour - m0) / s0 * s1 + m1, 0, 255)
            # (Warm greys and browns: no blue or green cast in the light.)
            colour[..., 1] = np.minimum(colour[..., 1], colour[..., 0] * 0.94)
            colour[..., 2] = np.minimum(colour[..., 2], colour[..., 1] * 0.9)
            part = np.concatenate([colour * a, a], -1)
        if self.narrow != 1:
            w = round(WIDE * K * self.narrow)
            small = resize(part, w, part.shape[0])
            part = np.pad(small, ((0, 0), ((WIDE * K - w) // 2, WIDE * K - w - (WIDE * K - w) // 2), (0, 0)))
        # Under the hem, and no wider than it at the top.
        row = np.nonzero(self.trunk[(self.hem - 4) * K, :, 3] > 0.5)[0]
        have = np.nonzero(part[4 * K, :, 3] > 0.5)[0]
        if self.tint and len(have):
            part = np.roll(part, round((row.min() + row.max() - have.min() - have.max()) / 2), 1)
        out = np.maximum(0, np.arange(part.shape[0]) - 3 * K)[:, None] * 1.3
        x = np.arange(WIDE * K)[None]
        part = part * ((x >= row.min() + K - out) & (x <= row.max() - K + out))[..., None]
        legs[y0:y1] = part
        return legs, sink

    def draw(self, legs, sink=0.0, stride=0.0, lean=0.0, reach=0.0):
        """`stride`: how far forward the left leg is, -1 to 1. `lean`: the
        body bent forward from the hips, in degrees. `reach`: both arms
        brought forward."""
        hip = (120, self.hem)
        up = np.zeros_like(self.trunk)
        for layer in (True, False):
            if not layer:
                up = over(up, self.trunk)
            for a, img in self.arms:
                if a['behind'] != layer:
                    continue
                forward = np.clip((-stride if a['side'] == 'left' else stride) + reach, -1, 1.2)
                if a['swing']:
                    up = over(up, turned(img, a['swing'] * forward + a['turn'], a['pivot'], move=a['move']))
                else:
                    # End on: the arm shortens, more so coming forward.
                    inward = (120 - a['pivot'][0]) * 0.06 * max(0, forward)
                    up = over(up, turned(img, 0, a['pivot'], stretch=1 - (0.11 if forward > 0 else 0.06) * abs(forward), move=(inward, 0)))
        if self.view == 'side':
            # The far arm, in shadow, the other way.
            a, img = self.arms[0]
            far = turned(img * np.float32([0.62, 0.62, 0.62, 1]), a['swing'] * np.clip(stride + reach, -1, 1.2) + a['turn'], a['pivot'], move=(a['move'][0] - 5, a['move'][1]))
            up = over(far, up)
        up = turned(up, -lean, hip, move=(0, sink))
        return over(legs, up)


def tones(poses, top):
    """The mean and spread of the poses' trousers and boots, from `top` down."""
    colours = np.concatenate([p[top * K:][p[top * K:, :, 3] > 0.98][:, :3] for p in poses])
    return colours.mean(0), colours.std(0)


def build(id):
    """The villager's frames, in the game's order."""
    spec = VILLAGERS[id]
    sheet = Sheet(id)
    legs_sheet = (Sheet(spec['legs'][0]), *spec['legs'][1:]) if spec.get('legs') else (sheet, None, 1)
    walk, stand, hunch, breath = {}, {}, {}, {}
    for view in VIEWS:
        if view in spec['hem']:
            body = Body(sheet, spec, view, legs_sheet)
            walk[view] = [body.draw(*body.walk_legs(k), stride=STRIDE[k]) for k in range(6)]
            stand[view] = body.draw(body.legs_stand)
            breath[view] = body.draw(body.legs_stand, sink=3)
            legs, sink = body.walk_legs(0)
            lean = dict(front=0, frontSide=12, side=18, backSide=9, back=0)[view]
            hunch[view] = body.draw(legs, sink=sink + 6, lean=lean, reach=1)
        else:
            # Drawn well on the sheet: as it is.
            walk[view] = [sheet.pose(*p) for p in LEGS[view]]
            stand[view] = sheet.pose(*STAND[view])
            hem = 128 * K
            low, up = stand[view].copy(), stand[view].copy()
            low[:hem - 4 * K] = 0
            up[hem:] = 0
            breath[view] = over(low, turned(up, 0, (120, 128), move=(0, 3)))
            low, up = walk[view][0].copy(), walk[view][0].copy()
            low[:hem - 4 * K] = 0
            up[hem:] = 0
            hunch[view] = over(low, turned(up, -dict(frontSide=12, side=18, backSide=9)[view], (120, 128), move=(0, 6)))
    acts = [sheet.pose(*p, solid=p == (1, 12)) for p in spec['frames']]
    side = VIEWS[1:]
    return (walk['front'] + [stand['front']] + acts + [f for v in side for f in walk[v]] + [stand[v] for v in side]
            + [hunch[v] for v in side] + [breath[v] for v in VIEWS])


def finish(frames, height):
    """The frames scaled down onto one strip, in the Dark Forces look (LOOK)."""
    # Drawn at the Dark Forces sprites' density (about 37.6 px per unit; the
    # NPC's `scale` is 0.85).
    scale = height * 32 / 0.85 / (TALL * K)
    sx = scale * LOOK['widen']
    seen = np.max([f[..., 3] for f in frames], 0) > 0.3
    xs, ys = np.nonzero(seen.any(0))[0], np.nonzero(seen.any(1))[0]
    middle = WIDE * K / 2
    fw = int(np.ceil(2 * max(middle - xs[0], xs[-1] + 1 - middle) * sx)) + 1 & ~1
    fh = int(np.ceil((BASE * K - ys[0]) * scale))
    box = (middle - fw / 2 / sx, BASE * K - fh / scale, middle + fw / 2 / sx, BASE * K)
    cells = []
    for f in frames:
        small = np.stack([resample(f[..., c], box, (fw, fh), filter=Image.BOX) for c in range(4)], -1)
        solid = small[..., 3] >= LOOK['cover']
        rgb = small[..., :3] / np.maximum(small[..., 3:], 0.05)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        skin = np.clip((r / np.maximum(g, 1) - 1.3) / 0.15, 0, 1) * np.clip((r - 90) / 40, 0, 1) * (b < g * 1.05)
        cells.append((rgb, solid, form(solid) * (1 + (LOOK['skin'] - 1) * skin)))
    # One brightness for every pixel first, then the sheet's own spread is
    # brought to the target; the sharpening is found by trying.
    def shaded(sharpen):
        out = []
        for rgb, solid, shade in cells:
            lum = rgb @ LUMA
            w = solid.astype(float)
            mean = blur3(lum * w) / np.maximum(blur3(w), 1e-3)
            lum = lum + LOOK['lift'] * np.clip(mean - lum - 10, 0, None)
            mean = blur3(lum * w) / np.maximum(blur3(w), 1e-3)
            out.append(np.maximum(0, (lum + sharpen * (lum - mean)) * shade))
        return out
    lo_s, hi_s = 0.0, 4.0
    for _ in range(9):
        sharpen = (lo_s + hi_s) / 2
        lums = toned(shaded(sharpen), cells)
        lo_s, hi_s = (sharpen, hi_s) if crispness(lums, cells) < LOOK['crisp'] else (lo_s, sharpen)
    lit = palette()[0]
    # The colour: each pixel's hue and saturation, the last raised to the target.
    chroma = []
    for (rgb, solid, _), lum in zip(cells, lums):
        c = rgb / np.maximum(rgb @ LUMA, 1)[..., None]
        # (Half smoothed: the JPEGs' colours are speckled.)
        w = solid.astype(float)
        near = np.stack([blur3(c[..., k] * w) for k in range(3)], -1) / np.maximum(blur3(w), 1e-3)[..., None]
        chroma.append((c + near) / 2)
    def coloured(c, gain):
        # Dull cloth gains the most; skin is strong enough already, and
        # would go yellow.
        room = np.clip(1 - saturation(c) / 0.6, 0, 1)[..., None]
        return np.clip(1 + (c - 1) * (1 + (gain - 1) * room), 0, None)

    lo_c, hi_c = 1.0, 6.0
    for _ in range(12):
        gain = (lo_c + hi_c) / 2
        sat = np.concatenate([saturation(coloured(c, gain))[solid] for c, (_, solid, _) in zip(chroma, cells)]).mean()
        lo_c, hi_c = (gain, hi_c) if sat < LOOK['colour'] else (lo_c, gain)
    sheet = np.zeros((fh, fw * len(frames), 4), np.uint8)
    for i, ((_, solid, _), lum, c) in enumerate(zip(cells, lums, chroma)):
        c = coloured(c, gain)
        rgb = np.clip(c / np.maximum(c @ LUMA, 0.1)[..., None] * lum[..., None], 0, 255)
        cell = sheet[:, i * fw:(i + 1) * fw]
        cell[solid, :3] = snap(rgb[solid][None], lit)[0]
        cell[solid, 3] = 255
    return sheet


def form(solid):
    """How brightly each pixel of a frame is lit, as if its shapes were
    round: full in the middle of a limb, falling off to its edges, with a
    little more light from the left and above."""
    dark, reach = LOOK['round']
    depth, m = np.zeros(solid.shape), np.pad(solid, 1)
    n = int(np.ceil(reach))
    for k in range(n):
        depth += m[1:-1, 1:-1]
        cross = m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
        both = cross & m[:-2, :-2] & m[2:, 2:] & m[:-2, 2:] & m[2:, :-2] if k % 2 else cross
        m = np.pad(m[1:-1, 1:-1] & both, 1)
    t = np.clip((depth - 0.5) / reach, 0, 1)
    shade = dark + (1 - dark) * np.sqrt(1 - (1 - t) ** 2)
    soft = np.pad(solid.astype(float), 6)
    for _ in range(6):
        soft = blur3(soft)
    gy, gx = np.gradient(soft)
    left, up = LOOK['light']
    lit = (gx * left + gy * up)[6:-6, 6:-6] * 5
    return shade * (1 + np.clip(lit, -0.3, 0.3))


def toned(lums, cells):
    """The sheet's brightness brought to LOOK's percentiles and mean."""
    every = np.concatenate([l[solid] for l, (_, solid, _) in zip(lums, cells)])
    a, b = np.percentile(every, [3, 97])
    dark, light = LOOK['tones']
    t = np.clip((every - a) / (b - a), 0, 1.15)
    lo, hi = 0.4, 4.0
    for _ in range(14):
        g = (lo + hi) / 2
        lo, hi = (g, hi) if (dark + (light - dark) * t ** g).mean() > LOOK['mean'] else (lo, g)
    return [dark + (light - dark) * np.clip((l - a) / (b - a), 0, 1.15) ** g for l in lums]


def crispness(lums, cells):
    """The spread of the finest detail against the whole spread."""
    fine, whole = [], []
    for l, (_, solid, _) in zip(lums, cells):
        m = np.pad(solid, 1)
        inner = solid & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
        fine.append((l - blur3(l))[inner])
        whole.append(l[inner])
    return np.concatenate(fine).std() / np.concatenate(whole).std()


def saturation(rgb):
    high = rgb.max(-1)
    return (high - rgb.min(-1)) / np.maximum(high, 1e-3)


def cut(id):
    frames = build(id)
    sheet = finish(frames, VILLAGERS[id]['height'])
    save(sheet, ROOT / f'assets/sprites/npcs/{id}.png', len(frames))
    return sheet


def main():
    preview = None
    if '--preview' in sys.argv:
        i = sys.argv.index('--preview')
        preview = sys.argv[i + 1]
        del sys.argv[i:i + 2]
    ids = [sys.argv[sys.argv.index('--only') + 1]] if '--only' in sys.argv else list(VILLAGERS)
    with ProcessPoolExecutor(len(ids)) as pool:
        sheets = list(pool.map(cut, ids))
    if preview:
        # All five on grey, 4x, one under another.
        grey = np.array([96, 100, 104], np.uint8)
        w = max(s.shape[1] for s in sheets)
        view = np.concatenate([np.pad(np.where(s[..., 3:] > 0, s[..., :3], grey), ((2, 2), (0, w - s.shape[1]), (0, 0)), constant_values=96) for s in sheets])
        Image.fromarray(view).resize((view.shape[1] * 4, view.shape[0] * 4), Image.NEAREST).save(preview)


if __name__ == '__main__':
    main()
