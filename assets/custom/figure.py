"""Figures built from parts, and the finish that matches them to Dark Forces'
own enemies. Shared by the cutters that build their frames rather than only
cut them (the villagers, the Jawa, Greedo); needs Pillow and numpy.

A pose is lifted off its sheet onto a canvas of its own (place()), parts of
it are turned, moved and laid over each other (shape(), turned(), over()),
and finish() scales all the frames down onto one strip in one look (LOOK).
"""
import numpy as np
from PIL import Image, ImageDraw

from sheetcut import LUMA, blur3, components, grow, inpaint, key, load, palette, resample, snap

# Poses are worked on at one size: standing, a villager is 200 units tall on
# a canvas of 240 x 216, feet at 212 and head over 120, drawn at K pixels a
# unit. Every measurement below is in those units.
K = 2
TALL, WIDE, HIGH, BASE = 200, 240, 216, 212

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


def place(alpha, rgb, mask, scale, contour, mirror=None, solid=False, keep_thin=False):
    """A pose off its sheet (`mask`) on a canvas of its own, premultiplied:
    scaled by `scale`, its feet on BASE and its head over the middle, the
    outermost `contour` pixels painted over from inside. `mirror`ed left to
    right if asked; `solid` for a dead pose: centred on all of it, and its
    thin sticks cleared unless `keep_thin`."""
    ys, xs = np.nonzero(mask)
    box = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    mask, rgb, alpha = mask[box], rgb[box], np.where(mask, alpha, 0)[box]
    if solid and not keep_thin:
        # A dead pose: thin sticks (a stray line, a rifle's end) go.
        core = ~grow(np.pad(~mask, 3, constant_values=True), 6)
        keep = grow(core, 7)[3:-3, 3:-3]
        alpha = alpha * keep
    # The drawn outline, and any backdrop bled into it, takes the colour
    # inside it. (Where a finger is all outline, it keeps its middle.)
    deep = [mask]
    for _ in range(contour):
        deep.append(~grow(np.pad(~deep[-1], 1, constant_values=True), 1)[1:-1, 1:-1])
    inner = deep[-1]
    for d in reversed(deep[1:-1]):
        inner = inner | (d & ~grow(inner, contour + 2))
    if inner.any():
        rgb = inpaint(rgb, inner, mask & ~inner)
    img = np.concatenate([rgb * alpha[..., None], alpha[..., None]], -1)
    if mirror:
        img = img[:, ::-1]
    img = resize(img, round(img.shape[1] * scale), round(img.shape[0] * scale))
    head = img[:70 * K, :, 3].sum(0) if not solid else img[..., 3].sum(0)
    cx = int((head * np.arange(len(head))).sum() / head.sum())
    out = np.zeros((HIGH * K, WIDE * K, 4), np.float32)
    x0, y0 = WIDE * K // 2 - cx, BASE * K - img.shape[0]
    a, b = max(0, -x0), min(img.shape[1], WIDE * K - x0)
    out[y0:y0 + img.shape[0], x0 + a:x0 + b] = img[:, a:b]
    return out


def finish(frames, height, look={}, glow=None):
    """The frames scaled down onto one strip, in the Dark Forces look (LOOK,
    with `look`'s changes to it). `glow`: a canvas per frame (or None) of
    what shines in the dark, eyes and flashes, laid on top in the palette's
    glowing colours."""
    LOOK = {**globals()['LOOK'], **look}
    # Drawn at the Dark Forces sprites' density (about 37.6 px per unit; the
    # NPC's `scale` is 0.85).
    scale = height * 32 / 0.85 / (TALL * K)
    sx = scale * LOOK['widen']
    seen = np.max([f[..., 3] for f in frames + [g for g in glow or [] if g is not None]], 0) > 0.3
    xs, ys = np.nonzero(seen.any(0))[0], np.nonzero(seen.any(1))[0]
    middle = WIDE * K / 2
    fw = int(np.ceil(2 * max(middle - xs[0], xs[-1] + 1 - middle) * sx)) + 1 & ~1
    fh = int(np.ceil((BASE * K - ys[0]) * scale))
    box = (middle - fw / 2 / sx, BASE * K - fh / scale, middle + fw / 2 / sx, BASE * K)
    cells = []
    for f in frames:
        small = np.stack([resample(f[..., c], box, (fw, fh), filter=Image.BOX) for c in range(4)], -1)
        solid = small[..., 3] >= LOOK['cover']
        if LOOK.get('specks'):
            lab, info = components(solid)
            solid = solid & ~np.isin(lab, [n for n, c in info.items() if c['size'] < LOOK['specks']])
        rgb = small[..., :3] / np.maximum(small[..., 3:], 0.05)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        skin = np.clip((r / np.maximum(g, 1) - 1.3) / 0.15, 0, 1) * np.clip((r - 90) / 40, 0, 1) * (b < g * 1.05)
        cells.append((rgb, solid, form(solid, LOOK) * (1 + (LOOK['skin'] - 1) * skin)))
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
        lums = toned(shaded(sharpen), cells, LOOK)
        lo_s, hi_s = (sharpen, hi_s) if crispness(lums, cells) < LOOK['crisp'] else (lo_s, sharpen)
    lit, glows, ramps = palette()
    # The colour: each pixel's hue and saturation, the last raised to the target.
    chroma = []
    for (rgb, solid, _), lum in zip(cells, lums):
        if LOOK.get('blue'):
            # (A green figure on blue: no bluer than this share of its green.)
            rgb = np.concatenate([rgb[..., :2], np.minimum(rgb[..., 2], rgb[..., :2].max(-1) * LOOK['blue'])[..., None]], -1)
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
        if LOOK.get('mix'):
            mixed(cell, rgb, solid, np.concatenate([ramps[r][:n] for r, n in LOOK['mix'].items()]), LOOK['mixing'], LOOK['mixed'])
        cell[solid, 3] = 255
        if glow and glow[i] is not None:
            g = np.stack([resample(glow[i][..., c], box, (fw, fh), filter=Image.BOX) for c in range(4)], -1)
            on = g[..., 3] >= 0.35
            if on.any():
                cell[on, :3] = snap((g[on][:, :3] / g[on][:, 3:])[None], glows)[0]
                cell[on, 3] = 255
    return sheet


def mixed(cell, rgb, solid, colours, share, strong):
    """Green pixels again, from `colours`: the palette has few muted greens,
    so each pixel passes a `share` of what it missed by on to the next ones,
    and neighbours of different ramps make the green between them. Only
    where the green is `strong` (against the red); the rest is left dull."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = solid & (g > r * strong) & (g > b)
    want = rgb.astype(float).copy()
    h, w = solid.shape
    for y, x in zip(*np.nonzero(green)):
        got = snap(np.clip(want[y, x], 0, 255)[None, None], colours)[0, 0]
        miss = (want[y, x] - got) * share
        cell[y, x, :3] = got
        for dy, dx, part in ((0, 1, 7), (1, -1, 3), (1, 0, 5), (1, 1, 1)):
            if y + dy < h and 0 <= x + dx < w and green[y + dy, x + dx]:
                want[y + dy, x + dx] += miss * part / 16


def form(solid, LOOK):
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


def toned(lums, cells, LOOK):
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


VIEWS = ['front', 'frontSide', 'side', 'backSide', 'back']


class Poses:
    """A sheet whose poses stand apart: found, and numbered by row (from the
    line of their feet) and from the left. `tall`: how tall a standing one
    is, in the sheet's pixels, or a list of that per row."""

    def __init__(self, path, backdrop, tall, green=False, glows=None, contour=None):
        self.source = load(path)
        self.alpha, self.rgb = key(self.source, backdrop, green)
        self.lab, info = components(self.alpha >= 0.5)
        self.tall, self.glows, self.contour = tall, glows, contour or LOOK['contour']
        self.rows = []
        for n, c in sorted(((n, c) for n, c in info.items() if c['size'] >= 1500), key=lambda t: t[1]['y1']):
            if self.rows and c['y1'] - self.rows[-1][-1][1]['y1'] < 30:
                self.rows[-1].append((n, c))
            else:
                self.rows.append([(n, c)])
        self.rows = [[n for n, c in sorted(r, key=lambda t: t[1]['x0'])] for r in self.rows]

    def pose(self, r, i, mirror=None, solid=False):
        """The pose on a canvas, and what glows on it (or None)."""
        mask = self.lab == self.rows[r][i]
        scale = TALL * K / (self.tall[r] if isinstance(self.tall, list) else self.tall)
        lift = (mirror, solid, True)
        img = place(self.alpha, self.rgb, mask, scale, round(self.contour * K / scale), *lift)
        glow = self.glows(self.source) & mask if self.glows else None
        if glow is None or not glow.any():
            return img, None
        # (The glow is placed with the pose, by its colours made transparent elsewhere.)
        lit = place(self.alpha, np.where(glow[..., None], 1.0, 0.0) * [1, 1, 1], mask, scale, 0, *lift)[..., :1]
        plain = place(self.alpha, self.source, mask, scale, 0, *lift)
        return img, np.concatenate([plain[..., :3], plain[..., 3:]], -1) * np.clip(lit, 0, 1)


def squeezed(img, by, x=120):
    """A layer narrowed about a line."""
    out = np.zeros_like(img)
    w = round(WIDE * K * by)
    x0 = round(x * K * (1 - by))
    out[:, x0:x0 + w] = resize(img, w, HIGH * K)
    return out


def tones(poses, top):
    """The mean and spread of the poses' colours from `top` down."""
    colours = np.concatenate([p[top * K:][p[top * K:, :, 3] > 0.98][:, :3] for p in poses])
    return colours.mean(0), colours.std(0)


def recolour(img, old, new):
    """A layer whose colours have the `old` tones, given the `new` ones."""
    a = img[..., 3:]
    colour = (img[..., :3] / np.maximum(a, 0.01) - old[0]) / old[1] * new[1] + new[0]
    return np.concatenate([np.clip(colour, 0, 255) * a, a], -1)


def puppets(sheets, spec):
    """An armed character's frames, built from one upper body per view (its
    gun in its hands) over the legs of other poses, in the order of
    src/content/monsters/jawa.js, and what glows in each. `spec`:

    views: for each view, its `body` (sheet, row, pose, mirrored), the `hem`
        it's cut at, `keep` (shapes below the hem that belong to it: hands, a
        holster), `under` (a shape of another pose laid behind it: (pose,
        shape, move)), the `legs` of the six walk frames, each (sheet, row,
        pose, mirrored, hem, how much narrowed), and the standing ones
        (`stand`), the gun's `muzzle`, and `rise`, how much taller to stand him
        (his body was drawn crouching).
    acts: the aim, fire, pain and four death poses, and the fire pose's `flash`.
    flash(at, view): the muzzle flash for the other views, a canvas.
    recoil: how far the pain pose is thrown back (degrees).
    waddle: how far it rocks from side to side, walking (degrees).
    match: recolour legs from another sheet than the body's to match it."""
    cache = {}

    def get(p, solid=False):
        if (p, solid) not in cache:
            name, r, i, mirror = p
            cache[p, solid] = sheets[name].pose(r, i, mirror, solid)
        return cache[p, solid]

    def drawn(view, legs, sink=0.0, lean=0.0, rock=0.0):
        v = spec['views'][view]
        img, glow = get(v['body'])
        hem = v['hem']
        sink = sink - v.get('rise', 0)
        mine = np.zeros((HIGH * K, WIDE * K), bool)
        mine[:hem * K] = True
        for points in v.get('keep', []):
            mine |= shape(points)
        for points in v.get('drop', []):
            mine &= ~shape(points)
        up = img * mine[..., None]
        if v.get('under'):
            pose, points, move = v['under']
            up = over(turned(get(pose)[0] * shape(points)[..., None], 0, (0, 0), move=move), up)
        up = turned(up, -lean, (120, hem), move=(v.get('dx', 0), sink))
        # The legs, from their own hem (a little under the body's) to the ground.
        low, leg_hem, narrow = get(legs[:4])[0], legs[4], legs[5]
        if spec.get('match') and legs[0] != v['body'][0]:
            low = recolour(low, tones([get(l[:4])[0] for l in v['legs'] if l[0] == legs[0]], 135), tones([get(v['stand'][:4])[0]], 135))
        y0 = round((hem + sink - 4) * K)
        part = resize(low[round((leg_hem - 4) * K):BASE * K], WIDE * K, BASE * K - y0)
        full = np.zeros_like(low)
        full[y0:BASE * K] = part
        # (Moved so their top is under the body's, and no wider than it there.)
        row = np.nonzero(up[y0 + K, 60 * K:180 * K, 3] > 0.5)[0] + 60 * K
        have = np.nonzero(full[y0 + 5 * K, 60 * K:180 * K, 3] > 0.5)[0] + 60 * K
        full = squeezed(full, narrow, (have.min() + have.max()) / 2 / K)
        shift = round((row.min() + row.max() - have.min() - have.max()) / 2) + (legs[6] if len(legs) > 6 else 0) * K
        full = np.roll(full, shift, 1)
        out = np.maximum(0, np.arange(HIGH * K) - y0 - 4 * K)[:, None] * 1.3
        x = np.arange(WIDE * K)[None]
        full = full * ((x >= row.min() - out) & (x <= row.max() + out))[..., None]
        whole = over(full, up)
        shine = None if glow is None else turned(glow, -lean, (120, hem), move=(v.get('dx', 0), sink))
        if rock:
            whole = turned(whole, rock, (120, BASE))
            shine = None if shine is None else turned(shine, rock, (120, BASE))
        return whole, shine

    def lit(a, b):
        return a if b is None else b if a is None else over(a, b)

    walk, stand, pain, breath, aim, fire = ({} for _ in range(6))
    # The body dips as a foot lands, and rises as the other swings past.
    bob = [0, 5, 3, 0, 5, 3]
    for view in VIEWS:
        v = spec['views'][view]
        rock = spec.get('waddle', 0) if view in ('front', 'back') else 0
        walk[view] = [drawn(view, v['legs'][k], bob[k], rock=rock * [0.3, 1, 0.7, -0.3, -1, -0.7][k]) for k in range(6)]
        stand[view] = drawn(view, v['stand'])
        breath[view] = drawn(view, v['stand'], sink=spec.get('breath', 4))
        if view == 'front':
            continue
        lean = dict(frontSide=10, side=16, backSide=8, back=0)[view]
        pain[view] = drawn(view, v['legs'][0], sink=10, lean=lean)
        aim[view] = img, glow = drawn(view, v['brace'], sink=4)
        at = v.get('muzzle')
        fire[view] = (img, lit(glow, spec['flash']((at[0] + v.get('dx', 0), at[1] + 4 - v.get('rise', 0)), view)) if at else glow)
    acts = []
    for k, p in enumerate(spec['acts']):
        img, glow = get(p, k == 6)
        if k == 1 and spec.get('front_flash'):
            glow = lit(glow, spec['flash'](spec['front_flash'], 'front'))
        if k == 2 and spec.get('recoil'):
            img, glow = [None if a is None else turned(a, spec['recoil'], (120, BASE), stretch=0.94) for a in (img, glow)]
        acts.append((img, glow))
    side = VIEWS[1:]
    if spec.get('shade_feet'):
        # (Boots drawn too light: the ground's shadow.)
        for img, _ in [f for v in VIEWS for f in walk[v] + [stand[v], breath[v]]] + [d[v] for d in (pain, aim, fire) for v in side]:
            img[spec['shade_feet'] * K:, :, :3] *= 0.5
    frames = (walk['front'] + acts + [f for v in side for f in walk[v]] + [stand[v] for v in VIEWS]
              + [pain[v] for v in side] + [breath[v] for v in VIEWS] + [aim[v] for v in side] + [fire[v] for v in side])
    return [f[0] for f in frames], [f[1] for f in frames]


def flash(at, view, colours, size=1.0):
    """A muzzle flash with its root at a point (canvas units): a tongue of
    fire to the left, or seen end on from the front. `colours`: its edge, its
    body and its core."""
    out = np.zeros((HIGH * K, WIDE * K, 4), np.float32)
    x, y = at
    for grown, colour in zip((1.0, 0.68, 0.36), colours):
        g = grown * size
        if view == 'front':
            ring = [(x + g * (13 if k % 2 == 0 else 6) * np.cos(k * np.pi / 6), y + g * (13 if k % 2 == 0 else 6) * np.sin(k * np.pi / 6)) for k in range(12)]
        else:
            ring = [(x + 1, y - 3 * g), (x - 8 * g, y - 9 * g), (x - 13 * g, y - 5 * g), (x - 28 * g, y), (x - 13 * g, y + 5 * g), (x - 8 * g, y + 9 * g), (x + 1, y + 3 * g)]
        out[shape(ring)] = (*colour, 1)
    return out
