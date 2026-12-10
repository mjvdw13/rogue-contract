import { ModelBuilder } from './lib/build.js';

// The dewback in 3D, shaped after Mark's sheet (assets/custom/dewback/
// sheet.jpg) and wearing it: assets/custom/dewback/skins.py cuts the side,
// front and back views into skins, and each face here takes the one that
// looks most its way, projected straight on (the side view along y, the
// front and back along x). So the hide, the fur along its back, the
// harness and the saddle's pouches are the sheet's own painting.
//
// It stands 2.1 to the top of the saddle's horn and 4.5 long, as the
// sprite does: a heavy body slung low between four splayed legs, a broad
// flat head, a long tapering tail; on its back the saddle with its horn,
// a pouch hanging each side ahead of and behind the girth, and a bedroll
// across behind. The head points +x, the origin on the ground under its
// middle.
const m = new ModelBuilder('dewback');

// The sheet's pixels per unit (the side view's 242 px to the horn is 2.1).
const PX = 115.2;

/**
 * Each skin: its box on the sheet (as skins.py cuts it) and where a point
 * of the model lands on the sheet. The side view faces -x on the sheet
 * (its head on the left), its middle at x 313.5, its feet on row 826.
 */
const VIEWS = {
  side: { tex: 'dewback-side', box: [41, 568, 585, 840], at: ([x, , z]) => [313.5 - PX * x, 826 - PX * z] },
  front: { tex: 'dewback-front', box: [22, 8, 278, 264], at: ([, y, z]) => [150 - PX * y, 260 - PX * z] },
  back: { tex: 'dewback-back', box: [23, 294, 279, 550], at: ([, y, z]) => [151 + PX * y, 546 - PX * z] },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mean = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0]);

/**
 * A face wound away from `inside`, skinned with the view it looks most
 * toward: the front or back if it faces mostly along x, else the side
 * (the top of the back takes the side view's top edge: the fur, the
 * saddle's leather). `sideOnly` gives it the side view whichever way it
 * faces: the legs, which are thin, so their front and back are drawn in
 * the painted leg's own colours (the front and back views have only a
 * sliver of leg where they'd land).
 */
function skin(pts, inside, sideOnly = false) {
  let n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  const c = sub(mean(pts), inside);
  if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) n = n.map((k) => -k);
  const along = Math.abs(n[0]) > 1.5 * Math.max(Math.abs(n[1]), Math.abs(n[2]));
  const view = along && !sideOnly ? (n[0] > 0 ? VIEWS.front : VIEWS.back) : VIEWS.side;
  const [x0, y0, x1, y1] = view.box;
  const uv = pts.map((p) => {
    const [px, py] = view.at(p);
    return [(px - x0) / (x1 - x0), (py - y0) / (y1 - y0)];
  });
  m.face(pts, { tex: view.tex, uv }, inside);
}

/**
 * Skins the sides between rings of points (each the same number round),
 * as triangles, since neighbouring rings differ in shape. `axis(i)` is a
 * point inside the solid between ring i and i + 1. `caps` closes the
 * first and last rings.
 */
function rings(list, axis, caps = true, sideOnly = false) {
  for (let i = 0; i + 1 < list.length; i++) {
    const [a, b] = [list[i], list[i + 1]];
    const inside = axis(i);
    for (let k = 0; k < a.length; k++) {
      const j = (k + 1) % a.length;
      skin([a[k], a[j], b[j]], inside, sideOnly);
      skin([a[k], b[j], b[k]], inside, sideOnly);
    }
  }
  if (caps) {
    skin(list[0], axis(0), sideOnly);
    skin(list[list.length - 1], axis(list.length - 2), sideOnly);
  }
}

// ---------------------------------------------------------------- the body
// From the snout to the tail's tip, read off the side view: [x, the top,
// the bottom, the half-width]. The widths are from the front view.
const BODY = [
  [2.24, 0.82, 0.42, 0.2],
  [2.05, 1.0, 0.36, 0.33],
  [1.8, 1.15, 0.35, 0.4],
  [1.48, 1.33, 0.42, 0.44],
  [1.04, 1.6, 0.36, 0.56],
  [0.61, 1.7, 0.3, 0.63],
  [0.17, 1.66, 0.36, 0.65],
  [-0.26, 1.57, 0.42, 0.62],
  [-0.7, 1.39, 0.48, 0.54],
  [-1.13, 1.1, 0.56, 0.36],
  [-1.57, 0.88, 0.53, 0.24],
  [-2.0, 0.66, 0.5, 0.13],
  [-2.27, 0.54, 0.5, 0.03],
];

/** A cross-section: a rounded octagon, widest half-way up, flatter on top. */
function section([x, top, bot, w]) {
  const h = top - bot;
  const half = [[0, top], [0.72 * w, top - 0.14 * h], [w, bot + 0.5 * h], [0.68 * w, bot + 0.06 * h], [0, bot]];
  const round = [...half, ...half.slice(1, -1).reverse().map(([y, z]) => [-y, z])];
  return round.map(([y, z]) => [x, y, z]);
}

rings(BODY.map(section), (i) => [(BODY[i][0] + BODY[i + 1][0]) / 2, 0, (BODY[i][1] + BODY[i][2] + BODY[i + 1][1] + BODY[i + 1][2]) / 4]);

// ---------------------------------------------------------------- the legs
/**
 * A ring of `sides` points of radius `r` round `p`, square to `dir`. Its
 * first point is always toward +x (as near as square to `dir` allows), so
 * the rings along a limb line up and its sides don't twist.
 */
function ring(p, dir, r, sides) {
  const len = Math.hypot(...dir);
  const d = dir.map((k) => k / len);
  let u = [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]];
  const ul = Math.hypot(...u);
  u = u.map((k) => k / ul);
  const v = cross(d, u);
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [0, 1, 2].map((k) => p[k] + r * (Math.cos(a) * u[k] + Math.sin(a) * v[k]));
  });
}

/** A tapered limb through `joints` ([point, radius] each), open at both ends (its foot's pad hides the lower). */
function limb(joints, sides = 6) {
  const list = joints.map(([p], i) => {
    const next = joints[Math.min(i + 1, joints.length - 1)][0];
    const prev = joints[Math.max(i - 1, 0)][0];
    return ring(p, sub(next, prev), joints[i][1], sides);
  });
  rings(list, (i) => mean([joints[i][0], joints[i + 1][0]]), false, true);
}

/** A six-faced block from its four bottom and four top corners, in order round. */
function block(lo, hi, sideOnly = false) {
  const inside = mean([...lo, ...hi]);
  skin(hi, inside, sideOnly);
  skin(lo, inside, sideOnly);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    skin([lo[i], lo[j], hi[j], hi[i]], inside, sideOnly);
  }
}

/**
 * A foot under the ankle at (x, y): a low six-sided pad and three slim
 * toes splaying forward from it, `reach` long (the middle one; the
 * outer two 0.8 of it, 30 degrees out), each a ridge sloping down to a
 * claw on the ground. The pad's top wears the painted toes laid flat (the
 * side view's rows under the ankle, read across the foot as well as along
 * it), so it isn't one colour stretched across; the toes, too slim to show
 * it, wear the side view.
 */
function foot(x, y, reach) {
  const c = [x + 0.06, y, 0];
  const lo = ring(c, [0, 0, 1], 0.13, 6);
  const hi = ring([c[0], y, 0.12], [0, 0, 1], 0.08, 6);
  const inside = [c[0], y, 0.05];
  for (let k = 0; k < 6; k++) {
    const j = (k + 1) % 6;
    skin([lo[k], lo[j], hi[j], hi[k]], inside, true);
  }
  // The top: the side view's foot (rows 800 to 826), its middle under the
  // pad's middle, across y as along x.
  const [x0, y0, x1, y1] = VIEWS.side.box;
  const uv = hi.map(([px, py]) => [(313.5 - PX * px - x0) / (x1 - x0), (814 + PX * (py - y) - y0) / (y1 - y0)]);
  m.face(hi, { tex: VIEWS.side.tex, uv }, inside);
  for (const [turn, len] of [[-0.52, 0.8], [0, 1], [0.52, 0.8]]) {
    const d = [Math.cos(turn), Math.sin(turn)];
    const at = (along, side, z) => [c[0] + d[0] * along - d[1] * side, y + d[1] * along + d[0] * side, z];
    const root = 0.04;
    const tip = at(root + reach * len, 0, 0.015);
    const ridge = at(root, 0, 0.1);
    const under = at(root + reach * len * 0.3, 0, 0.005);
    skin([at(root, -0.055, 0), ridge, tip], under, true);
    skin([ridge, at(root, 0.055, 0), tip], under, true);
  }
}

// The legs sprawl, elbows and knees out, as a lizard's, but stand upright
// seen from the side, each over its painted leg on the side view (so it
// wears it): the front pair at x 0.8 (the sheet's x 222), the hind pair at
// -0.58 (x 380), their feet's toes forward to the painted toes.
for (const s of [-1, 1]) {
  limb([[[0.8, s * 0.34, 0.95], 0.22], [[0.8, s * 0.62, 0.52], 0.17], [[0.8, s * 0.62, 0.1], 0.14]]);
  foot(0.8, s * 0.62, 0.44);
  limb([[[-0.56, s * 0.34, 0.95], 0.3], [[-0.56, s * 0.66, 0.5], 0.2], [[-0.58, s * 0.64, 0.1], 0.13]]);
  foot(-0.58, s * 0.64, 0.3);
}

// ---------------------------------------------------------------- the saddle
// The seat over the shoulders and back, its top at 1.8, sunk into the hide.
block(
  [[-0.22, -0.46, 1.5], [0.64, -0.46, 1.56], [0.64, 0.46, 1.56], [-0.22, 0.46, 1.5]],
  [[-0.22, -0.4, 1.78], [0.64, -0.4, 1.8], [0.64, 0.4, 1.8], [-0.22, 0.4, 1.78]],
);
// Its horn at the front, up to 2.1.
block(
  [[0.58, -0.08, 1.75], [0.78, -0.08, 1.75], [0.78, 0.08, 1.75], [0.58, 0.08, 1.75]],
  [[0.6, -0.06, 2.08], [0.72, -0.06, 2.08], [0.72, 0.06, 2.08], [0.6, 0.06, 2.08]],
);
// A pouch each side ahead of the girth and one behind it, on the saddle's flaps.
for (const s of [-1, 1]) {
  for (const [xa, xb] of [[0.4, 0.78], [-0.34, 0.02]]) {
    const yi = s * 0.56;
    const yo = s * 0.74;
    block(
      [[xa, yi, 1.24], [xb, yi, 1.24], [xb, yo, 1.24], [xa, yo, 1.24]],
      [[xa, yi, 1.64], [xb, yi, 1.64], [xb, yo, 1.62], [xa, yo, 1.62]],
    );
  }
}
// The bedroll across behind the seat, its ends out over the flanks.
{
  const r = 0.14;
  const c = [-0.4, 0, 1.74];
  const end = (y) => ring([c[0], y, c[2]], [0, 1, 0], r, 8);
  rings([end(-0.44), end(0.44)], () => c);
}

// ---------------------------------------------------------------- the shadow
// A soft shadow on the ground under it, like the landspeeder's: the
// speeder-shadow oval, a grime face just above the ground, from the haunch
// to the jaw and out past the feet.
m.face([[2.0, -1.0, 0.01], [2.0, 1.0, 0.01], [-1.9, 1.0, 0.01], [-1.9, -1.0, 0.01]], { tex: 'speeder-shadow', uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }, [0, 0, -1]);

// ---------------------------------------------------------------- the idle
// A little life, drawn only. The slower the bigger the motion, and no two
// periods in step, so it never quite repeats.
/** 0 below a, 1 above b, smooth between. */
const ramp = (v, a, b) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// It breathes: the body (not its legs) swells 2.5% across and 2% up from
// its middle every 3.6 s, the saddle riding up and down on it, less toward
// the head and the tail.
m.idle({ pivot: [0.2, 0, 0.9], swell: [0, 0.025, 0.02], period: 3.6 }, ([x, , z]) => ramp(z, 0.6, 0.9) * ramp(x, -1.5, -0.8) * (1 - ramp(x, 1.2, 1.7)));
// The head looks about, 7 degrees either way over 9 s, and nods 3 degrees
// out of step with it, from the neck (the head's weight ramps in from the
// shoulders, x 1.0, to 1.6, so the neck bends; not the front feet's toes,
// which reach that far forward on the ground).
m.idle({ pivot: [1.2, 0, 1.0], degrees: 7, period: 9 }, ([x, , z]) => ramp(x, 1.0, 1.6) * ramp(z, 0.2, 0.35));
m.idle({ pivot: [1.2, 0, 1.0], axis: [0, 1, 0], degrees: 3, period: 5.3, phase: 0.3 }, ([x, , z]) => ramp(x, 1.0, 1.6) * ramp(z, 0.2, 0.35));
// The tail swishes 8 degrees either way over 6.5 s, bending: its weight
// grows from the haunches (x -0.8) to the tip (not the shadow's).
m.idle({ pivot: [-0.8, 0, 0.8], degrees: 8, period: 6.5, phase: 0.6 }, ([x, , z]) => (x < -0.8 ? ((-0.8 - x) / 1.47) ** 1.3 * ramp(z, 0.1, 0.3) : 0));

// It collides as its outline, nose to tail along x.
m.outlineLines([[2.24, 0], [1.4, -0.5], [0.9, -0.82], [-0.85, -0.82], [-1.5, -0.3], [-2.27, 0], [-1.5, 0.3], [-0.85, 0.82], [0.9, 0.82], [1.4, 0.5]]);

export default m.build();
