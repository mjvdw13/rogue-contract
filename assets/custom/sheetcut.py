"""Shared steps for cutting character asset sheets (poses drawn on a flat
backdrop colour) into the game's sprite sheets. Used by sandtrooper/cut.py
and jawa/cut.py; needs Pillow and numpy, and Node (for the game's palette).

    alpha, rgb = key(load(SOURCE), BACKDROP)
    lab, info = components(alpha >= 0.5)
    poses = cut_poses(alpha, rgb, lab, info, box)   # one box, one or more poses
    sheet = assemble([...poses], SCALE)
    save(sheet, OUT)
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]


def load(path):
    return np.asarray(Image.open(path).convert('RGB'), float)


def palette():
    """The game's palette: its lit colours (index 0 is black, 255 transparent),
    its glowing (fullbright) ones, and the lit colours of each named ramp."""
    url = (ROOT / 'src/content/palette.js').as_uri()
    js = f"import p from '{url}'; console.log(JSON.stringify(p))"
    pal = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, check=True).stdout)
    colours = np.array(pal['colors'], float)
    start = pal['fullbrightStart']
    ramps = {name: colours[i:i + n] for name, (i, n) in pal['ramps'].items() if i < start}
    return colours[1:start], colours[start:255], ramps


def key(rgb, backdrop, green=False):
    """Soft alpha from how much a pixel looks like the backdrop (blue, or
    magenta when the backdrop is red as well as blue), and its colour with
    the backdrop taken out. `green` for a green figure on blue (Greedo):
    his skin isn't taken for the backdrop's spill."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    if backdrop[0] > 100:
        magentaness = np.minimum(r, b) - g  # a magenta backdrop is 90 or more, the art below -15
        alpha = np.clip((98 - magentaness) / 115, 0, 1)
    elif green:
        alpha = np.clip((95 - b + np.maximum(r, g)) / 60, 0, 1)
    else:
        blueness = b - np.maximum(r, 0.7 * g)  # a blue backdrop is 140 or more, the art below 40
        alpha = np.clip((115 - blueness) / 70, 0, 1)
    a = np.maximum(alpha, 0.05)[..., None]
    fg = np.clip((rgb - (1 - a) * np.asarray(backdrop, float)) / a, 0, 255)
    # Remove the backdrop's spill: nothing on these characters is blue, teal or purple.
    if backdrop[0] <= 100 and not green:
        fg[..., 1] = np.minimum(fg[..., 1], fg[..., 0] + 12)
    fg[..., 2] = np.minimum(fg[..., 2], fg[..., 1] + 8)
    return alpha, fg


def components(mask):
    """4-connected components of a boolean mask: a label array and each
    label's bbox and size. Joins each row's runs to those they touch in the
    row above, then numbers the shapes in reading order."""
    h, w = mask.shape
    edges = np.diff(np.pad(mask, ((0, 0), (1, 1))).astype(np.int8), axis=1)
    rows, starts = np.nonzero(edges == 1)
    ends = np.nonzero(edges == -1)[1]  # exclusive; in the same order
    first = np.searchsorted(rows, np.arange(h + 1)).tolist()
    rows, starts, ends = rows.tolist(), starts.tolist(), ends.tolist()
    parent = list(range(len(rows)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y in range(1, h):
        i, j = first[y - 1], first[y]
        while i < first[y] and j < first[y + 1]:
            if starts[i] < ends[j] and starts[j] < ends[i]:
                a, b = root(i), root(j)
                parent[max(a, b)] = min(a, b)
            if ends[i] < ends[j]:
                i += 1
            else:
                j += 1
    lab = np.zeros((h, w), int)
    info, number = {}, {}
    for k, (y, x0, x1) in enumerate(zip(rows, starts, ends)):
        n = number.setdefault(root(k), len(number) + 1)
        lab[y, x0:x1] = n
        c = info.get(n)
        if c is None:
            info[n] = dict(x0=x0, x1=x1 - 1, y0=y, y1=y, size=x1 - x0)
        else:
            c.update(x0=min(c['x0'], x0), x1=max(c['x1'], x1 - 1), y1=y, size=c['size'] + x1 - x0)
    return lab, info


def grow(mask, steps):
    for _ in range(steps):
        mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    return mask


def group_mask(lab, info, box):
    """The poses whose middles are in a box [x0, y0, x1, y1]. Specks count only
    beside a pose (an antenna tip), so the sheet's captions are left out."""
    x0, y0, x1, y1 = box
    inside = [n for n, c in info.items() if x0 <= (c['x0'] + c['x1']) / 2 <= x1 and y0 <= (c['y0'] + c['y1']) / 2 <= y1]
    big = np.isin(lab, [n for n in inside if info[n]['size'] >= 300])
    near = grow(big, 3)
    small = [n for n in inside if info[n]['size'] < 300 and near[lab == n].any()]
    return big | np.isin(lab, small)


def runs(flags):
    """[start, end] of each run of True."""
    out, start = [], None
    for i, f in enumerate(list(flags) + [False]):
        if f and start is None:
            start = i
        elif not f and start is not None:
            out.append([start, i - 1])
            start = None
    return out


def split(mask, figures, tips, leftward=False):
    """Splits touching poses whose rifles point right into the next pose
    (or with `leftward`, left into the one before).

    Bodies are the runs of tall columns. Between two bodies only the left
    pose's barrel shows; a line through it and the measured tip follows the
    barrel over the next pose. A tip of 'gap' ends it just past the gap
    (a barrel that only touches the next pose). The barrel is thick for a
    few pixels past the gap, then a thin rod. It goes to its owner; where
    it crossed the next pose, the hole is filled from around it.
    `tips` are on the sheet, one per gap from the left, either way.
    Returns a (mask, filled) per pose; `filled` marks the pixels to fill.
    """
    h, w = mask.shape
    if leftward:
        # Mirrored, the rifles point right.
        tips = [t if t is None or t == 'gap' else (w - 1 - t[0], t[1]) for t in reversed(tips)]
        parts = split(mask[:, ::-1], figures, tips)
        return [(m[:, ::-1], f[:, ::-1]) for m, f in reversed(parts)]
    counts = mask.sum(0)
    bodies = [r for r in runs(counts > 14) if r[1] - r[0] >= 25]
    if len(bodies) != figures:
        raise SystemExit(f'expected {figures} bodies, found {bodies}')
    # Every pixel first goes to the nearest body.
    owner = np.full((h, w), -1)
    ys, xs = np.nonzero(mask)
    gaps = np.array([np.where(xs < a, a - xs, np.where(xs > b, xs - b, 0)) for a, b in bodies])
    owner[ys, xs] = np.argmin(gaps, 0)
    filled = [np.zeros((h, w), bool) for _ in range(figures)]
    for k, tip in enumerate(tips):
        if tip is None:
            continue
        g0, g1 = bodies[k][1] + 1, bodies[k + 1][0] - 1
        pts, thick = [], []
        for x in range(g0, g1 + 1):
            segs = runs(mask[:, x])
            if len(segs) == 1 and 4 <= segs[0][1] - segs[0][0] + 1 <= 16:
                pts.append((x, (segs[0][0] + segs[0][1]) / 2))
                thick.append(segs[0][1] - segs[0][0] + 1)
        if not pts:
            raise SystemExit(f'no barrel between bodies {k} and {k + 1}')
        if tip == 'gap':
            m, c = np.polyfit(*zip(*pts), 1) if len(pts) > 1 else (0, pts[0][1])
            tip = (g1 + 4, m * (g1 + 4) + c)
        px, py = zip(*pts, tip)
        m, c = np.polyfit(px, py, 1, w=[1] * len(pts) + [len(pts)])
        for x in range(g0, int(tip[0]) + 1):
            yc = m * x + c
            half = max(thick) / 2 + 1.5 if x <= g1 + 11 else 2
            band = np.arange(int(np.ceil(yc - half)), int(np.floor(yc + half)) + 1)
            band = band[mask[band, x]]
            # Over the next pose: fill the hole if that pose shows on both sides of it.
            above, below = int(yc - half - 2), int(yc + half + 2)
            if x > g1 and owner[above, x] == k + 1 and owner[below, x] == k + 1:
                filled[k + 1][band, x] = True
            owner[band, x] = k
    return [((owner == k) | filled[k], filled[k]) for k in range(figures)]


def inpaint(rgb, known, holes):
    """Fills `holes` by repeatedly averaging the known neighbours."""
    rgb = rgb.copy()
    known = known & ~holes
    todo = holes.copy()
    while todo.any():
        acc = np.zeros_like(rgb)
        n = np.zeros(known.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx:
                    acc += np.roll(rgb * known[..., None], (dy, dx), (0, 1))
                    n += np.roll(known, (dy, dx), (0, 1))
        ready = todo & (n > 0)
        if not ready.any():
            break
        rgb[ready] = acc[ready] / n[ready][:, None]
        known = known | ready
        todo &= ~ready
    return rgb


# The AI sheets' shared layout (the villagers, the Jawa, the sandtrooper):
# 48 poses in four rows. Row 1: front walk (6), front three-quarter walk
# (6). Row 2: back walk (6), flinch and guard (3), a fall-back death (4).
# Row 3: side walk (6), back three-quarter walk (6). Row 4: a hunch and
# slump death (6), a turnaround (5). Some sheets mix the walks up a little.
LAYOUT = [12, 13, 12, 11]


def split_thin(poses, count):
    """Splits the widest of a list of pose masks at its thinnest column (in
    its middle three fifths) until there are `count`: poses that touch body
    to body, or by a foot or an elbow."""
    poses = list(poses)
    while len(poses) < count:
        k = max(range(len(poses)), key=lambda i: np.ptp(np.nonzero(poses[i].any(0))[0]))
        cols = np.nonzero(poses[k].any(0))[0]
        x0, x1 = cols.min(), cols.max()
        mid = slice(x0 + (x1 - x0) // 5, x1 - (x1 - x0) // 5)
        x = mid.start + int(np.argmin(poses[k].sum(0)[mid]))
        left = poses[k].copy()
        left[:, x:] = False
        poses[k] = poses[k] & ~left
        poses.insert(k, left)
    return poses


def find_poses(mask, rows=LAYOUT):
    """Each pose's mask, row by row, left to right. Some poses touch: a foot
    on the head below, or an elbow on the next pose. So the rows are split
    at the emptiest line near each quarter of the sheet, and in a row with
    too few shapes the widest is split at its thinnest column until the
    count is right. Specks beside a pose (a lock of hair) go with it."""
    h = mask.shape[0]
    counts = mask.sum(1)
    cuts = [0]
    for k in range(1, len(rows)):
        lo, hi = int((k / len(rows) - 1 / 12) * h), int((k / len(rows) + 1 / 12) * h)
        cuts.append(lo + int(np.argmin(counts[lo:hi])))
    cuts.append(h)
    found = []
    for (top, bottom), expected in zip(zip(cuts, cuts[1:]), rows):
        band = np.zeros_like(mask)
        band[top:bottom] = mask[top:bottom]
        lab, info = components(band)
        sizes = sorted((c['size'] for c in info.values()), reverse=True)
        big = [n for n, c in info.items() if c['size'] >= 0.15 * sizes[min(5, len(sizes) - 1)]]
        poses = split_thin([lab == n for n in big], expected)
        if len(poses) != expected:
            raise SystemExit(f'expected {rows} poses per row, found {len(poses)} in the row at {top}-{bottom}')
        for n, c in info.items():
            if n not in big:
                # (Only the pixels round the speck: grow() is slow on a whole sheet.)
                near = np.s_[max(0, c['y0'] - 4):c['y1'] + 5, max(0, c['x0'] - 4):c['x1'] + 5]
                speck = lab[near] == n
                for p in poses:
                    if (grow(np.pad(p[near], 4), 3)[4:-4, 4:-4] & speck).any():
                        p[near] |= speck
                        break
        poses.sort(key=lambda p: np.nonzero(p.any(0))[0].min())
        found.append(poses)
    return found


def pose(alpha, rgb, mask):
    """A pose for assemble(), its lowest pixel (feet, or body lying down) on
    the frame's bottom row."""
    return dict(mask=mask, alpha=np.where(mask, alpha, 0), rgb=rgb, centre=body_centre(mask), base=int(np.nonzero(mask.any(1))[0].max()))


def body_centre(mask):
    """The middle of the columns tall enough to be body, not a gun."""
    counts = mask.sum(0)
    cols = np.nonzero(counts >= 0.35 * counts.max())[0]
    return (cols.min() + cols.max() + 1) / 2


def cut_poses(alpha, rgb, lab, info, box, figures=1, tips=(), base=None, leftward=False, thin=False):
    """The poses in a box, left to right. `base` is the sheet row of their
    feet (the frame's bottom row); by default each pose's own lowest pixel.
    `tips` and `leftward` are for split(); with `thin` the poses are split
    at their thinnest columns instead (split_thin)."""
    mask = group_mask(lab, info, box)
    if thin:
        parts = [(m, np.zeros_like(mask)) for m in split_thin([mask], figures)]
    else:
        parts = split(mask, figures, tips, leftward) if figures > 1 else [(mask, np.zeros_like(mask))]
    out = []
    for m, filled in parts:
        a = np.where(m, alpha, 0)
        a[filled] = 1
        col = inpaint(rgb, m, filled) if filled.any() else rgb
        bottom = base if base is not None else int(np.nonzero(m.any(1))[0].max())
        out.append(dict(mask=m, alpha=a, rgb=col, centre=body_centre(m & ~filled), base=bottom))
    return out


def snap(rgb, colours):
    """Nearest palette colour, by the game's own distance (palette.js colorDist)."""
    flat = rgb.reshape(-1, 1, 3)
    p = colours[None]
    rm = (flat[..., 0] + p[..., 0]) / 2
    d = flat - p
    dist = (2 + rm / 256) * d[..., 0] ** 2 + 4 * d[..., 1] ** 2 + (2 + (255 - rm) / 256) * d[..., 2] ** 2
    return colours[np.argmin(dist, 1)].reshape(rgb.shape)


def resample(arr, box, size, pad=64, filter=Image.LANCZOS):
    """Scales a box of `arr` to `size`; the box may run off the sheet's edges."""
    h, w = arr.shape[:2]
    pad = max(pad, int(np.ceil(max(-box[0], -box[1], box[2] - w, box[3] - h))) + 1)
    padded = np.pad(arr.astype(np.float32), [(pad, pad), (pad, pad)] + [(0, 0)] * (arr.ndim - 2))
    box = tuple(v + pad for v in box)
    return np.asarray(Image.fromarray(padded).resize(size, filter, box=box))


LUMA = np.array([0.3, 0.59, 0.11])

# The Dark Forces sprites' look (see dark_forces() below), as measured on the
# stormtrooper: a wide tonal range (brightness spread 75 of 255, its darkest
# and brightest twentieths at 17 and 232), hard steps between flat areas,
# dark contours, few colour ramps, side lighting and a stocky build.
DARK_FORCES = dict(widen=1.15, median=5, contrast=0.9, gamma=1.0, sharpen=1.0, side=(0.6, 1.2), outline=0.55, threshold=0.45)


def blur3(a):
    """A 3x3 binomial blur."""
    p = np.pad(a, 1, mode='edge')
    h = (p[:, :-2] + 2 * p[:, 1:-1] + p[:, 2:]) / 4
    return (h[:-2] + 2 * h[1:-1] + h[2:]) / 4


def dark_forces(rgb, opaque, style, tones):
    """Pushes a scaled-down frame toward the Dark Forces sprites' look:
    sharpened, its brightness stretched over the sheet's `tones` (3rd and
    97th percentiles) with an S-curve (`contrast`) and a `gamma` that deepens
    the shadows, lit from one side (`side`: brightness at the body's left and
    right edges), and its contour darkened (`outline`). Optional: `range`,
    the darkest and brightest output (default 8 to 248); `lift`, how far
    pixels much darker than the opaque pixels round them (line work) are
    eased toward them, and with `liftEdges` the contour's too."""
    lo, hi = tones
    lum = rgb @ LUMA
    sharp = lum + style['sharpen'] * (lum - blur3(lum))
    t = np.clip((sharp - lo) / (hi - lo), 0, 1)
    k = style['contrast']
    t = (1 - k) * t + k * t * t * (3 - 2 * t)
    dark, light = style.get('range', (8, 248))
    target = 255 * ((dark + (light - dark) * t) / 255) ** style['gamma']
    rgb = rgb * (target / np.maximum(lum, 1))[..., None]
    cols = np.nonzero(opaque.any(0))[0]
    if len(cols):
        left, right = style['side']
        x = np.clip((np.arange(rgb.shape[1]) - cols.min()) / max(1, cols.max() - cols.min()), 0, 1)
        rgb = rgb * (left + (right - left) * x)[None, :, None]
    pad = np.pad(opaque, 1)
    edge = opaque & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
    if style.get('lift'):
        # Ease pixels much darker than the opaque pixels round them (the
        # source's line work) toward them, so seams read as shading.
        lum = rgb @ LUMA
        w = opaque.astype(float)
        mean = blur3(lum * w) / np.maximum(blur3(w), 1e-3)
        gap = np.clip(mean - lum - style.get('liftAbove', 12), 0, None)
        lifted = lum + style['lift'] * gap
        some = opaque if style.get('liftEdges') else opaque & ~edge
        rgb[some] *= (lifted / np.maximum(lum, 1))[some][:, None]
    rgb[edge] *= style['outline']
    return np.clip(rgb, 0, 255)


def assemble(frames, scale, glow=None, draw=None, style=None, ramps=None, tone_frames=None):
    """Scales the poses down into one strip of equal frames: each keeps its
    body centred and its base on the bottom row. Colours snap to the
    palette's lit colours (only those of `ramps`, a list of ramp names, when
    given), except where `glow` (a sheet-sized mask of glowing pixels, like
    eyes or a muzzle flash) covers most of a pixel: those snap to the
    fullbright colours. `style` (like DARK_FORCES) restyles the frames:
    `widen` stretches them across, `median` smooths the source's fine
    texture first, `box` scales by area averaging instead of Lanczos,
    `threshold` is how covered a pixel must be to be opaque, and the rest
    goes to dark_forces(), with the tonal range measured on `tone_frames`
    (by default the frames themselves). `draw(i, frame, box)` may paint on
    frame i (an RGBA array; `box` is its area on the sheet)."""
    lit, glows, ramp_colours = palette()
    if ramps:
        lit = np.concatenate([ramp_colours[r] for r in ramps])
    sx = scale * (style['widen'] if style else 1)
    threshold = style['threshold'] if style else 0.5
    reach, height = 0, 0
    for f in frames:
        ys, xs = np.nonzero(f['mask'])
        reach = max(reach, f['centre'] - xs.min(), xs.max() + 1 - f['centre'])
        height = max(height, f['base'] + 1 - ys.min())
    fw = int(np.ceil(2 * reach * sx)) + 2 & ~1
    fh = int(np.ceil(height * scale)) + 1
    if style:
        tones = np.percentile(np.concatenate([f['rgb'][f['mask']] for f in tone_frames or frames]) @ LUMA, [3, 97])
    sheet = np.zeros((fh, fw * len(frames), 4), np.uint8)
    for i, f in enumerate(frames):
        box = (f['centre'] - fw / 2 / sx, f['base'] + 1 - fh / scale, f['centre'] + fw / 2 / sx, f['base'] + 1)
        src = f['rgb']
        if style and style.get('median'):
            src = np.asarray(Image.fromarray(np.clip(src, 0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(style['median']))).astype(float)
        a = resample(f['alpha'], box, (fw, fh))
        rf = Image.BOX if style and style.get('box') else Image.LANCZOS
        rgb = np.stack([resample(src[..., c] * f['alpha'], box, (fw, fh), filter=rf) for c in range(3)], -1)
        # The colour, like the alpha, may have been scaled by another filter.
        a_rgb = resample(f['alpha'], box, (fw, fh), filter=rf) if rf != Image.LANCZOS else a
        rgb = np.clip(rgb / np.maximum(a_rgb, 1e-3)[..., None], 0, 255)
        opaque = a >= threshold
        if style:
            rgb = dark_forces(rgb, opaque, style, tones)
        frame = np.zeros((fh, fw, 4), np.uint8)
        frame[..., :3] = snap(rgb, lit)
        if glow is not None:
            g = resample(glow * f['mask'], box, (fw, fh)) >= 0.35
            if g.any():
                frame[g, :3] = snap(rgb[g][None], glows)[0]
        frame[..., 3] = np.where(opaque, 255, 0)
        if draw:
            draw(i, frame, box)
        sheet[:, i * fw:(i + 1) * fw] = frame
    return sheet


def save(sheet, out, frames):
    """Writes the sheet, and with `--preview <png>` on the command line a 4x copy on grey."""
    Image.fromarray(sheet, 'RGBA').save(out, optimize=True)
    fh, w = sheet.shape[:2]
    print(f'{Path(out).relative_to(ROOT).as_posix()}: {frames} frames of {w // frames}x{fh}')
    if '--preview' in sys.argv:
        grey = np.array([96, 100, 104], np.uint8)
        view = np.where(sheet[..., 3:] > 0, sheet[..., :3], grey)
        Image.fromarray(view).resize((w * 4, fh * 4), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])
