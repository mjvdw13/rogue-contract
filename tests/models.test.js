import test from 'node:test';
import assert from 'node:assert/strict';
import { defineModel, defineDecoration } from '../src/engine/defs.js';
import { Registry } from '../src/engine/registry.js';
import content from '../src/content/index.js';
import { Palette } from '../src/engine/gfx/palette.js';
import { Surface } from '../src/engine/gfx/surface.js';
import { Assets, Texture } from '../src/engine/assets.js';
import { IndexedImage } from '../src/engine/gfx/image.js';
import { validateContent } from '../src/engine/validate.js';
import { Model } from '../src/engine/gfx/model.js';
import { Renderer } from '../src/engine/render/renderer.js';
import { NEAR } from '../src/engine/render/models.js';
import { SCREEN_W, VIEW_H } from '../src/engine/config.js';
import { makeWorld, mockInput, room, registry } from './helpers.js';
import { parseOBJ, parseMTL } from '../tools/lib/obj.mjs';

// Headless rendering with placeholder art: what matters is which pixels a
// model covers, not their colours.
const palette = new Palette(registry.paletteDef);
const assets = new Assets(registry, palette);
assets._loadOverrides = async () => {
  assets.overrides = {};
};
assets._loadImage = async () => null;
await assets.loadAll();
const renderer = new Renderer(new Surface(SCREEN_W, VIEW_H), assets, palette);
const view = renderer.view;

const TALL = { floor: 'imp-floor', ceiling: 'imp-ceiling', light: 160, ceilZ: 3 };
const legend = { '.': TALL, h: { ...TALL, floorZ: 0.8 } };
const open = room(['##########', '#........#', '#........#', '#........#', '##########'], [], { legend });

/** A 1x1 upright square at x = 0, facing -x (toward a camera west of it). */
const square = (extra = {}) =>
  new Model(
    defineModel({
      id: 'square',
      vertices: [[0, -0.5, 0], [0, -0.5, 1], [0, 0.5, 1], [0, 0.5, 0]],
      faces: [{ v: [0, 1, 2, 3], color: ['steel', 0.8], ...extra }],
    }),
    palette,
    () => 0,
  );

const CAM = { x: 1.5, y: 2.5, angle: 0, z: 1.5 };

/** Render a level's map with `things`; returns a copy of the frame. */
function frame(level, things, cam = CAM) {
  const world = makeWorld(level, { noMonsters: true });
  renderer.surface.clear(0);
  renderer.render({ map: world.map, things, fog: 0 }, cam);
  return Uint8Array.from(renderer.surface.px);
}

/** The screen row of height z at distance d, in the centre column. */
const rowAt = (z, d, cam = CAM) => Math.floor(view.horizon + ((cam.z - z) * view.fy) / d);
const at = (x, y) => y * view.W + x;
const mid = SCREEN_W / 2;
const thing = (model, x, y, more = {}) => ({ model, x, y, z: 0, angle: 0, def: {}, ...more });

test('a model face is a polygon: its normal points out by the right-hand rule', () => {
  const f = square().faces[0];
  assert.deepEqual([f.nx, f.ny, f.nz].map((v) => Math.round(v * 1000) / 1000 + 0), [-1, 0, 0]);
});

test('a model facing the camera is drawn at its own depth', () => {
  const empty = frame(open, []);
  const fb = frame(open, [thing(square(), 5.5, 2.5)]);
  const y = rowAt(0.5, 4);
  assert.notEqual(fb[at(mid, y)], empty[at(mid, y)], 'covers the middle of the view');
  assert.ok(Math.abs(view.mdepth[at(mid, y)] - 4) < 0.01, `depth ${view.mdepth[at(mid, y)]}`);
  assert.equal(fb[at(mid, rowAt(1.3, 4))], empty[at(mid, rowAt(1.3, 4))], 'nothing above its top');
});

test('faces pointing away are culled, unless two-sided', () => {
  const empty = frame(open, []);
  assert.deepEqual(frame(open, [thing(square(), 5.5, 2.5, { angle: Math.PI })]), empty);
  assert.notDeepEqual(frame(open, [thing(square({ twoSided: true }), 5.5, 2.5, { angle: Math.PI })]), empty);
});

test('a flat face is lit as the walls are, whichever way it faces', () => {
  // The square and the camera turned right round together: the same view,
  // but the square faces the light (from the north-west) in one and away in
  // the other.
  const y = rowAt(0.5, 3.5);
  const west = (extra) => frame(open, [thing(square(extra), 5, 2.5)], { ...CAM, x: 1.5 })[at(mid, y)];
  const east = (extra) => frame(open, [thing(square(extra), 5, 2.5, { angle: Math.PI })], { ...CAM, x: 8.5, angle: Math.PI })[at(mid, y)];
  assert.notEqual(west({}), east({}), 'shaded faces differ');
  assert.equal(west({ flat: true }), east({ flat: true }), 'flat ones match');
});

test('a flat face takes the light in front of it, as a wall there would, not the light where its model stands', () => {
  // A square 2.5 west of its model's origin: the face on the edge between
  // tile 4 and tile 5, the origin in tile 7. Tiles 5 and on are dark; tile 4
  // is lit or dark.
  const offset = new Model(
    defineModel({
      id: 'square-offset',
      vertices: [[-2.5, -0.5, 0], [-2.5, -0.5, 1], [-2.5, 0.5, 1], [-2.5, 0.5, 0]],
      faces: [{ v: [0, 1, 2, 3], color: ['steel', 0.8], flat: true }],
    }),
    palette,
    () => 0,
  );
  const lum = (i) => palette.rgb[i * 3] + palette.rgb[i * 3 + 1] + palette.rgb[i * 3 + 2];
  const seen = (front) => {
    const dark = { ...TALL, light: 40 };
    const level = room(['##########', '#...fdddd#', '#...fdddd#', '#...fdddd#', '##########'], [], { legend: { '.': dark, d: dark, f: { ...TALL, light: front } } });
    return lum(frame(level, [thing(offset, 7.5, 2.5)])[at(mid, rowAt(0.5, 3.5))]);
  };
  assert.ok(seen(220) > seen(40), 'brighter with the tile in front of it lit, though its model stands in the dark either way');
});

test('a model placed with `lit` takes that light, not the light map where it stands; the validator wants 0 to 255', () => {
  const list = [{ type: 'player', x: 2.5, y: 1.5 }, { type: 'door-jamb', x: 5.5, y: 2.5, lit: 200 }];
  const w = makeWorld(room(['##########', '#........#', '#........#', '#........#', '##########'], [], { legend, list }));
  assert.equal(w.things.find((t) => t.def.id === 'door-jamb').fixedLight, 200);
  const bad = room(['#####', '#...#', '#####'], [], { id: 'bad', list: [{ type: 'player', x: 1.5, y: 1.5 }, { type: 'door-jamb', x: 3.5, y: 1.5, lit: 300 }] });
  const { errors } = validateContent(new Registry({ ...content, levels: [bad] }));
  assert.deepEqual(errors.filter((e) => e.includes('"lit"')), ['Level "bad": a door-jamb at (3.5, 1.5): "lit" must be a light from 0 to 255']);
});

test('a mirror face on the floor shows the wall over it upside down, and darker', () => {
  // A level square on the floor ahead, any texture for its shape; the far
  // wall is banded, so its rows differ.
  const pool = (extra = {}) =>
    new Model(
      defineModel({
        id: 'pool',
        vertices: [[-1, -1, 0.02], [1, -1, 0.02], [1, 1, 0.02], [-1, 1, 0.02]],
        faces: [{ v: [0, 1, 2, 3], tex: 'imp-floor', uv: [[0, 0], [1, 0], [1, 1], [0, 1]], ...extra }],
      }),
      palette,
      (id) => assets.textureSlot(id),
      assets.textures,
    );
  const empty = frame(open, []);
  const fb = frame(open, [thing(pool({ mirror: true }), 5, 2.5)]);
  // The far wall is 7.5 from the camera (x = 9); the middle of the pool 3.5.
  const y = rowAt(0.02, 3.5);
  const foot = view.horizon + ((CAM.z - 0.02) * view.fy) / 7.5;
  const my = Math.floor(2 * foot - y - 0.5);
  assert.ok(my >= 0 && my < y, 'the row it mirrors is on the screen, over it');
  assert.notEqual(fb[at(mid, y)], empty[at(mid, y)], 'the floor is covered');
  const shown = new Set();
  for (let l = 0; l <= 12; l++) shown.add(palette.colormaps[l * 256 + empty[at(mid, my)]]);
  assert.ok(shown.has(fb[at(mid, y)]), 'by the row of the wall turned over about its foot, darkened');
  assert.equal(view.mdepth[at(mid, y)], Infinity, 'and it hides nothing');
  const bad = (face, vertices = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]]) => {
    const m = defineModel({ id: 'bad-mirror', vertices, faces: [{ v: [0, 1, 2, 3], ...face }] });
    return validateContent(new Registry({ ...content, models: [...content.models, m] })).errors.filter((e) => e.includes('bad-mirror'));
  };
  assert.match(bad({ color: ['steel', 0.5], mirror: true })[0], /needs a "tex"/);
  assert.match(bad({ tex: 'imp-floor', uv: [[0, 0], [1, 0], [1, 1], [0, 1]], mirror: true }, [[-1, -1, 0], [1, -1, 0], [1, 1, 1], [-1, 1, 1]])[0], /must lie level/);
});

test('walls hide models behind them', () => {
  const walled = room(['##########', '#....#...#', '#....#...#', '#....#...#', '##########'], [], { legend });
  assert.deepEqual(frame(walled, [thing(square(), 7.5, 2.5)]), frame(walled, []));
});

test('a ledge hides the part of a model below its edge', () => {
  const ledge = room(['##########', '#........#', '#...h....#', '#........#', '##########'], [], { legend });
  const empty = frame(ledge, []);
  const fb = frame(ledge, [thing(square(), 7, 2.5)]);
  const d = 7 - CAM.x;
  assert.equal(fb[at(mid, rowAt(0.1, d))], empty[at(mid, rowAt(0.1, d))], 'its foot is behind the ledge');
  assert.notEqual(fb[at(mid, rowAt(0.95, d))], empty[at(mid, rowAt(0.95, d))], 'its top shows over it');
});

test('a face cut by the near plane is clipped, not stretched', () => {
  // A long wall just left of the camera (north; it faces south), running from
  // behind the camera to 4 ahead.
  const side = new Model(
    defineModel({
      id: 'side',
      vertices: [[-2, 0, 0], [-2, 0, 2], [4, 0, 2], [4, 0, 0]],
      faces: [{ v: [0, 1, 2, 3], color: ['steel', 0.8] }],
    }),
    palette,
    () => 0,
  );
  const fb = frame(open, [thing(side, CAM.x, CAM.y - 0.4)]);
  let drawn = 0;
  for (let i = 0; i < fb.length; i++) {
    if (view.mdepth[i] === Infinity) continue;
    drawn++;
    assert.ok(view.mdepth[i] >= NEAR - 1e-6 && view.mdepth[i] <= 4.01, `depth ${view.mdepth[i]}`);
  }
  assert.ok(drawn > 1000, `drawn ${drawn}`);
  assert.ok(view.mdepth[at(0, rowAt(1, 1))] < 1, 'reaches the left edge of the view, up close');
});

test('sprites behind a model are hidden; sprites in front are drawn over it', () => {
  const trooper = registry.things.get('stormtrooper');
  const sprite = (x) => ({ def: trooper, sheet: assets.sheetFor(trooper), frame: 1, x, y: 2.5, z: 0 });
  const model = thing(square(), 5.5, 2.5);
  const y = rowAt(0.5, 4);
  const alone = frame(open, [model]);
  assert.equal(frame(open, [model, sprite(7.5)])[at(mid, y)], alone[at(mid, y)]);
  assert.notEqual(frame(open, [model, sprite(4.5)])[at(mid, y)], alone[at(mid, y)]);
});

// A Blender-style OBJ cube (Y up, -Z forward), 1 unit, standing on the floor.
const CUBE_OBJ = `
v -0.5 0 0.5
v 0.5 0 0.5
v 0.5 1 0.5
v -0.5 1 0.5
v -0.5 0 -0.5
v 0.5 0 -0.5
v 0.5 1 -0.5
v -0.5 1 -0.5
vt 0 0
vt 1 0
vt 1 1
vt 0 1
usemtl Panel
f 1/1 2/2 3/3 4/4
f 6/1 5/2 8/3 7/4
f 5/1 1/2 4/3 8/4
f 2/1 6/2 7/3 3/4
usemtl Light
f 4 3 7 8
f 5 6 2 1
`;

test('OBJ import: Blender axes become the game axes, and faces still point out', () => {
  const materials = parseMTL('newmtl Panel\nKd 0.5 0.5 0.5\nmap_Kd C:\\art\\imp-panel.png\nnewmtl Light\nKd 1 0 0\n');
  const { vertices, faces, warnings } = parseOBJ(CUBE_OBJ, {
    materials,
    texture: (f) => (f === 'imp-panel.png' ? 'imp-panel' : null),
    glow: (m) => m === 'Light',
  });
  assert.deepEqual(warnings, []);
  assert.equal(faces.length, 12, 'quads become two triangles');
  const model = new Model(defineModel({ id: 'cube', vertices, faces }), palette, () => 0);
  faces.forEach((f, i) => {
    const c = f.v.map((k) => vertices[k]).reduce((s, p) => s.map((v, j) => v + p[j] / 3), [0, 0, 0]);
    const { nx, ny, nz } = model.faces[i];
    assert.ok(nx * c[0] + ny * c[1] + nz * (c[2] - 0.5) > 0, `face ${i} points out`);
  });
  // OBJ +Z (Blender's front) is the model's front, +x; Y up is z up.
  const front = faces[0].v.map((k) => vertices[k]);
  assert.ok(front.every((p) => p[0] === 0.5));
  assert.equal(faces[0].tex, 'imp-panel');
  assert.ok(faces[0].uv.every(([, v]) => v === 0 || v === 1), 'v counts down from the top');
  assert.deepEqual(faces[8].color, [255, 0, 0]);
  assert.equal(faces[8].glow, true);
});

// A 4-long wall model with collision lines, and a decoration placing it.
const wallDef = defineModel({
  id: 'test-wall',
  vertices: [[0, -2, 0], [0, -2, 2], [0, 2, 2], [0, 2, 0]],
  faces: [{ v: [0, 1, 2, 3], color: ['gray', 0.5], twoSided: true }],
  lines: [[0, -2, 0, 2]],
});
const gameReg = new Registry({
  ...content,
  models: [...content.models, wallDef],
  things: [
    ...content.things,
    defineDecoration({ id: 'test-wall', model: 'test-wall', solid: true, height: 2 }),
    defineDecoration({ id: 'test-spinner', model: 'terminal', spin: 1 }),
    defineDecoration({ id: 'test-prop', model: 'terminal', radius: 0.55 }),
    defineDecoration({ id: 'test-prop-fixed', model: 'terminal', radius: 0.55, fixed: true }),
    defineDecoration({ id: 'test-bobber', model: 'terminal', fixed: true, bob: { height: 0.1, period: 2 } }),
    defineDecoration({ id: 'test-fern', model: 'terminal', fixed: true, sway: { amount: 0.2, period: 2 } }),
  ],
});
const arena = room(['############', ...Array(9).fill('#..........#'), '############'], [], { legend });

/** A world with the test wall standing north-south at x = 6 (y 3 to 7), its model attached. */
function wallWorld() {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  const wall = w.spawn('test-wall', 6, 5);
  wall.model = new Model(wallDef, palette, () => 0);
  return { w, wall };
}

test('model scenery with lines collides as those walls, not as its cylinder', () => {
  const { w } = wallWorld();
  const p = w.player;
  p.x = 5;
  p.y = 3.5; // 1.5 from the wall's middle: well clear of a 0.5 cylinder
  assert.equal(w.checkPosition(p, 5.6, 3.5), false, 'walks into the wall line');
  assert.equal(w.checkPosition(p, 4.8, 3.5), true, 'backs away from it');
  assert.equal(w.checkPosition(p, 6, 2.2), true, 'passes beyond its end');
});

test('model scenery with lines stays where it is put against a wall; it is not moved clear by its radius', () => {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  w.assets = { sheetFor: () => null, modelFor: (def) => (def.model === 'test-wall' ? new Model(wallDef, palette, () => 0) : null) };
  const wall = w.spawn('test-wall', 1.2, 5); // its radius (0.5) reaches into the west wall, its line doesn't
  assert.equal(wall.x, 1.2);
  assert.equal(wall.y, 5);
});

test('the parked landspeeder blocks you at its nose, its flanks and its side engines, but not round it', () => {
  const lot = room(['################', ...Array(10).fill('#..............#'), '################'], [], { legend });
  const w = makeWorld(lot, { noMonsters: true });
  const speeder = w.spawn('landspeeder', 7, 5.5); // nose east
  speeder.model = new Model(registry.models.get('landspeeder'), palette, () => 0);
  const p = w.player;
  const blocked = [[9.4, 5.5, 'its nose'], [6.5, 4.6, 'its flank'], [7, 6.4, 'its other flank'], [6.2, 6.9, 'a side engine'], [6.2, 4.1, 'the other']];
  for (const [x, y, what] of blocked) assert.equal(w.checkPosition(p, x, y), false, `walks into ${what}`);
  const clear = [[10.4, 5.5], [6.5, 3.6], [6.2, 2.6], [6.2, 8.4], [3.4, 5.5]];
  for (const [x, y] of clear) assert.equal(w.checkPosition(p, x, y), true, `stands clear at (${x}, ${y})`);
});

test('you walk under the hovering Moldy Crow, but not into its gun pod', () => {
  const bay = room(['####################################', ...Array(28).fill('#..................................#'), '####################################'], [], { legend });
  const w = makeWorld(bay, { noMonsters: true });
  const crow = w.spawn('moldy-crow', 18, 14.5); // nose east, drawn (and colliding) at its scale
  crow.model = new Model(registry.models.get('moldy-crow'), palette, () => 0);
  const p = w.player;
  const s = crow.def.scale;
  const blocked = [[0, -1.1, 'its pod'], [-1.3, 0, 'the back of the pod'], [3, 0.4, 'a barrel']];
  for (const [x, y, what] of blocked) assert.equal(w.checkPosition(p, 18 + x * s, 14.5 + y * s), false, `walks into ${what}`);
  const under = [[0, -2.8, 'beside the pod'], [12, 0, 'under the nose'], [-12, 0, 'under the back'], [-10, -8, 'under a wing']];
  for (const [x, y, what] of under) assert.equal(w.checkPosition(p, 18 + x * s, 14.5 + y * s), true, `walks ${what}`);
  // Everything off the floor (its shadow) and outside the pod is above your head.
  const low = registry.models.get('moldy-crow').vertices.filter(([x, y, z]) => z > 0.05 && (Math.abs(y) > 1.25 || x < -1.45 || x > 4.85));
  assert.ok(low.every(([, , z]) => z * s > p.def.height), 'the hull and wings clear you');
});

test('solid model scenery stops hitscan shots and projectiles', () => {
  const { w } = wallWorld();
  const p = w.player;
  p.x = 3;
  p.y = 4;
  p.z = 0;
  const trooper = w.spawn('stormtrooper', 9, 4);
  const health = trooper.health;
  assert.equal(w.hitscan(p, 0, 40, 50, {}, { z: 1, slope: 0 }), null);
  assert.equal(trooper.health, health, 'the shot stopped at the wall');
  const bolt = w.spawnProjectile('trooper-bolt', p, 0, {}, { z: 1, slope: 0 });
  for (let i = 0; i < 60 && bolt.state !== 'exploding'; i++) w.tick(1 / 60, mockInput());
  assert.equal(bolt.state, 'exploding');
  assert.ok(bolt.x < 6, `burst at x ${bolt.x.toFixed(2)}, in front of the wall`);
  assert.equal(trooper.health, health);
});

test('a decoration with `spin` turns', () => {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  const s = w.spawn('test-spinner', 4, 4);
  const a = s.angle;
  w.tick(0.5, mockInput());
  assert.ok(Math.abs(s.angle - a - 0.5) < 1e-9);
});

test('a prop against a raised floor climbs onto it, unless it is fixed where it is put', () => {
  // A block of raised floor (0.8) east of x = 4; the props stand 0.45 west of it.
  const ledge = room(['#######', '#...hh#', '#...hh#', '#...hh#', '#######'], [], { legend });
  const w = makeWorld(ledge, { noMonsters: true, registry: gameReg });
  const loose = w.spawn('test-prop', 3.55, 1.5);
  const fixed = w.spawn('test-prop-fixed', 3.55, 2.5);
  const stacked = w.spawn('test-prop-fixed', 2.5, 3.5);
  stacked.z = 1.5;
  assert.equal(fixed.z, 0, 'it starts on the floor under its middle');
  w.tick(0.5, mockInput());
  assert.ok(Math.abs(loose.z - 0.8) < 1e-6, 'its radius reaches the ledge, so it settles on top');
  assert.equal(fixed.z, 0);
  assert.equal(stacked.z, 1.5, 'a fixed thing placed in the air stays there');
});

test('textured faces show their texture, at the walls\' scale with world-unit uvw', () => {
  const slot = assets.textureSlot('imp-panel');
  const tex = assets.textures[slot];
  const textured = new Model(
    defineModel({
      id: 'panel',
      vertices: [[0, -0.5, 0], [0, -0.5, 1], [0, 0.5, 1], [0, 0.5, 0]],
      faces: [{ v: [0, 1, 2, 3], tex: 'imp-panel', uvw: [[0, 0], [0, -1], [1, -1], [1, 0]] }],
    }),
    palette,
    (id) => assets.textureSlot(id),
    assets.textures,
  );
  assert.ok(Math.abs(textured.faces[0].uv[4] - 32 / tex.w) < 1e-6, 'one unit is 32 texels across');
  frame(open, [thing(textured, 5.5, 2.5)]);
  const y = rowAt(0.5, 4);
  const seen = new Set();
  for (let x = mid - 20; x < mid + 20; x++) if (view.mdepth[at(x, y)] < Infinity) seen.add(renderer.surface.px[at(x, y)]);
  assert.ok(seen.size > 1, 'more than one colour across the face');
  frame(open, [thing(square(), 5.5, 2.5)]);
  const flat = new Set();
  for (let x = mid - 20; x < mid + 20; x++) if (view.mdepth[at(x, y)] < Infinity) flat.add(renderer.surface.px[at(x, y)]);
  assert.equal(flat.size, 1, 'a flat-coloured face is one colour');
});

/** A grime texture (mid grey: it takes some of the light) in the test assets, and an upright square wearing it. */
function grimeSquare() {
  const rgba = new Uint8Array(4 * 4 * 4).fill(128);
  const slot = assets.textures.push(new Texture('test-grime', new IndexedImage(4, 4, new Uint8Array(16).fill(1)), { grime: true }, { width: 4, height: 4, data: rgba })) - 1;
  return new Model(
    defineModel({
      id: 'grime-square',
      vertices: [[0, -0.5, 0], [0, -0.5, 1], [0, 0.5, 1], [0, 0.5, 0]],
      faces: [{ v: [0, 1, 2, 3], tex: 'test-grime', uv: [[0, 1], [0, 0], [1, 0], [1, 1]] }],
    }),
    palette,
    () => slot,
    assets.textures,
  );
}
const brightness = (c) => palette.rgb[c * 3] + palette.rgb[c * 3 + 1] + palette.rgb[c * 3 + 2];

test('a model face in a grime texture darkens what is behind it, and hides nothing', () => {
  const model = grimeSquare();
  assert.equal(model.faces[0].grime, true);
  const empty = frame(open, []);
  const fb = frame(open, [thing(model, 5.5, 2.5)]);
  const o = at(mid, rowAt(0.5, 4));
  assert.ok(brightness(fb[o]) < brightness(empty[o]), 'darker than the wall behind it');
  assert.equal(view.mdepth[o], Infinity, 'it writes no depth, so what is behind still shows through it');
});

test('a bobbing decoration floats up and down round its place, each at its own point, and collides where it stands', () => {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  const a = w.spawn('test-bobber', 3.5, 3.5);
  const b = w.spawn('test-bobber', 7.5, 6.5);
  const seen = [];
  for (let i = 0; i < 120; i++) {
    w.tick(1 / 30, mockInput());
    seen.push(a.bobZ);
    assert.equal(a.z, 0, 'its place stays on the floor');
  }
  assert.ok(Math.max(...seen) > 0.09 && Math.min(...seen) < -0.09, 'it rises and falls by its height over its period');
  assert.notEqual(a.bobZ.toFixed(3), b.bobZ.toFixed(3), 'two of them are not in step');
});

test('a bobbing model is drawn off its place, but its grime faces stay where they are', () => {
  const up = (model) => [frame(open, [thing(model, 5.5, 2.5)]), frame(open, [thing(model, 5.5, 2.5, { bobZ: 0.3 })])];
  const [still, bobbed] = up(square());
  assert.notDeepEqual(bobbed, still, 'the square is drawn higher');
  const [shadow, raised] = up(grimeSquare());
  assert.deepEqual(raised, shadow, 'the grime stays put');
});

test('a rolling model is drawn tipped to one side', () => {
  const still = frame(open, [thing(square(), 5.5, 2.5)]);
  const rolled = frame(open, [thing(square(), 5.5, 2.5, { bobRoll: 0.3 })]);
  assert.notDeepEqual(rolled, still);
});

test('a swaying decoration swings along the wind, each at its own point, and leans downwind in a gust', () => {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  const a = w.spawn('test-fern', 3.5, 3.5);
  const b = w.spawn('test-fern', 7.5, 6.5);
  const seen = [];
  for (let i = 0; i < 90; i++) {
    w.tick(1 / 30, mockInput());
    seen.push(a.swayX);
    assert.ok(Math.abs(a.swayY) < 1e-9, 'with no wind it swings east and west');
    assert.equal(a.x, 3.5, 'its place stays put');
  }
  assert.ok(Math.max(...seen) > 0.15 && Math.min(...seen) < -0.15, 'it swings its amount either way over its period');
  assert.notEqual(a.swayX.toFixed(3), b.swayX.toFixed(3), 'two of them are not in step');
  // In a full gust it leans downwind, never back past upright.
  w.weather = { gust: 1, wind: [0, 2, 0], update() {} };
  for (let i = 0; i < 90; i++) {
    w.tick(1 / 30, mockInput());
    assert.ok(a.swayY >= -1e-9, 'a gust leans it downwind');
    assert.ok(Math.abs(a.swayX) < 1e-9, 'along the wind');
  }
});

test('a swaying model bends: its top is drawn aside, its foot where it was', () => {
  const still = frame(open, [thing(square(), 5.5, 2.5)]);
  const bent = frame(open, [thing(square(), 5.5, 2.5, { swayY: 0.4 })]);
  const empty = frame(open, []);
  // The square's left edge on the row at height z.
  const edge = (fb, z) => {
    const y = rowAt(z, 4);
    for (let x = 0; x < view.W; x++) if (fb[at(x, y)] !== empty[at(x, y)]) return x;
    return -1;
  };
  assert.ok(Math.abs(edge(bent, 0.05) - edge(still, 0.05)) <= 1, 'the foot stays');
  assert.ok(Math.abs(edge(bent, 0.9) - edge(still, 0.9)) > 4, 'the top moves');
});

test('the validator checks a decoration\'s sway', () => {
  const bad = defineDecoration({ id: 'bad-sway', model: 'terminal', sway: { amount: 0.1 } });
  const { errors } = validateContent(new Registry({ ...content, things: [...content.things, bad] }));
  assert.deepEqual(errors.filter((e) => e.includes('bad-sway')), ['decoration "bad-sway": "sway" needs an "amount" of 0 or more (units at its top) and a "period" above 0 (seconds), and nothing else']);
});

test('the validator checks a decoration\'s bob', () => {
  const bad = defineDecoration({ id: 'bad-bob', model: 'terminal', bob: { height: 0.1 } });
  const { errors } = validateContent(new Registry({ ...content, things: [...content.things, bad] }));
  assert.deepEqual(errors.filter((e) => e.includes('bad-bob')), ['decoration "bad-bob": "bob" needs a "height" of 0 or more, a "period" above 0 (seconds) and a "roll" of 0 or more (degrees)']);
});

/** The square with an idle: its top two corners lean 20 degrees sideways (about x, through its foot), every 4 s. */
const idleSquare = () =>
  new Model(
    defineModel({
      id: 'idle-square',
      vertices: [[0, -0.5, 0], [0, -0.5, 1], [0, 0.5, 1], [0, 0.5, 0]],
      faces: [{ v: [0, 1, 2, 3], color: ['steel', 0.8] }],
      idle: [{ pivot: [0, 0, 0], axis: [1, 0, 0], degrees: 20, period: 4, weights: [0, 1, 1, 0] }],
    }),
    palette,
    () => 0,
  );

test('an idle model moves the vertices it weights, and leaves the rest where they were built', () => {
  const model = idleSquare();
  const empty = frame(open, []);
  const still = frame(open, [thing(square(), 5.5, 2.5)]);
  const start = frame(open, [thing(model, 5.5, 2.5, { idleT: 0 })]);
  const turned = frame(open, [thing(model, 5.5, 2.5, { idleT: 1 })]);
  const edge = (fb, z) => {
    const y = rowAt(z, 4);
    for (let x = 0; x < view.W; x++) if (fb[at(x, y)] !== empty[at(x, y)]) return x;
    return -1;
  };
  assert.deepEqual(start, still, 'at the start of its swing it is as built');
  assert.ok(Math.abs(edge(turned, 0.05) - edge(still, 0.05)) <= 1, 'its foot stays');
  assert.ok(Math.abs(edge(turned, 0.6) - edge(still, 0.6)) > 4, 'its top leans');
});

test('an idle decoration runs at its own point in its motions, and its place stays put', () => {
  const w = makeWorld(arena, { noMonsters: true, registry: gameReg });
  w.assets = { sheetFor: () => null, modelFor: () => idleSquare() };
  const a = w.spawn('test-prop-fixed', 3.5, 3.5);
  const b = w.spawn('test-prop-fixed', 7.5, 6.5);
  w.tick(1 / 30, mockInput());
  const a0 = a.idleT;
  for (let i = 0; i < 30; i++) w.tick(1 / 30, mockInput());
  assert.ok(Math.abs(a.idleT - a0 - 1) < 1e-6, 'its clock runs with the world');
  assert.notEqual(a.idleT.toFixed(3), b.idleT.toFixed(3), 'two of them are not in step');
  assert.equal(a.x, 3.5);
});

test('the validator checks a model\'s idle', () => {
  const bad = defineModel({
    id: 'bad-idle',
    vertices: [[0, 0, 0], [1, 0, 0], [0, 0, 1]],
    faces: [{ v: [0, 1, 2], color: ['steel', 0.5] }],
    idle: [{ pivot: [0, 0, 0], degrees: 5, period: 2, weights: [0, 1] }],
  });
  const { errors } = validateContent(new Registry({ ...content, models: [...content.models, bad] }));
  assert.deepEqual(errors.filter((e) => e.includes('bad-idle')), ['model "bad-idle": idle motion 0 needs "weights", one 0 to 1 per vertex (3)']);
});

/** Two squares side by side, folded back 45 degrees each way from the edge they share. */
const fold = (smooth) =>
  new Model(
    defineModel({
      id: 'fold',
      vertices: [[0.5, -0.7, 0], [0, 0, 0], [0.5, 0.7, 0], [0.5, -0.7, 1.5], [0, 0, 1.5], [0.5, 0.7, 1.5]],
      faces: [{ v: [1, 0, 3, 4], color: ['steel', 0.8], smooth }, { v: [2, 1, 4, 5], color: ['steel', 0.8], smooth }],
    }),
    palette,
    () => 0,
  );

test('smooth faces cover what plain ones do, but meet without a step in their shading', () => {
  const empty = frame(open, []);
  const [plain, smooth] = [false, true].map((s) => frame(open, [thing(fold(s), 5.5, 2.5)]));
  const y = rowAt(0.8, 4);
  const row = (fb) => Array.from({ length: view.W }, (_, x) => x).filter((x) => fb[at(x, y)] !== empty[at(x, y)]);
  const xs = row(plain);
  assert.ok(xs.length > 20, 'it is in view');
  assert.ok(Math.abs(row(smooth).length - xs.length) <= 2, 'the same outline');
  // (The colours of a grid of pixels beside the shared edge, each side.)
  const bright = (fb, x0) => {
    let sum = 0;
    for (let x = x0; x < x0 + 4; x++) for (let dy = 0; dy < 8; dy++) sum += palette.rgb[fb[at(x, y + dy)] * 3];
    return sum / 32;
  };
  const mid = at(0, 0) + Math.round((xs[0] + xs[xs.length - 1]) / 2);
  const step = (fb) => Math.abs(bright(fb, mid - 5) - bright(fb, mid + 2));
  assert.ok(step(plain) > 2 * step(smooth) + 1, `the step at the edge: plain ${step(plain)}, smooth ${step(smooth)}`);
});

test('the validator checks smooth faces and a model\'s own budget', () => {
  const tri = { vertices: [[0, 0, 0], [1, 0, 0], [0, 0, 1]] };
  const face = { v: [0, 1, 2], color: ['steel', 0.5] };
  const bad = [
    defineModel({ id: 'bad-smooth', ...tri, faces: [{ ...face, smooth: true, flat: true }] }),
    defineModel({ id: 'bad-budget', ...tri, faces: [face], budget: 5000 }),
    defineModel({ id: 'over-budget', ...tri, faces: [face, face, face], budget: 2 }),
  ];
  const { errors, warnings } = validateContent(new Registry({ ...content, models: [...content.models, ...bad] }));
  assert.deepEqual(errors.filter((e) => e.includes('"bad-')), [
    'model "bad-smooth": face 0 is "smooth", so it can\'t be flat, glow or mirror (they aren\'t shaded)',
    'model "bad-budget": "budget" is a whole number of faces, 1000 at most',
  ]);
  assert.ok(warnings.includes('model "over-budget": 3 faces is over the budget of 2'));
});
