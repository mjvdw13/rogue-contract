import test from 'node:test';
import assert from 'node:assert/strict';
import content from '../src/content/index.js';
import { Registry } from '../src/engine/registry.js';
import { validateContent } from '../src/engine/validate.js';
import { defineTexture } from '../src/engine/defs.js';
import { buildLevel } from '../src/engine/world/level.js';
import { World } from '../src/engine/world/world.js';
import { Rng } from '../src/engine/core/rng.js';
import { registry, room, makeWorld, run, mockInput, headlessRenderer } from './helpers.js';

// Water to wade in (a floor texture's `wade`, world/water.js): bodies sink
// into it, the eye goes down, strides, falls and shots splash.

const WATER = registry.textures.get('yavin-water');
const LEGEND = {
  '.': { floor: 'imp-floor', ceiling: 'imp-ceiling', ceilZ: 4, light: 160 },
  w: { floor: 'yavin-water', ceiling: 'imp-ceiling', ceilZ: 4, light: 160 },
  h: { floor: 'yavin-water', ceiling: 'imp-ceiling', ceilZ: 4, light: 160, wade: 0.2 },
  d: { floor: 'yavin-water', ceiling: 'imp-ceiling', ceilZ: 4, light: 160, wade: 0 },
};
// A dry strip down the west side, water to the east of it.
const POOL = ['##############', '#...wwwwwwwww#', '#...wwwwwwwww#', '#...wwwwwwwww#', '#...wwwwwwwww#', '#...wwwwwwwww#', '##############'];
const pool = (things = ['', '', '', '      >'], extra = {}) => room(POOL, things, { legend: LEGEND, ...extra });

/** Every explosion the world sets off, by id. */
const watch = (w) => {
  const ids = [];
  const explode = w.explode.bind(w);
  w.explode = (id, ...rest) => {
    ids.push(id);
    return explode(id, ...rest);
  };
  return ids;
};
const count = (ids, id) => ids.filter((x) => x === id).length;

test('a water texture makes its tiles water as deep as it says, and a tile can change the depth or make it dry', () => {
  const level = room(['#####', '#.wh#', '#d..#', '#####'], ['', ' >'], { legend: LEGEND });
  const { map, errors } = buildLevel(registry, level);
  assert.deepEqual(errors, []);
  const at = (x, y) => map.wade[y * map.w + x];
  assert.equal(at(1, 1), 0, 'dry floor');
  assert.equal(at(2, 1), WATER.wade.depth);
  assert.equal(at(3, 1), Math.fround(0.2));
  assert.equal(at(1, 2), 0, 'water with a depth of 0 is dry');
  assert.ok(map.wadeKind[1 * map.w + 2] >= 0, 'with its splashes');
});

test('a trooper standing in water is that deep in it, one on dry ground is not, and the dead lie lower than they stand', () => {
  const w = makeWorld(pool(['', ' >'], {}), { noMonsters: true });
  const wet = w.spawn('sandtrooper', 8.5, 4.5, 180);
  const dry = w.spawn('sandtrooper', 2.5, 4.5, 0);
  run(w, mockInput(), 0.1);
  assert.equal(wet.wade, WATER.wade.depth);
  assert.equal(dry.wade, 0);
  wet.dead = true;
  run(w, mockInput(), 1);
  assert.ok(wet.wade > 0 && wet.wade < WATER.wade.depth, `dead, ${wet.wade}`);
});

test('wading in from the bank, a body sinks into the water over a moment, not at once', () => {
  const w = makeWorld(pool(['', '', '', '  >']), { noMonsters: true });
  const pt = w.player;
  const input = mockInput();
  input.hold('forward');
  let first = -1;
  run(w, input, 1, () => {
    if (first < 0 && pt.wade > 0) first = pt.wade;
  });
  assert.ok(first > 0 && first < WATER.wade.depth, `the first tick in, ${first}`);
  assert.equal(pt.wade, WATER.wade.depth);
});

test("the player's eye is as much lower in water as the water is deep", () => {
  const dry = makeWorld(pool(['', '', '', '  >']), { noMonsters: true });
  const wet = makeWorld(pool(), { noMonsters: true });
  run(dry, mockInput(), 0.5);
  run(wet, mockInput(), 0.5);
  const eye = (w) => w.camera().z - w.player.z;
  assert.ok(Math.abs(eye(dry) - eye(wet) - WATER.wade.depth) < 1e-6, `${eye(dry)} and ${eye(wet)}`);
});

test('striding through water splashes every so often, standing in it does not, and walking on dry ground does not', () => {
  const step = WATER.wade.step;
  const still = makeWorld(pool(), { noMonsters: true });
  const stillIds = watch(still);
  run(still, mockInput(), 2);
  assert.equal(count(stillIds, step), 0, 'standing still');

  const wading = makeWorld(room(POOL, ['', '', '', '     ^'], { legend: LEGEND }), { noMonsters: true });
  const ids = watch(wading);
  const input = mockInput();
  input.hold('back');
  run(wading, input, 0.25);
  input.release('back');
  input.hold('strafeRight');
  run(wading, input, 0.5);
  input.release('strafeRight');
  input.hold('strafeLeft');
  run(wading, input, 0.5);
  const n = count(ids, step);
  assert.ok(n >= 2 && n <= 6, `${n} splashing strides in 1.25 s`);

  const walking = makeWorld(room(POOL, ['', ' >'], { legend: LEGEND }), { noMonsters: true });
  const dryIds = watch(walking);
  const walk = mockInput();
  walk.hold('strafeRight');
  run(walking, walk, 1);
  assert.equal(count(dryIds, step), 0, 'on dry ground');
});

test('coming down into water from a jump throws up the big splash', () => {
  const w = makeWorld(pool(), { noMonsters: true });
  run(w, mockInput(), 0.2);
  const ids = watch(w);
  const input = mockInput();
  input.tap('jump');
  run(w, input, 1);
  assert.equal(count(ids, WATER.wade.fall), 1);
});

test('a shot down into the water splashes instead of leaving a puff; one into dry floor leaves its puff', () => {
  const w = makeWorld(pool(['', '', '', '  >']), { noMonsters: true });
  run(w, mockInput(), 0.1);
  const pt = w.player;
  const ids = watch(w);
  const effects = () => w.things.filter((t) => t.kind === 'effect').length;
  const z = pt.z + 1.2;
  // Into the water, 4 tiles east; then into the dry floor a tile east.
  w.hitscan(pt, 0, 32, 10, {}, { z, slope: -(z - pt.z) / 4 });
  assert.equal(count(ids, WATER.wade.shot), 1);
  assert.equal(effects(), 0, 'no puff');
  w.hitscan(pt, 0, 32, 10, {}, { z, slope: -(z - pt.z) / 0.9 });
  assert.equal(count(ids, WATER.wade.shot), 1);
  assert.equal(effects(), 1, 'a puff');
});

test('a bolt that comes down in the water splashes as it bursts', () => {
  const w = makeWorld(pool(['', '', '', '  >']), { noMonsters: true });
  run(w, mockInput(), 0.1);
  const ids = watch(w);
  const pt = w.player;
  const z = pt.z + 1.2;
  w.spawnProjectile('blaster-bolt', pt, 0, {}, { z, slope: -(z - pt.z) / 4 });
  run(w, mockInput(), 1);
  assert.equal(count(ids, WATER.wade.shot), 1);
});

test('a body in water can be shot where it shows, and a shot just over its head where it shows passes over', () => {
  const w = makeWorld(pool(['', '', '', '  >']), { noMonsters: true });
  const t = w.spawn('sandtrooper', 8.5, 3.5, 180);
  run(w, mockInput(), 0.1);
  const pt = w.player;
  const top = t.z + t.height;
  const above = top - t.wade / 2;
  assert.equal(w.hitscan(pt, 0, 32, 1, {}, { z: above, slope: 0 }), null, 'over its head');
  assert.equal(w.hitscan(pt, 0, 32, 1, {}, { z: top - t.wade - 0.2, slope: 0 }), t, 'its head');
});

test('a body wading is drawn lower and cut off at the surface: its feet where they were, its head lower', async () => {
  const { renderer } = await headlessRenderer();
  const w = new World({ registry, assets: renderer.assets, rng: new Rng(1), settings: { noMonsters: true } }, pool(['', '', '', ' >']), { skill: 3 });
  const t = w.spawn('sandtrooper', 7.5, 4.5, 180);
  t.think = null;
  const cam = { x: 1.5, y: 4.5, z: 1.25, angle: 0, horizonOffset: 0 };
  const frame = () => {
    renderer.surface.clear(0);
    renderer.render(w, cam, { skip: w.player });
    return Uint8Array.from(renderer.surface.px);
  };
  t.hidden = true;
  const bare = frame();
  t.hidden = false;
  const rows = (px) => {
    const W = renderer.surface.w;
    let a = Infinity;
    let b = -1;
    for (let i = 0; i < px.length; i++) {
      if (px[i] === bare[i]) continue;
      const y = (i / W) | 0;
      a = Math.min(a, y);
      b = Math.max(b, y);
    }
    return [a, b];
  };
  t.wade = 0;
  const [a0, b0] = rows(frame());
  t.wade = 0.5;
  const [a1, b1] = rows(frame());
  assert.ok(a0 < b0, `standing: rows ${a0} to ${b0}`);
  assert.ok(Math.abs(b1 - b0) <= 1, `the feet's row stays: ${b0} and ${b1}`);
  // (A trooper is 1.7 tall: half a unit lower takes off about 0.5 / 1.7 of the rows it covers.)
  const lost = (b0 - a0 - (b1 - a1)) / (b0 - a0);
  assert.ok(lost > 0.2 && lost < 0.4, `lost ${lost} of its height`);
});

test('the validator rejects a wade without a depth, too deep, with an unknown explosion or field, and a bad tile depth', () => {
  const check = (wade, tile = {}) => {
    const level = { ...room(['####', '#ww#', '####'], ['', ' >'], { legend: { w: { floor: 'wade-check', ceiling: 'imp-ceiling', ...tile } } }), id: 'wade-check-level' };
    return validateContent(new Registry({ ...content, levels: [level], textures: [...content.textures, defineTexture({ id: 'wade-check', src: 'assets/textures/imp-floor.png', wade })] })).errors.filter((e) => e.includes('wade'));
  };
  assert.deepEqual(check({ depth: 0.4, step: 'wade-step' }), []);
  assert.match(check({ step: 'wade-step' })[0], /depth/);
  assert.match(check({ depth: 5 })[0], /depth/);
  assert.match(check({ depth: 0.4, step: 'no-such-splash' })[0], /unknown explosion/);
  assert.match(check({ depth: 0.4, splash: 'wade-step' })[0], /unknown field/);
  assert.match(check({ depth: 0.4, out: 'no-such-splash' })[0], /unknown explosion/);
  assert.match(check({ depth: 0.4 }, { wade: -1 })[0], /depth/);
});

test('climbing out of the water onto the bank pours off, and jumping in it does not', () => {
  const out = WATER.wade.out;
  const w = makeWorld(pool(['', '', '', '      <']), { noMonsters: true });
  run(w, mockInput(), 0.2);
  const ids = watch(w);
  const jump = mockInput();
  jump.tap('jump');
  run(w, jump, 1);
  assert.equal(count(ids, out), 0, 'a jump');
  const input = mockInput();
  input.hold('forward');
  run(w, input, 1);
  assert.equal(count(ids, out), 1, 'onto the bank');
});
