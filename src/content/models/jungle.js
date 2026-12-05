import { ModelBuilder } from './lib/build.js';

// Yavin 4's jungle (Mission 0). The Massassi trees' trunks are tiles (an
// octagonal pillar of `bark`, lib/painter.js); these are what grows round
// them. The plants are crossed upright quads wearing a texture with holes
// (tools/art/textures/jungle.js), seen from both sides, so they read as
// a clump from any way round; the canopy is the same leaves laid nearly
// flat high overhead, the sky showing through their gaps.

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

/** A clump of fern, `wide` across and `tall`. */
function fern(id, wide, tall, turn) {
  const m = new ModelBuilder(id);
  crossed(m, 3, wide, tall, 'fern', turn);
  return m.build();
}

/** A bush: the leaves crossed four ways, `wide` across and `tall`. */
function bush(id, wide, tall) {
  const m = new ModelBuilder(id);
  crossed(m, 4, wide, tall, 'leaves', 0.3);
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

/** The models' sizes, for their decorations (decor.js). */
export const JUNGLE = {
  ferns: { 'fern-small': [1.4, 1], 'fern': [2, 1.4], 'fern-big': [2.8, 1.9] },
  bushes: { 'bush': [2.4, 1.8], 'bush-big': [3.4, 2.4] },
  log: { length: 9, radius: 0.6 },
};

export default [
  ...Object.entries(JUNGLE.ferns).map(([id, [w, h]], i) => fern(id, w, h, i * 0.4)),
  ...Object.entries(JUNGLE.bushes).map(([id, [w, h]]) => bush(id, w, h)),
  roots('tree-roots', 2, { seed: 7 }),
  roots('tree-roots-big', 3, { count: 9, h: 2, reach: 3.4, seed: 11 }),
  canopy('canopy-a', 14, [[0, 0, 7, 0.4], [5, -4, 6, -0.6], [-5, 4, 6, 0.5], [4, 5, 5, 0.3], [-4, -5, 5, -0.4]]),
  canopy('canopy-b', 12, [[0, 0, 6, -0.3], [-4, -3, 5, 0.5], [4, 3, 5, 0.4]]),
  crown('crown', 9, 6, 0),
  crown('crown-big', 14, 7, 0),
  log('log', JUNGLE.log.length, JUNGLE.log.radius),
];
