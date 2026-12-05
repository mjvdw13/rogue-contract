import test from 'node:test';
import assert from 'node:assert/strict';
import { Palette, HAZE_ROW, HAZE_STEPS } from '../src/engine/gfx/palette.js';
import { View } from '../src/engine/render/view.js';
import { LIGHT_LEVELS } from '../src/engine/config.js';
import { headlessRenderer, makeWorld, registry, room } from './helpers.js';

// Distance and haze (PLAN.md Phase 1d step 5): lit spaces read across a
// room, and outdoors far surfaces fade toward a haze colour, not to black.

const palette = new Palette(registry.paletteDef);
const HAZE = [32, 24, 64];
const near = (rgb, c) => Math.hypot(rgb[0] - c[0], rgb[1] - c[1], rgb[2] - c[2]);
const colour = (i) => [palette.rgb[i * 3], palette.rgb[i * 3 + 1], palette.rgb[i * 3 + 2]];

test('lit spaces read across a room, and dark ones stay dark', () => {
  const view = new View();
  view.setup({ x: 0, y: 0, angle: 0 }, 0.05);
  // A space lit at 144: about level 5 at 1 m (2 tiles), 11 at 2 m, 17 at 10 m (of 32).
  assert.ok(Math.abs(view.levelF(144, 2) - 5) < 1, `${view.levelF(144, 2)}`);
  assert.ok(Math.abs(view.levelF(144, 4) - 11) < 1, `${view.levelF(144, 4)}`);
  assert.ok(Math.abs(view.levelF(144, 20) - 17) < 1, `${view.levelF(144, 20)}`);
  assert.ok(view.levelF(144, 40) < 20, 'still not black 20 m away');
  assert.ok(view.levelF(200, 20) < 5, 'a bright pool is bright across the room');
  assert.ok(view.levelF(104, 20) > 24, 'a dark corner is dark');
});

test('haze colormaps fade lit colours toward the haze colour', () => {
  const maps = palette.hazeColormaps(HAZE);
  assert.equal(maps.length, (HAZE_ROW + (HAZE_STEPS - 1) * LIGHT_LEVELS) * 256);
  assert.deepEqual(maps.subarray(0, palette.colormaps.length), palette.colormaps, 'the light levels come first, unchanged');
  const row = (step, level) => (HAZE_ROW + (step - 1) * LIGHT_LEVELS + level) * 256;
  for (const level of [0, 16, 31]) {
    for (let i = 0; i < 255; i++) {
      assert.ok(near(colour(maps[row(HAZE_STEPS - 1, level) + i]), HAZE) < 24, `all the way: colour ${i} at level ${level}`);
    }
  }
  // Halfway, a bright colour lies between itself and the haze.
  const white = palette.nearest(255, 255, 255, true);
  const half = colour(maps[row((HAZE_STEPS - 1) / 2 + 0.5, 0) + white]);
  assert.ok(near(half, HAZE) > 60 && near(half, colour(white)) > 60, `halfway (${half})`);
  assert.equal(palette.hazeColormaps([...HAZE]), maps, 'kept for the next frame');
});

// ------------------------------------------------------------ rendering

const { renderer, shot } = await headlessRenderer();

/** A corridor 60 tiles long, under the sky or not, seen from its west end; the colours of the middle of the far wall. */
function farWall(sky, haze) {
  const row = '#' + '.'.repeat(60) + '#';
  const level = room(['#'.repeat(62), row, row, row, '#'.repeat(62)], ['', ' >'], {
    legend: { '.': { floor: 'imp-floor', ceiling: sky ? 'sky' : 'imp-ceiling', ceilZ: 3, light: 144 } },
    sky: 'sky-night',
    haze: haze ? { color: HAZE, half: 10 } : undefined,
  });
  const px = shot(level, { x: 1.5, y: 2.5, angle: 0, z: 1 });
  const s = renderer.surface;
  const out = [];
  for (let y = s.h / 2 - 2; y < s.h / 2 + 2; y++) for (let x = s.w / 2 - 2; x < s.w / 2 + 2; x++) out.push(colour(px[y * s.w + x]));
  return out;
}
const mean = (cs) => [0, 1, 2].map((k) => cs.reduce((a, c) => a + c[k], 0) / cs.length);

test('outdoors, far surfaces fade toward the haze colour instead of darkening', () => {
  const hazed = mean(farWall(true, true));
  const plain = mean(farWall(true, false));
  assert.ok(near(hazed, HAZE) < 20, `the far wall in the haze (${hazed})`);
  assert.ok(near(plain, HAZE) > near(hazed, HAZE), `without haze it's darker, not hazy (${plain})`);
});

test('indoors, haze changes nothing', () => {
  assert.deepEqual(farWall(false, true), farWall(false, false));
});

/** A street 50 tiles long under the sky, then a room 9 deep at its far end; the colours of the middle of the room's back wall, seen from the street's west end. */
function roomAtTheEnd(indoors) {
  const row = '#' + '.'.repeat(50) + ','.repeat(9) + '#';
  const level = room(['#'.repeat(61), row, row, row, '#'.repeat(61)], ['', ' >'], {
    legend: {
      '.': { floor: 'imp-floor', ceiling: 'sky', ceilZ: 3, light: 144 },
      ',': { floor: 'imp-floor', ceiling: 'imp-ceiling', ceilZ: 3, light: 144 },
    },
    sky: 'sky-night',
    haze: { color: HAZE, half: 10, indoors },
  });
  const px = shot(level, { x: 1.5, y: 2.5, angle: 0, z: 1 });
  const s = renderer.surface;
  const out = [];
  for (let y = s.h / 2 - 2; y < s.h / 2 + 2; y++) for (let x = s.w / 2 - 2; x < s.w / 2 + 2; x++) out.push(colour(px[y * s.w + x]));
  return out;
}

test('with `haze.indoors`, a room seen down a hazy street fades into the haze too, not to black', () => {
  const hazed = mean(roomAtTheEnd(true));
  const plain = mean(roomAtTheEnd(false));
  assert.ok(near(hazed, HAZE) < 20, `the room's back wall through the haze (${hazed})`);
  assert.ok(near(plain, HAZE) > near(hazed, HAZE) + 10, `without it the room is dark, not hazy (${plain})`);
});

test('with `haze.indoors`, a thing in that room takes the haze of the street in front of it, as its walls do', () => {
  const row = '#' + '.'.repeat(50) + ','.repeat(9) + '#';
  const level = (indoors) => room(['#'.repeat(61), row, row, row, '#'.repeat(61)], ['', ' >'], {
    legend: {
      '.': { floor: 'imp-floor', ceiling: 'sky', ceilZ: 3, light: 144 },
      ',': { floor: 'imp-floor', ceiling: 'imp-ceiling', ceilZ: 3, light: 144 },
    },
    sky: 'sky-night',
    haze: { color: HAZE, half: 10, indoors },
  });
  const world = makeWorld(level(true));
  const view = new View();
  view.setup({ x: 1.5, y: 2.5, angle: 0 }, 0.05, world.haze);
  // 49.5 of the 54 tiles to it are under the sky.
  const share = view.skyShare(world.map, 55.5, 2.5);
  assert.ok(Math.abs(share - 49.5 / 54) < 0.02, `the share of the way under the sky (${share})`);
  assert.equal(view.skyShare(world.map, 30.5, 2.5) > 0.9, true, 'a spot in the street is all sky (it is hazed as outdoors anyway)');
  const hazed = view.rowIn(144, 54, 54 * share);
  assert.ok(hazed >= HAZE_ROW, 'drawn from the haze tables');
  assert.ok(view.row(144, 54, false) < HAZE_ROW, 'a thing indoors without a run under the sky is not');
  // Seen from inside the room, nothing changes.
  view.setup({ x: 52.5, y: 2.5, angle: 0 }, 0.05, world.haze);
  assert.equal(view.skyShare(world.map, 57.5, 2.5), 0);
  // Without `indoors` there is no share at all.
  const plain = makeWorld(level(false));
  view.setup({ x: 1.5, y: 2.5, angle: 0 }, 0.05, plain.haze);
  assert.equal(view.skyShare(plain.map, 55.5, 2.5), 0);
});

test('outdoors, a model centred in a solid tile (a crown on its trunk) fades into the haze like the walls round it', () => {
  // A pillar in the middle of a long street, a log laid across the street
  // through it, its near side just in front of the pillar's face.
  const row = '#' + '.'.repeat(60) + '#';
  const mid = '#' + '.'.repeat(49) + '#' + '.'.repeat(10) + '#';
  const level = (haze) => ({
    ...room(['#'.repeat(62), row, mid, row, '#'.repeat(62)], ['', ' >'], {
      legend: { '.': { floor: 'imp-floor', ceiling: 'sky', ceilZ: 6, light: 144 } },
      sky: 'sky-night',
      haze: haze ? { color: HAZE, half: 10 } : undefined,
    }),
    list: [{ type: 'log', x: 50.5, y: 2.5, z: 0.5, angle: 90 }],
  });
  const centre = (haze) => {
    const px = shot(level(haze), { x: 1.5, y: 2.5, angle: 0, z: 1 });
    const s = renderer.surface;
    const out = [];
    for (let y = s.h / 2 - 1; y < s.h / 2 + 1; y++) for (let x = s.w / 2 - 2; x < s.w / 2 + 2; x++) out.push(colour(px[y * s.w + x]));
    return mean(out);
  };
  const hazed = centre(true);
  const plain = centre(false);
  assert.ok(near(hazed, HAZE) < 20, `the log in the haze (${hazed})`);
  assert.ok(near(plain, HAZE) > near(hazed, HAZE) + 10, `without haze it's dark, not hazy (${plain})`);
});
