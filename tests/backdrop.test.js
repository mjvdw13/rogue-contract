import test from 'node:test';
import assert from 'node:assert/strict';
import { Backdrop, checkBackdrop } from '../src/engine/world/backdrop.js';
import { buildLevel } from '../src/engine/world/level.js';
import { TRANSPARENT } from '../src/engine/config.js';
import { headlessRenderer, registry, room } from './helpers.js';

// The backdrop (Phase 1d, Mark's semi-3D skyline): terrain past the edge of
// play, drawn where the sky shows.

/** A 4 x 4 cell grid from (-2, -2), one tile a cell, rising eastward by 2 a tile. */
const ramp = () => {
  const heights = [];
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) heights.push(i * 2);
  return { x: -2, y: -2, cell: 1, w: 4, h: 4, heights, tex: 'sandstone' };
};

test('heights blend between the grid\'s corners, and are -Infinity off it', () => {
  const bd = new Backdrop(ramp(), () => 0);
  assert.equal(bd.heightAt(-2, -2), 0);
  assert.equal(bd.heightAt(-0.5, 0), 3);
  assert.equal(bd.heightAt(1.25, 1), 6.5);
  assert.equal(bd.heightAt(-3, 0), -Infinity);
  assert.equal(bd.heightAt(0, 2.5), -Infinity);
});

test('slopes facing the moon are lit brighter', () => {
  const east = new Backdrop({ ...ramp(), moon: [1, 0, 1] }, () => 0);
  const west = new Backdrop({ ...ramp(), moon: [-1, 0, 1] }, () => 0);
  // The ramp rises eastward, so it faces west.
  assert.ok(west.lightAt(0, 0) > east.lightAt(0, 0));
});

test('the texture runs along a face, fixed to the world whichever way it is seen', () => {
  // The ramp faces west, so its texture runs along y, like a wall's.
  const bd = new Backdrop(ramp(), () => 0);
  assert.equal(bd.faceU(0.5, 1.25), 1.25);
  assert.equal(bd.faceU(-1, -0.75), -0.75);
  // Turned to face north, it runs along x.
  const heights = [];
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) heights.push(j * 2);
  assert.equal(new Backdrop({ ...ramp(), heights }, () => 0).faceU(0.5, 1.25), 0.5);
});

test('each block keeps its highest corner, edges included, for the renderer to pass over low ground', () => {
  // 10 x 3 cells: two blocks across (8 cells and 2), one down.
  const heights = [];
  for (let j = 0; j <= 3; j++) for (let i = 0; i <= 10; i++) heights.push(i === 8 && j === 1 ? 50 : i);
  const bd = new Backdrop({ x: 0, y: 0, cell: 1, w: 10, h: 3, heights, tex: 'sandstone' }, () => 0);
  assert.equal(bd.bw, 2);
  assert.equal(bd.bh, 1);
  // The peak on the corner between them counts for both.
  assert.deepEqual([...bd.blockMax], [50, 50]);
  heights[1 * 11 + 8] = 8;
  assert.deepEqual([...new Backdrop({ x: 0, y: 0, cell: 1, w: 10, h: 3, heights, tex: 'sandstone' }, () => 0).blockMax], [8, 10]);
});

test('a bad backdrop is a level error', () => {
  assert.deepEqual(checkBackdrop(ramp()), []);
  const errors = checkBackdrop({ ...ramp(), heights: [1, 2], tex: undefined });
  assert.equal(errors.length, 2, errors.join('\n'));
  assert.match(errors.join(' '), /"tex"/);
  assert.match(errors.join(' '), /25 "heights"/);
  const { errors: built } = buildLevel(registry, room(['###', '#.#', '###'], ['', ' >'], { backdrop: { ...ramp(), cell: 0 } }));
  assert.ok(built.some((e) => /"cell"/.test(e)));
});

const { renderer, shot } = await headlessRenderer();

test('the backdrop shows where the sky did, and nowhere else', () => {
  // An open-sky yard, looking east at a low wall with a mountain behind it.
  const yard = ['##########', '#........#', '#........#', '#........#', '##########'];
  const legend = { '.': { floor: 'imp-floor', ceiling: 'sky', ceilZ: 3, light: 160 } };
  const heights = [];
  for (let j = 0; j <= 20; j++) for (let i = 0; i <= 40; i++) heights.push(i > 20 ? 6 + (i - 20) : 0);
  const mountain = { x: -10, y: -8, cell: 1, w: 40, h: 20, heights, tex: 'sandstone' };
  const cam = { x: 1.5, y: 2.5, angle: 0, z: 1 };
  const plain = shot(room(yard, ['', ' >'], { legend, sky: 'sky-night' }), cam);
  const hills = shot(room(yard, ['', ' >'], { legend, sky: 'sky-night', backdrop: mountain }), cam);
  const { w, h } = renderer.surface;
  const { fy, horizon } = renderer.view;
  // The wall (x 9, 7.5 away) tops out at 3; the mountain rises behind it.
  const wallTop = Math.ceil(horizon + ((cam.z - 3) * fy) / 7.5 - 0.5);
  let changedAbove = 0;
  for (let i = 0; i < plain.length; i++) {
    if (plain[i] === hills[i]) continue;
    const y = (i / w) | 0;
    assert.ok(y < wallTop, `only above the wall (row ${y})`);
    changedAbove++;
  }
  assert.ok(changedAbove > w * 5, `the mountain shows over the wall (${changedAbove} pixels)`);
  assert.equal(renderer.view.bdBuf.length, w * h);
  assert.ok(renderer.view.bdBuf.some((c) => c !== TRANSPARENT));
});

test('seen from a cave, the backdrop over its rock doesn\'t cover the way out', () => {
  // A tunnel under rock opening east onto an open yard. The backdrop stands
  // high over the tunnel (above the eye) and low past its mouth, so from
  // inside it should show nowhere: the rock over the tunnel is behind the
  // tunnel's own roof.
  const yard = ['##########', '####.....#', '#ccc.....#', '####.....#', '##########'];
  const legend = {
    '.': { floor: 'imp-floor', ceiling: 'sky', ceilZ: 3, light: 160 },
    c: { floor: 'imp-floor', ceiling: 'imp-ceiling', ceilZ: 2, light: 160 },
  };
  const heights = [];
  for (let j = 0; j <= 20; j++) for (let i = 0; i <= 40; i++) heights.push(i - 10 <= 3 ? 6 : -10);
  const rock = { x: -10, y: -8, cell: 1, w: 40, h: 20, heights, tex: 'sandstone' };
  const cam = { x: 1.5, y: 2.5, angle: 0, z: 1 };
  const plain = shot(room(yard, ['', ' >'], { legend, sky: 'sky-night' }), cam);
  const over = shot(room(yard, ['', ' >'], { legend, sky: 'sky-night', backdrop: rock }), cam);
  let changed = 0;
  for (let i = 0; i < plain.length; i++) if (plain[i] !== over[i]) changed++;
  assert.equal(changed, 0, `the sky through the mouth is the sky (${changed} pixels covered)`);
});

test("an area of the backdrop takes its own texture, and its own bands, over the backdrop's", () => {
  const def = { ...ramp(), bands: [{ from: 5, tex: 'b' }], areas: [{ x: 0, y: -1, w: 1, h: 2, tex: 'c', bands: [{ to: 1, tex: 'd' }] }] };
  const ids = ['a', 'b', 'c', 'd'];
  const bd = new Backdrop({ ...def, tex: 'a' }, (id) => ids.indexOf(id));
  // Outside the area: the backdrop's own texture, and its band higher up.
  assert.equal(bd.areaAt(-1.5, 0.5), 0);
  assert.equal(bd.texAt(2, bd.areaAt(-1.5, 0.5)), 0);
  assert.equal(bd.texAt(6, bd.areaAt(-1.5, 0.5)), 1);
  // Inside it: its texture, and its own band low down.
  const a = bd.areaAt(0.5, 0.5);
  assert.equal(a, 1);
  assert.equal(bd.texAt(6, a), 2);
  assert.equal(bd.texAt(0.5, a), 3);
  // Past its edge (x 1 on) and off the grid, none.
  assert.equal(bd.areaAt(1.5, 0.5), 0);
  assert.equal(bd.areaAt(9, 9), 0);
});

test('a bad backdrop area is a level error', () => {
  assert.ok(checkBackdrop({ ...ramp(), areas: [{ x: 0, y: 0, w: 0, h: 1, tex: 'a' }] }).some((e) => e.includes('area 0')));
  assert.ok(checkBackdrop({ ...ramp(), areas: [{ x: 0, y: 0, w: 1, h: 1 }] }).some((e) => e.includes('"tex"')));
  assert.deepEqual(checkBackdrop({ ...ramp(), areas: [{ x: 0, y: 0, w: 1, h: 1, tex: 'a' }] }), []);
});
