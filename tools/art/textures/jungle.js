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
//   no gaps: the solid wall of jungle at the map's edge. `thicket-trunks`
//   has young trunks standing in it and more dark between the leaves;
//   `thicket-flowers` has clusters of blossoms. Laid in patches.
// - `fern` (64 x 64): one frond, its stem from the bottom middle curving up,
//   leaflets either side; the rest transparent. The ferns' crossed quads.
// - `vine-strands` (64 x 128, a cloth's texture): strands of a leafy vine
//   hanging down, ending at uneven heights near the bottom (the cloth's
//   hem); the rest transparent. Draped over the thicket's edge.
//   `vine-strands-long` (64 x 256, 4 m, stretched): the same down a trunk.
// - `bush` (128 x 128): the canopy's ragged mass, smaller leaves, worn
//   once by each of a bush's quads so it has no straight edge.
// - `frond` (32 x 128): one fern frond lengthwise, its stem up the middle
//   from the bottom (its root) to the top (its tip), leaflets either side;
//   the rest transparent. Worn along each frond of the ferns and the young
//   trees (models/jungle.js), in two or three bent pieces.
// - `big-leaf` (64 x 64): one broad leaf, its stalk at the bottom middle,
//   veined, for the broad-leaved plants.
// - `reeds` (64 x 64): blades of sedge from the bottom, seed heads on some.
// - `leaf-litter` (128 x 128): fallen leaves lying flat, thinning to nothing at
//   the edges: patches on the jungle's floor that hide the tiles' grid.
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
function spray(name, w, h, { count, solid = false, trunks = 0, flowers = 0 }) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(w, h);
    if (solid) {
      const n = fbm(seedFrom(name) + 1, w, { cells: 4, sizeY: h });
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.set(x, y, mix(C('olive', 0.02), C('olive', 0.2), n(x, y)));
    }
    // Stems and young trunks standing in the tangle, a few pixels wide,
    // lit down one side, leaning a little.
    for (let k = 0; k < trunks; k++) {
      const x0 = r.range(0, w);
      const wide = r.range(2, 5);
      const lean = r.range(-0.06, 0.06);
      for (let y = 0; y < h; y++) {
        for (let dx = 0; dx < wide; dx++) {
          const x = (((Math.floor(x0 + lean * y + dx) % w) + w) % w);
          c.set(x, y, mix(C('rust', 0.08), C('beige', 0.25), dx / wide < 0.4 ? 0.7 : 0.25 + 0.1 * Math.sin(y / 3)));
        }
      }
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
    // Blossoms over the leaves: little stars of five petals round a pale
    // eye, in a few clusters of one colour each.
    for (let k = 0; k < flowers; k++) {
      const [ramp, tone] = r.pick([['blood', 0.6], ['orange', 0.65], ['flesh', 0.7], ['purple', 0.6]]);
      const cx = r.range(0, w);
      const cy = r.range(0, h);
      for (let j = 0; j < 7; j++) {
        const x = Math.floor(cx + r.range(-7, 7));
        const y = Math.floor(cy + r.range(-7, 7));
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          c.set((((x + dx) % w) + w) % w, (((y + dy) % h) + h) % h, dx || dy ? C(ramp, tone) : C('yellow', 0.8));
        }
      }
    }
    return c;
  };
}

/**
 * A spread of canopy seen from below: one ragged mass of leaves `size`
 * square (not tiling), denser toward its middle, its outline a lumpy
 * circle, so a quad wearing it once has no straight edges. Lit leaves:
 * from under the canopy the sky is behind them, and dark ones read black.
 */
function canopyMass(name, size, scale = 1) {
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
    while (leaves.length < (size * 2.6) / scale) {
      const x = r.range(0, size);
      const y = r.range(0, size);
      const d = Math.hypot(x - size / 2, y - size / 2) / reach(Math.atan2(y - size / 2, x - size / 2));
      if (d > 1 || r() < d * d * 0.6) continue;
      leaves.push({ x, y, a: r.range(0, Math.PI * 2), len: r.range(10, 18) * scale, wide: r.range(3, 5.5) * scale, tone: r.range(0.3, 1) });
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

/** One frond lengthwise: the stem up the middle, leaflets either side, longest a third of the way up. */
function frond(name) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(32, 128);
    const xAt = (y) => 16 + Math.sin((127 - y) / 50) * 1.5;
    for (let y = 125; y > 4; y -= 4) {
      const t = (127 - y) / 125;
      const len = 14 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 1.5;
      for (const s of [-1, 1]) {
        // Leaflets angled toward the tip, a little apart either side.
        const a = -Math.PI / 2 + s * r.range(1.15, 1.4);
        leaf(c, xAt(y + (s > 0 ? 1 : 0)), y + (s > 0 ? 1 : 0), a, len, 1.3 + (1 - t) * 0.4, (0.25 + t * 0.5) * 0.85 + r.range(-0.08, 0.08), false);
      }
    }
    for (let y = 127; y >= 2; y--) c.set(Math.round(xAt(y)), y, C('olive', 0.16));
    return c;
  };
}

/** One broad leaf filling the square, its stalk at the bottom middle, a midrib and side veins. */
function bigLeaf(name) {
  return () => {
    const c = new PixelCanvas(64, 64);
    const r = rng(seedFrom(name));
    for (let y = 0; y < 64; y++) {
      const u = (63 - y) / 60;
      if (u > 1) continue;
      // Heart-shaped: widest low down, lobed at the base, a drip tip.
      const half = 29 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05)), 0.8) * (1 - 0.25 * u);
      for (let x = 0; x < 64; x++) {
        const v = x - 31.5;
        if (Math.abs(v) > half) continue;
        const edge = Math.abs(v) > half - 1.2;
        // Side veins: running out and up from the midrib every 7 rows.
        const vein = Math.abs(v) < 0.8 || Math.abs(((y + Math.abs(v) * 0.6) % 7) - 3.5) < 0.45;
        // Paler toward the middle, where the light catches its fold.
        const tone = 0.75 - 0.45 * (Math.abs(v) / 30) + r.range(-0.08, 0.08);
        let col = leafColour(tone, u, false, false);
        if (vein) col = darken(col, 0.3);
        if (edge) col = darken(col, 0.3);
        c.set(x, y, col);
      }
    }
    return c;
  };
}

/** Blades of sedge from the bottom, curving over, seed heads on a few. */
function reeds(name) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(64, 64);
    for (let k = 0; k < 34; k++) {
      let x = r.range(4, 60);
      const lean = r.range(-0.45, 0.45);
      const top = r.range(6, 40);
      const tone = r.range(0.2, 0.8);
      for (let y = 63; y > top; y--) {
        const t = (63 - y) / (63 - top);
        x += lean * t;
        const col = mix(C('olive', 0.25 + tone * 0.45), C('toxic', 0.3 + tone * 0.3), 0.5 + t * 0.3);
        c.set(Math.round(x), y, col);
        if (t < 0.5) c.set(Math.round(x) + 1, y, darken(col, 0.15));
      }
      if (r() < 0.3) for (let y = top - 4; y <= top; y++) c.set(Math.round(x), y, C('rust', 0.5));
    }
    return c;
  };
}

/**
 * Fallen leaves, scattered and lying flat: browns, tans and a few still
 * green, thinning out to nothing at the edges so a patch has no outline.
 */
function litter(name, size) {
  return () => {
    const r = rng(seedFrom(name));
    const c = new PixelCanvas(size, size);
    const n = Math.round(size * 3);
    for (let k = 0; k < n; k++) {
      const x = r.range(8, size - 8);
      const y = r.range(8, size - 8);
      const d = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
      if (d > 1 || r() < d * d) continue;
      const [ramp, lo, hi] = r.pick([['rust', 0.25, 0.45], ['rust', 0.3, 0.5], ['beige', 0.3, 0.45], ['olive', 0.25, 0.45], ['sand', 0.3, 0.42]]);
      const tone = r.range(lo, hi);
      const a = r.range(0, Math.PI * 2);
      const len = r.range(6, 11);
      const wide = r.range(2, 3.2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let dy = -10; dy <= 10; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          const u = (dx * ca + dy * sa) / len;
          const v = -dx * sa + dy * ca;
          if (u < 0 || u > 1 || Math.abs(v) > wide * Math.sin(Math.PI * Math.pow(u, 0.75))) continue;
          const px = Math.floor(x + dx);
          const py = Math.floor(y + dy);
          if (px < 0 || py < 0 || px >= size || py >= size) continue;
          c.set(px, py, Math.abs(v) < 0.5 ? C(ramp, tone * 0.7) : C(ramp, tone));
        }
      }
    }
    return c;
  };
}

export default [
  { name: 'leaves', out: T('leaves'), draw: spray('leaves', 64, 64, { count: 40 }) },
  { name: 'canopy', out: T('canopy'), draw: canopyMass('canopy', 256) },
  { name: 'thicket', out: T('thicket'), draw: spray('thicket', 64, 128, { count: 120, solid: true }) },
  { name: 'thicket-trunks', out: T('thicket-trunks'), draw: spray('thicket-trunks', 64, 128, { count: 85, solid: true, trunks: 3 }) },
  { name: 'thicket-flowers', out: T('thicket-flowers'), draw: spray('thicket-flowers', 64, 128, { count: 115, solid: true, flowers: 6 }) },
  { name: 'fern', out: T('fern'), draw: fern('fern') },
  { name: 'vine-strands', out: T('vine-strands'), draw: strands('vine-strands', 64, 128, 6) },
  { name: 'bush', out: T('bush'), draw: canopyMass('bush', 128, 0.8) },
  { name: 'frond', out: T('frond'), draw: frond('frond') },
  { name: 'big-leaf', out: T('big-leaf'), draw: bigLeaf('big-leaf') },
  { name: 'leaf-litter', out: T('leaf-litter'), draw: litter('leaf-litter', 128) },
  { name: 'reeds', out: T('reeds'), draw: reeds('reeds') },
  { name: 'vine-strands-long', out: T('vine-strands-long'), draw: strands('vine-strands-long', 64, 256, 8, 150, [3, 6]) },
];
