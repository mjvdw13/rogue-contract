import { defineLevel } from '../../engine/defs.js';
import { Painter } from './lib/painter.js';
import { Town } from './lib/town.js';
import { valueNoise, random } from './lib/noise.js';
import { canyonBackdrop } from './lib/backdrop.js';

// MISSION 0: THE OLD TEMPLE, YAVIN 4 (docs/mission0.md). The prologue:
// the Alliance has just moved into the Great Temple, an Imperial survey
// team has a relay on an old temple's summit, and Kyle goes through the
// jungle, into the temple and up it to wipe the uplink. Painted in code
// on the fine grid (1 tile = 0.5 m; the player is 1.7 tall and 1 wide).
// South to north, fifteen areas in a chain:
//
//   ACT 1, THE JUNGLE: 1 the river and the sandbar (the drop-off), 2 the
//   trail, 3 the ravine (over the fallen trunk, or down through it), 4 the
//   survey camp.
//   ACT 2, THE TEMPLES: 5 the shrine's apron (the patrol pinned in its
//   door), 5a its chamber and inner stair, 6 the terrace, 7 the causeway
//   over 7a the swamp, 8 the forecourt.
//   ACT 3, INSIDE: 9 the breach, 10 the lower gallery, 11 the great hall,
//   12 the undercroft, then up in short flights: 13 the cloister (their
//   stores), 14 the upper gallery and the carvings' room, 15 the relay
//   room, out onto 16 the east terrace (the relay, their pad; the Crow).

const W = 240;
const H = 288;
/** The jungle's sky: where the trees' trunks end, in their crowns. */
const SKY = 16;
/** Over the old temple and its forecourt: so it rises over the canopy. */
const TSKY = 60;
/** The light: under the canopy, where the sky gets through, inside the temple. */
const SHADE = 144;
const SUN = 184;
const DARK = 104;
/** Heights (units; 2 to a metre). */
const RIVER = -1;
const BANK = -0.5;
const GROUND = 0;
const RIDGE = 0.5; // the ground north of the trail, the ravine's rims and the camp
const GULLY = -4;
const APRON = 0.25;
const TERRACE = 4.25; // the shrine's terrace, the causeway and the forecourt
const SWAMP = -1;
const UNDER = -1.75; // the undercroft and its passage
const L2 = 10.25; // the upper gallery and the carvings' room
const L3 = 16.25; // the relay room and the east terrace

// ---- Textures (the kit is docs/mission0.md's).
const T = {
  floor: 'jungle-floor',
  moss: 'jungle-moss',
  mud: 'jungle-mud',
  water: 'yavin-water',
  thicket: 'thicket',
  thicketTrunks: 'thicket-trunks',
  thicketFlowers: 'thicket-flowers',
  bark: 'bark',
  block: 'massassi-block',
  face: 'massassi-face',
  flags: 'temple-flags',
  blockGrey: 'massassi-grey',
  faceGrey: 'massassi-grey-face',
  flagsGrey: 'temple-flags-grey',
  sky: 'sky-yavin',
  imp: 'imp-panel',
  impDark: 'imp-panel-dark',
  impFloor: 'imp-floor',
};

const p = new Painter(W, H, { wall: T.thicket });
const kit = new Town(p, { sky: SKY, light: SHADE, wall: T.thicket, roof: T.moss, floor: T.floor, skirt: null, dusty: [] });
const lamps = [];
const hangings = [];
const at = (type, x, y, extra = {}) => ({ type, x, y, ...extra });
const placed = [];
const tag = (x0, y0, x1, y1, name) => p.rect(x0, y0, x1, y1, (x, y, old) => (old.wall ? old : { ...old, tag: name }));

/** Open ground under the trees. */
const ground = (floorZ, floor = T.floor, extra = {}) => kit.street(floorZ, { floor, side: T.mud, ...extra });
/** Open ground by the old temple, under its high sky. */
const high = (floorZ, floor = T.flags, extra = {}) => kit.street(floorZ, { floor, side: T.block, ceilZ: TSKY, ...extra });

// ---------------------------------------------------------------- the jungle's walls
// Everything is undergrowth until something is cut into it: thicket 2 to
// 3 m high, its top uneven, too tall to climb (raised further below).
const thicket = (x, y) => kit.roofCell({ h: 4 + Math.round(valueNoise(x, y, 5, 3) * 4) / 2, wall: T.thicket, roof: T.moss });
p.rect(0, 0, W, H, thicket);

/** A ragged open place: a noise eats into the thicket round a rounded box. */
const blob = (cx, cy, rx, ry, seed, cell) => {
  for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 3; y++) {
    for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (d < 0.8 + valueNoise(x, y, 3, seed) * 0.35) p.set(x, y, cell(x, y, p.get(x, y)));
    }
  }
};

/**
 * A winding way through the thicket along `points`, `half` tiles each
 * side (and up to 1.5 more, by a noise), its ground from `cell(z)` with
 * the height `z` going from `z0` to `z1` along it in steps of 0.25.
 */
const trail = (points, half, z0, z1, seed, cell = (z) => ground(z)) => {
  const segs = [];
  let total = 0;
  for (let k = 1; k < points.length; k++) {
    const [ax, ay] = points[k - 1];
    const [bx, by] = points[k];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, len, from: total });
    total += len;
  }
  const xs = points.map((q) => q[0]);
  const ys = points.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys) - half - 2); y <= Math.max(...ys) + half + 2; y++) {
    for (let x = Math.floor(Math.min(...xs) - half - 2); x <= Math.max(...xs) + half + 2; x++) {
      let best = Infinity;
      let along = 0;
      for (const s of segs) {
        const dx = s.bx - s.ax;
        const dy = s.by - s.ay;
        const t = Math.max(0, Math.min(1, ((x + 0.5 - s.ax) * dx + (y + 0.5 - s.ay) * dy) / (s.len * s.len)));
        const d = Math.hypot(x + 0.5 - (s.ax + dx * t), y + 0.5 - (s.ay + dy * t));
        if (d < best) [best, along] = [d, s.from + t * s.len];
      }
      if (best < half + valueNoise(x, y, 4, seed) * 1.5) p.set(x, y, cell(Math.round((z0 + (z1 - z0) * (along / total)) * 4) / 4));
    }
  }
};

// ================================================================ ACT 1: THE JUNGLE

// ---------------------------------------------------------------- 1. The river and the sandbar
// A broad slow river running east, open to the sky, mist on it. Jan sets
// Kyle down on a sandbar in it; he wades north to the mud bank.
// (Only a stretch of it is open: a long river to wade along is a way to
// go that leads nowhere. Mark, 2026-12-05: make the way on obvious.)
p.rect(136, 246, 212, 286, (x, y, old) => {
  const north = 254 + Math.round(valueNoise(x, 0, 9, 61) * 6);
  const south = 278 + Math.round(valueNoise(x, 0, 7, 63) * 5);
  const west = 140 + Math.round(valueNoise(0, y, 5, 65) * 6);
  const east = 206 - Math.round(valueNoise(0, y, 5, 66) * 6);
  if (x < west || x >= east || y < north - 2 || y > south + 1) return old;
  if (y < north || y > south) return ground(BANK, T.mud);
  return ground(RIVER, T.water);
});
blob(172, 268, 11, 4.5, 67, () => ground(-0.25, T.mud));
// The bank north of the sandbar, a step up onto the trail.
blob(172, 250, 9, 5, 69, () => ground(BANK + 0.25, T.mud));

// ---------------------------------------------------------------- 2. The trail
// The scouts cut it with vibro-axes: north from the river, winding
// between two Massassi trees, rising on root steps to the ravine's rim.
trail([[172, 252], [170, 238], [178, 226], [172, 214], [168, 207]], 3.5, GROUND, RIDGE, 71);
// A pocket west round the first big tree's foot.
blob(158, 233, 8, 6, 73, () => ground(GROUND));
trail([[154, 236], [170, 236]], 2.5, GROUND, GROUND, 75);
// Secret 1: a tunnel through the undergrowth west of the big tree, a bush
// over its mouth, to a nook where someone left a pack.
p.rect(140, 240, 160, 242, ground(GROUND));
p.rect(134, 236, 141, 245, ground(GROUND, T.moss, { secret: true }));

// ---------------------------------------------------------------- 3. The ravine
// A stream in a gully 2 m deep across the way, from a pool under a rock
// face at its west end, running east. Over on a fallen Massassi trunk:
// the one way (fallen blocks on the north bank are the way back up for
// anyone who falls in).
p.rect(96, 186, 228, 212, (x, y, old) => {
  const n = 190 + Math.round(valueNoise(x, 0, 6, 81) * 3);
  const s = 205 + Math.round(valueNoise(x, 0, 6, 83) * 3);
  const rim = x >= 146 && x < 190 ? 3 : 0;
  if (x < 100) return old;
  if (y < n - rim || y > s + rim) return old;
  if (y < n || y > s) return ground(RIDGE);
  if (y === n || y === s) return ground(GULLY + 0.25, T.mud, { side: T.face });
  return ground(GULLY, T.water, { side: T.face });
});
// The fallen trunk across it: a log the width of a corridor, the water
// under it.
p.rect(168, 188, 172, 210, (x, y, old) => (old.floorZ < 0 ? { ...old, slab: { bottom: -0.5, top: RIDGE, floor: T.bark, side: T.bark, ceiling: T.bark } } : old));
// Fallen blocks up the north bank, for anyone who falls in.
kit.stair(146, 184, 152, 199, { up: 'N', top: RIDGE, from: GULLY, rise: 0.5, floor: T.face, side: T.face });
// The rock face at the west end, the pool falling from it; behind it, a
// cave (secret 2): the slab over it is the thicket's top.
p.rect(94, 192, 104, 206, (x, y, old) => (x < 102 ? kit.roofCell({ h: 8, wall: T.thicket, roof: T.moss, extra: { side: T.face } }) : old));
p.rect(92, 195, 102, 202, () => ({ ...ground(GULLY, T.mud, { side: T.face, secret: true }), slab: { bottom: -0.5, top: 8, floor: T.moss, side: T.face, ceiling: T.face, light: 104 } }));

// ---------------------------------------------------------------- 4. The survey camp
// A clearing the team cut and burned, the scorched ring where their
// shuttle set down; two prefab shelters, their gear where they use it.
blob(180, 168, 26, 15, 91, (x, y) => ground(RIDGE, valueNoise(x, y, 4, 93) > 0.55 ? T.mud : T.floor));
// The ground between the ravine's north rim and the camp.
trail([[150, 186], [162, 182], [176, 180]], 3.5, RIDGE, RIDGE, 95);
trail([[170, 188], [174, 180]], 3, RIDGE, RIDGE, 97);
// The shuttle's ring, burned bare.
blob(190, 172, 7, 6, 99, () => ground(RIDGE, T.mud));
/** A prefab shelter: panel walls 2 m high round a room, a doorway in its south side. */
const shelter = (x0, y0, x1, y1, door) => {
  kit.block(x0, y0, x1, y1, { h: RIDGE + 5, wall: T.imp, roof: T.impDark });
  if (!door) return;
  p.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, { floor: T.impFloor, ceiling: 'sky', floorZ: RIDGE, ceilZ: SKY, light: SHADE, side: T.imp, slab: { bottom: RIDGE + 4, top: RIDGE + 5, floor: T.impDark, ceiling: 'imp-ceiling', side: T.imp, light: 152 } });
  kit.arch(door, y1 - 1, door + 3, y1, { h: RIDGE + 5, lintel: 3.5, floorZ: RIDGE, wall: T.imp, roof: T.impDark, floor: T.impFloor, light: 152 });
};
shelter(166, 152, 180, 162, 171);
shelter(196, 154, 206, 162, null);
tag(167, 153, 179, 158, 'datapad');
tag(160, 166, 200, 170, 'say-camp');
// Their path west to the shrine.
trail([[160, 162], [150, 156], [138, 152]], 3, RIDGE, APRON, 101);

// ================================================================ ACT 2: THE TEMPLES

// ---------------------------------------------------------------- 7. The causeway and 7a. the swamp
// A hollow of black water and roots between the shrine and the old
// temple; a raised stone road over it on piers, one span fallen. Off the
// causeway, the way back up is a stair up a buttress to the forecourt.
blob(92, 100, 26, 11, 111, (x, y) => ground(SWAMP, valueNoise(x, y, 3, 113) > 0.6 ? T.mud : T.water, { light: 128 }));
p.rect(72, 88, 112, 92, (x, y, old) => (old.floorZ === SWAMP || old.floorZ === SWAMP + 0.5 ? old : ground(SWAMP, T.water, { light: 128 })));
// Islands of mud and roots.
for (const [cx, cy, rx, ry] of [[74, 104, 4, 3], [106, 98, 4, 2]]) blob(cx, cy, rx, ry, cx, () => ground(SWAMP + 0.5, T.mud, { light: 128 }));
// The causeway: spans (slabs) between piers (solid), 4 m wide.
const PIERS = [[90, 92], [96, 98], [106, 108]];
for (let y = 88; y < 112; y++) {
  const pier = PIERS.some(([a, b]) => y >= a && y < b);
  const gap = y >= 100 && y < 103;
  for (let x = 84; x < 92; x++) {
    if (gap) p.set(x, y, ground(SWAMP, T.water, { light: 128 }));
    else if (pier) p.set(x, y, ground(TERRACE, T.flags, { side: T.block }));
    else p.set(x, y, { ...ground(SWAMP, T.water, { light: 120 }), slab: { bottom: 2, top: TERRACE, floor: T.flags, side: T.block, ceiling: T.block, light: 112 } });
  }
}
// A fallen block from the span, in the water under the gap.
p.rect(86, 100, 90, 102, ground(SWAMP + 1, T.face, { side: T.face, light: 128 }));
// A buttress stair up from the swamp, for anyone who falls in.
kit.stair(74, 88, 78, 95, { up: 'N', top: TERRACE, from: SWAMP, rise: 0.75, floor: T.flags, side: T.block });
tag(84, 104, 92, 112, 'say-causeway');

// ---------------------------------------------------------------- 5. The shrine's apron
// The shrine's pavement, the jungle growing over its edges: moss in
// patches, a Massassi tree come up through it.
p.rect(44, 140, 138, 160, (x, y) => ground(APRON, valueNoise(x, y, 4, 29) > 0.62 ? T.moss : T.flags, { side: T.block }));
p.rect(44, 154, 138, 160, (x, y, old) => (valueNoise(x, y, 3, 31) > 0.55 ? thicket(x, y) : valueNoise(x, y, 3, 33) > 0.5 ? ground(APRON, T.floor) : old));
p.rect(44, 140, 50, 160, (x, y, old) => (valueNoise(x, y, 3, 35) > 0.5 ? thicket(x, y) : old));
tag(120, 146, 138, 156, 'say-shrine');

// ---------------------------------------------------------------- 6. The terrace and 5a. the shrine
// A wall of the temple's blocks 2 m high along the apron's north side,
// its top paved: the terrace. The one way up is through the shrine,
// where the patrol is (Mark, 2026-12-05: one obvious way; the broad stair
// and the fallen corner were ways round it). A few fallen blocks lie at
// its foot, too low to climb by.
kit.block(52, 128, 128, 140, { h: TERRACE, wall: T.block, roof: T.flags });
p.rect(52, 112, 128, 128, ground(TERRACE, T.flags, { side: T.block }));
for (const [x0, y0, x1, y1, h] of [[60, 138, 64, 140, 1], [114, 137, 118, 140, 1.25], [118, 138, 121, 140, 0.75]]) p.rect(x0, y0, x1, y1, ground(APRON + h, T.face, { side: T.face }));
// The shrine stands on the terrace, its front the terrace's face: walls
// of weathered faces up to 5 m, a chamber inside (dark, one shaft of
// light), its door on the apron, a stair up its west wall to an arch out
// onto the terrace's north side.
kit.block(78, 122, 102, 140, { h: 10, wall: T.face, roof: T.flags });
const chamber = (floorZ) => ({ floor: T.flags, ceiling: 'sky', floorZ, ceilZ: SKY, light: SHADE, side: T.block, slab: { bottom: 8, top: 10, floor: T.flags, ceiling: T.face, side: T.face, light: DARK } });
p.rect(80, 124, 100, 138, chamber(APRON));
p.stairs(81, 126, 84, 138, 'N', APRON + 0.5, 0.5, (z) => chamber(Math.min(z, TERRACE)));
p.rect(81, 124, 84, 126, chamber(TERRACE));
p.rect(81, 122, 84, 124, ground(TERRACE, T.flags, { side: T.block, slab: { bottom: TERRACE + 3.5, top: 10, floor: T.flags, side: T.face, ceiling: T.face, light: 128 } }));
lamps.push({ x: 90.5, y: 130.5, radius: 5, light: 64, glint: false });
kit.arch(88, 138, 92, 140, { h: 10, lintel: 4, floorZ: APRON, wall: T.face, roof: T.flags, floor: T.flags, light: 128 });

// ---------------------------------------------------------------- 8. The forecourt
// The old temple's base, under its high sky. The great door is sealed;
// the Imperials' crates and cable run east to their cutting rig and the
// hole they cut in the temple's east flank. Their pad's terrace stands
// over the east end, the relay's beacon on it.
p.rect(24, 72, 176, 88, (x, y) => high(TERRACE, valueNoise(x, y, 4, 121) > 0.6 ? T.moss : T.flags));
p.rect(152, 50, 176, 72, (x, y) => high(TERRACE, valueNoise(x, y, 4, 123) > 0.6 ? T.moss : T.flags));
// Its edges are the temple's kerb: moss over it, the jungle up against it.

// ================================================================ ACT 3: THE OLD TEMPLE
// A ziggurat over 24..152, 8..72: its outer tier 10 m high, the second
// 14 m, its crown 20 m (nobody climbs it: Mark, 2026-12-05, no summit).
// Inside, rooms are the lower storey of a slab whose top is the tier
// over them, as Mos Eisley's houses are; the upper rooms stand on solid
// stone, never over another room (a tile holds one slab).
const FX0 = 24;
const FX1 = 152;
const FY0 = 8;
const FY1 = 72;
const crown = (x, y) => x >= 56 && x < 112 && y >= 16 && y < 52;
const topAt = (x, y) => {
  if (crown(x, y)) return 40;
  const d = Math.min(x - FX0, FX1 - 1 - x, y - FY0, FY1 - 1 - y);
  return d < 6 ? 20 : 28;
};
const stone = (x, y) => ({ floor: T.flags, ceiling: 'sky', floorZ: topAt(x, y), ceilZ: TSKY, light: SUN, side: crown(x, y) ? T.block : T.face });
p.rect(FX0, FY0, FX1, FY1, stone);
/** A room inside: its floor and ceiling, the tier over it. */
/** A column inside: solid up to the tier over it (a wall would stand up through the roof into the high sky). */
const column = (x0, y0, x1, y1) => p.rect(x0, y0, x1, y1, (x, y) => ({ ...stone(x, y), side: T.block }));
const inside = (floorZ, ceilZ, light = DARK, floor = T.flags) => (x, y) => ({
  floor, ceiling: 'sky', floorZ, ceilZ: TSKY, light: SUN, side: T.block,
  slab: { bottom: ceilZ, top: topAt(x, y), floor: T.flags, ceiling: T.block, side: T.face, light },
});

// The great door in the south face, sealed: a recess, the old stone.
p.rect(84, 69, 92, 72, (x, y) => ({ ...high(TERRACE), slab: { bottom: 14, top: 20, floor: T.flags, side: T.face, ceiling: T.face, light: 136 }, tag: 'great-door' }));
p.rect(84, 68, 92, 69, (x, y) => ({ ...stone(x, y), side: T.face }));

// ---------------------------------------------------------------- 9. The breach
p.rect(140, 57, 152, 63, inside(TERRACE, 8, 120));
for (const [x, y, h] of [[141, 57, 1], [149, 62, 1.5], [146, 57, 0.75]]) p.set(x, y, { ...inside(TERRACE + h, 8, 120)(x, y), side: T.face });

// ---------------------------------------------------------------- 10. The lower gallery
// A long passage west, light in through slits high in its south wall
// (pools below them), alcoves off its south side for an ambush.
p.rect(104, 56, 140, 64, inside(TERRACE, 10));
for (const x0 of [112, 126]) p.rect(x0, 64, x0 + 6, 68, inside(TERRACE, 8, 96));
for (let x = 108; x < 140; x += 6) column(x, 56, x + 1, 57);

// ---------------------------------------------------------------- 11. The great hall
// The temple's nave, 12 m high: two rows of columns, the dais at its
// north end, its stair to the upper tiers fallen in.
p.rect(52, 40, 104, 64, inside(TERRACE, 24, 112));
for (let x = 60; x < 100; x += 8) for (const y of [50, 58]) column(x, y, x + 2, y + 2);
p.rect(68, 40, 88, 45, inside(TERRACE + 2, 24, 120));
p.stairs(68, 45, 88, 49, 'N', TERRACE + 0.5, 0.5, (z) => inside(Math.min(z, TERRACE + 2), 24, 120)(70, 46));
for (const [x0, x1, h] of [[74, 78, 3.5], [78, 82, 5], [82, 85, 3]]) p.rect(x0, 40, x1, 42, (x, y) => ({ ...inside(TERRACE + h, 24, 120)(x, y), side: T.face }));
tag(100, 56, 104, 64, 'say-hall');

// ---------------------------------------------------------------- 12. The undercroft
// Down a stair from the hall's west aisle: low halls, knee-deep water,
// roots through the roof, very dark; the Imperials' lamps further apart.
// A passage east, north of the hall, to the stair up to their stores.
p.stairs(40, 52, 52, 58, 'E', UNDER + 0.5, 0.5, (z) => inside(Math.min(z, TERRACE), 8, 96)(46, 54));
p.rect(28, 14, 40, 60, inside(UNDER, 2.75, 88, T.water));
p.rect(40, 14, 52, 50, inside(UNDER, 2.75, 88, T.water));
for (let y = 18; y < 58; y += 7) for (let x = 32; x < 50; x += 7) if (!(x >= 39 && y >= 48)) column(x, y, x + 2, y + 2);
p.rect(52, 28, 104, 32, inside(UNDER, 2.75, 88, T.water));
// Secret 3: a burial niche behind a loose face in the west wall.
p.rect(25, 30, 28, 34, (x, y) => ({ ...inside(UNDER + 0.5, 2.75, 72)(x, y), secret: true }));
tag(28, 14, 40, 24, 'say-undercroft');

// ---------------------------------------------------------------- 13. The cloister
// Up from the passage's east end, eight steps, into the Imperials' stores:
// a square hall of columns, their quarters off its south side. Then up
// in short flights (Mark, 2026-12-05: shorter flights, rooms between).
p.stairs(104, 28, 112, 32, 'E', UNDER + 0.75, 0.75, (z) => inside(Math.min(z, TERRACE), 10, 104)(108, 30));
p.rect(112, 24, 128, 40, inside(TERRACE, 10, 112));
p.rect(112, 30, 132, 40, inside(TERRACE, 10, 112));
for (const [x, y] of [[116, 28], [122, 28], [116, 34], [122, 34]]) column(x, y, x + 2, y + 2);
p.rect(117, 40, 121, 42, inside(TERRACE, 7, 96));
p.rect(113, 42, 125, 50, inside(TERRACE, 7, 96));
tag(104, 28, 108, 32, 'say-cloister');

// ---------------------------------------------------------------- 14. The upper gallery and the carvings' room
// Eight steps up from the cloister's east side to a long gallery; west
// off it, a room of carved faces the Imperials haven't touched.
p.stairs(128, 20, 132, 30, 'N', TERRACE + 0.75, 0.75, (z) => inside(Math.min(z, L2), 16, 112)(130, 25));
p.rect(104, 14, 140, 20, inside(L2, 16, 104));
p.rect(86, 12, 104, 24, inside(L2, 18, 96));
for (const x of [88, 94, 100]) for (const y of [12, 22]) column(x, y, x + 2, y + 2);

// ---------------------------------------------------------------- 15. The relay room
// Eight steps up from the gallery's east end: the relay's generator and
// the operator's post, a doorway east onto their terrace.
p.stairs(136, 20, 140, 30, 'S', L2 + 0.75, 0.75, (z) => inside(Math.min(z, L3), 22, 112)(138, 25));
p.rect(132, 30, 146, 44, inside(L3, 22, 120, T.impFloor));
p.rect(146, 34, 152, 38, inside(L3, L3 + 3, 128));
for (const [x, y] of [[136, 36], [142, 40], [140, 32]]) p.set(x, y, { ...p.get(x, y), tag: 'squad' });
tag(136, 26, 140, 30, 'say-relay');

// ---------------------------------------------------------------- 16. The east terrace
// Partway up the temple's east side, 8 m over the forecourt: a terrace
// the Imperials took for their pad, the relay's mast at its north end,
// the uplink console at its foot. A parapet round its open sides; the
// temple's tiers and crown rise behind it, the canopy below.
p.rect(152, 10, 182, 50, (x, y) => high(L3, valueNoise(x, y, 4, 131) > 0.6 ? T.moss : T.flags));
p.rect(152, 10, 182, 50, (x, y, old) => (x === 181 || y === 10 || y === 49 ? { ...old, floorZ: L3 + 1.75 } : old));
p.rect(168, 17, 170, 19, (x, y, old) => ({ ...old, floorZ: L3 + 1.75, side: T.impDark, tag: 'uplink' }));
tag(160, 28, 176, 40, 'pickup');

// The stone weathered grey in patches (Mark, 2026-12-05: grey to balance
// the green): broad stretches of wall, smaller ones in the paving.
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
  // (Lit as the ground beside the trunk: they stand in its solid tiles,
  // whose light is dark, and read as black wedges.)
  placed.push(at(size >= 7 ? 'tree-roots-big' : 'tree-roots', cx, cy, { z: floorZ, angle: (cx * 37 + cy * 11) % 360, lit: SHADE }));
};
tree(158, 230, 8, GROUND);
tree(188, 220, 6, GROUND);
tree(206, 178, 7, RIDGE);
tree(66, 148, 6, APRON);
tree(40, 104, 7, SWAMP);
tree(150, 108, 6, SWAMP);

// The thicket stands at least 2 m over any ground near it, so nobody
// steps or jumps onto it (not the temple's tiers, which nobody reaches).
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
          if (n && !n.wall && n.side !== T.thicket && (n.floorZ ?? 0) <= TERRACE + 1) near = Math.max(near, n.floorZ ?? 0);
        }
      }
      if (near + 4 > c.floorZ) raise.push([x, y, { ...c, floorZ: near + 4 }]);
    }
  }
  for (const [x, y, c] of raise) p.set(x, y, c);
}

// Thinner trunks out in the undergrowth, a metre or so across, wherever
// the thicket is deep enough round them; canopy over some.
const rt = random(53);
const deep = (x0, y0, x1, y1) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (p.get(x, y)?.wall !== undefined || p.get(x, y)?.side !== T.thicket) return false;
  return true;
};
// Only near where someone can stand: deeper in, nobody sees them, and
// the foliage is most of a frame's models (Mark, frame time).
const reach = new Int16Array(W * H).fill(-1);
{
  let front = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = p.get(x, y);
      if (!c.wall && c.side !== T.thicket && ((c.floorZ ?? 0) < TERRACE + 1 || (c.ceilZ === TSKY && !c.slab && c.floorZ < L3 + 2))) {
        reach[y * W + x] = 0;
        front.push(y * W + x);
      }
    }
  }
  for (let d = 1; front.length; d++) {
    const next = [];
    for (const i of front) {
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j >= 0 && j < W * H && reach[j] < 0) {
          reach[j] = d;
          next.push(j);
        }
      }
    }
    front = next;
  }
}
const canopies = [];
const thin = [];
for (let gy = 2; gy < H - 6; gy += 7) {
  for (let gx = 2; gx < W - 6; gx += 7) {
    const x = gx + Math.floor(rt() * 3);
    const y = gy + Math.floor(rt() * 3);
    const size = rt() < 0.4 ? 3 : 2;
    const far = reach[y * W + x];
    if (far > 20 || !deep(x - 2, y - 2, x + size + 2, y + size + 2)) continue;
    p.pillar(x, y, x + size, y + size, size === 3 ? 1 : 0, { wall: T.bark }, thicket(x, y));
    thin.push([x, y, size, far]);
    placed.push(at('crown', x + size / 2, y + size / 2, { z: SKY - 4.5 - Math.floor(rt() * 3), angle: Math.round(rt() * 360) }));
    if (rt() < 0.6 && far <= 12) canopies.push([x + size / 2, y + size / 2, rt() < 0.5 ? 'canopy-a' : 'canopy-b']);
  }
}

// ---------------------------------------------------------------- light
// Shade everywhere under the canopy; the sky gets through over the
// river, the ravine, the camp and the shrine, in pools. Inside the
// temple, dark, but for the slits' light and the Imperials' lamps.
p.pool(172, 266, 16, SUN + 16);
p.pool(176, 198, 9, SUN - 16);
p.pool(186, 168, 14, SUN);
p.pool(90, 146, 12, SUN);
p.pool(96, 124, 10, SUN);
p.pool(88, 100, 10, SUN - 24);
p.rect(24, 72, 184, 88, (x, y, old) => (old.ceilZ === TSKY && !old.wall ? { ...old, light: SUN } : old));
p.rect(152, 50, 180, 72, (x, y, old) => (old.ceilZ === TSKY && !old.wall ? { ...old, light: SUN } : old));
p.light(152, 10, 182, 50, SUN + 16);
// The slits' light along the gallery and the hall's south side.
for (let x = 108; x < 140; x += 8) lamps.push({ x: x + 0.5, y: 62.5, radius: 3, light: 48, glint: false });
for (let x = 58; x < 104; x += 10) lamps.push({ x: x + 0.5, y: 61.5, radius: 4, light: 40, glint: false });
// The Imperials' work lamps on stands, along their cable.
// (Two more along their path from the camp to the shrine, to show the way.)
const WORK = [[156, 159], [145, 154], [146, 60], [132, 60], [118, 60], [100, 52], [76, 52], [54, 54], [44, 40], [36, 22], [60, 30], [84, 30], [100, 30], [112, 30], [126, 38], [120, 16], [140, 41]];
for (const [x, y] of WORK) {
  const z = p.get(x, y)?.floorZ ?? 0;
  placed.push(at('work-lamp', x + 0.5, y + 0.5, { z, angle: (x * 31 + y * 17) % 360 }));
  lamps.push({ x: x + 0.5, y: y + 0.5, z: z + 2.2, radius: 7, light: 72 });
}
// The relay's beacon, blinking red on the mast, and the pad's lamps.
lamps.push({ x: 172.5, y: 18.5, z: L3 + 9, radius: 6, light: 64, fx: 'blink', tag: 'beacon' });
for (const [x, y] of [[160, 28], [176, 28], [160, 40], [176, 40]]) lamps.push({ x, y, z: L3 + 0.5, radius: 4, light: 48, fx: 'glow', min: 16, sync: 'pad' });

// ---------------------------------------------------------------- the canopy, plants and vines
const r = random(41);
for (const [x, y, type] of [...trees.map(([x, y], k) => [x, y, k % 2 ? 'canopy-b' : 'canopy-a']), ...canopies]) {
  placed.push(at(type, x, y, { z: 0, angle: Math.round(r.range(0, 360)) }));
}
// Ferns and bushes along the edges of every open place in the jungle,
// not on the way.
const open = (c) => c && !c.wall && !c.door && !c.slab && c.ceilZ === SKY && (c.floorZ ?? 0) < 2 && c.floor !== T.water;
const edge = (x, y) => {
  if (!open(p.get(x, y))) return false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!open(p.get(x + dx, y + dy)) && !p.get(x + dx, y + dy)?.wall && p.get(x + dx, y + dy)?.side === T.thicket) return true;
  return false;
};
for (let y = 2; y < H - 2; y += 2) {
  for (let x = 2; x < W - 2; x += 2) {
    if (!edge(x, y) || r() > 0.55) continue;
    const c = p.get(x, y);
    // By the water, sedge; elsewhere ferns, broad leaves, a bush now and
    // then and, rarely, a young tree.
    const wet = c.floor === T.mud || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => p.get(x + dx, y + dy)?.floor === T.water);
    const type = wet && r() < 0.6 ? 'reeds' : r.pick(['fern-small', 'fern', 'fern', 'fern-big', 'broadleaf', 'broadleaf', 'broadleaf-big', 'bush', 'bush-big', 'sapling', 'sapling-tall']);
    placed.push(at(type, x + 0.5, y + 0.5, { z: c.floorZ ?? 0, angle: Math.round(r.range(0, 360)) }));
  }
}
// The floor's detail: fallen leaves in patches over the open jungle
// floor (they hide the tiles' grid); stumps round the clearing the
// survey team cut for their camp; the Massassi's fallen stones and
// column drums near the temple, where the jungle took back its outer
// courts; mossy rocks by the water. The solid ones only on an edge,
// where the ground is wide enough round them not to block the way.
{
  const rd = random(47);
  const roomy = (x, y) => {
    let n = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (open(p.get(x + dx, y + dy)) || openHigh(p.get(x + dx, y + dy))) n++;
    return n >= 24;
  };
  const openHigh = (c) => c && !c.wall && !c.door && !c.slab && c.ceilZ === TSKY && c.floorZ === TERRACE;
  const edgeHigh = (x, y) => openHigh(p.get(x, y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => p.get(x + dx, y + dy)?.side === T.thicket);
  for (let y = 2; y < H - 2; y += 3) {
    for (let x = 2; x < W - 2; x += 3) {
      const c = p.get(x, y);
      if (!open(c) || rd() > 0.32) continue;
      placed.push(at('leaf-litter', x + rd.range(0, 1), y + rd.range(0, 1), { z: c.floorZ ?? 0, angle: Math.round(rd.range(0, 360)) }));
    }
  }
  const solid = (x, y, list, odds) => {
    if (rd() > odds || !roomy(x, y)) return;
    const c = p.get(x, y);
    placed.push(at(rd.pick(list), x + 0.5, y + 0.5, { z: c.floorZ ?? 0, angle: Math.round(rd.range(0, 360)) }));
  };
  for (let y = 2; y < H - 2; y += 2) {
    for (let x = 2; x < W - 2; x += 2) {
      const c = p.get(x, y);
      const camp = x >= 154 && x < 208 && y >= 150 && y < 186;
      const temple = x >= 20 && x < 180 && y >= 70 && y < 160;
      const wet = c?.floor === T.mud || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => p.get(x + dx, y + dy)?.floor === T.water);
      if (edge(x, y) && camp) solid(x, y, ['stump', 'stump', 'stump-big'], 0.45);
      else if (edge(x, y) && temple) solid(x, y, ['massassi-stone', 'massassi-stone-big', 'massassi-drum', 'mossy-rock'], 0.22);
      else if (edgeHigh(x, y)) solid(x, y, ['massassi-stone', 'massassi-stone-big', 'massassi-drum'], 0.12);
      else if (edge(x, y) && wet) solid(x, y, ['mossy-rock', 'mossy-rock-small', 'mossy-rock-small'], 0.3);
      else if (edge(x, y)) solid(x, y, ['mossy-rock-small'], 0.04);
    }
  }
}
// Bushes along the thicket's top where it faces open ground, so its
// outline against the sky isn't a hedge's straight line.
const openAny = (c) => c && !c.wall && !c.door && c.side !== T.thicket;
for (let y = 2; y < H - 2; y++) {
  for (let x = 2; x < W - 2; x++) {
    const c = p.get(x, y);
    if (c.wall || c.side !== T.thicket || (x + y) % 2 || r() > 0.7) continue;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => openAny(p.get(x + dx, y + dy)))) continue;
    placed.push(at(r() < 0.5 ? 'bush' : 'bush-big', x + 0.5, y + 0.5, { z: c.floorZ - 0.6, angle: Math.round(r.range(0, 360)) }));
  }
}
// Vines, each tied to something: down the big trunks' faces from under
// their crowns, down the thin trunks to the thicket's top, lianas strung
// trunk to trunk over the open places, and leafy strands over the
// thicket's edge. (Mark, 2026-12-06: none hanging from the air.)
{
  const rv = random(43);
  const floorAt = (x, y) => p.get(Math.floor(x), Math.floor(y))?.floorZ ?? 0;
  // A point 0.05 out from trunk k's face toward (tx, ty), and the face's
  // way out. Big trunks are octagons: only their four flat faces.
  const face = ([x0, y0, x1, y1], tx, ty, across) => {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const half = (x1 - x0) / 2;
    const flat = half - (half >= 3 ? Math.round((x1 - x0) / 3.5) : half > 1 ? 1 : 0) - 0.5;
    const a = Math.max(-flat, Math.min(flat, across * Math.max(0, flat)));
    // March out from the middle along the face's normal to the first open tile.
    const [nx, ny] = Math.abs(tx - cx) > Math.abs(ty - cy) ? [Math.sign(tx - cx), 0] : [0, Math.sign(ty - cy)];
    let x = cx + ny * a;
    let y = cy + nx * a;
    while (p.get(Math.floor(x), Math.floor(y))?.wall) [x, y] = [x + nx * 0.5, y + ny * 0.5];
    // Back to the edge of that open tile, then 0.05 out.
    if (nx) x = (nx > 0 ? Math.floor(x) : Math.floor(x) + 1) + nx * 0.05;
    else y = (ny > 0 ? Math.floor(y) : Math.floor(y) + 1) + ny * 0.05;
    return [x, y, nx, ny];
  };
  const big = trees.map(([cx, cy, size, z]) => ({ box: [cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2], z, big: true }));
  const small = thin.filter(([, , , far]) => far <= 6).map(([x, y, size]) => ({ box: [x, y, x + size, y + size], z: floorAt(x - 1, y), big: false }));
  // Down the big trunks: six or seven, round all four faces.
  for (const t of big) {
    const [x0, y0, x1, y1] = t.box;
    const n = 6 + Math.floor(rv() * 2);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rv.range(-0.3, 0.3);
      const strip = k % 2 === 1;
      const [x, y, nx, ny] = face(t.box, (x0 + x1) / 2 + Math.cos(a) * 10, (y0 + y1) / 2 + Math.sin(a) * 10, rv.range(-1, 1) * (strip ? 0.2 : 1));
      const z = rv.range(12.5, 14.5);
      const length = z - floorAt(x, y) - rv.range(0.5, 3);
      // Every other one a curtain of leafy strands along the face, a
      // tile wide; the rest bare vines.
      if (strip) hangings.push({ type: 'vine-strands-long', from: [x - ny * 0.75, y - nx * 0.75, z], to: [x + ny * 0.75, y + nx * 0.75, z], length: Math.min(length, 11) });
      else hangings.push({ type: 'vine', from: [x, y, z], length });
    }
  }
  // Shelf fungus low on the big trunks, three or four clusters each.
  for (const t of big) {
    const [x0, y0, x1, y1] = t.box;
    for (let k = 0; k < 4; k++) {
      if (rv() < 0.25) continue;
      const a = rv.range(0, Math.PI * 2);
      const [x, y, nx, ny] = face(t.box, (x0 + x1) / 2 + Math.cos(a) * 10, (y0 + y1) / 2 + Math.sin(a) * 10, rv.range(-1, 1));
      if (floorAt(x, y) > t.z + 1) continue;
      placed.push(at('fungus', x - nx * 0.04, y - ny * 0.04, { z: floorAt(x, y) + rv.range(0.6, 2.4), angle: Math.round((Math.atan2(-ny, nx) * 180) / Math.PI + 360) % 360 }));
    }
  }
  // Down the thin trunks near the way, to just over the thicket.
  for (const t of small) {
    const [x0, y0, x1, y1] = t.box;
    for (let k = 0; k < 3; k++) {
      if (rv() < 0.3) continue;
      const a = rv.range(0, Math.PI * 2);
      const [x, y] = face(t.box, (x0 + x1) / 2 + Math.cos(a) * 10, (y0 + y1) / 2 + Math.sin(a) * 10, rv.range(-1, 1));
      const z = rv.range(10.5, 12);
      const under = floorAt(x, y);
      if (under < z - 2) hangings.push({ type: 'vine', from: [x, y, z], length: z - under - rv.range(0.3, 1.5) });
    }
  }
  // Lianas: from each big trunk to the two nearest others in reach, if
  // nothing stands in the way and its lowest point is well over the ground.
  const all = [...big, ...small];
  const mid = (t) => [(t.box[0] + t.box[2]) / 2, (t.box[1] + t.box[3]) / 2];
  const strung = new Set();
  for (const a of big) {
    const [ax, ay] = mid(a);
    const near = all.filter((b) => b !== a).map((b) => [b, Math.hypot(mid(b)[0] - ax, mid(b)[1] - ay)]).filter(([, d]) => d > 8 && d < 30).sort((u, v) => u[1] - v[1]);
    let made = 0;
    for (const [b] of near) {
      if (made === 2) break;
      const key = [all.indexOf(a), all.indexOf(b)].sort().join();
      if (strung.has(key)) continue;
      const [bx, by] = mid(b);
      const from = [...face(a.box, bx, by, rv.range(-0.6, 0.6)).slice(0, 2), rv.range(10, 12.5)];
      const to = [...face(b.box, ax, ay, rv.range(-0.6, 0.6)).slice(0, 2), rv.range(9.5, 12)];
      const sag = rv.range(2, 4);
      let clear = true;
      for (let i = 1; i < 20 && clear; i++) {
        const f = i / 20;
        const x = from[0] + (to[0] - from[0]) * f;
        const y = from[1] + (to[1] - from[1]) * f;
        const z = from[2] + (to[2] - from[2]) * f - sag * 4 * f * (1 - f);
        const c = p.get(Math.floor(x), Math.floor(y));
        if (!c || c.wall || c.slab || (c.floorZ ?? 0) > z - 2 || c.ceilZ < z + 1) clear = false;
      }
      if (!clear) continue;
      strung.add(key);
      made++;
      hangings.push({ type: 'liana', from, to, sag });
      // And a thin vine or two down from it.
      for (const f of [0.3, 0.6]) {
        if (rv() < 0.5) continue;
        const x = from[0] + (to[0] - from[0]) * f;
        const y = from[1] + (to[1] - from[1]) * f;
        const z = from[2] + (to[2] - from[2]) * f - sag * 4 * f * (1 - f) - 0.1;
        hangings.push({ type: 'vine', from: [x, y, z], length: Math.min(z - floorAt(x, y) - 1, rv.range(2, 5)) });
      }
    }
  }
  // More lianas, strung low across the way (Mark, 2026-12-06): between
  // two trunks either side of open ground, their lowest point 2 to 3.5 m
  // over the path, where you walk under them.
  // (Any trunk near the way will do as an anchor, a little deeper too.)
  const anchors = [...big, ...thin.filter(([, , , far]) => far <= 10).map(([x, y, size]) => ({ box: [x, y, x + size, y + size], z: floorAt(x - 1, y), big: false }))];
  const across = [];
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      const [ax, ay] = mid(anchors[i]);
      const [bx, by] = mid(anchors[j]);
      const d = Math.hypot(bx - ax, by - ay);
      if (d < 7 || d > 24) continue;
      // A quarter of the way or more over open ground.
      let over = 0;
      for (let k = 1; k < 20; k++) {
        const c = p.get(Math.floor(ax + ((bx - ax) * k) / 20), Math.floor(ay + ((by - ay) * k) / 20));
        if (c && !c.wall && !c.slab && c.side !== T.thicket && c.ceilZ === SKY) over++;
      }
      if (over >= 5) across.push([anchors[i], anchors[j], rv()]);
    }
  }
  across.sort((u, v) => u[2] - v[2]);
  let low = 0;
  for (const [a, b] of across) {
    if (low === 40) break;
    const key = `${mid(a)}|${mid(b)}`;
    if (strung.has(key)) continue;
    const [ax, ay] = mid(a);
    const [bx, by] = mid(b);
    const from = [...face(a.box, bx, by, rv.range(-0.6, 0.6)).slice(0, 2), rv.range(9.5, 12)];
    const to = [...face(b.box, ax, ay, rv.range(-0.6, 0.6)).slice(0, 2), rv.range(9.5, 12)];
    let under = -Infinity;
    for (let k = 1; k < 20; k++) {
      const c = p.get(Math.floor(from[0] + ((to[0] - from[0]) * k) / 20), Math.floor(from[1] + ((to[1] - from[1]) * k) / 20));
      if (c && c.side !== T.thicket) under = Math.max(under, c.floorZ ?? 0);
    }
    const sag = (from[2] + to[2]) / 2 - under - rv.range(4, 7);
    let clear = sag > 1;
    for (let i = 1; i < 20 && clear; i++) {
      const f = i / 20;
      const x = from[0] + (to[0] - from[0]) * f;
      const y = from[1] + (to[1] - from[1]) * f;
      const z = from[2] + (to[2] - from[2]) * f - sag * 4 * f * (1 - f);
      const c = p.get(Math.floor(x), Math.floor(y));
      if (!c || c.wall || c.slab || (c.floorZ ?? 0) > z - 0.5 || c.ceilZ < z + 1) clear = false;
    }
    if (!clear) continue;
    strung.add(key);
    low++;
    hangings.push({ type: 'liana', from, to, sag });
    if (rv() < 0.4) {
      const f = rv.range(0.35, 0.65);
      const x = from[0] + (to[0] - from[0]) * f;
      const y = from[1] + (to[1] - from[1]) * f;
      const z = from[2] + (to[2] - from[2]) * f - sag * 4 * f * (1 - f) - 0.1;
      const length = Math.min(z - floorAt(x, y) - 2.2, rv.range(1, 2.5));
      if (length > 0.5) hangings.push({ type: 'vine', from: [x, y, z], length });
    }
  }
  // Leafy strands over the thicket's edge where it faces the way, one
  // every few tiles: tied just under its top, hanging partway down.
  const way = (c) => c && !c.wall && c.side !== T.thicket && c.ceilZ === SKY;
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const c = p.get(x, y);
      if (c.wall || c.side !== T.thicket || (x * 7 + y * 13) % 9) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = p.get(x + dx, y + dy);
        if (!way(n) || c.floorZ - (n.floorZ ?? 0) < 2.5 || rv() < 0.5) continue;
        // The face between them, 0.05 out into the open tile.
        const fx = dx > 0 ? x + 1.05 : dx < 0 ? x - 0.05 : null;
        const fy = dy > 0 ? y + 1.05 : dy < 0 ? y - 0.05 : null;
        const z = c.floorZ - 0.1;
        const len = Math.min(c.floorZ - (n.floorZ ?? 0) - 0.4, rv.range(1.2, 3));
        const w = rv.range(0.6, 0.9);
        const from = fx !== null ? [fx, y + 0.5 - w / 2, z] : [x + 0.5 - w / 2, fy, z];
        const to = fx !== null ? [fx, y + 0.5 + w / 2, z] : [x + 0.5 + w / 2, fy, z];
        hangings.push({ type: 'vine-strands', from, to, length: len });
        break;
      }
    }
  }
}
// The temple overgrown (Mark, 2026-12-06: a few, not a ton): vines down
// from its rooms' ceilings, strands down their walls, and long strands
// spilling over its tiers' faces outside.
{
  const rt2 = random(59);
  const imperial = (c) => c.floor === T.impFloor || c.side === T.imp;
  const room = (c) => c && !c.wall && c.slab && c.ceilZ === TSKY && c.slab.bottom > (c.floorZ ?? 0) + 2 && !imperial(c);
  const outer = (c) => c && !c.wall && !c.slab && c.ceilZ === TSKY;
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 8; y < 74; y++) {
    for (let x = 22; x < 184; x++) {
      const c = p.get(x, y);
      const hash = (x * 7 + y * 13) % 17;
      if (room(c)) {
        const h = c.slab.bottom - c.floorZ;
        // Down from the ceiling, here and there.
        // (Leafy strands, not bare vines: a vine is a line too thin to see
        // in the temple's dark.)
        if (hash === 0 && rt2() < 0.35) {
          const z = c.slab.bottom - 0.05;
          const v = y + rt2.range(0.3, 0.7);
          hangings.push({ type: 'vine-strands', from: [x + 0.1, v, z], to: [x + 0.9, v, z], length: rt2.range(1, h * 0.6) });
        }
        // Down a wall, from the ceiling.
        if ((hash === 5 || hash === 12) && rt2() < 0.5) {
          for (const [dx, dy] of sides) {
            const n = p.get(x + dx, y + dy);
            if (!n || !(n.wall || (n.floorZ ?? 0) >= c.slab.bottom)) continue;
            const fx = dx > 0 ? x + 0.95 : dx < 0 ? x + 0.05 : null;
            const fy = dy > 0 ? y + 0.95 : dy < 0 ? y + 0.05 : null;
            const z = c.slab.bottom - 0.05;
            // (Up to a tile either side, if the wall goes on.)
            const from = fx !== null ? [fx, y + 0.1, z] : [x + 0.1, fy, z];
            const to = fx !== null ? [fx, y + 0.9, z] : [x + 0.9, fy, z];
            hangings.push({ type: 'vine-strands-long', from, to, length: rt2.range(h * 0.5, h - 0.3) });
            break;
          }
        }
      } else if (outer(c) && (hash === 3 || hash === 10) && rt2() < 0.6) {
        // Over a tier's face outside: from its top (or 6 m up) partway down.
        for (const [dx, dy] of sides) {
          const n = p.get(x + dx, y + dy);
          if (!n || n.wall || n.slab || (n.floorZ ?? 0) < (c.floorZ ?? 0) + 6) continue;
          const fx = dx > 0 ? x + 0.95 : dx < 0 ? x + 0.05 : null;
          const fy = dy > 0 ? y + 0.95 : dy < 0 ? y + 0.05 : null;
          const z = Math.min(n.floorZ, c.floorZ + 12) - 0.1;
          const w = rt2.range(0.6, 1);
          const from = fx !== null ? [fx, y + 0.5 - w, z] : [x + 0.5 - w, fy, z];
          const to = fx !== null ? [fx, y + 0.5 + w, z] : [x + 0.5 + w, fy, z];
          hangings.push({ type: 'vine-strands-long', from, to, length: Math.min(z - c.floorZ - 0.5, rt2.range(6, 11)) });
          break;
        }
      }
    }
  }
}
for (const [x, y] of [[30, 20], [36, 34], [44, 23], [44, 42], [34, 52], [64, 30], [88, 30]]) hangings.push({ type: 'vine', from: [x + 0.5, y + 0.5, 2.7], length: 1.6 });

// The map's edge: a wall round it, and the sky brought down to the
// thicket's top beside it (only there: seal() would do it beside every
// trunk too, cutting them off at the thicket's height).
p.rect(0, 0, W, 1, { wall: T.thicket }).rect(0, H - 1, W, H, { wall: T.thicket });
p.rect(0, 0, 1, H, { wall: T.thicket }).rect(W - 1, 0, W, H, { wall: T.thicket });
p.rect(1, 1, W - 1, H - 1, (x, y, c) => (x > 1 && y > 1 && x < W - 2 && y < H - 2) || c.wall || c.slab || c.ceiling !== 'sky' ? c : { ...c, ceilZ: (c.floorZ ?? 0) + 0.25 });

// Last, so nothing above mistakes them for open ground: the thicket's
// face in patches of young trunks and of blossom (Mark, 2026-12-06: more
// texture). (Not the floor: patches of moss or mud show the tile grid.)
p.rect(0, 0, W, H, (x, y, c) => {
  if (c.side === T.thicket && !c.wall) {
    const n = valueNoise(x, y, 7, 91);
    if (n > 0.66) return { ...c, side: T.thicketTrunks };
    if (n < 0.24) return { ...c, side: T.thicketFlowers };
  }
  return c;
});

// ---------------------------------------------------------------- things
// Stand-in fights (docs/mission0.md: placement by skill is a to-do):
// stormtroopers for the survey team's scouts, an officer at the camp and
// one in the hall, probe droids over the open places.
const FROM2 = [2, 3, 4, 5];
const FROM3 = [3, 4, 5];
const FROM4 = [4, 5];
const st = (x, y, angle, extra = {}) => at('stormtrooper', x, y, { angle, ...extra });
const fights = [
  // 2. The trail: two scouts by their bikes.
  st(177, 222, 270), st(171, 214, 270, { skill: FROM2 }),
  // 3. The ravine: a probe droid over the water, a trooper on the far rim.
  at('probe-droid', 186, 198, { angle: 270 }), st(160, 184, 270, { skill: FROM3 }),
  // 4. The camp.
  at('officer', 178, 165, { angle: 270 }), st(166, 172, 0), st(192, 176, 180), st(198, 166, 270, { skill: FROM2 }), st(184, 158, 270, { skill: FROM3 }),
  // 5-6. The apron and the terrace.
  st(56, 146, 0, { skill: FROM2 }), st(70, 124, 270), st(106, 124, 270), st(118, 127, 270, { skill: FROM2 }), st(124, 122, 270, { skill: FROM4 }),
  // 7-8. The causeway's far end and the forecourt.
  at('probe-droid', 100, 104, { angle: 90 }), st(86, 84, 270), st(92, 80, 270, { skill: FROM2 }), st(120, 80, 180), st(140, 78, 180), st(160, 70, 180, { skill: FROM3 }), st(166, 56, 180),
  // 10. The gallery's alcoves.
  st(115, 66, 90, { ambush: true }), st(129, 66, 90, { ambush: true, skill: FROM2 }), st(108, 60, 0, { skill: FROM3 }),
  // 11. The hall.
  at('officer', 78, 43, { angle: 270 }), st(56, 47, 0), st(96, 47, 180), st(64, 62, 0), st(92, 62, 180, { skill: FROM2 }), st(84, 60, 90, { skill: FROM3 }),
  at('probe-droid', 80, 52, { skill: FROM4 }),
  // 12. The undercroft.
  st(34, 30, 270), st(46, 20, 0, { skill: FROM3 }),
  // 13. The cloister and the quarters off it.
  st(120, 26, 270), st(126, 36, 180), st(118, 38, 0, { skill: FROM2 }), st(118, 47, 90, { ambush: true, skill: FROM3 }),
  // 14. The upper gallery and the carvings' room.
  st(124, 16, 180), st(110, 17, 0, { skill: FROM2 }), st(92, 18, 0),
  // 15. The relay room: the operator's officer.
  at('officer', 140, 38, { angle: 90 }), st(135, 33, 0), st(144, 32, 180, { skill: FROM2 }),
  // 16. The terrace.
  at('probe-droid', 170, 30, { angle: 180 }), st(164, 22, 180), st(176, 42, 180, { skill: FROM2 }),
];
const items = [
  at('med-kit', 174.5, 231.5), at('energy-pack', 137.5, 240), at('bush', 151.5, 241, { z: 0, angle: 30 }),
  at('shield-unit', 96, 198.5),
  at('energy-cell', 174.5, 157.5), at('med-kit', 177.5, 156),
  at('med-kit', 90.5, 132.5), at('energy-cell', 96.5, 124),
  at('energy-cell', 62.5, 76.5), at('med-kit', 164.5, 64),
  at('med-kit', 70.5, 41.5), at('energy-pack', 100.5, 44.5),
  at('repeater', 26.5, 32),
  at('shield-unit', 122.5, 46.5), at('med-kit', 97.5, 17.5), at('energy-pack', 134.5, 42.5),
];
// The survey team's gear, each piece where it's used.
const dress = [
  // The camp: crates of samples, the generator by the shelters, the field
  // comm set that can't reach orbit through the canopy, their bedrolls.
  at('terminal', 174, 154, { angle: 270 }), at('comm-unit', 184, 170, { angle: 200 }),
  at('farm-generator', 202, 168, { angle: 90 }), at('supply-crate', 162, 170), at('supply-crate', 163.3, 171.2),
  at('supply-crate', 196, 178), at('bedroll', 170, 159.5, { angle: 0 }), at('bedroll', 176, 159.5, { angle: 0 }),
  at('work-lamp', 186, 162, { angle: 200 }),
  // The forecourt: their crates, a cable reel, the cutting rig at the breach.
  at('supply-crate', 128, 76), at('supply-crate', 129.3, 77.4), at('supply-crate', 144, 82),
  at('ds-cable-reel', 156, 66, { angle: 30 }), at('farm-generator', 160, 60, { angle: 0 }),
  // The hall: their base, crates and cots by the columns.
  at('supply-crate', 62, 44), at('supply-crate', 63.4, 42.8), at('bedroll', 94, 44, { angle: 90 }), at('bedroll', 97, 44, { angle: 90 }),
  // The cloister: their stores; the quarters: bedrolls.
  at('supply-crate', 114, 26), at('supply-crate', 115.3, 27.2), at('supply-crate', 126, 26), at('supply-crate', 114, 38),
  at('bedroll', 115, 44, { angle: 0 }), at('bedroll', 115, 47, { angle: 0 }), at('bedroll', 123, 44, { angle: 180 }),
  // The relay room: its generator and the operator's post.
  at('farm-generator', 143, 42, { angle: 0 }), at('terminal', 134, 31.5, { angle: 270 }),
  // The terrace: the relay, crates by the pad.
  at('sensor-mast', 172.5, 18.5), at('sensor-dish', 172.5, 18.5, { z: L3 + 8.1 }),
  at('supply-crate', 156, 44), at('supply-crate', 157.3, 45.2), at('work-lamp', 158, 14, { angle: 45 }),
];
// The patrol: three Rebel troopers holding the shrine's door (stand-ins
// until there's a Rebel sheet).
const patrol = [
  at('rebel-sergeant', 90.5, 135.5, { tag: 'sergeant', talk: [
    "Katarn? Dodonna said he'd send someone. I thought he meant troops.",
    'They came over the causeway from the old temple. Their relay is up on its east side.',
    'Up the stair at the back. We hold the door.',
  ] }),
  at('rebel-trooper', 86.5, 131.5, { talk: ["Took one in the leg. I'll live."] }),
  at('rebel-trooper', 94.5, 133.5, { talk: ['There are more of them than the commander thinks.'] }),
];
// The jungle's sounds (unseen sources, decor.js `amb-*`): insects all
// over the jungle, 40 tiles apart (two to four in earshot at once, so
// they don't fill the 18 voices); flocks of birds in the canopy over
// each fight and east of the terrace, calling, and bursting out of the
// trees at the first shots; the river at the start and the ravine's stream;
// frogs in the swamp; drips in the undercroft; wind on the east terrace.
// None of the outside ones within 34 tiles of the temple's rooms: sound
// carries through stone here, so they'd be heard indoors.
const sounds = [];
for (let y = 110; y <= 270; y += 40) {
  for (let x = 60 + ((y / 40) % 2) * 20; x <= 220; x += 40) sounds.push(at('amb-insects', x, y));
}
sounds.push(
  ...[[176, 238], [172, 214], [130, 214], [196, 194], [178, 168], [150, 150], [100, 152], [62, 150], [118, 104], [200, 120], [196, 20]].map(([x, y]) => at('amb-birds', x, y)),
  ...[[150, 268], [178, 266], [202, 266]].map(([x, y]) => at('amb-river', x, y)),
  ...[[120, 199], [170, 199], [212, 199]].map(([x, y]) => at('amb-river', x, y)),
  ...[[82, 100], [104, 98]].map(([x, y]) => at('amb-frogs', x, y)),
  ...[[34, 22], [46, 40], [32, 54], [76, 30]].map(([x, y]) => at('amb-drips', x, y)),
  at('amb-wind', 168, 30),
);
// Wildlife that darts off as you come near (npcs/wildlife.js): scurriers
// where there's water or food, lizards basking on the temple's warm stone.
const wildlife = [
  // The sandbar and the trail: scurriers at the water's edge and the bend.
  at('scurrier', 164.5, 266.5, { angle: 200 }), at('scurrier', 180.5, 268.5, { angle: 30 }), at('scurrier', 168, 232, { angle: 120 }),
  // The camp: after the survey team's stores.
  at('scurrier', 160, 173, { angle: 0 }), at('scurrier', 197, 180, { angle: 150 }),
  // The apron, the forecourt and the east terrace: lizards on the stone.
  at('lizard', 60, 140, { angle: 60 }), at('lizard', 134, 80, { angle: 300 }), at('lizard', 150, 74, { angle: 200 }),
  at('lizard', 180, 36, { angle: 90 }),
];
const list = [
  at('player', 172, 270, { angle: 90 }),
  ...fights, ...items, ...dress, ...patrol, ...sounds, ...wildlife,
];

// Past the map, the jungle goes on over hills: the thicket rising from
// the edge's height (`low`: not over the map, where the trunks would
// raise hills of it). Far off east, the temple the Alliance has moved
// into stands over the canopy: four stepped tiers and a crown of grey
// stone, in a low stretch of jungle cut out of the hills so it shows
// from the east terrace (they're ten kilometres away; this is 86 tiles,
// or the haze would hide it). Its tiers are heights in the backdrop, as
// models aren't drawn past the first wall.
const backdrop = canyonBackdrop(p, { margin: 64, low: true, rim: () => 8, tex: T.thicket, light: 136 });
{
  const GT = { x: 262, y: 24 }; // its centre
  const FLAT = 13; // the canopy round it
  const tiers = [[19, 15, 11], [14.5, 11.5, 10], [10.5, 8, 8.5], [6.5, 5.5, 7.5], [3.5, 3.5, 3]]; // half widths east-west, north-south, height
  const cw = backdrop.w + 1;
  for (let j = 0; j <= backdrop.h; j++) {
    for (let i = 0; i <= backdrop.w; i++) {
      const x = backdrop.x + i * backdrop.cell;
      const y = backdrop.y + j * backdrop.cell;
      const k = j * cw + i;
      // The low stretch: flat canopy within 30 tiles (an oval, longer
      // west towards the terrace), rising back into the hills over 24.
      const d = Math.hypot((x - GT.x) / 1.6, y - GT.y);
      const flat = FLAT + (valueNoise(x, y, 6, 9) - 0.5) * 2;
      if (d < 30) backdrop.heights[k] = Math.min(backdrop.heights[k], flat);
      else if (d < 54) backdrop.heights[k] = Math.min(backdrop.heights[k], flat + ((d - 30) / 24) ** 2 * 40);
      // The tiers, each standing on the last.
      let z = FLAT;
      for (const [hx, hy, h] of tiers) {
        if (Math.abs(x - GT.x) > hx || Math.abs(y - GT.y) > hy) break;
        z += h;
      }
      if (z > FLAT) backdrop.heights[k] = z;
    }
  }
  backdrop.areas = [{ x: GT.x - 20, y: GT.y - 16, w: 40, h: 32, tex: T.blockGrey }];
}

export default defineLevel({
  id: 'm0',
  mapLabel: 'M0',
  name: 'THE OLD TEMPLE',
  music: 'garrison',
  sky: T.sky,
  skyWrap: 1,
  // Humid air: the far side of the clearing is soft and green-grey.
  haze: { color: [104, 118, 92], half: 48, indoors: true },
  // Lazy air (Mark, 2026-12-05: floating jungle particles, not rain):
  // pollen and seed fluff drifting on a light breeze, a few motes glowing
  // green in the shade. None inside the temple: its rooms are under a slab.
  weather: [
    { type: 'pollen', count: 120, range: 9, z: [0.3, 4], drift: [0.25, 0.08], wind: [0.22, 0.1, 0] },
    { type: 'jungle-mote', count: 12, range: 8, z: [0.4, 2.5], drift: [0.12, 0.05] },
  ],
  par: 600,
  navReach: 120,
  ...p.build(),
  lights: lamps,
  hangings,
  backdrop,
  things: [],
  list: [...list, ...placed],
  triggers: [
    // The drop-off: Jan sets Kyle down on the sandbar and goes east down the river.
    { on: 'start', do: [
      { action: 'fly', thing: 'moldy-crow-inbound', path: [[172, 261, 2, 90, 0], [173, 261, 7, 80, 2.5], [196, 264, 18, 20, 4], [238, 270, 30, 0, 4]] },
      { action: 'message', text: "DODONNA: AN IMPERIAL SURVEY TEAM AT THE OLD TEMPLE, KATARN, AND A RELAY ON THE TEMPLE ITSELF. IF THEY REPORT WHAT THEY'VE SEEN, WE LOSE THIS MOON. I SENT A PATROL. THEY STOPPED ANSWERING AN HOUR AGO." },
    ] },
    { on: 'enter', tag: 'say-camp', do: [{ action: 'message', text: "JAN: THAT'S THEIR CAMP. THEIR SHUTTLE'S GONE: THEY'RE WAITING TO BE COLLECTED." }] },
    { on: 'enter', tag: 'datapad', do: [{ action: 'message', text: "SURVEY LOG: 'TRANSPORTS SIGHTED, BEARING 080. FIELD SET CAN'T CLEAR THE CANOPY: RELAY RAISED ON THE OLD TEMPLE'S EAST TERRACE, BY OUR PAD; UPLINK AT THE NEXT WINDOW. ROUTE: THE CAUSEWAY BY THE SHRINE. WE CUT IN AT THE EAST FLANK.'" }] },
    { on: 'enter', tag: 'say-shrine', do: [{ action: 'message', text: 'BLASTER FIRE AHEAD: THE PATROL, PINNED IN THE SHRINE.' }] },
    { on: 'enter', tag: 'say-causeway', do: [{ action: 'message', text: "JAN: THERE'S YOUR TEMPLE. THE RED LIGHT ON ITS EAST SIDE IS THEIR RELAY." }] },
    { on: 'enter', tag: 'great-door', do: [{ action: 'message', text: 'THE GREAT DOOR: SEALED A THOUSAND YEARS. THE IMPERIALS\' CABLE RUNS EAST, ROUND THE FLANK.' }] },
    { on: 'enter', tag: 'say-hall', do: [{ action: 'message', text: "JAN: THEY'VE MOVED IN. FOLLOW THE CABLE, IT GOES WHERE THEY GO." }] },
    { on: 'enter', tag: 'say-undercroft', do: [{ action: 'message', text: 'THE CABLE RUNS EAST, UNDER THE HALL.' }] },
    { on: 'enter', tag: 'say-cloister', do: [{ action: 'message', text: "JAN: THEIR PAD'S ON THE TEMPLE'S EAST SIDE, PARTWAY UP. KEEP CLIMBING." }] },
    { on: 'enter', tag: 'say-relay', do: [{ action: 'message', text: 'THE RELAY ROOM. DAYLIGHT THROUGH THE DOOR EAST: THEIR TERRACE.' }] },
    // The uplink: wiping it kills the beacon and brings the last squad out
    // of the relay room behind you; Jan comes in at once, and the level ends when Kyle
    // reaches the Crow.
    { on: 'use', tag: 'uplink', do: [
      { action: 'setFlag', flag: 'uplink' },
      { action: 'setLight', tag: 'beacon', light: 0 },
      { action: 'message', text: "UPLINK ABORTED. SURVEY LOG WIPED. JAN: THAT'S THEIR RELAY DOWN. I'M COMING IN. HOLD THE PAD." },
      { action: 'spawn', thing: 'stormtrooper', tag: 'squad', fog: false },
      { action: 'sound', id: 'crow-engine' },
      { action: 'fly', thing: 'moldy-crow-inbound', path: [[214, 96, 40, 120, 0], [196, 62, 30, 140, 5], [174, 40, 22, 170, 4], [168, 34, L3, 180, 3.5]], then: [
        { action: 'setFlag', flag: 'crow-down' },
        { action: 'sound', id: 'crow-land' },
        { action: 'message', text: 'DODONNA: GOOD WORK, KATARN. COME AND SEE ME. I MAY HAVE SOMETHING ON TATOOINE.' },
      ] },
    ] },
    { on: 'enter', tag: 'pickup', if: 'crow-down', do: [{ action: 'exit' }] },
  ],
});
