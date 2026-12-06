// Yavin 4's foliage (Mission 0): Dark Forces has no plants, so these are
// drawn here. Leaves are pointed ovals with a darker midrib, paler toward
// the tip, in the palette's olive and toxic greens.
//
// - `leaves` (64 x 64, tiles both ways): a spray of broad leaves with gaps
//   between them (transparent texels), for the canopy's undersides and the
//   bushes (models/jungle.js).
// - `canopy` (256 x 256): one ragged mass of lit leaves, worn once by each
//   of the canopy's quads overhead.
// - `thicket` (64 x 128, tiles): the same leaves packed over a dark tangle,
//   no gaps: the solid wall of jungle at the map's edge.
// - `fern` (64 x 64): one frond, its stem from the bottom middle curving up,
//   leaflets either side; the rest transparent. The ferns' crossed quads.
// - `vine-strands` (64 x 128, a cloth's texture): strands of a leafy vine
//   hanging down, ending at uneven heights near the bottom (the cloth's
//   hem); the rest transparent. Draped over the thicket's edge.
//   `vine-strands-long` (64 x 256, 4 m, stretched): the same down a trunk.
import { PixelCanvas, C, mix, darken, fbm, rng, seedFrom } from '../lib/tex.js';

const T = (name) => `assets/textures/${name}.png`;

/** A leaf's colour at `t` (0 its base, 1 its tip) for a leaf of `tone`: olive and toxic mixed. */
function leafColour(tone, t, edge, vein) {
  const base = mix(C('olive', 0.25 + tone * 0.6), C('toxic', 0.2 + tone * 0.5), 0.75);
  let c = mix(base, C('toxic', 0.7 + tone * 0.3), t * 0.35);
  if (vein) c = darken(c, 0.35);
  if (edge) c = darken(c, 0.25);
  return c;
}

/**
 * One leaf from (x, y) pointing at `angle`, `len` long and `wide` across,
 * drawn wrapping round a `w` x `h` canvas when `wrap`.
 */
function leaf(c, x, y, angle, len, wide, tone, wrap = true) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const r = Math.ceil(len + wide);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      // Along the leaf (0 base, 1 tip) and across it.
      const u = (dx * ca + dy * sa) / len;
      const v = -dx * sa + dy * ca;
      if (u < 0 || u > 1) continue;
      // Pointed at both ends, widest a third of the way up.
      const half = wide * Math.sin(Math.PI * Math.pow(u, 0.75));
      if (Math.abs(v) > half) continue;
      const edge = Math.abs(v) > half - 1;
      const vein = Math.abs(v) < 0.5 && u < 0.9;
      let px = x + dx;
      let py = y + dy;
      if (wrap) {
        px = ((px % c.w) + c.w) % c.w;
        py = ((py % c.h) + c.h) % c.h;
      } else if (px < 0 || py < 0 || px >= c.w || py >= c.h) continue;
      // Lit from above: the side facing up a shade paler.
      const lit = v * sa < 0 ? 0.04 : -0.04;
      c.set(px, py, leafColour(Math.min(1, Math.max(0, tone + lit)), u, edge, vein));
    }
  }
}

/** A spray of leaves: `count` of them, tiling. With `solid`, a dark tangle fills the gaps first. */
function spray(name, w, h, { count, solid = false }) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(w, h);
    if (solid) {
      const n = fbm(seedFrom(name) + 1, w, { cells: 4, sizeY: h });
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.set(x, y, mix(C('olive', 0.02), C('olive', 0.2), n(x, y)));
    }
    // Twigs first, under the leaves: dark lines the leaves hang from.
    for (let k = 0; k < count / 6; k++) {
      let x = r.range(0, w);
      let y = r.range(0, h);
      const a = r.range(0, Math.PI * 2);
      for (let s = 0; s < 14; s++) {
        c.set(((Math.floor(x) % w) + w) % w, ((Math.floor(y) % h) + h) % h, C('rust', 0.08));
        x += Math.cos(a);
        y += Math.sin(a);
      }
    }
    // Darker leaves at the back, paler in front.
    const leaves = Array.from({ length: count }, () => ({
      x: r.range(0, w), y: r.range(0, h), a: r.range(0, Math.PI * 2), len: r.range(10, 18), wide: r.range(3, 5.5), tone: r.range(0, 1),
    })).sort((a, b) => a.tone - b.tone);
    for (const l of leaves) leaf(c, l.x, l.y, l.a, l.len, l.wide, l.tone * 0.8);
    return c;
  };
}

/**
 * A spread of canopy seen from below: one ragged mass of leaves `size`
 * square (not tiling), denser toward its middle, its outline a lumpy
 * circle, so a quad wearing it once has no straight edges. Lit leaves:
 * from under the canopy the sky is behind them, and dark ones read black.
 */
function canopyMass(name, size) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(size, size);
    const lumps = Array.from({ length: 9 }, () => r.range(0.7, 1));
    const reach = (a) => {
      const k = ((a + Math.PI) / (2 * Math.PI)) * lumps.length;
      const i = Math.floor(k) % lumps.length;
      const f = k - Math.floor(k);
      return (size / 2 - 10) * (lumps[i] * (1 - f) + lumps[(i + 1) % lumps.length] * f);
    };
    const leaves = [];
    while (leaves.length < size * 2.6) {
      const x = r.range(0, size);
      const y = r.range(0, size);
      const d = Math.hypot(x - size / 2, y - size / 2) / reach(Math.atan2(y - size / 2, x - size / 2));
      if (d > 1 || r() < d * d * 0.6) continue;
      leaves.push({ x, y, a: r.range(0, Math.PI * 2), len: r.range(10, 18), wide: r.range(3, 5.5), tone: r.range(0.3, 1) });
    }
    leaves.sort((a, b) => a.tone - b.tone);
    for (const l of leaves) leaf(c, l.x, l.y, l.a, l.len, l.wide, l.tone, false);
    return c;
  };
}

/**
 * A clump of fern: fronds from the root at the bottom middle, arching up
 * and out and drooping at their tips, leaflets square to the stem either
 * side, shortest at the tip.
 */
function fern(name) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(64, 64);
    // Each frond: how far it leans out (-1 left .. 1 right) and how tall it stands.
    const fronds = [[-0.95, 0.55], [0.9, 0.6], [-0.45, 0.85], [0.4, 0.9], [0.05, 1]].map(([lean, tall]) => ({ lean, tall, tone: r.range(0.2, 0.8) }));
    for (const { lean, tall, tone } of fronds) {
      // A bow: out along `lean`, up, then over at the tip.
      const at = (t) => [32 + lean * 30 * t, 63 - tall * 58 * Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62)];
      const N = 26;
      for (let i = 2; i <= N; i++) {
        const t = i / N;
        const [x, y] = at(t);
        const [x2, y2] = at(Math.min(1, t + 0.02));
        const along = Math.atan2(y2 - y, x2 - x);
        const len = 9 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 2;
        for (const s of [-1, 1]) if (i % 2 === 0) leaf(c, x, y, along + s * 1.25, len, 1.8, (tone + 0.3 * t) * 0.75, false);
      }
      for (let i = 0; i <= 80; i++) {
        const [x, y] = at(i / 80);
        c.set(x, y, C('olive', 0.18));
      }
    }
    return c;
  };
}

/**
 * Strands of leafy vine hanging from the top, each wavering a little and
 * ending somewhere in the bottom third, leaves alternating down it.
 * Tiles across.
 */
function strands(name, w, h, count, reach = h / 3, gap = [5, 9]) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(w, h);
    for (let k = 0; k < count; k++) {
      const x0 = ((k + r.range(0.2, 0.8)) / count) * w;
      const end = h - r.range(2, reach);
      const sway = r.range(1, 3);
      const phase = r.range(0, 6.3);
      const tone = r.range(0.2, 0.7);
      const xAt = (y) => x0 + Math.sin(phase + y / 14) * sway;
      for (let y = 0; y < end; y++) c.set(((Math.round(xAt(y)) % w) + w) % w, y, C('olive', 0.12));
      let side = r() < 0.5 ? -1 : 1;
      for (let y = r.range(0, 6); y < end - 2; y += r.range(gap[0], gap[1])) {
        const a = Math.PI / 2 + side * r.range(0.6, 1.2);
        leaf(c, xAt(y), y, a, r.range(6, 10), r.range(2, 3.2), tone + r.range(-0.15, 0.25) * (y / h));
        side = -side;
      }
    }
    return c;
  };
}

export default [
  { name: 'leaves', out: T('leaves'), draw: spray('leaves', 64, 64, { count: 40 }) },
  { name: 'canopy', out: T('canopy'), draw: canopyMass('canopy', 256) },
  { name: 'thicket', out: T('thicket'), draw: spray('thicket', 64, 128, { count: 120, solid: true }) },
  { name: 'fern', out: T('fern'), draw: fern('fern') },
  { name: 'vine-strands', out: T('vine-strands'), draw: strands('vine-strands', 64, 128, 6) },
  { name: 'vine-strands-long', out: T('vine-strands-long'), draw: strands('vine-strands-long', 64, 256, 8, 150, [3, 6]) },
];
