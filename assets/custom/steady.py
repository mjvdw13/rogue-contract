"""Steadies the sandtroopers' frames and fills in the missing ones, at the
game's own pixels (sandtrooper/rifle.py and sandtrooper-commander/cut.py run
it last, once their rifles are on).

The sheet draws the rifle at another angle in nearly every pose, so it
flickered as they walked and jumped as they stopped. So each view keeps one
upper body and its rifle, over the legs of every pose, moved by whole pixels
(nothing is scaled or blurred). From the other views, where the sheet only
walks and stands, they also breathe, flinch, aim (the rifle brought level)
and fire.

    frames = steady([42 frames])   # 0-41 as in sandtrooper/cut.py

gives 59: those, then 42-45 pain from the other views (front three-quarter,
side, back three-quarter, back), 46-50 standing, breathed out, from all
five, 51-54 aiming and 55-58 firing from the other views.
"""
import numpy as np

from sheetcut import components

# Each view: the frame its body comes from, the row it's cut at (the belt),
# the walk's and the stand's legs, the stride it fires from, which columns
# are rifle (below the belt they go with the body), and whether it can be
# brought level (seen from behind it can't). The front three-quarter stand
# crosses its legs with the rifle, so it takes the side view's.
VIEWS = {
    'front': dict(body=0, hem=40, walk=range(0, 6), stand=37, rifle=(61, 100)),
    'frontSide': dict(body=13, hem=41, walk=range(13, 19), stand=39, rifle=(0, 38), brace=17, level=True),
    'side': dict(body=19, hem=41, walk=range(19, 25), stand=39, rifle=(0, 38), brace=20, level=True),
    'backSide': dict(body=25, hem=41, walk=range(25, 31), stand=40, rifle=(0, 38), brace=26, level=True),
    'back': dict(body=41, hem=41, walk=range(31, 37), stand=41, rifle=(0, 39), brace=31),
}
RIFLE_LOW = 56  # no rifle hangs below this row: the rest is a leg


def moved(frame, dx, dy):
    """A frame moved by whole pixels."""
    h, w = frame.shape[:2]
    out = np.zeros_like(frame)
    out[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = frame[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    return out


def top(frame):
    """The row the helmet starts at (specks aside)."""
    return int(np.nonzero((frame[..., 3] > 0).sum(1) >= 4)[0][0])


def tidy(frame):
    """Without its loose specks."""
    lab, info = components(frame[..., 3] > 0)
    frame = frame.copy()
    frame[np.isin(lab, [n for n, c in info.items() if c['size'] < 10])] = 0
    return frame


def steady(frames, flash):
    """`flash(frame, x, y)` paints the muzzle flash on a frame."""
    frames = [tidy(f) for f in frames]
    h, w = frames[0].shape[:2]
    cols, rows = np.arange(w)[None], np.arange(h)[:, None]

    def waist(frame, row, v):
        """The middle of the body, in the rows round a row."""
        a, b = v['rifle']
        on = (frame[row - 1:row + 2, :, 3] > 0) & ((cols < a) | (cols >= b))
        x = np.nonzero(on.any(0))[0]
        return (x.min() + x.max()) / 2

    def drawn(v, legs, drop=None, lean=0.0, level=False):
        """The view's body over a frame's legs. `drop`: rows the body sinks
        by, besides the legs' own bob. `lean`: columns a row it leans
        forward by. `level`: with the rifle raised level."""
        body, low = frames[v['body']], frames[legs]
        a, b = v['rifle']
        rifle = (cols >= a) & (cols < b) & (rows < RIFLE_LOW)
        up = np.where(((rows < v['hem']) | rifle)[..., None], body, 0).astype(np.uint8)
        if level:
            arm = np.where(rifle[..., None], up, 0).astype(np.uint8)
            up[np.broadcast_to(rifle, (h, w))] = 0
            seen = [x for x in range(a, b - 4) if arm[:, x, 3].any()]
            slope = np.polyfit(seen, [np.nonzero(arm[:, x, 3])[0].mean() for x in seen], 1)[0]
            for x in range(a, b):
                rise = round((x - b) * slope)
                col = np.roll(arm[:, x], -rise, 0)
                up[:, x] = np.where(col[:, 3:] > 0, col, up[:, x])
        bob = top(low) - top(body)
        out = np.where(((rows >= v['hem'] + bob) & ~(rifle & (rows < RIFLE_LOW)))[..., None], low, 0).astype(np.uint8)
        sink = bob + (drop or 0)
        across = round(waist(low, v['hem'] + bob, v) - waist(body, v['hem'], v))
        for y in range(h):
            to = y + sink
            if not 0 <= to < h or not up[y, :, 3].any():
                continue
            line = moved(up[y:y + 1], across - round(max(0, v['hem'] - y) * lean), 0)[0]
            out[to] = np.where(line[:, 3:] > 0, line, out[to])
        return tidy(out)

    def firing(v):
        out = drawn(v, v['brace'], 1, level=v.get('level', False))
        if v.get('level'):
            on = out[:RIFLE_LOW, :, 3] > 0
            x = int(np.nonzero(on.any(0))[0][0])
            y = int(round(np.nonzero(on[:, x:x + 3].any(1))[0].mean()))
            flash(out, max(4, x - 1), y)
        return out

    names = list(VIEWS)
    walk = {n: [drawn(v, k) for k in v['walk']] for n, v in VIEWS.items()}
    side = [VIEWS[n] for n in names[1:]]
    return ([*walk['front'], *frames[6:13]] + [f for n in names[1:] for f in walk[n]]
            + [drawn(v, v['stand']) for v in VIEWS.values()]
            + [drawn(v, v['walk'][0], 3, lean=0.0 if v is VIEWS['back'] else 0.17) for v in side]
            + [drawn(v, v['stand'], 1) for v in VIEWS.values()]
            + [drawn(v, v['brace'], 1, level=v.get('level', False)) for v in side]
            + [firing(v) for v in side])
