import { defineLevel } from '../../engine/defs.js';
import { Painter } from './lib/painter.js';
import { Town } from './lib/town.js';
import { valueNoise, random } from './lib/noise.js';
import { canyonBackdrop } from './lib/backdrop.js';

// MISSION 0: YAVIN 4. A SLICE to work out the jungle's kit before the
// whole level is planned (docs/mission0.md; PLAN.md, item 15). Painted in
// code on the fine grid (1 tile = 0.5 m; the player is 1.7 tall and 1
// wide). South to north: a clearing where Kyle starts, a trail between
// two Massassi trees, a stream to wade, the temple's paved apron with a
// tree breaking through it, and its first terrace up a broad stair (or a
// scramble over its fallen east corner), a sealed door in the next tier.

const W = 96;
const H = 80;
/** The open sky's height: where the trees' trunks end, in their crowns. */
const SKY = 16;
/** The light: under the canopy, and where the sky gets through. */
const SHADE = 144;
const SUN = 184;
/** The ground's heights: the clearing and trail, the stream's banks and bed, the apron, the terrace. */
const GROUND = 0;
const BANK = -0.25;
const BED = -0.75;
const APRON = 0.25;
const TERRACE = 4.25;

// ---- Textures (the kit is docs/mission0.md's).
const T = {
  floor: 'jungle-floor',
  moss: 'jungle-moss',
  mud: 'jungle-mud',
  water: 'yavin-water',
  thicket: 'thicket',
  bark: 'bark',
  block: 'massassi-block',
  face: 'massassi-face',
  flags: 'temple-flags',
  blockGrey: 'massassi-grey',
  faceGrey: 'massassi-grey-face',
  flagsGrey: 'temple-flags-grey',
  sky: 'sky-yavin',
};

const p = new Painter(W, H, { wall: T.thicket });
const kit = new Town(p, { sky: SKY, light: SHADE, wall: T.thicket, roof: T.moss, floor: T.floor, skirt: null, dusty: [] });
const lamps = [];
const hangings = [];
const at = (type, x, y, extra = {}) => ({ type, x, y, ...extra });
const placed = [];

/** Open ground under the trees. */
const ground = (floorZ, floor = T.floor, extra = {}) => kit.street(floorZ, { floor, side: T.mud, ...extra });

// ---------------------------------------------------------------- the jungle's walls
// Everything is undergrowth until something is cut into it: thicket 2 to
// 3 m high, its top uneven, too tall to climb. Trunks stand up out of it
// into the canopy (below, once the open places are cut).
const thicket = (x, y) => kit.roofCell({ h: 4 + Math.round(valueNoise(x, y, 5, 3) * 4) / 2, wall: T.thicket, roof: T.moss });
p.rect(0, 0, W, H, thicket);

// ---------------------------------------------------------------- 1. The clearing
// Where the Crow set Kyle down: a gap in the canopy, the sky and Yavin
// over it to the north-east. Ragged at its edges (a noise eats into the
// thicket round a rounded box).
const blob = (cx, cy, rx, ry, seed, cell) => {
  for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 3; y++) {
    for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (d < 0.8 + valueNoise(x, y, 3, seed) * 0.35) p.set(x, y, cell(x, y));
    }
  }
};
blob(48, 68, 13, 8, 11, () => ground(GROUND));

// ---------------------------------------------------------------- 2. The trail
// North from the clearing, winding between two Massassi trees, up a root
// step onto the higher ground by the stream.
for (let y = 41; y < 62; y++) {
  const mid = 48 + Math.sin((y - 41) / 6) * 4;
  const half = 4 + valueNoise(0, y, 4, 5) * 2;
  for (let x = Math.floor(mid - half); x < Math.ceil(mid + half); x++) p.set(x, y, ground(y < 50 ? 0.25 : GROUND));
}
// A side-pocket off the trail to the west, round the big tree's foot.
blob(39, 54, 9, 6, 17, () => ground(GROUND));

// A secret: a tunnel through the undergrowth west of the big tree, a bush
// over its mouth, to a nook where someone left a pack.
p.rect(20, 58, 33, 60, ground(GROUND));
p.rect(15, 56, 21, 62, ground(GROUND, T.moss, { secret: true }));

// ---------------------------------------------------------------- 3. The stream
// East to west across the map, knee deep, from thicket to thicket. Mud
// banks a step down from the ground either side; stones to cross on.
p.rect(0, 30, W, 44, (x, y, old) => {
  const edge = 33 + Math.round(valueNoise(x, 0, 5, 21) * 2);
  const far = 40 + Math.round(valueNoise(x, 0, 5, 23) * 2);
  // (North of the bank, the apron's ground runs down to it.)
  if (y < edge - 1) return x >= 12 && x < 84 ? ground(APRON, valueNoise(x, y, 3, 31) > 0.45 ? T.floor : T.moss) : old;
  if (y > far + 1) return old;
  if (y < edge || y > far) return ground(BANK, T.mud);
  return ground(BED, T.water);
});
// The ground between the stream and the trail, and on to the apron.
p.rect(38, 42, 58, 44, ground(0.25));
// Stepping stones: blocks of the temple's stone, fallen or carried here.
for (const [x, y] of [[44, 34], [47, 36], [45, 38], [48, 40]]) p.rect(x, y, x + 2, y + 2, ground(-0.25, T.face, { side: T.face }));

// ---------------------------------------------------------------- 4. The apron
// The temple's pavement, the jungle growing over its edges: moss in
// patches, a Massassi tree come up through it.
p.rect(12, 18, 84, 30, (x, y) => ground(APRON, valueNoise(x, y, 4, 29) > 0.62 ? T.moss : T.flags, { side: T.block }));
// Its ragged southern edge, where the jungle takes it back.
p.rect(12, 27, 84, 30, (x, y, old) => (valueNoise(x, y, 3, 31) > 0.55 ? ground(APRON, T.floor) : old));

// ---------------------------------------------------------------- 5. The first terrace
// A wall of the temple's blocks 2 m high along the apron's north side,
// its top paved, a broad stair up its middle. The next tier stands back
// from it, a sealed door in its face.
kit.block(14, 10, 82, 18, { h: TERRACE, wall: T.block, roof: T.flags });
p.rect(14, 4, 82, 10, ground(TERRACE, T.flags, { side: T.block }));
kit.stair(40, 10, 56, 18, { up: 'N', top: TERRACE, from: APRON, rise: 0.5, floor: T.flags, side: T.block });
// The next tier: weathered faces 4.5 m high, the door recessed in it.
kit.block(18, 0, 78, 4, { h: TERRACE + 9, wall: T.face, roof: T.flags });
kit.arch(44, 1, 52, 4, { h: TERRACE + 9, lintel: 5, floorZ: TERRACE, wall: T.face, roof: T.flags, floor: T.flags, light: 96 });
p.rect(44, 0, 52, 1, { wall: T.block });
// (For the slice, walking into it ends the level.)
p.rect(44, 1, 52, 2, (x, y, old) => ({ ...old, tag: 'temple-door' }));
// The fallen east corner: the wall come down in a heap of blocks, a
// scramble up in uneven steps (a jump each).
const RUBBLE = [[70, 17, 74, 19, 1.25], [74, 16, 78, 19, 1.75], [70, 14, 73, 17, 2.5], [73, 13, 77, 16, 3], [77, 13, 80, 17, 2], [72, 10, 76, 13, 3.75]];
for (const [x0, y0, x1, y1, h] of RUBBLE) p.rect(x0, y0, x1, y1, ground(APRON + h, T.face, { side: T.face }));

// The stone weathered grey in patches (Mark, 2026-12-05: grey to balance
// the green): broad stretches of wall, smaller ones in the paving, so no
// wall or floor is all one stone.
const GREY = { [T.block]: T.blockGrey, [T.face]: T.faceGrey, [T.flags]: T.flagsGrey };
const greyed = (tex, x, y, size, seed, over) => (GREY[tex] && valueNoise(x, y, size, seed) > over ? GREY[tex] : tex);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = p.get(x, y);
    const next = { ...c };
    if (c.wall) next.wall = greyed(c.wall, x, y, 9, 41, 0.5);
    if (c.side) next.side = greyed(c.side, x, y, 9, 41, 0.5);
    if (c.floor) next.floor = greyed(c.floor, x, y, 5, 43, 0.52);
    if (next.wall !== c.wall || next.side !== c.side || next.floor !== c.floor) p.set(x, y, next);
  }
}

// ---------------------------------------------------------------- the Massassi trees
// Trunks 3 to 4 m across (octagons of bark, up into the canopy), roots
// running out from their feet.
const trees = [];
const tree = (cx, cy, size, floorZ) => {
  const h = size / 2;
  p.pillar(cx - h, cy - h, cx + h, cy + h, Math.round(size / 3.5), { wall: T.bark }, ground(floorZ));
  trees.push([cx, cy, size, floorZ]);
  placed.push(at(size >= 7 ? 'crown-big' : 'crown', cx, cy, { z: SKY - 4.5, angle: (cx * 13 + cy * 7) % 360 }));
  placed.push(at(size >= 7 ? 'tree-roots-big' : 'tree-roots', cx, cy, { z: floorZ, angle: (cx * 37 + cy * 11) % 360 }));
};
tree(33, 52, 8, GROUND);
tree(62, 56, 6, GROUND);
tree(66, 25, 6, APRON);
tree(22, 44, 7, GROUND);

// The thicket stands at least 2 m over any ground near it (the terrace's
// too; not the temple's upper tier, which nobody stands on), so nobody
// steps or jumps onto it.
{
  const raise = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = p.get(x, y);
      if (c.wall || c.side !== T.thicket) continue;
      let near = -Infinity;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const n = p.get(x + dx, y + dy);
          if (n && !n.wall && n.side !== T.thicket && (n.floorZ ?? 0) <= TERRACE) near = Math.max(near, n.floorZ ?? 0);
        }
      }
      if (near + 4 > c.floorZ) raise.push([x, y, { ...c, floorZ: near + 4 }]);
    }
  }
  for (const [x, y, c] of raise) p.set(x, y, c);
}

// Thinner trunks out in the undergrowth, a metre or so across, wherever
// the thicket is deep enough round them; canopy over them.
const rt = random(53);
const deep = (x0, y0, x1, y1) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (p.get(x, y)?.wall !== undefined || p.get(x, y)?.side !== T.thicket) return false;
  return true;
};
const canopies = [];
for (let gy = 2; gy < H - 6; gy += 7) {
  for (let gx = 2; gx < W - 6; gx += 7) {
    const x = gx + Math.floor(rt() * 3);
    const y = gy + Math.floor(rt() * 3);
    const size = rt() < 0.4 ? 3 : 2;
    if (!deep(x - 2, y - 2, x + size + 2, y + size + 2)) continue;
    p.pillar(x, y, x + size, y + size, size === 3 ? 1 : 0, { wall: T.bark }, thicket(x, y));
    placed.push(at('crown', x + size / 2, y + size / 2, { z: SKY - 4.5 - Math.floor(rt() * 3), angle: Math.round(rt() * 360) }));
    if (rt() < 0.6) canopies.push([x + size / 2, y + size / 2, rt() < 0.5 ? 'canopy-a' : 'canopy-b']);
  }
}

// ---------------------------------------------------------------- light
// Shade everywhere under the canopy; the sky gets through over the
// clearing, the stream and the apron's middle, in pools.
p.light(0, 0, W, H, SHADE);
p.pool(48, 68, 11, SUN);
p.pool(52, 37, 9, SUN - 16);
p.pool(40, 22, 10, SUN);
p.pool(48, 8, 7, SUN - 8);
// Inside the sealed door, dark.
p.light(44, 1, 52, 4, 96);

// ---------------------------------------------------------------- the canopy, plants and vines
const r = random(41);
// Canopy over the trees and the trail's edges (not over the clearings).
for (const [x, y, type] of [[33, 52, 'canopy-a'], [62, 56, 'canopy-b'], [66, 25, 'canopy-a'], [22, 44, 'canopy-b'], [40, 46, 'canopy-b'], [76, 40, 'canopy-a'], [18, 30, 'canopy-a'], ...canopies]) {
  placed.push(at(type, x, y, { z: 0, angle: Math.round(r.range(0, 360)) }));
}
// Ferns and bushes along the edges of every open place, not on the way.
const open = (c) => c && !c.wall && !c.door && (c.floorZ ?? 0) < 2 && c.floor !== T.water;
const edge = (x, y) => {
  if (!open(p.get(x, y))) return false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!open(p.get(x + dx, y + dy)) && !p.get(x + dx, y + dy)?.wall) return true;
  return false;
};
for (let y = 2; y < H - 2; y += 2) {
  for (let x = 2; x < W - 2; x += 2) {
    if (!edge(x, y) || r() > 0.55) continue;
    const c = p.get(x, y);
    const type = r.pick(['fern-small', 'fern', 'fern', 'fern-big', 'bush', 'bush-big']);
    placed.push(at(type, x + 0.5, y + 0.5, { z: c.floorZ ?? 0, angle: Math.round(r.range(0, 360)) }));
  }
}
// Bushes along the thicket's top where it faces open ground, so its
// outline against the sky isn't a hedge's straight line.
for (let y = 2; y < H - 2; y++) {
  for (let x = 2; x < W - 2; x++) {
    const c = p.get(x, y);
    if (c.wall || c.side !== T.thicket || (x + y) % 2 || r() > 0.7) continue;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => open(p.get(x + dx, y + dy)))) continue;
    placed.push(at(r() < 0.5 ? 'bush' : 'bush-big', x + 0.5, y + 0.5, { z: c.floorZ - 0.6, angle: Math.round(r.range(0, 360)) }));
  }
}
// The fallen trunk across the stream, west of the stones.
placed.push(at('log', 36, 37, { angle: 80, z: BANK }));
// Vines down from the canopy, and lianas strung between the trees.
for (let k = 0; k < 18; k++) {
  const [cx, cy, size] = trees[k % trees.length];
  const a = r.range(0, Math.PI * 2);
  const d = size / 2 + r.range(0.5, 4);
  const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  if (!p.get(Math.floor(x), Math.floor(y))?.wall) hangings.push({ type: 'vine', from: [x, y, r.range(10, 12)], length: r.range(4, 8) });
}
hangings.push(
  { type: 'vine', from: [37.2, 52, 11], to: [58.8, 56, 10], sag: 3 },
  { type: 'vine', from: [25.7, 44, 12], to: [28.8, 49, 9], sag: 1.5 },
  { type: 'vine', from: [63, 22, 11], to: [78, 13, 9], sag: 2.5 },
);

// The map's edge: a wall round it, and the sky brought down to the
// thicket's top beside it (only there: seal() would do it beside every
// trunk too, cutting them off at the thicket's height).
p.rect(0, 0, W, 1, { wall: T.thicket }).rect(0, H - 1, W, H, { wall: T.thicket });
p.rect(0, 0, 1, H, { wall: T.thicket }).rect(W - 1, 0, W, H, { wall: T.thicket });
p.rect(1, 1, W - 1, H - 1, (x, y, c) => (x > 1 && y > 1 && x < W - 2 && y < H - 2) || c.wall || c.slab || c.ceiling !== 'sky' ? c : { ...c, ceilZ: (c.floorZ ?? 0) + 0.25 });

// ---------------------------------------------------------------- things
const NOT_EASIEST = [2, 3, 4, 5];
const st = (x, y, angle, extra = {}) => at('stormtrooper', x, y, { angle, ...extra });
const list = [
  at('player', 48, 72, { angle: 90 }),
  // A try at a fight in the jungle: a probe droid over the stream, two
  // troopers on the apron, one up on the terrace by the door.
  at('probe-droid', 56, 36, { angle: 270 }),
  st(36, 24, 270), st(58, 21, 270, { skill: NOT_EASIEST }),
  st(48, 8, 270),
  at('med-kit', 45.5, 59.5),
  at('energy-pack', 17.5, 59), at('bush', 30.5, 59, { z: 0, angle: 30 }),
];

export default defineLevel({
  id: 'm0',
  mapLabel: 'M0',
  name: 'YAVIN 4',
  music: 'garrison',
  sky: T.sky,
  skyWrap: 1,
  // Humid air: the far side of the apron is soft and green-grey.
  haze: { color: [104, 118, 92], half: 30 },
  par: 300,
  ...p.build(),
  lights: lamps,
  hangings,
  // Past the map, the jungle goes on over hills: the thicket rising from
  // the edge's height (`low`: not over the map, where the trunks would
  // raise hills of it).
  backdrop: canyonBackdrop(p, { margin: 64, low: true, rim: () => 8, tex: T.thicket, light: 136 }),
  things: [],
  list: [...list, ...placed],
  triggers: [
    { on: 'start', do: [{ action: 'message', text: 'YAVIN 4. A SLICE OF THE JUNGLE.' }] },
    { on: 'enter', tag: 'temple-door', do: [{ action: 'exit' }] },
  ],
});
