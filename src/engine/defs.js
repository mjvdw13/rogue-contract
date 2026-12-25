/**
 * Content definition helpers. Every piece of game content (textures, weapons,
 * monsters, items, levels, sounds, music...) is a plain object passed through
 * one of these `define*` functions, which fill in defaults and normalize
 * shorthand so the engine can rely on a single shape.
 *
 * These are pure functions with no browser dependencies, so the same content
 * can be loaded by the game, by Node tools (tools/validate.mjs) and by tests.
 *
 * See MODDING.md for walkthroughs.
 */

/**
 * @typedef {number[] | {frames:number[], fps?:number, loop?:boolean, fireAt?:number|number[],
 *   fullbright?: boolean|number[], events?: Record<number,string>, durations?: number[],
 *   views?: {frontSide?:number[], side?:number[], backSide?:number[], back?:number[]}}} AnimSpec
 *   Frame numbers are indices into the sprite sheet. `fireAt`/`fullbright`/`events`
 *   refer to positions within this animation's `frames` list. `frames` is the
 *   front view; `views` the same animation seen from the thing's left (front
 *   three-quarter, side, back three-quarter, back), each as long as `frames`.
 *   From the right the art is mirrored (see things/anim.js `viewOf`).
 *
 * @typedef {{src:string, frameWidth?:number, frameHeight?:number, glint?:number[][], glow?:number[][]}} SheetSpec
 *   `glint`: colours ([r, g, b]) that catch the light (armour highlights);
 *   `glow`: colours that always shine (see gfx/image.js `quantize`).
 *
 * @typedef {(string | {if?:string|string[], unless?:string|string[], lines:string[]})[]} LinesSpec
 *   What a friendly or a calm monster says when bumped or used, one at
 *   random: plain lines, and story groups whose lines join in while the
 *   story flags allow (`if` all set, `unless` none set; see things/talk.js).
 *
 * @typedef {{kind:string, damage?:number|number[], pellets?:number, spread?:number, range?:number,
 *   projectile?:string, count?:number, sound?:string, hitSound?:string, missSound?:string,
 *   puff?:string, berserkMultiplier?:number, [key:string]:any}} AttackSpec
 *   kind: 'hitscan' | 'projectile' | 'melee' | any custom kind registered with defineAttack().
 *
 * @typedef {{type:string, count?:number, speed?:number|[number,number], spread?:number,
 *   dir?:[number,number,number]}} BurstSpec
 *   A burst of particles (world/particles.js `burst`): `count` of `type` at
 *   `speed` units a second, along `dir` (none: all round), `spread` 0 to 2.
 */

const ANIM_DEFAULTS = {
  idle: { fps: 4, loop: true },
  walk: { fps: 6, loop: true },
  fly: { fps: 10, loop: true },
  attack: { fps: 8, loop: false },
  melee: { fps: 8, loop: false },
  pain: { fps: 8, loop: false },
  death: { fps: 8, loop: false },
  gib: { fps: 10, loop: false },
  explode: { fps: 10, loop: false },
  fire: { fps: 12, loop: false },
  ready: { fps: 4, loop: true },
  react: { fps: 6, loop: true },
};

/**
 * Normalize an animation spec into
 * `{frames, durations, loop, fullbright[], events[], total}`.
 * @param {AnimSpec|number|null|undefined} spec
 */
export function normalizeAnim(spec, defaults = {}) {
  if (spec == null) return null;
  if (typeof spec === 'number') spec = [spec];
  if (Array.isArray(spec)) spec = { frames: spec };
  if (!Array.isArray(spec.frames) || spec.frames.length === 0) {
    throw new Error('Animation needs a non-empty "frames" list');
  }
  const frames = spec.frames.map((f) => Number(f));
  const fps = spec.fps ?? defaults.fps ?? 8;
  const durations = spec.durations ? spec.durations.map(Number) : frames.map(() => 1 / fps);
  const fb = spec.fullbright;
  const fullbright = frames.map((_, i) => fb === true || (Array.isArray(fb) && fb.includes(i)));
  const events = frames.map(() => null);
  if (spec.fireAt !== undefined) for (const i of [].concat(spec.fireAt)) events[i] = 'fire';
  if (spec.events) for (const [k, v] of Object.entries(spec.events)) events[Number(k)] = v;
  const total = durations.reduce((a, b) => a + b, 0);
  return { frames, durations, loop: spec.loop ?? defaults.loop ?? false, fullbright, events, total, views: normalizeViews(spec.views, frames) };
}

/** The views an animation may list besides its front (`frames`), front to back. */
export const VIEWS = ['frontSide', 'side', 'backSide', 'back'];

/**
 * An animation's `views` as five frame lists, front (`frames`) to back, or
 * null without any. A missing view uses the nearest given one (the nearer
 * the front on a tie).
 */
function normalizeViews(views, frames) {
  if (views == null) return null;
  if (typeof views !== 'object' || Array.isArray(views)) throw new Error(`Animation "views" must be an object with any of ${VIEWS.join(', ')}`);
  for (const k of Object.keys(views)) if (!VIEWS.includes(k)) throw new Error(`Animation views: unknown view "${k}" (use ${VIEWS.join(', ')})`);
  const given = [frames];
  for (const k of VIEWS) {
    const v = views[k];
    if (v == null) {
      given.push(null);
      continue;
    }
    if (!Array.isArray(v) && typeof v !== 'number') throw new Error(`Animation view "${k}" must be a list of frame numbers`);
    const list = (typeof v === 'number' ? [v] : v).map((f) => Number(f));
    if (list.length !== frames.length) throw new Error(`Animation view "${k}" has ${list.length} frames; it needs ${frames.length}, like "frames"`);
    given.push(list);
  }
  return given.map((list, i) => {
    for (let d = 1; !list; d++) list = given[i - d] ?? given[i + d];
    return list;
  });
}

function normalizeAnims(anims = {}) {
  const out = {};
  for (const [name, spec] of Object.entries(anims)) {
    out[name] = normalizeAnim(spec, ANIM_DEFAULTS[name] ?? {});
  }
  return out;
}

function normalizeSheet(sheet, id) {
  if (!sheet) return null;
  if (typeof sheet === 'string') return { ref: sheet };
  return { id: sheet.id ?? id, src: sheet.src, frameWidth: sheet.frameWidth ?? 0, frameHeight: sheet.frameHeight ?? 0, glint: sheet.glint, glow: sheet.glow };
}

function requireId(def, what) {
  if (!def || typeof def !== 'object') throw new Error(`${what}: definition must be an object`);
  if (typeof def.id !== 'string' || !def.id) throw new Error(`${what}: missing string "id"`);
}

/** Normalize an attack: allow plain numbers and fill per-kind defaults. */
export function normalizeAttack(spec) {
  if (!spec) return null;
  const a = { ...spec };
  if (!a.kind) throw new Error('Attack needs a "kind" (hitscan, projectile, melee or a custom kind)');
  if (a.kind === 'hitscan') {
    a.pellets ??= 1;
    a.spread ??= 0;
    a.range ??= 96;
    a.damage ??= [5, 15];
  } else if (a.kind === 'melee') {
    a.range ??= 2.2;
    a.damage ??= [2, 20];
  } else if (a.kind === 'projectile') {
    a.count ??= 1;
    a.spread ??= 0;
  }
  return a;
}

// ---------------------------------------------------------------- textures

/**
 * A wall/floor/ceiling/sky texture. Walls and flats must be power-of-two sized
 * (64x64 recommended). Animated textures are horizontal strips of `frames`
 * square frames. `fence: true` marks a see-through texture for fences
 * (transparent pixels are holes); it may be any size, as it is never a floor.
 * `decal: true` marks one for decals (world/decals.js), likewise.
 * `grime: true` makes a decal texture grime (and a decal): instead of
 * covering the wall, it darkens what's under it. A texel's brightness is the
 * share of light it leaves, white (the palette's brightest lit colour)
 * leaving it all, so one grime picture dirties any wall in its own colour.
 * `scroll: [x, y]` (tiles a second, toward the map's east and south) moves
 * the picture across the floors and ceilings it's on: water with a
 * current, sludge creeping. Walls and models show it still.
 * `wade: { depth, step, shot, fall, out }` makes a floor water to wade in
 * (world/water.js): the player, monsters and characters standing on it sink
 * `depth` units into it (the floor drawn is the surface), and set off the
 * explosion `step` at a stride, `shot` where a shot comes down on it and
 * `fall` where they come down into it fast or drop dead in it (`step` if
 * it has none), and `out` as they climb out onto dry ground. A tile's own
 * `wade` changes the depth.
 * @param {{id:string, src:string, frames?:number, fps?:number, sky?:boolean, fence?:boolean, decal?:boolean, grime?:boolean, scroll?:[number,number],
 *   wade?:{depth:number, step?:string, shot?:string, fall?:string, out?:string}}} def
 */
export function defineTexture(def) {
  requireId(def, 'Texture');
  const t = { frames: 1, fps: 4, sky: false, grime: false, ...def, type: 'texture' };
  if (t.grime === true) t.decal = true;
  return t;
}

/**
 * A low-poly 3D model, drawn in true 3D by render/models.js (like Dark Forces'
 * 3DO objects). Place it with a decoration whose `model` is this id.
 *
 * Vertices are [x, y, z] in world units, the origin on the floor under the
 * thing's centre. At angle 0 the model's axes are the world's: x east, y south,
 * z up. Each face is a convex polygon of vertex indices, wound so that the
 * right-hand normal (v1 - v0) x (v2 - v0) points out of the model. A face has
 * a `color` ([ramp, 0..1] or [r, g, b], snapped to the palette's lit colours)
 * or a `tex` (texture id) with one coordinate per vertex: `uv` in texture
 * repeats (as OBJ files have them), or `uvw` in world units, mapped at the
 * walls' 32 texels per unit whatever the texture's size. `glow` faces are
 * fullbright (an animated texture keeps animating); `flat` faces are lit as
 * the walls are, without the shading by the way they face (for a face flush
 * with a wall); `smooth` faces are shaded by the way the surface faces at
 * each corner (the mean of the smooth faces sharing it), blended across, so
 * the edges between them don't show; `twoSided` faces are
 * drawn from behind too. A `mirror` face (level, facing up, with a `tex`
 * for its shape: a puddle) shows what's over it upside down where the
 * texture has a texel, darker the steeper it's looked down at.
 *
 * `lines` ([x0, y0, x1, y1] in model space) are optional wall segments for
 * collision; without them a solid model collides as its thing's cylinder.
 *
 * `budget` (default 400) is how many faces it may have before the validator
 * warns: more for one seen up close, a few to a level.
 *
 * `idle` (optional) gives it some life: a list of motions, each a slow sine
 * over `period` seconds (from `phase`, 0 to 1, of the way through it).
 * One turns its vertices `degrees` either way about `axis` ([x, y, z],
 * default up) through `pivot`, and swells them by `swell` ([x, y, z],
 * fractions) from the pivot, each vertex by its `weights` entry (one per
 * vertex, 0 still to 1 the whole motion: a ramp bends a tail). Motions add
 * up. Drawn only: collision stays as built. Small swings: a weight below 1
 * moves a vertex part of the way along the full swing's straight line.
 * @param {{id:string, vertices:number[][], faces:{v:number[], color?:any[], tex?:string,
 *   uv?:number[][], uvw?:number[][], glow?:boolean, flat?:boolean, smooth?:boolean, twoSided?:boolean, mirror?:boolean}[], lines?:number[][], budget?:number,
 *   idle?:{pivot:number[], axis?:number[], degrees?:number, swell?:number[], period:number, phase?:number, weights:number[]}[]}} def
 */
export function defineModel(def) {
  requireId(def, 'Model');
  const n = def.vertices?.length ?? 0;
  if (!n) throw new Error(`Model "${def.id}": needs "vertices"`);
  if (!def.faces?.length) throw new Error(`Model "${def.id}": needs "faces"`);
  def.faces.forEach((f, i) => {
    if (!Array.isArray(f.v) || f.v.length < 3 || f.v.some((k) => !(k >= 0 && k < n))) {
      throw new Error(`Model "${def.id}": face ${i} needs 3 or more vertex indices below ${n}`);
    }
    if (f.tex && (f.uv ?? f.uvw)?.length !== f.v.length) throw new Error(`Model "${def.id}": face ${i} needs one uv (or uvw) per vertex`);
    if (!f.tex && !f.color) throw new Error(`Model "${def.id}": face ${i} needs a color or a tex`);
  });
  return { lines: [], budget: 400, ...def, type: 'model' };
}

/** A sprite sheet shared by several things. @param {{id:string} & SheetSpec} def */
export function defineSheet(def) {
  requireId(def, 'Sheet');
  return { frameWidth: 0, frameHeight: 0, ...def, type: 'sheet' };
}

/** A standalone UI image (title screen, HUD panels...). */
export function defineImage(def) {
  requireId(def, 'Image');
  return { ...def, type: 'image' };
}

/**
 * A bitmap font: a PNG grid of cells starting at character `first` (default 32).
 * @param {{id:string, src:string, cellW:number, cellH:number, first?:number, spacing?:number,
 *   spaceWidth?:number, lineHeight?:number, upper?:boolean, mono?:boolean}} def
 */
export function defineFont(def) {
  requireId(def, 'Font');
  return { first: 32, spacing: 1, ...def, type: 'font' };
}

// ---------------------------------------------------------------- inventory

/**
 * An ammo type. `max` is the carry limit, `backpackMax` the limit after a backpack.
 * @param {{id:string, name:string, short?:string, max:number, backpackMax?:number}} def
 */
export function defineAmmo(def) {
  requireId(def, 'Ammo');
  return { short: def.name?.slice(0, 4).toUpperCase(), backpackMax: def.max * 2, ...def, type: 'ammo' };
}

/**
 * A player weapon. `light: { radius, light }` is its muzzle flash: it lights
 * the room round the player on the fire animation's fullbright frames.
 * (`flashLight` instead brightens the whole view, Doom's way.)
 * `reraise: true`: after each shot the hand drops out of view and comes back
 * up with the next one (a thrown detonator).
 * `charge: { time, min, sink, pull }`: pressing fire pulls the hand back
 * (down `sink` pixels over `pull` seconds; it stays there while fire is held)
 * and letting go fires it. Its power runs from
 * `min` (a tap) to 1 (held `time` seconds or longer) and scales the speed of
 * the projectile it throws.
 * With no `fire` it has no attack: pressing fire does nothing, and it's never
 * picked when another weapon runs dry.
 * `cycle: ['fire', 'fire2', ...]` plays those fire animations in turn, one a
 * shot (each needs a fireAt frame), starting again from the first whenever
 * the weapon comes up: barrels that fire one after another (Dark Forces'
 * fusion cutter). Unset, every shot plays `fire`.
 * `barrels: { fire: -0.5, fire2: 0.3 }`: the projectile of a shot fired by
 * that fire animation starts that many tiles right of centre (left if
 * negative), so each barrel shoots from itself. Unnamed ones fire from the
 * centre.
 * `track: { near, far, blink, facing, warm }` makes it a tracker (a
 * tracking fob) of the world's signal (the setSignal action): it blinks and
 * plays its `beep` sound every `blink` seconds, `blink[0]` at `near` tiles
 * or closer and `blink[1]` at `far` or further (between, in proportion).
 * Each blink plays `litFacing` when the player faces within `facing`
 * degrees of the signal, `litWarm` within `warm` degrees (if it has both),
 * else `lit`; `facing` and `warm` are degrees, or [at near, at far] in
 * proportion as `blink` is. Turning into another band blinks at once.
 * `route: true` points it along the walkable route to the signal instead of
 * straight at it (a walker's, through any door but a secret one, shut or
 * not), at the furthest point of the route it could walk to in a straight
 * line, and measures `near` and `far` along the route.
 * With no signal it stays on `idle` (dark).
 * @param {{id:string, name:string, slot:number, ammo?:string|null, ammoPerShot?:number,
 *   sheet: SheetSpec, anims: {idle:AnimSpec, fire?:AnimSpec, lit?:AnimSpec, litWarm?:AnimSpec, litFacing?:AnimSpec}, fire?: AttackSpec,
 *   track?:{near?:number, far?:number, blink?:[number,number], facing?:number|[number,number], warm?:number|[number,number]|null, route?:boolean},
 *   offset?:[number,number], flashLight?:number, light?:{radius:number, light:number},
 *   noise?:boolean, priority?:number,
 *   accurateFirstShot?:boolean, sounds?:Record<string,string>, bob?:number, reraise?:boolean, cycle?:string[], barrels?:Record<string,number>,
 *   charge?:{time?:number, min?:number, sink?:number, pull?:number}}} def
 */
export function defineWeapon(def) {
  requireId(def, 'Weapon');
  if (typeof def.slot !== 'number') throw new Error(`Weapon "${def.id}": needs a numeric "slot"`);
  return {
    ammo: null,
    ammoPerShot: 1,
    offset: [0, 0],
    flashLight: 0,
    noise: true,
    priority: def.slot,
    accurateFirstShot: false,
    bob: 1,
    sounds: {},
    ...def,
    type: 'weapon',
    sheet: normalizeSheet(def.sheet, `weapon:${def.id}`),
    anims: normalizeAnims(def.anims),
    fire: normalizeAttack(def.fire),
    cycle: def.cycle ?? null,
    barrels: def.barrels ?? null,
    charge: def.charge ? { time: 1, min: 0.3, sink: 36, pull: 0.18, ...def.charge } : null,
    track: def.track ? { near: 4, far: 80, blink: [0.15, 1.5], facing: 15, warm: null, route: false, ...def.track } : null,
  };
}

// ---------------------------------------------------------------- things

/**
 * Every thing may have `light: { radius, light }`: while it shows a fullbright
 * frame (all the time, if the whole thing is fullbright), it lights the tiles
 * round it (dynamic light: a bolt in flight, a trooper's muzzle flash, an
 * explosion). Effects and bursting projectiles fade as their animation plays.
 */
function baseThing(def, kind, defaults) {
  requireId(def, kind);
  const merged = {
    name: def.id,
    radius: 0.5,
    height: 1.6,
    z: 0,
    scale: 1,
    solid: false,
    shootable: false,
    health: 0,
    fullbright: false,
    renderStyle: 'normal',
    sounds: {},
    hooks: {},
    ...defaults,
    ...def,
  };
  merged.kind = kind;
  merged.type = 'thing';
  merged.sheet = normalizeSheet(def.sheet, def.id);
  merged.anims = normalizeAnims(def.anims);
  return merged;
}

/**
 * A monster. Movement speed is in tiles per second; cooldowns in seconds.
 * Walkers step up to `stepHeight` (default 0.8) and won't walk off drops
 * deeper than `dropHeight` (default: their step height). `flying` monsters
 * ignore floors, hovering `z` above the floor their target stands on, and
 * climb or sink at `flySpeed` (default 3 per second). `death.explosion` is
 * an explosion (defineExplosion) set off where it dies; `death.particles` are
 * bursts thrown from the middle of the body when it's killed; once the
 * corpse lies still, it throws `corpse.bursts` of `corpse.particles`,
 * `corpse.every` seconds apart, `corpse.z` above the floor, each one way at
 * random (shootable decorations take both too).
 * `calm` is how it behaves when a level places it calm (things/calm.js):
 * the `lines` it says when bumped or used, its strolling `speed` (tiles a
 * second, default 2), its `stride` (tiles a walk cycle covers: the walk plays
 * as fast as its feet need; unset, it plays at `speed` over the chase speed),
 * how far it may `wander` from its spot (tiles, default 4; 0 stands its post)
 * and `idleTime` ([min, max] seconds standing between walks, default [2, 5]). A placement's own `calm` fields override these.
 * @param {{id:string, name?:string, glyph?:string, sheet:SheetSpec, anims:Record<string,AnimSpec>,
 *   health:number, speed?:number, radius?:number, height?:number, painChance?:number,
 *   stepHeight?:number, dropHeight?:number, flying?:boolean, flySpeed?:number, z?:number,
 *   attack?:AttackSpec, melee?:AttackSpec, cooldown?:[number,number], reactionTime?:number,
 *   sightRange?:number, drops?:(string|{item:string, chance?:number})[], mass?:number,
 *   splashImmune?:boolean, boss?:boolean, sounds?:Record<string,string>,
 *   death?:{particles?:BurstSpec[], explosion?:string}, corpse?:{particles:BurstSpec[], bursts?:number|[number,number],
 *   every?:number|[number,number], z?:number},
 *   calm?:{lines?:LinesSpec, speed?:number, stride?:number, wander?:number, idleTime?:[number,number]},
 *   hooks?:Record<string,Function>}} def
 */
export function defineMonster(def) {
  const m = baseThing(def, 'monster', {
    solid: true,
    shootable: true,
    health: 20,
    speed: 4,
    radius: 0.5, // fits one tile width, like the player
    height: 1.7,
    painChance: 0.5,
    reactionTime: 0.4,
    cooldown: [1, 2.5],
    sightRange: 40,
    drops: [],
    mass: 100,
    countKill: true,
    bleeds: true,
    infighting: true,
    splashImmune: false,
    boss: false,
  });
  m.attack = normalizeAttack(def.attack);
  m.melee = normalizeAttack(def.melee);
  m.drops = (m.drops ?? []).map((d) => (typeof d === 'string' ? { item: d, chance: 1 } : { chance: 1, ...d }));
  m.calm = { lines: [], speed: 2, wander: 4, idleTime: [2, 5], ...def.calm };
  m.gibHealth ??= -m.health;
  return m;
}

/**
 * A friendly character, such as a villager. They idle, wander up to `wander`
 * tiles from where they were placed (staying out of doorways, narrow passages
 * and hazards), and react when the player bumps into them or uses them: they
 * turn to the player, play `react` and say one of their `lines` (story
 * groups among them join in while the flags allow: `LinesSpec`). Monsters
 * never target them. Pushed on, they give way, quicker the lighter their
 * `mass` (see things/push.js).
 * With no `health` they can't be hurt: bullets, projectiles and explosions
 * pass through them. With `health` they can be shot (and the player's aim
 * locks on to them as it does to monsters); the first hit plays `pain`, then
 * they flee the player at `fleeSpeed` for good, until `fleeDistance` tiles
 * away, and say nothing more. They die with `death`, crying out with
 * `sounds.pain` and `sounds.death`; `flee` is their running animation (else
 * `walk`). A `shy` one (wildlife) bolts when the player comes within `shy`
 * tiles, with `sounds.startle`, runs until `fleeDistance` away (or
 * cornered), then settles and strolls round where it stopped.
 * @param {{id:string, name:string, glyph?:string, sheet:SheetSpec,
 *   anims:{idle:AnimSpec, walk?:AnimSpec, react?:AnimSpec, pain?:AnimSpec, flee?:AnimSpec, death?:AnimSpec},
 *   lines?:LinesSpec, wander?:number, speed?:number, idleTime?:[number,number], reactTime?:number,
 *   reactCooldown?:number, bubble?:string, health?:number, mass?:number, fleeSpeed?:number, fleeDistance?:number,
 *   shy?:number, sounds?:{react?:string, pain?:string, death?:string, startle?:string}, hooks?:{onReact?:Function, onPain?:Function, onDeath?:Function}}} def
 */
export function defineNpc(def) {
  const n = baseThing(def, 'npc', {
    solid: true,
    shootable: false,
    radius: 0.5,
    height: 1.7,
    speed: 2.2,
    wander: 6,
    idleTime: [2, 5],
    reactTime: 1.8,
    reactCooldown: 2.5,
    lines: [],
    fleeSpeed: 6,
    fleeDistance: 20,
    shy: 0,
  });
  if (n.health > 0) n.shootable = def.shootable ?? true;
  return n;
}

/**
 * A pickup. `pickup` effects: health, maxHealth, armor, armorClass, maxArmor, ammo{},
 * weapon, key, powerup, duration, backpack, map. Add new ones with definePickup().
 * @param {{id:string, name?:string, glyph?:string, sheet:SheetSpec, anims?:Record<string,AnimSpec>,
 *   pickup: Record<string, any>, message?:string, sound?:string, countItem?:boolean,
 *   hooks?:{onPickup?:Function}}} def
 */
export function defineItem(def) {
  const it = baseThing(def, 'item', { radius: 0.6, height: 0.8, countItem: false, sound: 'item', pickup: {} });
  if (!it.anims.idle) it.anims.idle = normalizeAnim([0], ANIM_DEFAULTS.idle);
  return it;
}

/**
 * Scenery: lamps, plants, barrels... Solid decorations block movement.
 * Shootable ones with `health` die (and optionally `explode`). A decoration
 * settles on the highest floor its `radius` reaches; a `fixed` one stays at
 * the height it's placed at instead (on the floor under its middle, or a
 * level thing's `z`): props against a wall, fixtures on it, things stacked.
 * `spin` turns it (radians a second). `bob: { height, period }` floats it
 * up and down, `height` either way over `period` seconds (a hovering
 * speeder), and `roll` sways a model side to side, that many degrees either
 * way, a quarter swing ahead of the rise: drawn only, so it collides where it stands, and a model's grime
 * faces (its shadow) stay on the ground.
 * `sway: { amount, period }` bends a model in the wind (a fern, a bush, a
 * crown of leaves): its top swings `amount` units either way over
 * `period` seconds along the level's wind, less further down (by the
 * square of the height), its foot still; neighbours swing a little apart,
 * and in a gust it swings further and leans downwind. Drawn only.
 * None by default.
 * `emit` is a list of bursts it gives off while it stands (things/emit.js):
 * each a BurstSpec (and `radius`, how far from its spot each particle may
 * start) every `every` seconds (or [min, max]), from `at` ([x, y, z] in its
 * own frame, as its model is built, turned and scaled with it; z above its
 * own), only while the player is near; a burst's `sound` plays from the
 * thing each time (with no `type`, the burst is only the sound); `if` and
 * `unless` (story flags) hold a burst back while the flags don't allow it;
 * `bob: false` starts a bobbing thing's burst from its resting height.
 * None by default.
 * `startle: { radius, bursts?, sound?, rest? }`: a shot or a blast within
 * `radius` tiles sets it off once (things/emit.js): its `bursts` (as an
 * emit's, from `at` in its frame) and `sound`, a flock bursting out of the
 * trees. Then it rests `rest` seconds (or [min, max], default 30): it
 * can't be startled again, and its `emit` is quiet. None by default.
 * `unseen: true` has no sheet and no model: nothing is drawn, so it's only
 * its `emit` (a sound source: a river's gurgle, birds in a canopy). False
 * by default.
 * @param {{id:string, glyph?:string, sheet?:SheetSpec, unseen?:boolean, anims?:Record<string,AnimSpec>, solid?:boolean,
 *   radius?:number, height?:number, z?:number, hanging?:boolean, fixed?:boolean, health?:number,
 *   spin?:number, bob?:{height:number, period:number, roll?:number}, sway?:{amount:number, period:number},
 *   emit?:(BurstSpec & {every:number|[number,number], at?:[number,number,number], radius?:number, sound?:string, if?:string|string[], unless?:string|string[], bob?:boolean})[],
 *   startle?:{radius:number, bursts?:(BurstSpec & {at?:[number,number,number]})[], sound?:string, rest?:number|[number,number]},
 *   explode?:{radius:number, damage:number, sound?:string}}} def
 */
export function defineDecoration(def) {
  const d = baseThing(def, 'decoration', { radius: 0.5, height: 1.6, fixed: false, unseen: false, startle: null });
  if (d.health > 0) d.shootable = def.shootable ?? true;
  if (!d.anims.idle) d.anims.idle = normalizeAnim([0], ANIM_DEFAULTS.idle);
  return d;
}

/**
 * A projectile (fireballs, rockets...). Speed in tiles/second. It flies from
 * its owner's fire height along the shot's slope; `z` instead starts it that
 * high above the owner's feet. Its z is the middle of the sprite. When it
 * bursts it sets off its `explosion` (defineExplosion), facing out of what
 * it hit.
 * `bounce` makes it bounce instead (a thrown detonator): thrown along the aim
 * plus `toss` upward (and `loft` more times the throw's power, so a hard
 * throw goes up higher), off walls, floors, ceilings and solid scenery, keeping
 * `restitution` (0..1) of its speed into what it hit and `friction` of the
 * rest; slower than `minSpeed` into the floor it stops bouncing and rolls,
 * losing `roll` of its speed a second. It goes off after `fuse` seconds, or
 * at once on a body; its `bounce` sound plays on a knock harder than
 * `minSpeed`.
 * `splash` hurts bodies within `radius` of the burst, `damage` falling off
 * with distance (`falloff: false`: the full damage to all of them); `erupt`
 * is an explosion set off at the feet of each one, and of each friendly
 * character and standing piece of scenery in reach (see projectile.js). With
 * no `sheet`, it flies unseen (Dark Forces' concussion shot).
 * `proximity` bursts it where it passes nearest an enemy's body that it came
 * within that distance of (monsters for the player's shot, the player for a
 * monster's), so a near miss still lands the splash on them; 0 (the
 * default) bursts only on what it hits.
 * @param {{id:string, sheet?:SheetSpec, anims?:{fly:AnimSpec, explode?:AnimSpec}, speed?:number, proximity?:number,
 *   damage?:number|number[], radius?:number, splash?:{radius:number, damage:number, falloff?:boolean, erupt?:string},
 *   gravity?:number, z?:number, sounds?:{fire?:string, explode?:string, bounce?:string}, trail?:string, explosion?:string,
 *   bounce?:{restitution?:number, friction?:number, minSpeed?:number, roll?:number, fuse?:number, toss?:number, loft?:number}}} def
 */
export function defineProjectile(def) {
  const p = baseThing(def, 'projectile', {
    speed: 20,
    damage: [5, 20],
    radius: 0.24,
    height: 0.5,
    z: null,
    fullbright: true,
    gravity: 0,
    splash: null,
    proximity: 0,
  });
  if (def.bounce) p.bounce = { restitution: 0.5, friction: 0.7, minSpeed: 1.5, roll: 3, fuse: 2.5, toss: 4, loft: 0, ...def.bounce };
  return p;
}

/**
 * A short-lived visual effect (bullet puffs, blood, explosions). It plays its
 * `idle` animation once and disappears.
 */
export function defineEffect(def) {
  const e = baseThing(def, 'effect', { rise: 0, fullbright: false });
  if (!e.anims.idle) throw new Error(`Effect "${def.id}": needs anims.idle`);
  e.anims.idle.loop = false;
  return e;
}

/**
 * A particle type (world/particles.js): sparks, embers, shrapnel, smoke,
 * steam, dust. Particles are points, not things: cheap enough for hundreds.
 * Colours over its life are palette ramp steps: `['glow-yellow', 6]`, or
 * `{ ramp: 'gray', from: 9, to: 4 }` for every step between. Sizes are in
 * world units (a tile is 1), speeds in units per second.
 * @param {{id:string, colors:any[], life?:number|number[], size?:number, maxPx?:number,
 *   shape?:'square'|'disc', streak?:number, gravity?:number, drag?:number, bounce?:number,
 *   onFloor?:'die'|'bounce'|'stick', walls?:'die'|'bounce', wind?:number,
 *   blend?:'solid'|'add'|'half'|'dither', alpha?:number, fadeIn?:number, fadeOut?:number, fade?:boolean, fullbright?:boolean,
 *   grow?:number, trail?:{type:string, every?:number, for?:number},
 *   splash?:{type:string, count?:number, speed?:[number,number], spread?:number}, cap?:number}} def
 */
export function defineParticle(def) {
  requireId(def, 'Particle');
  if (!Array.isArray(def.colors) || !def.colors.length) throw new Error(`Particle "${def.id}": needs "colors"`);
  return { ...def, type: 'particle' };
}

/**
 * A hanging type (world/hangings.js): a rope or cable, or a cloth, hanging
 * from fixed points and moving in the air. A level places them (its
 * `hangings`). Cosmetic: nothing in play touches them. `color` is a palette
 * ramp and a place on it, 0 dark to 1 light (`['rust', 0.5]`); `width` is a
 * rope's thickness in units (drawn at least a pixel); points sit about
 * `spacing` units apart. They follow the level's wind (times `wind`) and a
 * breeze of `breeze` units per second that comes and goes, taking up the
 * air's speed at `drag` per second; `stiffness` passes a step hold their
 * length, and `damping` is the share of their speed kept each sixtieth of a
 * second. A cloth's `folds` set every other column of points that far
 * forward or back, so the light picks out pleats. A cloth's `texture` is
 * drawn at 32 texels a tile with its bottom row on the hem, repeating
 * across: its transparent texels are the tears and holes.
 * @param {{id:string, shape?:'rope'|'cloth', color?:[string, number], width?:number, spacing?:number,
 *   gravity?:number, drag?:number, wind?:number, breeze?:number, stiffness?:number, damping?:number,
 *   folds?:number, texture?:string, fullbright?:boolean}} def
 */
export function defineHanging(def) {
  requireId(def, 'Hanging');
  return { shape: 'rope', ...def, type: 'hanging' };
}

/**
 * An explosion (world/explosions.js): a recipe of particle bursts, a flash of
 * light, a sound and optionally a sprite effect, set off by id from code
 * (`world.explode`), things' `death.explosion`, projectiles' `explosion` and
 * the `explode` trigger action. Only for looks: damage is the exploder's.
 * Each burst is a BurstSpec plus `delay` (seconds, or [min, max]), `over`
 * (its count spread over that many seconds), `radius` (they start anywhere
 * within it), `z` (above the centre) and `dir` 'up', 'out' (the way the
 * explosion faces; also what a burst with no `dir` does) or 'ring' (flat,
 * across the way it faces: along the floor or wall it hit).
 * `light: { radius, light, time }` is a flash that fades over `time` seconds.
 * `shake: { amount, time, radius }` jolts the view: `amount` (0 to 1, 1 the
 * hardest) right beside it, dying away over `time` seconds (0.5), less the
 * farther off, none from `radius` (12) away.
 * `then: [{ explosion, delay, offset, z }]` sets off other explosions after
 * this one: `delay` seconds later, `offset` to the side (a random way, not
 * into what it faces out of), `z` higher.
 * @param {{id:string, particles:(BurstSpec & {delay?:number|[number,number], over?:number, radius?:number,
 *   z?:number, dir?:'up'|'out'|'ring'|[number,number,number]})[], light?:{radius:number, light:number, time?:number},
 *   shake?:{amount?:number, time?:number, radius?:number},
 *   then?:{explosion:string, delay?:number|[number,number], offset?:number|[number,number], z?:number}[],
 *   sound?:string, effect?:string, name?:string}} def
 */
export function defineExplosion(def) {
  requireId(def, 'Explosion');
  if (!Array.isArray(def.particles)) throw new Error(`Explosion "${def.id}": needs "particles" (a list of bursts)`);
  return { ...def, type: 'explosion' };
}

// ---------------------------------------------------------------- audio

/**
 * A sound effect: either synthesized (`synth` parameters, see audio/synth.js)
 * or loaded from a file (`src`).
 * @param {{id:string, synth?:object, src?:string, volume?:number, pitchVariance?:number, priority?:number}} def
 */
export function defineSound(def) {
  requireId(def, 'Sound');
  if (!def.synth && !def.src) throw new Error(`Sound "${def.id}": needs "synth" or "src"`);
  return { volume: 1, pitchVariance: 0, ...def, type: 'sound' };
}

/**
 * A music track: a pattern-based song (see audio/music.js) or an audio file (`src`).
 * @param {{id:string, bpm?:number, src?:string}} def
 */
export function defineSong(def) {
  requireId(def, 'Song');
  return { bpm: 120, stepsPerBeat: 4, volume: 1, ...def, type: 'song' };
}

// ---------------------------------------------------------------- world

/**
 * A level. `tiles` is an ASCII grid (one string per row) of tile glyphs;
 * `things` is an optional overlay grid of the same size for monsters/items/
 * player starts (space or '.' = nothing). Glyphs come from the shared legend
 * (content/levels/legend.js) and can be overridden per level via `legend` and
 * `thingLegend`. `fog` darkens surfaces with distance (colormap levels per
 * tile); outdoors (under the sky), `haze: { color: [r, g, b], half }` fades
 * them toward a colour instead, halfway there at `half` tiles (with
 * `indoors: true`, rooms seen from outside, and the things in them, take
 * the haze of the air in front of them too). `skyWrap`
 * (2) is how many times the sky's texture goes round the horizon: 1 puts
 * a sunset's glow on one side only. `weather`
 * keeps `count` particles of `type` in the air round the camera, `range`
 * tiles each way (10), under the sky only: made `z` ([0.05, 2.5]) above the
 * floor with a random speed of up to `drift` ([0.3, 0.1]: across, up or
 * down), going down at `fall` (0; rain's falling speed), carried by `wind`
 * ([x, y, z] units per second; still by default).
 * It can be a list of these, a layer per type, with `calm`, `shelter` and
 * the level's `gusts` (MODDING.md, Levels); `haze.gust` is the haze's half
 * distance in a full gust.
 * `traffic` is a list of lanes `{ thing, paths, every, first?, count?,
 * gap? }`, each sending a thing that isn't solid down one of its paths
 * (keyframes, as the fly action's) every `every` seconds (a range) and
 * taking it away at the end: ships crossing the sky (world/flights.js).
 * `navReach` (steps; the whole map by default) is how far out from the
 * player the monsters plan their way round walls and drops to them; further
 * off, they head straight for the player. A big open map sets it, as
 * planning costs a little for every tile within reach, each time the player
 * crosses into a new tile.
 * `list` places things at exact spots: `{ type, x, y, angle?, z?, tag?,
 * skill?, drops?, ambush?, wander?, calm?, beat?, talk?, name? }`; a friendly's `wander` (tiles, 0
 * stands still) replaces its type's for that one. A monster's `calm` (true,
 * or `{ lines?, speed?, wander?, idleTime?, patrol?, loop? }` over its
 * type's `calm`) places it calm: it never attacks until the town turns
 * hostile (world.turnHostile: hurt, or gunfire). `patrol` is a
 * list of two or more [x, y] points it walks between in straight lines,
 * pausing at each, there and back, or round with `loop: true`.
 * A hostile monster's `beat` (`{ patrol, loop?, speed?, stride?, idleTime? }`
 * over its type's `calm`) is a patrol it walks while it looks out for the
 * player; it drops it for good once it wakes (sees the player, hears
 * gunfire or is hurt).
 * A friendly's or calm monster's `talk` is a conversation (things/talk.js):
 * a list of lines said one per use, staying on the last, or a list of
 * branches `{ if?, unless?, lines, set? }` picked by story flags, each
 * setting its `set` flags once its last line is said. `name` is who they
 * speak as, instead of their type's name, and floats over their head
 * while the player can see them, up to 24 tiles off. `triggers` may have `if` and
 * `unless` (a story flag or a list): see world/triggers.js. `holster: true`
 * keeps the player's weapons that attack down until the town turns (the
 * `hostile` action): a calm town can't be turned early, and a weapon with
 * no attack (a tracker) still comes up. Held when the town turns, the
 * player draws their best weapon.
 * @param {{id:string, name:string, tiles:string[], things?:string[], legend?:object,
 *   thingLegend?:object, list?:object[], triggers?:object[], music?:string, sky?:string,
 *   fog?:number, haze?:{color:number[], half?:number, gust?:number, indoors?:boolean}, skyWrap?:number,
 *   weather?:object|object[], traffic?:object[],
 *   par?:number, next?:string, holster?:boolean, navReach?:number,
 *   secretNext?:string, defaults?:object}} def
 */
export function defineLevel(def) {
  requireId(def, 'Level');
  if (!Array.isArray(def.tiles) || def.tiles.length === 0) throw new Error(`Level "${def.id}": needs a "tiles" grid`);
  return {
    name: def.id,
    things: null,
    legend: {},
    thingLegend: {},
    list: [],
    triggers: [],
    fog: 0.05,
    par: 0,
    holster: false,
    defaults: {},
    ...def,
    type: 'level',
  };
}

/**
 * An episode: an ordered list of level ids plus an optional finale.
 * @param {{id:string, name:string, levels:string[], finale?:object}} def
 */
export function defineEpisode(def) {
  requireId(def, 'Episode');
  if (!Array.isArray(def.levels) || def.levels.length === 0) throw new Error(`Episode "${def.id}": needs "levels"`);
  return { ...def, type: 'episode' };
}

/**
 * A cheat code typed during play.
 * @param {{code:string, name?:string, run:(game:any, world:any)=>string|void}} def
 */
export function defineCheat(def) {
  if (!def?.code || typeof def.run !== 'function') throw new Error('Cheat needs "code" and "run"');
  return { name: def.code, ...def, type: 'cheat' };
}

/** A custom trigger action: `fn(world, params, context)`. */
export function defineAction(name, fn) {
  return { name, fn, type: 'action' };
}

/** A custom attack kind: `fn(world, attacker, spec, angle)`. */
export function defineAttack(name, fn) {
  return { name, fn, type: 'attack' };
}

/** A custom pickup effect: `fn(world, player, value, item) => boolean` (true if consumed). */
export function definePickup(name, fn) {
  return { name, fn, type: 'pickup' };
}
