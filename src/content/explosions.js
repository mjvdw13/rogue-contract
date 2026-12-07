import { defineExplosion } from '../engine/defs.js';

// Explosions (PLAN.md Phase 1b T step 5f): styles made of particles, set off
// by id: things' `death.explosion`, projectiles' `explosion`, the `explode`
// trigger action, or `world.explode(id, x, y, z)` from code. Only for looks:
// damage is the exploder's own (`explode`, `splash`). Bursts without a `dir`
// face out of whatever the explosion hit (all round in mid-air); `'up'` rises.
// Mind the caps: 150 discs (fire and smoke) and 1000 points in all.

export default [
  // A rocket's burst: a small fireball, sparks, a few smoking chunks, embers
  // and a puff of dark smoke once the fire's gone.
  defineExplosion({
    id: 'small',
    light: { radius: 5, light: 112, time: 0.45 },
    shake: { amount: 0.35, time: 0.4, radius: 8 },
    particles: [
      { type: 'fire', count: 10, speed: [0.5, 2.5], radius: 0.15 },
      { type: 'spark', count: 10, speed: [3, 7] },
      { type: 'debris', count: 5, speed: [3, 6] },
      { type: 'ember', count: 10, speed: [0.5, 1.5], dir: 'up', spread: 0.8, delay: 0.1, over: 0.4 },
      { type: 'blast-smoke', count: 6, speed: [0.2, 0.6], radius: 0.25, dir: 'up', spread: 1, delay: [0.15, 0.25], over: 0.4 },
    ],
  }),
  // A fuel barrel or a probe droid going up: everything bigger, with
  // shrapnel, smoke that keeps coming for a while, and a second, smaller
  // blast (`secondary`) going off beside it a moment later.
  defineExplosion({
    id: 'large',
    light: { radius: 7, light: 128, time: 0.6 },
    shake: { amount: 0.6, time: 0.5, radius: 12 },
    particles: [
      { type: 'fire', count: 22, speed: [0.8, 4], radius: 0.3 },
      { type: 'spark', count: 16, speed: [3, 9] },
      { type: 'debris', count: 8, speed: [3, 8] },
      { type: 'shrapnel', count: 16, speed: [2, 6] },
      { type: 'ember', count: 20, speed: [0.5, 2], dir: 'up', spread: 0.9, delay: 0.15, over: 0.8 },
      { type: 'blast-smoke', count: 12, speed: [0.2, 0.8], radius: 0.4, dir: 'up', spread: 1, delay: [0.2, 0.35], over: 0.8 },
    ],
    then: [{ explosion: 'secondary', delay: [0.2, 0.3], offset: [0.6, 0.9], z: 0.2 }],
  }),
  // Something really big going up: a hard white pop, a shock of hot streaks
  // racing out along the floor, a fireball that punches out to fill a hall
  // (4 tiles wide and high) and stops short, shrapnel flung hard, a cloud
  // of smoke after it, and a second, smaller blast (`secondary`) beside it.
  // It shakes the view the hardest.
  defineExplosion({
    id: 'extra-large',
    light: { radius: 10, light: 160, time: 0.5 },
    shake: { amount: 1, time: 0.6, radius: 16 },
    particles: [
      { type: 'blast-flash', count: 3, speed: [0, 0.5], radius: 0.3, z: 1 },
      { type: 'blast-streak', count: 60, speed: [12, 20], dir: 'ring', z: 0.1 },
      { type: 'fireball', count: 15, speed: [10, 18], radius: 0.4, dir: [0, 0, 1], spread: 2, z: 1 },
      { type: 'fireball', count: 6, speed: [3, 6], radius: 0.4, dir: 'up', spread: 1, z: 0.6, delay: 0.08, over: 0.15 },
      { type: 'spark', count: 16, speed: [8, 15] },
      { type: 'debris', count: 6, speed: [5, 11] },
      { type: 'shrapnel', count: 16, speed: [6, 12] },
      { type: 'ember', count: 20, speed: [0.5, 2], dir: 'up', spread: 0.9, delay: 0.15, over: 0.8 },
      { type: 'smoke-cloud', count: 9, speed: [0.5, 2], radius: 1, dir: [0, 0, 1], spread: 2, z: 1.5, delay: [0.35, 0.5], over: 0.5 },
    ],
    then: [{ explosion: 'secondary', delay: [0.2, 0.3], offset: [0.6, 0.9], z: 0.2 }],
  }),
  // The second, smaller blast beside a `large` or `extra-large` one: a
  // fireball, a few sparks and embers. The first blast already threw the
  // shrapnel and the smoke.
  defineExplosion({
    id: 'secondary',
    light: { radius: 4, light: 96, time: 0.35 },
    shake: { amount: 0.25, time: 0.3, radius: 8 },
    particles: [
      { type: 'fire', count: 7, speed: [0.5, 2.5], radius: 0.15 },
      { type: 'spark', count: 8, speed: [3, 7] },
      { type: 'ember', count: 8, speed: [0.5, 1.5], dir: 'up', spread: 0.8, delay: 0.1, over: 0.3 },
    ],
  }),
  // Bossk's concussion blast, after Dark Forces' own (CONCEXP): all blue.
  // A white dome flashes, a flat streak runs out along what it hit, a column
  // of thin blue-white flame shoots out of it with a ripple at its foot, and
  // breaks up into wisps. No fire, so no smoke. The column stands about
  // 3.3 tall, as DF's (123 px against its 66 px trooper).
  defineExplosion({
    id: 'concussion',
    light: { radius: 6, light: 100, time: 0.35 },
    shake: { amount: 0.45, time: 0.4, radius: 10 },
    particles: [
      { type: 'fire-blue', count: 16, speed: [0, 0.5], radius: 0.4, z: 0.1 },
      { type: 'conc-streak', count: 36, speed: [7, 12], dir: 'ring' },
      { type: 'conc-ripple', count: 60, speed: [2, 3.5], dir: 'ring', delay: 0.06 },
      { type: 'conc-flame', count: 130, speed: [4, 8], radius: 0.25, dir: 'up', spread: 0.06, delay: 0.1, over: 0.45 },
      { type: 'ion-spark', count: 20, speed: [4, 8], dir: 'up', spread: 0.25, delay: 0.05, over: 0.25 },
      { type: 'conc-wisp', count: 36, speed: [2.5, 5], radius: 0.15, dir: 'up', spread: 0.2, z: 1.6, delay: 0.25, over: 0.4 },
    ],
  }),
  // A droid or a panel shorting out: sparks, a crackle and a wisp of smoke.
  defineExplosion({
    id: 'sparks',
    light: { radius: 3, light: 64, time: 0.2 },
    shake: { amount: 0.1, time: 0.2, radius: 4 },
    particles: [
      { type: 'spark', count: 30, speed: [2, 6] },
      { type: 'ion-spark', count: 16, speed: [3, 7] },
      { type: 'smoke-wisp', count: 6, speed: [0.2, 0.5], radius: 0.1, dir: 'up', spread: 1, delay: 0.1, over: 0.5 },
    ],
  }),
  // A blast on sand or rock: a little fire, a spray of grit and a cloud of dust.
  defineExplosion({
    id: 'dirt',
    light: { radius: 5, light: 96, time: 0.35 },
    shake: { amount: 0.3, time: 0.4, radius: 8 },
    particles: [
      { type: 'fire', count: 6, speed: [0.5, 2], radius: 0.1 },
      { type: 'rock-chip', count: 30, speed: [2, 6] },
      { type: 'dust-puff', count: 14, speed: [0.6, 2], radius: 0.3, dir: 'up', spread: 1, over: 0.2 },
      { type: 'blast-smoke', count: 3, speed: [0.2, 0.5], radius: 0.2, dir: 'up', spread: 1, delay: 0.15, over: 0.3 },
      { type: 'debris', count: 3, speed: [3, 6] },
    ],
  }),
  // Water (a floor texture's `wade`): a stride splashing through it, a
  // sound and a few drops round the feet ...
  defineExplosion({
    id: 'wade-step',
    sound: 'wade-step',
    particles: [{ type: 'water-drop', count: 6, speed: [0.8, 2], radius: 0.3, dir: 'up', spread: 0.7 }],
  }),
  // ... climbing out of it onto the bank: water pouring off, a few drops ...
  defineExplosion({
    id: 'wade-out',
    sound: 'wade-out',
    particles: [{ type: 'water-drop', count: 4, speed: [0.3, 1], radius: 0.3, dir: 'up', spread: 0.9 }],
  }),
  // ... a shot coming down on it: a spout of drops straight up ...
  defineExplosion({
    id: 'water-hit',
    sound: 'water-hit',
    particles: [
      { type: 'water-drop', count: 12, speed: [1.5, 4], dir: 'up', spread: 0.35 },
      { type: 'water-spray', count: 2, speed: [0.3, 0.8], dir: 'up', spread: 0.5 },
    ],
  }),
  // ... and something coming down into it from a jump or a fall, or
  // dropping dead in it: a sheet of drops all round and spray.
  defineExplosion({
    id: 'water-fall',
    sound: 'splash-in',
    particles: [
      { type: 'water-drop', count: 28, speed: [1.5, 4.5], radius: 0.4, dir: 'up', spread: 0.8 },
      { type: 'water-spray', count: 6, speed: [0.5, 1.5], radius: 0.3, dir: 'up', spread: 0.7 },
    ],
  }),
];
