import test from 'node:test';
import assert from 'node:assert/strict';
import { Attract } from '../src/engine/scenes/attract.js';
import { contentAngle } from '../src/engine/world/level.js';
import { TICK } from '../src/engine/config.js';
import { registry, room } from './helpers.js';

// A long hall: a med kit and a trooper facing the way in along it, and a
// tile at the east end that ends the level when the player steps on it.
const ROOM = { floor: 'imp-floor', ceiling: 'imp-ceiling', light: 160, ceilZ: 6 };
const TILES = [
  '##############################',
  '#............................#',
  '#...........................E#',
  '#............................#',
  '##############################',
];
const hall = () =>
  room(TILES, ['', '', ' >'], {
    legend: { '.': ROOM, E: { ...ROOM, tag: 'end' } },
    list: [
      { type: 'med-kit', x: 10.5, y: 2.5 },
      { type: 'stormtrooper', x: 20.5, y: 2.5, angle: 180 },
    ],
    triggers: [{ on: 'enter', tag: 'end', do: [{ action: 'exit' }] }],
  });

/** The content's registry with a test level added under the id 'test'. */
function withLevel(level) {
  const reg = Object.create(registry);
  reg.levels = new Map([...registry.levels, [level.id, level]]);
  return reg;
}

const PATH = [
  [2.5, 2.5, 1.5, 0, 0],
  [14.5, 2, 2, 10, -6],
  [28.5, 2.5, 1.5, 0, 0],
];

test("the title's camera passes through every keyframe of its path", () => {
  const a = new Attract({ registry: withLevel(hall()), assets: null }, { level: 'test', path: PATH, speed: 2 });
  PATH.forEach(([x, y, z, angle, pitch], i) => {
    const cam = a.at(a.starts[i]);
    assert.ok(Math.abs(cam.x - x) < 1e-9 && Math.abs(cam.y - y) < 1e-9 && Math.abs(cam.z - z) < 1e-9, `keyframe ${i}'s place`);
    assert.ok(Math.abs(cam.angle - contentAngle(angle)) < 1e-9, `keyframe ${i}'s angle`);
    assert.equal(cam.horizonOffset, pitch);
  });
  // Each leg takes its length over the speed.
  assert.ok(Math.abs(a.length - (Math.hypot(12, 0.5, 0.5) + Math.hypot(14, 0.5, 0.5)) / 2) < 1e-9);
});

test('the flight fades in from black, out to black at its end, and starts again', () => {
  const a = new Attract({ registry: withLevel(hall()), assets: null }, { level: 'test', path: PATH, speed: 2, fade: 1 });
  assert.equal(a.darkness(), 1, 'black at the start');
  while (a.t < a.length / 2) a.update(TICK);
  assert.equal(a.darkness(), 0, 'clear halfway');
  while (a.t < a.length + 0.5) a.update(TICK);
  assert.equal(a.darkness(), 1, 'black past the end');
  for (let i = 0; i < 60; i++) a.update(TICK);
  assert.ok(a.t < 1, 'round again');
});

test('the spectator flying the title steps on no triggers, picks nothing up and goes unseen', () => {
  const a = new Attract({ registry: withLevel(hall()), assets: null }, { level: 'test', path: PATH, speed: 4 });
  const w = a.world;
  const trooper = w.things.find((t) => t.kind === 'monster');
  let reachedEnd = false;
  while (a.t < a.length) {
    a.update(TICK);
    if (w.player.x > 27) reachedEnd = true;
  }
  assert.ok(reachedEnd, 'the player was carried down the hall');
  assert.ok(!w.exitRequested, 'the end tile did nothing');
  assert.ok(w.things.some((t) => t.def?.id === 'med-kit' && !t.removed), 'the med kit is still there');
  assert.notEqual(trooper.state, 'chase', 'the trooper never saw anyone');
});

test("the game's own title flight builds and runs", () => {
  const spec = registry.config.titleScene;
  assert.ok(spec, 'config.titleScene is set');
  const a = new Attract({ registry, assets: null }, spec);
  for (let i = 0; i < 120; i++) a.update(TICK);
  assert.ok(!a.world.exitRequested && !a.world.hostile, 'the level stays calm');
  const cam = a.camera();
  assert.ok(Math.abs(cam.x - a.world.player.x) < 0.1, 'the player is under the camera');
});
