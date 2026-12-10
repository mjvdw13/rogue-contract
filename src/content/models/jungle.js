import { ModelBuilder } from './lib/build.js';

// Yavin 4's jungle (Mission 0). The Massassi trees' trunks are tiles (an
// octagonal pillar of `bark`, lib/painter.js); these are what grows round
// them. The plants wear textures with holes (tools/art/textures/jungle.js),
// seen from both sides: ferns are fronds arching out from a root, each a
// strip bent in three; bushes a ragged mass crossed four ways; broad-leaved plants big
// leaves on stalks; young trees a slim trunk and a crown of fronds; reeds
// crossed upright quads. The canopy is leaves laid nearly flat high
// overhead, the sky showing through their gaps.

const BARK = { tex: 'bark' };

/** Crossed upright quads, `n` of them turned evenly, `wide` across and `tall`, wearing `tex` once each. */
function crossed(m, n, wide, tall, tex, turn = 0) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI;
    const dx = (Math.cos(a) * wide) / 2;
    const dy = (Math.sin(a) * wide) / 2;
    m.face([[-dx, -dy, 0], [dx, dy, 0], [dx, dy, tall], [-dx, -dy, tall]], { tex, twoSided: true, uv: [[0, 1], [1, 1], [1, 0], [0, 0]] });
  }
}

/** A little generator, so a model's jitter is the same every build. */
function seeded(seed) {
  let s = seed;
  return (a = 0, b = 1) => a + (b - a) * ((s = (s * 16807) % 2147483647) / 2147483647);
}

/**
 * A frond from `root` going out along `a` (radians): `len` long, rising to
 * `rise` a third of the way out and drooping to `droop` at its tip, `wide`
 * across, laid flat to the side and wearing `frond` once lengthwise, in
 * `pieces` bent pieces.
 */
function frond(m, root, a, len, rise, droop, wide, pieces = 3) {
  const c = Math.cos(a);
  const sn = Math.sin(a);
  // Across the frond, flat (it faces up, tilting with the stem).
  const px = -sn * (wide / 2);
  const py = c * (wide / 2);
  const at = (t) => {
    // Up quickly, then over: a bow through `rise` to `droop`.
    const z = root[2] + rise * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) - (rise - droop) * Math.max(0, t - 0.55) / 0.45;
    return [root[0] + c * len * t, root[1] + sn * len * t, z];
  };
  for (let i = 0; i < pieces; i++) {
    const t0 = i / pieces;
    const t1 = (i + 1) / pieces;
    const a0 = at(t0);
    const a1 = at(t1);
    m.face(
      [[a0[0] - px, a0[1] - py, a0[2]], [a0[0] + px, a0[1] + py, a0[2]], [a1[0] + px, a1[1] + py, a1[2]], [a1[0] - px, a1[1] - py, a1[2]]],
      { tex: 'frond', twoSided: true, uv: [[0, 1 - t0], [1, 1 - t0], [1, 1 - t1], [0, 1 - t1]] },
    );
  }
}

/**
 * A fern: `n` fronds from one root, arching up and out round it, `wide`
 * across and `tall`, the inner ones steeper, each a little different.
 */
function fern(id, wide, tall, n, seed) {
  const m = new ModelBuilder(id);
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r(-0.25, 0.25);
    const len = (wide / 2) * r(0.8, 1.1);
    const steep = i % 2 ? 1 : 0.7;
    frond(m, [0, 0, 0.02], a, len, tall * steep * r(0.85, 1), tall * steep * r(0.2, 0.45), len * 0.38);
  }
  return m.build();
}

/**
 * A bush: a ragged mass of leaves crossed three ways upright and once
 * laid across its middle, `wide` across and `tall`, each wearing the
 * `bush` picture once, so its outline is round and uneven from any side.
 */
function bush(id, wide, tall) {
  const m = new ModelBuilder(id);
  crossed(m, 3, wide, tall, 'bush', 0.3);
  const h = tall * 0.55;
  const w = wide * 0.45;
  m.face([[-w, -w, h], [w, -w, h], [w, w, h], [-w, w, h]], { tex: 'bush', twoSided: true, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  return m.build();
}

/**
 * A broad-leaved plant: `n` big leaves on stalks from one root, each
 * leaning out and over, `wide` across and `tall`.
 */
function broadleaf(id, wide, tall, n, seed) {
  const m = new ModelBuilder(id);
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r(-0.3, 0.3);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const h = tall * r(0.55, 0.85);
    const out = (wide / 2) * r(0.15, 0.3);
    const len = (wide / 2) * r(0.65, 0.85);
    const half = len * 0.42;
    // The stalk: a thin strip from the root to the leaf's base.
    const sx = -sn * 0.04;
    const sy = c * 0.04;
    m.face([[-sx, -sy, 0], [sx, sy, 0], [c * out + sx, sn * out + sy, h], [c * out - sx, sn * out - sy, h]], { color: ['olive', 0.3], twoSided: true });
    // The leaf: out and down from the stalk's top, tilted to the light.
    const base = [c * out, sn * out, h];
    const tip = [c * (out + len), sn * (out + len), h - len * r(0.3, 0.6)];
    const px = -sn * half;
    const py = c * half;
    const lift = r(-0.1, 0.15);
    m.face(
      [[base[0] - px, base[1] - py, base[2] + lift], [base[0] + px, base[1] + py, base[2] - lift], [tip[0] + px, tip[1] + py, tip[2] - lift], [tip[0] - px, tip[1] - py, tip[2] + lift]],
      { tex: 'big-leaf', twoSided: true, uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
    );
  }
  return m.build();
}

/**
 * A young tree: a slim trunk `tall` high, leaning a little, and a crown
 * of `n` long fronds arching out and down from its top.
 */
function sapling(id, tall, n, seed) {
  const m = new ModelBuilder(id);
  const r = seeded(seed);
  const lean = [r(-0.4, 0.4), r(-0.4, 0.4)];
  const top = [lean[0], lean[1], tall];
  // The trunk: three slim tapering pieces, so it bends a little.
  let a = [0, 0, 0];
  for (let k = 1; k <= 3; k++) {
    const b = [lean[0] * (k / 3) ** 2, lean[1] * (k / 3) ** 2, (tall * k) / 3];
    const ra = 0.2 - (k - 1) * 0.04;
    const rb = 0.2 - k * 0.04;
    for (let i = 0; i < 5; i++) {
      const t0 = (i / 5) * Math.PI * 2;
      const t1 = ((i + 1) / 5) * Math.PI * 2;
      m.face(
        [[a[0] + Math.cos(t0) * ra, a[1] + Math.sin(t0) * ra, a[2]], [a[0] + Math.cos(t1) * ra, a[1] + Math.sin(t1) * ra, a[2]], [b[0] + Math.cos(t1) * rb, b[1] + Math.sin(t1) * rb, b[2]], [b[0] + Math.cos(t0) * rb, b[1] + Math.sin(t0) * rb, b[2]]],
        BARK,
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      );
    }
    a = b;
  }
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + r(-0.2, 0.2);
    const len = tall * r(0.45, 0.6);
    frond(m, top, t, len, r(0.3, 0.8), -len * r(0.35, 0.6), len * 0.32);
  }
  return m.build();
}

/**
 * A Massassi tree's buttress roots, round a trunk `r` from its middle to
 * its faces (the pillar's half-width): `count` ridges running out and down
 * from `h` up the trunk to the ground `reach` further out, each a ridge of
 * two faces, at uneven angles.
 */
function roots(id, r, { count = 7, h = 1.4, reach = 2.6, seed = 1 } = {}) {
  const m = new ModelBuilder(id);
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const a = ((i + rand() * 0.6) / count) * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const at = (along, across, z) => [c * along - sn * across, sn * along + c * across, z];
    const w = 0.35 + rand() * 0.2;
    const out = r + reach * (0.7 + rand() * 0.5);
    const top = h * (0.7 + rand() * 0.5);
    // (A little inside the trunk, so no gap shows at its face.)
    const A = at(r - 0.3, -w, 0);
    const B = at(r - 0.3, w, 0);
    const C = at(r - 0.3, 0, top);
    const D = at(out, 0, 0);
    const mid = at((r + out) / 2, 0, top * 0.2);
    mid[2] = -1;
    m.face([A, D, C], BARK, mid);
    m.face([B, C, D], BARK, mid);
  }
  return m.build();
}

/**
 * A spread of canopy: masses of leaves laid nearly flat at `z`, in `parts`
 * (each [x, y, half-width, tilt]), seen from below. Each wears the canopy's
 * picture once (a ragged mass), so no straight edges show.
 */
function canopy(id, z, parts) {
  const m = new ModelBuilder(id);
  for (const [x, y, half, tilt] of parts) {
    m.face(
      [[x - half, y - half, z - tilt], [x + half, y - half, z + tilt], [x + half, y + half, z + tilt], [x - half, y + half, z - tilt]],
      { tex: 'canopy', twoSided: true, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
    );
  }
  return m.build();
}

/**
 * A tree's crown: the canopy's leaves crossed upright, `wide` across and
 * `tall`, from `z`, hiding where a trunk ends (its top is the sky's
 * height) from any side.
 */
function crown(id, wide, tall, z) {
  const m = new ModelBuilder(id);
  for (let i = 0; i < 4; i++) {
    const a = 0.2 + (i / 4) * Math.PI;
    const dx = (Math.cos(a) * wide) / 2;
    const dy = (Math.sin(a) * wide) / 2;
    m.face([[-dx, -dy, z], [dx, dy, z], [dx, dy, z + tall], [-dx, -dy, z + tall]], { tex: 'canopy', twoSided: true, uv: [[0, 1], [1, 1], [1, 0], [0, 0]] });
  }
  // And one flat under it, for the view from below.
  m.face([[-wide / 2, -wide / 2, z + tall * 0.3], [wide / 2, -wide / 2, z + tall * 0.3], [wide / 2, wide / 2, z + tall * 0.3], [-wide / 2, wide / 2, z + tall * 0.3]], { tex: 'canopy', twoSided: true, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  return m.build();
}

/** A fallen trunk, `length` long along x from its middle, `radius` thick, solid. */
function log(id, length, radius) {
  const m = new ModelBuilder(id);
  m.cylinder([-length / 2, 0, radius * 0.85], radius, length, { axis: 'x', segments: 8, turn: Math.PI / 8, ...BARK });
  m.outlineLines([[-length / 2, -radius], [length / 2, -radius], [length / 2, radius], [-length / 2, radius]]);
  return m.build();
}

/** A patch of fallen leaves `wide` across, lying just over the floor. */
function litter(id, wide) {
  const m = new ModelBuilder(id);
  const h = wide / 2;
  m.face([[-h, -h, 0.02], [h, -h, 0.02], [h, h, 0.02], [-h, h, 0.02]], { tex: 'leaf-litter', uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }, [0, 0, -1]);
  return m.build();
}

/**
 * A stump where a trunk was cut: `radius` thick, `tall`, its cut face
 * pale and flat, a buttress or two at its foot. Solid.
 */
function stump(id, radius, tall) {
  const m = new ModelBuilder(id);
  m.cylinder([0, 0, 0], radius, tall, { segments: 8, turn: Math.PI / 8, ...BARK, top: { color: ['beige', 0.55] }, bottom: false });
  for (const a of [0.4, 2.6, 4.3]) {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const at = (along, across, z) => [c * along - sn * across, sn * along + c * across, z];
    const mid = at(radius + 0.3, 0, -1);
    m.face([at(radius - 0.2, -0.18, 0), at(radius + 0.7, 0, 0), at(radius - 0.2, 0, tall * 0.6)], BARK, mid);
    m.face([at(radius - 0.2, 0.18, 0), at(radius - 0.2, 0, tall * 0.6), at(radius + 0.7, 0, 0)], BARK, mid);
  }
  m.outlineLines(Array.from({ length: 8 }, (_, i) => [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * radius, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * radius]));
  return m.build();
}

/**
 * Shelf fungus on a trunk's face: brackets standing out east (+x) from
 * the face at x = 0, at heights round z = 0, pale tops and darker rims.
 */
function fungus(id, brackets) {
  const m = new ModelBuilder(id);
  for (const [y, z, r] of brackets) {
    const arc = [0, 1, 2, 3, 4].map((i) => {
      const a = -Math.PI / 2 + (i / 4) * Math.PI;
      return [Math.cos(a) * r, y + Math.sin(a) * r * 1.3];
    });
    // The top, sloping down from the trunk, and the rim under its edge.
    m.face([[0, y - r * 1.3, z], ...arc.slice(1, 4).map(([x, yy]) => [x, yy, z - x * 0.25]), [0, y + r * 1.3, z]], { color: ['beige', 0.7], twoSided: true });
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = arc[i];
      const [bx, by] = arc[i + 1];
      m.face([[ax, ay, z - ax * 0.25], [bx, by, z - bx * 0.25], [bx, by, z - bx * 0.25 - 0.16], [ax, ay, z - ax * 0.25 - 0.16]], { color: ['orange', 0.45], twoSided: true });
    }
  }
  return m.build();
}

/**
 * A fallen block of the Massassi's stone, sunk at a slant in the
 * jungle's floor: `w` by `d`, `tall`, its top mossy. Solid.
 */
function fallenStone(id, w, d, tall, tilt) {
  const m = new ModelBuilder(id);
  const x = w / 2;
  const y = d / 2;
  // Lower at one end, as if it fell and sank.
  const lo = [[-x, -y], [x, -y], [x, y], [-x, y]];
  const zt = (px) => tall + (px / w) * tilt;
  const top = lo.map(([px, py]) => [px, py, zt(px)]);
  const bot = lo.map(([px, py]) => [px, py, -0.3]);
  const ctr = [0, 0, tall / 2];
  m.face(top, { tex: 'jungle-moss' }, ctr);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.face([bot[i], bot[j], top[j], top[i]], { tex: 'massassi-face' }, ctr);
  }
  m.outlineLines(lo);
  return m.build();
}

/** A drum of a fallen column lying on its side along x: `radius`, `length`. Solid. */
function drum(id, radius, length) {
  const m = new ModelBuilder(id);
  m.cylinder([-length / 2, 0, radius * 0.8], radius, length, { axis: 'x', segments: 10, tex: 'massassi-block', top: { tex: 'massassi-face' }, bottom: { tex: 'massassi-face' } });
  m.outlineLines([[-length / 2, -radius], [length / 2, -radius], [length / 2, radius], [-length / 2, radius]]);
  return m.build();
}

/** The models' sizes, for their decorations (decor.js). */
export const JUNGLE = {
  // [wide, tall, fronds]
  ferns: { 'fern-small': [1.6, 0.8, 6], 'fern': [2.4, 1.1, 8], 'fern-big': [3.4, 1.5, 9] },
  bushes: { 'bush': [2.4, 1.8], 'bush-big': [3.4, 2.4] },
  // [wide, tall, leaves]
  broadleaves: { 'broadleaf': [2.2, 1.3, 5], 'broadleaf-big': [3.4, 2, 6] },
  // [tall, fronds]
  saplings: { 'sapling': [5, 6], 'sapling-tall': [7.5, 7] },
  reeds: { 'reeds': [1.8, 1.2] },
  log: { length: 9, radius: 0.6 },
  // [radius, tall]
  stumps: { 'stump': [0.8, 0.9], 'stump-big': [1.2, 1.3] },
  // [w, d, tall, tilt]
  stones: { 'massassi-stone': [2.4, 1.6, 1.2, -0.5], 'massassi-stone-big': [3.6, 2, 1.6, 0.7] },
  drum: { radius: 1, length: 1.8 },
};

// A slit in the old temple's wall with daylight through it: a narrow
// glowing face flush on the wall (its back to it, along y = 0 to -0.03),
// 0.4 wide and 1.4 high, the bright sky beyond.
const lightSlit = (() => {
  const m = new ModelBuilder('light-slit');
  m.box([-0.2, -0.03, 0], [0.2, 0, 1.4], { color: [236, 238, 214], glow: true, bottom: false, top: false });
  return m.build();
})();

export default [
  ...Object.entries(JUNGLE.ferns).map(([id, [w, h, n]], i) => fern(id, w, h, n, 11 + i * 7)),
  ...Object.entries(JUNGLE.bushes).map(([id, [w, h]]) => bush(id, w, h)),
  ...Object.entries(JUNGLE.broadleaves).map(([id, [w, h, n]], i) => broadleaf(id, w, h, n, 31 + i * 5)),
  ...Object.entries(JUNGLE.saplings).map(([id, [h, n]], i) => sapling(id, h, n, 41 + i * 3)),
  ...Object.entries(JUNGLE.reeds).map(([id, [w, h]]) => (() => { const m = new ModelBuilder(id); crossed(m, 3, w, h, 'reeds', 0.2); return m.build(); })()),
  roots('tree-roots', 2, { seed: 7 }),
  roots('tree-roots-big', 3, { count: 9, h: 2, reach: 3.4, seed: 11 }),
  canopy('canopy-a', 14, [[0, 0, 7, 0.4], [5, -4, 6, -0.6], [-5, 4, 6, 0.5], [4, 5, 5, 0.3], [-4, -5, 5, -0.4]]),
  canopy('canopy-b', 12, [[0, 0, 6, -0.3], [-4, -3, 5, 0.5], [4, 3, 5, 0.4]]),
  crown('crown', 9, 6, 0),
  crown('crown-big', 14, 7, 0),
  log('log', JUNGLE.log.length, JUNGLE.log.radius),
  litter('leaf-litter', 4),
  ...Object.entries(JUNGLE.stumps).map(([id, [r, h]]) => stump(id, r, h)),
  fungus('fungus', [[0, 0, 0.5], [0.7, -0.6, 0.38], [-0.45, 0.7, 0.3]]),
  ...Object.entries(JUNGLE.stones).map(([id, [w, d, h, t]]) => fallenStone(id, w, d, h, t)),
  drum('massassi-drum', JUNGLE.drum.radius, JUNGLE.drum.length),
  lightSlit,
];
