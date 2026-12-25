import { ModelBuilder } from './lib/build.js';

// The dewback, sculpted: a second go at the 3D dewback (dewback.js is the
// first), measured off Mark's sheet (assets/custom/dewback/sheet.jpg): the
// outline and the legs off its side view, the widths off its front and
// back. It wears one skin, assets/custom/dewback/skin-sculpted.png, which
// assets/custom/dewback/bake.py paints from the sheet: each patch of the
// surface below has its own rectangle of the skin, and every texel takes
// the view that sees it best (the face from the front view, the top of the
// tail from the back view, the flanks from the side), so nothing is
// stretched over the parts that one view sees edge on.
//
// 2.1 to the top of the saddle's horn and 4.5 long, the head toward +x, the
// origin on the ground under its middle. y is worked out for one side
// (y > 0) and mirrored.

/**
 * The skin's size in texels; the rectangles below are in them. About 40 to a
 * unit, 48 on the head: a little finer than the sprites beside it (38) and the
 * walls (32). At twice that it looked too detailed for the game.
 */
export const SKIN = [256, 128];
const TEX = 'dewback-sculpted';

// ---------------------------------------------------------------- the body
// Half cross-sections from the spine (y 0, on top) round to the belly (y
// 0), nine points each. The head's are drawn by hand: along it, point 2 is
// the brow ridge, 3 the eye's hollow, 5 the cheek over the lips, 6 and 7
// the jaw.
const HEAD = [
  [2.232, [[0, 0.88], [0.06, 0.87], [0.088, 0.8], [0.108, 0.71], [0.122, 0.62], [0.126, 0.54], [0.11, 0.47], [0.07, 0.43], [0, 0.42]]],
  [2.185, [[0, 1.0], [0.085, 0.98], [0.13, 0.88], [0.162, 0.76], [0.19, 0.64], [0.205, 0.54], [0.182, 0.45], [0.112, 0.39], [0, 0.375]]],
  [2.09, [[0, 1.1], [0.1, 1.08], [0.145, 0.935], [0.172, 0.79], [0.245, 0.66], [0.265, 0.56], [0.235, 0.445], [0.14, 0.37], [0, 0.357]]],
  [1.97, [[0, 1.215], [0.115, 1.185], [0.175, 0.985], [0.185, 0.84], [0.295, 0.71], [0.315, 0.6], [0.28, 0.475], [0.165, 0.39], [0, 0.378]]],
  [1.84, [[0, 1.325], [0.135, 1.29], [0.235, 1.085], [0.212, 0.935], [0.335, 0.79], [0.35, 0.67], [0.31, 0.52], [0.185, 0.425], [0, 0.412]]],
  [1.69, [[0, 1.45], [0.155, 1.41], [0.318, 1.17], [0.285, 1.01], [0.36, 0.86], [0.375, 0.73], [0.335, 0.57], [0.205, 0.47], [0, 0.455]]],
  [1.52, [[0, 1.585], [0.18, 1.545], [0.325, 1.31], [0.345, 1.1], [0.392, 0.93], [0.4, 0.78], [0.36, 0.6], [0.225, 0.5], [0, 0.482]]],
  [1.36, [[0, 1.62], [0.2, 1.575], [0.345, 1.37], [0.4, 1.15], [0.425, 0.95], [0.425, 0.78], [0.375, 0.61], [0.235, 0.51], [0, 0.488]]],
];
// The rest are rounded: [x, top, bottom, half-width]. The first is the
// fur's edge, standing proud of the head.
const TRUNK = [
  [1.25, 1.7, 0.49, 0.475],
  [1.04, 1.745, 0.485, 0.51],
  [0.82, 1.765, 0.45, 0.545],
  [0.55, 1.735, 0.408, 0.59],
  [0.25, 1.7, 0.39, 0.62],
  [-0.05, 1.69, 0.41, 0.625],
  [-0.35, 1.655, 0.49, 0.6],
  [-0.62, 1.59, 0.565, 0.54],
  [-0.86, 1.48, 0.615, 0.465],
  [-1.1, 1.335, 0.605, 0.385],
  [-1.35, 1.17, 0.565, 0.315],
  [-1.62, 0.965, 0.49, 0.25],
  [-1.88, 0.745, 0.41, 0.18],
  [-2.1, 0.595, 0.372, 0.105],
  [-2.235, 0.52, 0.42, 0.045],
];
const ROUND = 2.25; // the rounding's power (2: an ellipse; more: squarer)

/** A rounded half-section at x, nine points from the spine to the belly, `out` proud of the body. */
function round([x, top, bot, w], out = 0) {
  const mid = bot + 0.43 * (top - bot);
  return Array.from({ length: 9 }, (_, j) => {
    const a = (j / 8) * Math.PI;
    const s = Math.sin(a) ** (2 / ROUND);
    const c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / ROUND);
    return [x, j % 8 ? (w + out) * s : 0, mid + (c > 0 ? top + out - mid : mid + out - bot) * c];
  });
}

/** The trunk's row at any x, between the ones above. */
function trunkAt(x) {
  const k = Math.max(0, Math.min(TRUNK.length - 2, TRUNK.findIndex((r, i) => i + 1 < TRUNK.length && x <= r[0] && x >= TRUNK[i + 1][0])));
  const [a, b] = [TRUNK[k], TRUNK[k + 1]];
  const f = (x - a[0]) / (b[0] - a[0]);
  return a.map((v, i) => v + (b[i] - v) * f);
}

const body = [...HEAD.map(([x, pts]) => pts.map(([y, z]) => [x, y, z])), ...TRUNK.map((r) => round(r))];

// ---------------------------------------------------------------- the legs
// Rings down each leg: [z, the middle's x and y, the half-widths along x
// and y]. The top ones are the shoulder and the haunch, bulging out of the
// flank; the last is the sole.
const FRONT = [
  [1.42, 0.7, 0.36, 0.06, 0.05],
  [1.27, 0.72, 0.4, 0.17, 0.15],
  [1.06, 0.735, 0.43, 0.215, 0.195],
  [0.8, 0.765, 0.45, 0.225, 0.2],
  [0.56, 0.79, 0.465, 0.205, 0.175],
  [0.35, 0.85, 0.475, 0.172, 0.135],
  [0.19, 0.93, 0.48, 0.145, 0.122],
  [0.09, 0.965, 0.48, 0.19, 0.155],
  [0, 0.965, 0.48, 0.205, 0.17],
];
const HIND = [
  [1.5, -0.44, 0.34, 0.1, 0.05],
  [1.34, -0.43, 0.38, 0.25, 0.16],
  [1.08, -0.43, 0.42, 0.335, 0.215],
  [0.8, -0.45, 0.435, 0.305, 0.21],
  [0.61, -0.515, 0.44, 0.22, 0.175],
  [0.46, -0.585, 0.445, 0.152, 0.142],
  [0.22, -0.6, 0.45, 0.122, 0.122],
  [0.09, -0.565, 0.455, 0.175, 0.15],
  [0, -0.565, 0.455, 0.19, 0.165],
];
const SIDES = 8;

/** A leg's rings as points, round from the inside (where the skin's seam is hidden) by the front. */
const leg = (rings) =>
  rings.map(([z, x, y, rx, ry]) =>
    Array.from({ length: SIDES + 1 }, (_, i) => {
      const a = ((i % SIDES) / SIDES) * Math.PI * 2;
      return [x + rx * Math.sin(a), y - ry * Math.cos(a), z];
    }),
  );

// ---------------------------------------------------------------- the saddle
// A leather over the back: at each x, how far down the flank it hangs and
// how high its top stands over the back (a dished seat between the horn
// and the cantle).
const SEAT = [
  [0.8, 1.5, 0.045],
  [0.58, 1.38, 0.075],
  [0.34, 1.335, 0.055],
  [0.06, 1.335, 0.05],
  [-0.16, 1.38, 0.07],
  [-0.34, 1.5, 0.05],
];
const seat = SEAT.map(([x, low, rise]) => {
  const row = trunkAt(x);
  const fine = round(row, 0.04);
  // Five points from the spine down to where it ends.
  return Array.from({ length: 5 }, (_, i) => {
    const z = row[1] + 0.04 - (i / 4) ** 1.7 * (row[1] + 0.04 - low);
    let k = 0;
    while (k < 3 && fine[k + 1][2] > z) k++;
    const f = (fine[k][2] - z) / (fine[k][2] - fine[k + 1][2]);
    const y = fine[k][1] + (fine[k + 1][1] - fine[k][1]) * f;
    return [x, i ? y + 0.012 : 0, z + (rise - 0.04) * Math.max(0, 1 - i / 2)];
  });
});

// ---------------------------------------------------------------- the skin
/**
 * The baked patches, each a grid of points and its rectangle of the skin
 * [x, y, w, h]: rows across it (u), points down it (v), spread by how far
 * apart they are, so its texels are near enough square. bake.py reads
 * these.
 */
function patch(rect, grid, wide = () => 1) {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const spread = (n, step) => {
    const at = [0];
    for (let i = 1; i < n; i++) at.push(at[i - 1] + step(i));
    return at.map((v) => v / at[n - 1]);
  };
  const u = spread(grid.length, (i) => Math.max(...grid[i].map((p, j) => dist(p, grid[i - 1][j]))) * wide(grid[i][0][0]));
  const v = spread(grid[0].length, (j) => grid.reduce((s, row) => s + dist(row[j], row[j - 1]), 0));
  return { rect, grid, u, v };
}
export const PATCHES = {
  // (The head gets a fifth as many texels again: it's what you look at.)
  body: patch([0, 0, 208, 64], body, (x) => (x > 1.3 ? 1.2 : 1)),
  front: patch([0, 64, 64, 52], leg(FRONT)),
  hind: patch([64, 64, 72, 64], leg(HIND)),
  seat: patch([136, 64, 52, 36], seat),
};
/** The other parts' rectangles: pieces of the sheet as they are (bake.py says which). */
export const PIECES = {
  pouch: [188, 64, 20, 20],
  strap: [188, 84, 20, 8],
  rollEnd: [208, 64, 16, 16],
  roll: [208, 80, 40, 16],
  horn: [136, 100, 20, 20],
  hornSide: [156, 100, 12, 20],
  leather: [168, 100, 20, 20],
  toe: [188, 100, 16, 10],
  claw: [204, 100, 8, 8],
  muzzle: [216, 100, 8, 22],
};

const m = new ModelBuilder('dewback-sculpted', { budget: 900 });
const mid = (pts) => [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);

/** The point (u, v) of a rectangle, 0 to 1 each way, half a texel in from its edges. */
const at = ([x, y, w, h], u, v) => [(x + 0.5 + u * (w - 1)) / SKIN[0], (y + 0.5 + v * (h - 1)) / SKIN[1]];

/** Faces a patch's grid, on both sides of the body, turned away from `inside(row)`. `move` poses it. */
function wrap({ rect, grid, u, v }, inside, move = (p) => p) {
  for (const s of [1, -1]) {
    const to = ([x, y, z]) => move([x, s * y, z], s);
    for (let i = 0; i + 1 < grid.length; i++) {
      for (let j = 0; j + 1 < grid[i].length; j++) {
        const pts = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]].map(to);
        const uv = [at(rect, u[i], v[j]), at(rect, u[i + 1], v[j]), at(rect, u[i + 1], v[j + 1]), at(rect, u[i], v[j + 1])];
        m.face(pts, { tex: TEX, uv, smooth: true }, to(inside(i)));
      }
    }
  }
}

// The body, its muzzle and its tail's tip closed.
const core = (i) => {
  const all = [...body[i], ...body[i + 1]];
  return [mid(all)[0], 0, (Math.max(...all.map((p) => p[2])) + Math.min(...all.map((p) => p[2]))) / 2];
};
wrap(PATCHES.body, core);
for (const s of [1, -1]) {
  const { rect, v } = PATCHES.body;
  const end = (i, uv, inside) => m.face(body[i].map(([x, y, z]) => [x, s * y, z]), { tex: TEX, uv, smooth: true }, core(inside));
  // (The muzzle's flat front has its own piece, straight off the front view.)
  end(0, body[0].map(([, y, z]) => at(PIECES.muzzle, 1 - y / 0.126, (0.88 - z) / 0.46)), 0);
  end(body.length - 1, v.map((k) => at(rect, 1, k)), body.length - 2);
}

// ---------------------------------------------------------------- legs, feet
// It stands in mid-stride, as painted: on its left (y < 0) the forefoot
// forward and the hind one back, on its right the other way about. The leg
// leans from the shoulder down, the foot whole.
const lean = (dx) => ([x, y, z]) => [x + dx * Math.min(1, Math.max(0, (1.05 - z) / 0.9)), y, z];
const STRIDE = { front: (s) => (s > 0 ? -0.24 : 0.04), hind: (s) => (s > 0 ? 0.24 : -0.04) };

/**
 * A toe from the pad at (x, y), pointing `turn` radians outward, `len` long:
 * a rounded ridge over a knuckle, then a claw curving to the ground.
 */
function toe([x, y], turn, len, s, move) {
  const d = [Math.cos(turn), Math.sin(turn)];
  const p = (along, side, z) => move([x + d[0] * along - d[1] * side, s * (y + d[1] * along + d[0] * side), z], s);
  // [along, half-width, height]: the root, the knuckle, the claw's root.
  const rows = [[0, 0.062, 0.125], [len * 0.55, 0.058, 0.1], [len, 0.036, 0.058]].map(([a, w, h]) => [p(a, -w, 0), p(a, -w * 0.62, h), p(a, w * 0.62, h), p(a, w, 0)]);
  const inside = p(len * 0.4, 0, 0.01);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 3; j++) {
      const uv = [at(PIECES.toe, i / 2, j / 3), at(PIECES.toe, (i + 1) / 2, j / 3), at(PIECES.toe, (i + 1) / 2, (j + 1) / 3), at(PIECES.toe, i / 2, (j + 1) / 3)];
      m.face([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]], { tex: TEX, uv, smooth: true }, inside);
    }
  }
  const tip = p(len + 0.085, 0, 0.004);
  const claw = p(len + 0.02, 0, 0.01);
  for (let j = 0; j < 3; j++) m.face([rows[2][j], rows[2][j + 1], tip], { tex: TEX, uv: [at(PIECES.claw, 0, j / 3), at(PIECES.claw, 0, (j + 1) / 3), at(PIECES.claw, 1, 0.5)] }, claw);
}

for (const [name, rings, toes] of [
  ['front', FRONT, [[0.06, -0.1, -0.5, 0.13], [0.12, -0.035, -0.14, 0.2], [0.12, 0.045, 0.2, 0.2], [0.05, 0.11, 0.62, 0.14]]],
  ['hind', HIND, [[0.08, -0.08, -0.34, 0.14], [0.1, 0.01, 0.04, 0.19], [0.06, 0.09, 0.46, 0.15]]],
]) {
  const move = (p, s) => lean(STRIDE[name](s))(p);
  wrap(PATCHES[name], (i) => [(rings[i][1] + rings[i + 1][1]) / 2, (rings[i][2] + rings[i + 1][2]) / 2, (rings[i][0] + rings[i + 1][0]) / 2], move);
  const [, x, y] = rings[rings.length - 1];
  for (const s of [1, -1]) for (const [dx, dy, turn, len] of toes) toe([x + dx, y + dy], turn, len, s, move);
}

// ---------------------------------------------------------------- the saddle
wrap(PATCHES.seat, (i) => [seat[i][0][0], 0, 1.2]);
/** A quad wearing a whole piece of the skin: its corners in order from the piece's top left, round clockwise. */
const piece = (pts, rect, inside, opts = {}) => m.face(pts, { tex: TEX, uv: [at(rect, 0, 0), at(rect, 1, 0), at(rect, 1, 1), at(rect, 0, 1)], ...opts }, inside);

for (const s of [1, -1]) {
  // Its edge, turned in to the hide.
  const hem = (a, b) => {
    const inner = ([x, y, z]) => [x, s * Math.max(0, y - 0.05), z - 0.02];
    const outer = ([x, y, z]) => [x, s * y, z];
    m.face([outer(a), outer(b), inner(b), inner(a)], { tex: TEX, uv: [at(PIECES.leather, 0, 0), at(PIECES.leather, 1, 0), at(PIECES.leather, 1, 0.1), at(PIECES.leather, 0, 0.1)], twoSided: true });
  };
  for (let i = 0; i + 1 < seat.length; i++) hem(seat[i][4], seat[i + 1][4]);

  // A pouch each side of the girth, leaning on the flank: a bevelled box, its
  // flap the sheet's.
  for (const [x1, x0] of [[0.77, 0.4], [0.02, -0.35]]) {
    // The box's back, down the flank from its top edge, and its thickness out from it.
    const top = [0.385, 1.625];
    const down = [0.185, -0.335];
    const out = [0.115, 0.064];
    const q = (x, d, o) => [x, s * (top[0] + down[0] * d + out[0] * o), top[1] + down[1] * d + out[1] * o];
    const back = [q(x1, 0, -0.3), q(x0, 0, -0.3), q(x0, 1, -0.3), q(x1, 1, -0.3)];
    const rim = [q(x1, -0.02, 0.62), q(x0, -0.02, 0.62), q(x0, 1, 0.7), q(x1, 1, 0.7)];
    const face = [q(x1 - 0.035, 0.08, 1), q(x0 + 0.035, 0.08, 1), q(x0 + 0.035, 0.92, 1.12), q(x1 - 0.035, 0.92, 1.12)];
    const inside = q((x0 + x1) / 2, 0.5, 0.2);
    const e = 0.09;
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const IN = [[e, e], [1 - e, e], [1 - e, 1 - e], [e, 1 - e]];
    m.face(face, { tex: TEX, uv: IN.map((c) => at(PIECES.pouch, ...c)) }, inside);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      m.face([rim[i], rim[j], face[j], face[i]], { tex: TEX, uv: [UV[i], UV[j], IN[j], IN[i]].map((c) => at(PIECES.pouch, ...c)) }, inside);
      piece([rim[i], rim[j], back[j], back[i]], PIECES.strap, inside);
    }
  }

  // The horn's two furry lobes.
  const lobe = [[0.004, 1.7], [0.205, 1.68], [0.21, 1.9], [0.19, 2.03], [0.14, 2.095], [0.085, 2.09], [0.035, 2.02], [0.004, 1.94]];
  const inside = [0.69, s * 0.1, 1.85];
  const near = lobe.map(([y, z]) => [0.77 - (z - 1.7) * 0.06, s * y, z]);
  const far = lobe.map(([y, z]) => [0.6 + (z - 1.7) * 0.06, s * y, z]);
  const hornUV = lobe.map(([y, z]) => at(PIECES.horn, 0.5 + y / 0.43, (2.1 - z) / 0.42));
  m.face(near, { tex: TEX, uv: hornUV }, inside);
  m.face(far, { tex: TEX, uv: hornUV }, inside);
  for (let i = 1; i < lobe.length; i++) {
    const j = (i + 1) % lobe.length;
    if (i === lobe.length - 1) continue;
    const v = (z) => (2.1 - z) / 0.42;
    m.face([near[i], far[i], far[j], near[j]], { tex: TEX, uv: [at(PIECES.hornSide, 0, v(lobe[i][1])), at(PIECES.hornSide, 1, v(lobe[i][1])), at(PIECES.hornSide, 1, v(lobe[j][1])), at(PIECES.hornSide, 0, v(lobe[j][1]))], smooth: true }, inside);
  }
}

// The bedroll across behind the seat.
{
  const [cx, cz, r, half, n] = [-0.4, 1.765, 0.128, 0.365, 10];
  const ring = (y) => Array.from({ length: n }, (_, i) => [cx + r * Math.sin((i / n) * Math.PI * 2), y, cz + r * Math.cos((i / n) * Math.PI * 2)]);
  const [a, b] = [ring(-half), ring(half)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // (The sheet shows half of it: that, there and back.)
    const v = (k) => Math.abs(((k / n) * 2) % 2 - 1);
    m.face([a[i], b[i], b[j], a[j]], { tex: TEX, uv: [at(PIECES.roll, 0, v(i)), at(PIECES.roll, 1, v(i)), at(PIECES.roll, 1, v(i + 1)), at(PIECES.roll, 0, v(i + 1))], smooth: true }, [cx, 0, cz]);
  }
  for (const e of [a, b]) m.face(e, { tex: TEX, uv: e.map((_, i) => at(PIECES.rollEnd, 0.5 + 0.46 * Math.sin((i / n) * Math.PI * 2), 0.5 - 0.46 * Math.cos((i / n) * Math.PI * 2))) }, [cx, 0, cz]);
}

// The shadow, as the first dewback's.
m.face([[2.0, -1.0, 0.01], [2.0, 1.0, 0.01], [-1.9, 1.0, 0.01], [-1.9, -1.0, 0.01]], { tex: 'speeder-shadow', uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }, [0, 0, -1]);

// ---------------------------------------------------------------- the idle
// The first dewback's, on this one's joints: drawn only, no two periods in step.
/** 0 below a, 1 above b, smooth between. */
const ramp = (v, a, b) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// It breathes: the body swells 2.5% across and 2% up every 3.6 s, the saddle
// riding on it, less toward the head and the tail, the legs' feet still.
m.idle({ pivot: [0.2, 0, 0.9], swell: [0, 0.025, 0.02], period: 3.6 }, ([x, , z]) => ramp(z, 0.6, 0.9) * ramp(x, -1.5, -0.8) * (1 - ramp(x, 1.2, 1.7)));
// The head looks about, 7 degrees either way over 9 s, and nods 3 out of step
// with it, the neck bending from the shoulders (not the toes, under it).
const neck = ([x, , z]) => ramp(x, 1.06, 1.6) * ramp(z, 0.2, 0.36);
m.idle({ pivot: [1.2, 0, 1.0], degrees: 7, period: 9 }, neck);
m.idle({ pivot: [1.2, 0, 1.0], axis: [0, 1, 0], degrees: 3, period: 5.3, phase: 0.3 }, neck);
// The tail swishes 8 degrees either way over 6.5 s, bending more to the tip.
m.idle({ pivot: [-0.8, 0, 0.8], degrees: 8, period: 6.5, phase: 0.6 }, ([x, , z]) => (x < -0.8 ? Math.min(1, (-0.8 - x) / 1.44) ** 1.3 * ramp(z, 0.1, 0.3) : 0));

// It collides as its outline, nose to tail along x.
m.outlineLines([[2.24, 0], [1.4, -0.5], [0.9, -0.82], [-0.85, -0.82], [-1.5, -0.3], [-2.27, 0], [-1.5, 0.3], [-0.85, 0.82], [0.9, 0.82], [1.4, 0.5]]);

export default m.build();
