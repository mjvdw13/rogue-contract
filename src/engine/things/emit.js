// A decoration's `emit`: bursts of particles it gives off while it stands
// (embers off a fire, steam off a vent). Cosmetic, so it uses the
// particles' own RNG and the game plays out the same.
import { flagsAllow } from '../world/triggers.js';

/** How near the player (tiles, each way) emitters run: beyond it their particles would be specks. */
export const EMIT_RANGE = 32;

/** A number, or one picked at random in [min, max]. */
const between = (rng, v) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * rng.next() : v);

/**
 * Each of `t.def.emit` gives off its burst every `every` seconds (the first
 * at a random point in the first wait), from `at` in the thing's own frame
 * (as its model is built: x ahead at angle 0, y to its right, z up),
 * turned and scaled with it; a `dir` turns with it too. A burst with a
 * `sound` plays it from the thing each time. A burst with `if` or `unless`
 * (story flags) goes off only while the flags allow. A bobbing thing's
 * bursts start where its bob carries it, unless the burst has `bob: false`
 * (bubbles round something bobbing in water start at the surface). Not once it's dead,
 * nor while the player is more than EMIT_RANGE away.
 */
export function emitThink(world, t, dt) {
  const list = t.def.emit;
  if (!list || t.dead) return;
  const pt = world.player;
  if (Math.abs(pt.x - t.x) > EMIT_RANGE || Math.abs(pt.y - t.y) > EMIT_RANGE) return;
  const rng = world.particles.rng;
  if (!t.emitWait) t.emitWait = list.map((e) => rng.next() * between(rng, e.every));
  // (Startled and resting: quiet, as birds are once they've flown.)
  const resting = t.restUntil > world.time;
  for (let i = 0; i < list.length; i++) {
    if ((t.emitWait[i] -= dt) > 0) continue;
    const e = list[i];
    t.emitWait[i] = between(rng, e.every);
    if (resting || ((e.if !== undefined || e.unless !== undefined) && !flagsAllow(world.flags, e))) continue;
    fireBurst(world, t, e);
  }
}

/** Give off one burst `e` (its particles from `at` in the thing's frame, and its sound) from thing `t`. */
function fireBurst(world, t, e) {
  const c = Math.cos(t.angle ?? 0);
  const s = Math.sin(t.angle ?? 0);
  const k = t.def.scale ?? 1;
  const [ax, ay, az] = e.at ?? [0, 0, 0];
  const dir = e.dir && [e.dir[0] * c - e.dir[1] * s, e.dir[0] * s + e.dir[1] * c, e.dir[2]];
  if (e.type) world.particles.burst(e.type, t.x + (ax * c - ay * s) * k, t.y + (ax * s + ay * c) * k, t.z + (e.bob === false ? 0 : (t.bobZ ?? 0)) + az * k, { ...e, dir });
  if (e.sound) world.playSoundFrom(e.sound, t);
}

/**
 * A shot or a blast at (x, y): every decoration with a `startle` within
 * its `radius` of it, near the player and not resting, gives off its
 * `bursts` and `sound` once (a flock bursting out of the canopy), then
 * rests `rest` seconds (or [min, max]): no startle, and its `emit` quiet.
 * Cosmetic, on the particles' own dice.
 */
export function startleNear(world, x, y) {
  const list = world.startlers;
  if (!list.length) return;
  const pt = world.player;
  const rng = world.particles.rng;
  for (const t of list) {
    if (t.dead || t.removed || t.restUntil > world.time) continue;
    if (Math.abs(pt.x - t.x) > EMIT_RANGE || Math.abs(pt.y - t.y) > EMIT_RANGE) continue;
    const st = t.def.startle;
    const dx = t.x - x;
    const dy = t.y - y;
    if (dx * dx + dy * dy > st.radius * st.radius) continue;
    t.restUntil = world.time + between(rng, st.rest ?? 30);
    for (const b of st.bursts ?? []) fireBurst(world, t, b);
    if (st.sound) world.playSoundFrom(st.sound, t);
  }
}
