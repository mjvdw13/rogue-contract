/**
 * Wading (a floor texture's `wade`, or a tile's own `wade` depth): the floor
 * drawn is the water's surface, and a body standing on it sinks into it by
 * the depth, drawn cut off at the surface (render/sprites.js). The player's
 * eye goes down the same way, and a body's hit box loses its top by as much,
 * so shots go where it shows. Strides in the water splash and slosh, a body
 * coming down into it (a jump, a fall, a step off a bank) or dropping dead
 * in it throws up a bigger splash, and so does a shot that hits it;
 * climbing out onto dry ground pours off with the water's `out`. The
 * splashes are explosions (cosmetic), named by the water's texture.
 */

/** Units a second a body's sink follows the water's depth (wading in off a bank, jumping out). */
const SINK_SPEED = 2.5;
/** A body's feet within this of the floor are in the water there. */
const AT_FLOOR = 0.05;
/** Seconds between splashing strides, walking, and moving faster than RUN (units a second). */
const STRIDE = 0.42;
const RUN_STRIDE = 0.3;
const RUN = 11;
/** Slower than this (units a second) is standing still, as far as the water's concerned. */
const STILL = 0.8;
/** Coming down faster than this (units a second) into the water is a fall, not a step. */
const FALL_SPEED = 6;
/** A body lying dead in water sinks this share of the depth (it lies low; all of it would hide it). */
const DEAD_SINK = 0.5;
/** Seconds after dying in water before the body's splash (it falls first). */
const DEATH_SPLASH = 0.35;

/**
 * The depth of water at (x, y) for a body whose feet are at `z`: 0 on dry
 * ground, on a slab's top, or off the floor.
 * @param {import('./tilemap.js').TileMap} map
 */
export function wadeAt(map, x, y, z) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!map.inBounds(tx, ty)) return 0;
  const i = ty * map.w + tx;
  const d = map.wade[i];
  if (d === 0 || z > map.floorZ[i] + AT_FLOOR) return 0;
  return d;
}

/** The wade spec (its explosions) of the water at (x, y), or null. */
function specAt(map, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!map.inBounds(tx, ty)) return null;
  const k = map.wadeKind[ty * map.w + tx];
  return k >= 0 ? map.wadeSpecs[k] : null;
}

/**
 * Per tick, for the player, monsters and characters (after they've moved
 * and fallen): ease the body's sink toward the water's depth under it, and
 * splash its strides, its coming down into the water and its death there.
 * @param {import('./world.js').World} world
 */
export function waterThink(world, t, dt) {
  const map = world.map;
  const lx = t.wadeX;
  const ly = t.wadeY;
  const lz = t.wadeZ;
  t.wadeX = t.x;
  t.wadeY = t.y;
  t.wadeZ = t.z;
  const depth = wadeAt(map, t.x, t.y, t.z);
  // (The first tick has nowhere it came from: it starts in the water as it stands.)
  if (lx === undefined) {
    t.wade = t.dead ? depth * DEAD_SINK : depth;
    t.wasIn = depth > 0;
    return;
  }
  const target = t.dead ? depth * DEAD_SINK : depth;
  const ease = SINK_SPEED * dt;
  if (t.wade < target) t.wade = Math.min(target, t.wade + ease);
  else if (t.wade > target) t.wade = Math.max(target, t.wade - ease);
  const wasIn = t.wasIn;
  t.wasIn = depth > 0;
  if (depth === 0) {
    // Out of the water onto dry ground (not a jump: the floor under is dry).
    if (wasIn && !t.dead && t.wadeSpec?.out && !(map.inBounds(Math.floor(t.x), Math.floor(t.y)) && map.wade[Math.floor(t.y) * map.w + Math.floor(t.x)] > 0)) {
      world.explode(t.wadeSpec.out, t.x, t.y, t.z);
    }
    t.wadeTime = 0;
    t.wadeDead = 0;
    return;
  }
  const spec = specAt(map, t.x, t.y);
  t.wadeSpec = spec;
  if (!spec) return;
  if (t.dead) {
    // Dropped dead in the water: a splash as the body comes down, once.
    if (t.wadeDead >= 0) {
      t.wadeDead += dt;
      if (t.wadeDead >= DEATH_SPLASH) {
        t.wadeDead = -1;
        world.explode(spec.fall ?? spec.step, t.x, t.y, t.z);
      }
    }
    return;
  }
  const speed = Math.hypot(t.x - lx, t.y - ly) / dt;
  if (!wasIn) {
    // Into the water: from the air (falling fast, a fall), or a step.
    const down = (lz - t.z) / dt;
    world.explode(down > FALL_SPEED ? (spec.fall ?? spec.step) : spec.step, t.x, t.y, t.z);
    t.wadeTime = 0;
    return;
  }
  if (speed < STILL) {
    // (Standing still, the next stride splashes as soon as it moves.)
    t.wadeTime = STRIDE;
    return;
  }
  t.wadeTime += dt;
  const stride = speed > RUN ? RUN_STRIDE : STRIDE;
  if (t.wadeTime >= stride) {
    t.wadeTime = 0;
    world.explode(spec.step, t.x, t.y, t.z);
  }
}

/**
 * A shot that comes down on water at (x, y, z): its splash (and true), or
 * false where there's no water there or it hit higher than the surface.
 * @param {import('./world.js').World} world
 */
export function shotSplash(world, x, y, z) {
  const map = world.map;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!map.inBounds(tx, ty)) return false;
  const i = ty * map.w + tx;
  const k = map.wadeKind[i];
  if (k < 0 || map.wade[i] === 0) return false;
  const surface = map.floorZ[i];
  if (z > surface + 0.2) return false;
  const spec = map.wadeSpecs[k];
  if (!spec.shot) return false;
  world.explode(spec.shot, x, y, surface + 0.02, { dir: [0, 0, 1] });
  return true;
}
