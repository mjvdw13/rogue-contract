import { buildLevel, MAX_WADE } from './world/level.js';
import { F_EXIT, F_SOLID, F_VOID, LIGHT_FX } from './world/tilemap.js';
import { BUILTIN_ACTION_NAMES } from './world/actions.js';
import { blockedByMap, lineOfSight } from './world/physics.js';
import { BUILTIN_ATTACKS } from './combat/attacks.js';
import { BUILTIN_PICKUPS } from './things/pickups.js';
import { PARTICLE_BLENDS, PARTICLE_FLOORS, PARTICLE_SHAPES, PARTICLE_WALLS, POINT_CAP, DISC_CAP } from './world/particles.js';
import { Hangings, HANGING_SHAPES, HANGING_PINS } from './world/hangings.js';
import { BODY } from './things/player.js';

const PICKUP_MODIFIERS = ['maxHealth', 'armorClass', 'maxArmor', 'duration', 'always'];
const TRIGGER_EVENTS = ['start', 'enter', 'use', 'killed', 'pickup', 'hostile', 'talk'];
const TALK_FIELDS = ['if', 'unless', 'lines', 'set'];
const LINES_FIELDS = ['if', 'unless', 'lines'];
const TRACK_FIELDS = ['near', 'far', 'blink', 'facing', 'warm', 'route'];
/** The most faces a model's `budget` may allow (render cost). */
const MAX_BUDGET = 1000;

/**
 * Check a content registry for mistakes: missing references, broken levels,
 * unknown glyphs... Returns { errors, warnings } as readable strings. Used by
 * the game at startup and by `npm run validate`.
 * @param {import('./registry.js').Registry} reg
 */
export function validateContent(reg) {
  const errors = [...reg.errors];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  if (!reg.paletteDef?.colors || reg.paletteDef.colors.length !== 256) err('Palette must have exactly 256 colors');

  const checkSheet = (owner, sheet) => {
    if (!sheet) return err(`${owner}: has no sprite sheet`);
    const s = reg.sheets.get(sheet.ref);
    if (!s) return err(`${owner}: unknown sheet "${sheet.ref}"`);
    if (!s.src) err(`${owner}: sheet "${sheet.ref}" has no src`);
    for (const key of ['glint', 'glow']) {
      const list = s[key];
      if (list === undefined) continue;
      const colour = (c) => Array.isArray(c) && c.length === 3 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255);
      if (!Array.isArray(list) || !list.every(colour)) err(`${owner}: sheet "${sheet.ref}" ${key} must be a list of [r, g, b] colours (0-255)`);
    }
    return undefined;
  };
  const checkSound = (owner, id) => {
    if (id && !reg.sounds.has(id)) warn(`${owner}: unknown sound "${id}"`);
  };
  const checkAttack = (owner, a) => {
    if (!a) return;
    if (!BUILTIN_ATTACKS[a.kind] && !reg.attacks.has(a.kind)) err(`${owner}: unknown attack kind "${a.kind}"`);
    if (a.kind === 'projectile') {
      const p = reg.things.get(a.projectile);
      if (!p) err(`${owner}: unknown projectile "${a.projectile}"`);
      else if (p.kind !== 'projectile') err(`${owner}: "${a.projectile}" is not a projectile`);
    }
    if (a.puff && !reg.things.has(a.puff)) err(`${owner}: unknown puff effect "${a.puff}"`);
    if (a.lockOn !== undefined && !(a.lockOn > 0 && a.lockOn <= 90)) err(`${owner}: lockOn is degrees either side, above 0 and up to 90`);
    for (const k of ['sound', 'hitSound', 'missSound']) checkSound(owner, a[k]);
  };
  // Story flags: a flag, or a list of them.
  const isFlags = (v) => (typeof v === 'string' ? v !== '' : Array.isArray(v) && v.length > 0 && v.every((f) => typeof f === 'string' && f !== ''));
  // `if` and `unless` on a trigger or a conversation's branch; the flags read go in `reads` to check they're set somewhere.
  const checkConditions = (who, spec, reads) => {
    for (const k of ['if', 'unless']) {
      if (spec[k] === undefined) continue;
      if (!isFlags(spec[k])) err(`${who}: "${k}" must be a story flag or a list of them`);
      else for (const f of [].concat(spec[k])) reads.push({ who, flag: f });
    }
  };
  // What a friendly or calm monster says when bumped (things/talk.js): lines,
  // and story groups `{ if?, unless?, lines }` among them.
  const checkLines = (who, lines, reads) => {
    if (!Array.isArray(lines)) return err(`${who}: "lines" must be a list of lines, or of groups like { if, lines }`);
    lines.forEach((l, i) => {
      if (typeof l === 'string') return;
      const where = `${who}: lines group ${i + 1}`;
      if (!l || typeof l !== 'object' || Array.isArray(l)) return err(`${who}: line ${i + 1} must be a line, or a group like { if, lines }`);
      for (const k of Object.keys(l)) if (!LINES_FIELDS.includes(k)) err(`${where} has unknown field "${k}" (it takes ${LINES_FIELDS.join(', ')})`);
      if (!(Array.isArray(l.lines) && l.lines.length > 0 && l.lines.every((s) => typeof s === 'string'))) err(`${where} needs "lines", a list of one or more strings`);
      checkConditions(where, l, reads);
    });
    return undefined;
  };
  // Flags read by each type's lines (type id to reads): checked in each level
  // that places the type and tells a story (sets a flag).
  const typeFlagReads = new Map();
  // Beats are checked once each, on the first skill that places them.
  const beatsChecked = new Set();
  const readsOf = (id) => typeFlagReads.get(id) ?? typeFlagReads.set(id, []).get(id);
  // A monster type's `calm`, or a placement's (which may also have a patrol).
  const CALM_FIELDS = ['lines', 'speed', 'stride', 'wander', 'idleTime', 'patrol', 'loop'];
  const checkCalm = (owner, c, placed, reads, label = 'calm') => {
    if (placed && c === true) return;
    if (!c || typeof c !== 'object' || Array.isArray(c)) return err(`${owner}: "calm" must be true or an object`);
    for (const k of label === 'calm' ? Object.keys(c) : []) {
      if (!CALM_FIELDS.includes(k)) err(`${owner}: ${label} has unknown field "${k}" (it takes ${CALM_FIELDS.join(', ')})`);
    }
    if (c.lines !== undefined) checkLines(`${owner}: ${label}`, c.lines, reads);
    if (c.speed !== undefined && !(typeof c.speed === 'number' && c.speed > 0)) err(`${owner}: ${label} speed must be above 0 (tiles a second)`);
    if (c.stride !== undefined && !(typeof c.stride === 'number' && c.stride > 0)) err(`${owner}: ${label} stride must be above 0 (tiles a walk cycle covers)`);
    if (c.wander !== undefined && !(typeof c.wander === 'number' && c.wander >= 0)) err(`${owner}: ${label} wander must be a number of tiles, 0 or more`);
    const t = c.idleTime;
    if (t !== undefined && !(Array.isArray(t) && t.length === 2 && t.every((v) => typeof v === 'number' && v >= 0) && t[0] <= t[1])) {
      err(`${owner}: ${label} idleTime must be [min, max] seconds, 0 or more`);
    }
    if (c.loop !== undefined && typeof c.loop !== 'boolean') err(`${owner}: ${label} loop must be true or false`);
    if (c.patrol === undefined) return undefined;
    if (!placed) return err(`${owner}: a patrol belongs on a placement in a level, not on the type`);
    const point = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number');
    if (!(Array.isArray(c.patrol) && c.patrol.length >= 2 && c.patrol.every(point))) err(`${owner}: ${label} patrol must be a list of two or more [x, y] points`);
    return undefined;
  };
  // A hostile monster's beat: a patrol and how it walks it.
  const BEAT_FIELDS = ['patrol', 'loop', 'speed', 'stride', 'idleTime'];
  const checkBeat = (owner, c) => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return err(`${owner}: "beat" must be an object with a "patrol"`);
    for (const k of Object.keys(c)) {
      if (!BEAT_FIELDS.includes(k)) err(`${owner}: beat has unknown field "${k}" (it takes ${BEAT_FIELDS.join(', ')})`);
    }
    if (c.patrol === undefined) return err(`${owner}: beat needs a "patrol" (two or more [x, y] points)`);
    return checkCalm(owner, c, true, [], 'beat');
  };
  // A patrol walks straight from point to point (and from its spot to the
  // nearest), so each point must have room for the body and each walk a
  // clear line.
  const checkPatrol = (who, map, sp, def, c = sp.calm) => {
    const pts = c.patrol;
    const at = ([x, y]) => `(${x}, ${y})`;
    if (!def.anims.walk) warn(`${who} patrols but its type has no "walk" animation (it will stand still)`);
    for (const p of pts) {
      if (!map.inBounds(Math.floor(p[0]), Math.floor(p[1])) || blockedByMap(map, p[0], p[1], def.radius)) err(`${who}: patrol point ${at(p)} has no room for it to stand`);
    }
    const walks = pts.slice(1).map((p, i) => [pts[i], p]);
    if (c.loop) walks.push([pts[pts.length - 1], pts[0]]);
    const first = pts.reduce((a, p) => (Math.hypot(p[0] - sp.x, p[1] - sp.y) < Math.hypot(a[0] - sp.x, a[1] - sp.y) ? p : a));
    walks.push([[sp.x, sp.y], first]);
    for (const [a, p] of walks) {
      if (!lineOfSight(map, a[0], a[1], p[0], p[1])) err(`${who}: the patrol's walk from ${at(a)} to ${at(p)} is blocked (each walk is a straight line)`);
    }
  };
  const checkAnims = (owner, anims) => {
    for (const [name, anim] of Object.entries(anims ?? {})) {
      if (!anim) continue;
      for (const f of anim.views ? anim.views.flat() : anim.frames) {
        if (!Number.isInteger(f) || f < 0) err(`${owner}: animation "${name}" has a bad frame number ${f}`);
      }
    }
  };

  for (const t of reg.textures.values()) {
    if (!t.src) err(`Texture "${t.id}": missing src`);
    if (typeof t.grime !== 'boolean') err(`Texture "${t.id}": "grime" must be true or false`);
    else if (t.grime && (t.sky || t.fence || t.frames !== 1)) err(`Texture "${t.id}": grime is a still decal, not a sky, a fence or animated`);
    if (t.scroll !== undefined) {
      if (!(Array.isArray(t.scroll) && t.scroll.length === 2 && t.scroll.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 16))) err(`Texture "${t.id}": "scroll" must be [x, y] in tiles a second, each 16 at most, like [0.3, 0]`);
      else if (t.sky || t.fence || t.decal) err(`Texture "${t.id}": only a floor's or a ceiling's texture scrolls, not a sky, a fence or a decal`);
    }
  }

  for (const m of reg.models?.values() ?? []) {
    const owner = `model "${m.id}"`;
    for (const id of new Set(m.faces.map((f) => f.tex).filter(Boolean))) {
      if (!reg.textures.has(id)) err(`${owner}: unknown texture "${id}"`);
    }
    m.faces.forEach((f, k) => {
      if (f.smooth !== undefined && typeof f.smooth !== 'boolean') err(`${owner}: face ${k}'s "smooth" must be true or false`);
      else if (f.smooth && (f.flat || f.glow || f.mirror)) err(`${owner}: face ${k} is "smooth", so it can't be flat, glow or mirror (they aren't shaded)`);
      if (f.mirror === undefined) return;
      if (typeof f.mirror !== 'boolean') return err(`${owner}: face ${k}'s "mirror" must be true or false`);
      if (!f.mirror) return;
      // (Its picture is turned over about a level line: it's only right lying level.)
      const pts = f.v.map((i) => m.vertices[i]);
      const up = pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0);
      if (!f.tex) err(`${owner}: face ${k} is a mirror, so it needs a "tex" for its shape`);
      else if (pts.some((p) => Math.abs(p[2] - pts[0][2]) > 1e-6) || !(up > 0)) err(`${owner}: face ${k} is a mirror, so it must lie level, facing up (a puddle)`);
    });
    if (m.idle !== undefined) {
      const vec = (v) => Array.isArray(v) && v.length === 3 && v.every((k) => typeof k === 'number' && Number.isFinite(k));
      if (!Array.isArray(m.idle)) err(`${owner}: "idle" is a list of motions`);
      else {
        if (m.idle.length > 8) err(`${owner}: "idle" has ${m.idle.length} motions; 8 at most`);
        m.idle.forEach((mo, k) => {
          const at = `${owner}: idle motion ${k}`;
          if (!mo || typeof mo !== 'object') return err(`${at} is an object`);
          const known = ['pivot', 'axis', 'degrees', 'swell', 'period', 'phase', 'weights'];
          for (const key of Object.keys(mo)) if (!known.includes(key)) err(`${at}: unknown field "${key}" (it takes ${known.join(', ')})`);
          if (!vec(mo.pivot)) err(`${at} needs a "pivot" [x, y, z]`);
          if (mo.axis !== undefined && !(vec(mo.axis) && Math.hypot(...mo.axis) > 0)) err(`${at}: "axis" is a direction [x, y, z], not all 0`);
          if (mo.degrees !== undefined && !(typeof mo.degrees === 'number' && mo.degrees >= 0 && mo.degrees <= 45)) err(`${at}: "degrees" is 0 to 45 (a small swing either way)`);
          if (mo.swell !== undefined && !(vec(mo.swell) && mo.swell.every((v) => Math.abs(v) <= 0.5))) err(`${at}: "swell" is [x, y, z] fractions, each 0.5 at most either way`);
          if (!(mo.period > 0)) err(`${at} needs a "period" above 0 (seconds)`);
          if (mo.phase !== undefined && !(mo.phase >= 0 && mo.phase <= 1)) err(`${at}: "phase" is 0 to 1`);
          if (!(Array.isArray(mo.weights) && mo.weights.length === m.vertices.length && mo.weights.every((w) => w >= 0 && w <= 1))) {
            err(`${at} needs "weights", one 0 to 1 per vertex (${m.vertices.length})`);
          }
        });
      }
    }
    if (!(Number.isInteger(m.budget) && m.budget > 0 && m.budget <= MAX_BUDGET)) err(`${owner}: "budget" is a whole number of faces, ${MAX_BUDGET} at most`);
    else if (m.faces.length > m.budget) warn(`${owner}: ${m.faces.length} faces is over the budget of ${m.budget}`);
  }

  /** A thing's or weapon's `light: { radius, light }` (its glow lights the room). */
  const checkLight = (owner, l) => {
    if (l === undefined || l === null) return;
    if (typeof l !== 'object' || !(l.radius > 0) || typeof l.light !== 'number') err(`${owner}: "light" needs a "radius" above 0 and a "light" (how much it adds)`);
  };

  // A list of particle bursts: [{ type, count, speed, spread, dir }] (world/particles.js burst);
  // an explosion's (`timed`) may also have delay, over, radius, z and dir 'up', 'out' or 'ring'.
  const checkBursts = (owner, list, timed = false) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) return err(`${owner}: "particles" must be a list of bursts`);
    for (const b of list) {
      if (!reg.particles.has(b?.type)) err(`${owner}: unknown particle type "${b?.type}"`);
      if (b?.count !== undefined && !(Number.isInteger(b.count) && b.count >= 1)) err(`${owner}: a burst's count must be a whole number, at least 1`);
      const speed = [].concat(b?.speed ?? 0);
      if (!speed.every((v) => typeof v === 'number' && v >= 0) || speed.length > 2) err(`${owner}: a burst's speed is units a second, or [min, max]`);
      if (b?.spread !== undefined && !(b.spread >= 0 && b.spread <= 2)) err(`${owner}: a burst's spread must be 0 to 2`);
      const named = timed && (b?.dir === 'up' || b?.dir === 'out' || b?.dir === 'ring');
      if (b?.dir !== undefined && !named && !(Array.isArray(b.dir) && b.dir.length === 3 && b.dir.every((v) => typeof v === 'number'))) {
        err(`${owner}: a burst's dir is [x, y, z]${timed ? ", 'up', 'out' or 'ring'" : ''}`);
      }
      if (!timed) continue;
      const delay = [].concat(b?.delay ?? 0);
      if (!delay.every((v) => typeof v === 'number' && v >= 0) || delay.length > 2) err(`${owner}: a burst's delay is seconds, or [min, max]`);
      for (const key of ['over', 'radius']) if (b?.[key] !== undefined && !(typeof b[key] === 'number' && b[key] >= 0)) err(`${owner}: a burst's ${key} must be a number, 0 or more`);
      if (b?.z !== undefined && typeof b.z !== 'number') err(`${owner}: a burst's z is a height above the centre`);
    }
    return undefined;
  };

  /** A reference to an explosion (defineExplosion) by id. */
  const checkExplosion = (owner, id) => {
    if (id !== undefined && !reg.explosions?.has(id)) err(`${owner}: unknown explosion "${id}"`);
  };

  // Water to wade in (world/water.js): its depth and its splashes.
  for (const t of reg.textures.values()) {
    if (t.wade === undefined) continue;
    const owner = `Texture "${t.id}" wade`;
    const w = t.wade;
    if (!w || typeof w !== 'object') {
      err(`${owner}: must be { depth, step, shot, fall, out }`);
      continue;
    }
    if (!(typeof w.depth === 'number' && w.depth > 0 && w.depth <= MAX_WADE)) err(`${owner}: "depth" is how deep bodies stand in it, above 0 and at most ${MAX_WADE}`);
    for (const k of Object.keys(w)) if (!['depth', 'step', 'shot', 'fall', 'out'].includes(k)) err(`${owner}: unknown field "${k}" (depth, step, shot, fall, out)`);
    for (const k of ['step', 'shot', 'fall', 'out']) checkExplosion(`${owner} ${k}`, w[k]);
    if (t.sky || t.fence || t.decal) err(`${owner}: only a floor's texture is water`);
  }

  for (const e of reg.explosions?.values() ?? []) {
    const owner = `explosion "${e.id}"`;
    checkBursts(owner, e.particles, true);
    if (e.light !== undefined) {
      checkLight(owner, e.light);
      if (e.light?.time !== undefined && !(e.light.time > 0)) err(`${owner}: the light's time is seconds, above 0`);
    }
    if (e.shake !== undefined) {
      const s = e.shake;
      if (!s || typeof s !== 'object') err(`${owner}: "shake" must be { amount, time, radius }`);
      else {
        if (s.amount !== undefined && !(s.amount > 0 && s.amount <= 1)) err(`${owner}: the shake's amount is above 0, at most 1`);
        if (s.time !== undefined && !(s.time > 0)) err(`${owner}: the shake's time is seconds, above 0`);
        if (s.radius !== undefined && !(s.radius > 0)) err(`${owner}: the shake's radius is above 0`);
      }
    }
    if (e.effect !== undefined && reg.things.get(e.effect)?.kind !== 'effect') err(`${owner}: unknown effect "${e.effect}"`);
    checkSound(owner, e.sound);
    if (e.then === undefined) continue;
    if (!Array.isArray(e.then)) {
      err(`${owner}: "then" must be a list of { explosion, delay, offset, z }`);
      continue;
    }
    for (const c of e.then) {
      checkExplosion(`${owner} then`, c?.explosion ?? '');
      for (const key of ['delay', 'offset']) {
        const v = [].concat(c?.[key] ?? 0);
        if (!v.every((n) => typeof n === 'number' && n >= 0) || v.length > 2) err(`${owner}: "then" ${key} is a number, 0 or more, or [min, max]`);
      }
      if (c?.z !== undefined && typeof c.z !== 'number') err(`${owner}: "then" z is a height above the centre`);
    }
  }
  // An explosion that (through `then`) sets itself off again would never stop.
  const looping = (id, seen) => {
    if (seen.has(id)) return true;
    seen.add(id);
    const then = reg.explosions?.get(id)?.then;
    const loops = Array.isArray(then) && then.some((c) => looping(c?.explosion, seen));
    seen.delete(id);
    return loops;
  };
  for (const e of reg.explosions?.values() ?? []) if (looping(e.id, new Set())) err(`explosion "${e.id}": "then" sets it off again (a loop)`);

  for (const t of reg.things.values()) {
    const owner = `${t.kind} "${t.id}"`;
    checkLight(owner, t.light);
    checkBursts(`${owner} death`, t.death?.particles);
    checkExplosion(`${owner} death`, t.death?.explosion);
    if (t.kind === 'projectile') checkExplosion(owner, t.explosion);
    if (t.kind === 'projectile' && t.bounce) {
      const b = t.bounce;
      for (const key of ['restitution', 'friction']) if (!(b[key] >= 0 && b[key] <= 1)) err(`${owner} bounce: ${key} must be 0 to 1`);
      for (const key of ['minSpeed', 'roll', 'toss', 'loft']) if (!(typeof b[key] === 'number' && b[key] >= 0)) err(`${owner} bounce: ${key} must be a number, 0 or more`);
      if (!(b.fuse > 0)) err(`${owner} bounce: fuse is seconds, above 0`);
      if (!(t.gravity > 0)) warn(`${owner}: bounces but has no gravity (it will fly straight until its fuse runs out)`);
    }
    if (t.corpse) {
      checkBursts(`${owner} corpse`, t.corpse.particles);
      const range = (v, lo) => [].concat(v).every((n) => typeof n === 'number' && n >= lo) && [].concat(v).length <= 2;
      if (t.corpse.bursts !== undefined && !range(t.corpse.bursts, 0)) err(`${owner} corpse: bursts is a count, or [min, max]`);
      if (t.corpse.every !== undefined && !range(t.corpse.every, 0)) err(`${owner} corpse: every is seconds, or [min, max]`);
      if (t.corpse.z !== undefined && typeof t.corpse.z !== 'number') err(`${owner} corpse: z is a height above the floor`);
    }
    if (t.emit !== undefined) {
      const emitter = `${owner} emit`;
      if (t.kind !== 'decoration') err(`${owner}: only a decoration can emit`);
      if (!Array.isArray(t.emit)) err(`${emitter}: a list of bursts`);
      else {
        // (A burst that's only a sound has no particle type.)
        checkBursts(emitter, t.emit.filter((e) => !(e?.type === undefined && e?.sound !== undefined)));
        const range = (v) => [].concat(v).every((n) => typeof n === 'number' && n > 0) && [].concat(v).length <= 2;
        for (const e of t.emit) {
          if (!range(e?.every)) err(`${emitter}: every is seconds above 0, or [min, max]`);
          if (e?.at !== undefined && !(Array.isArray(e.at) && e.at.length === 3 && e.at.every((v) => typeof v === 'number'))) err(`${emitter}: at is [x, y, z] in its own frame`);
          if (e?.radius !== undefined && !(typeof e.radius === 'number' && e.radius >= 0)) err(`${emitter}: radius is a distance, 0 or more`);
          if (e?.sound !== undefined) checkSound(emitter, e.sound);
          if (e?.bob !== undefined && typeof e.bob !== 'boolean') err(`${emitter}: bob is true or false`);
          if (e) checkConditions(emitter, e, readsOf(t.id));
        }
      }
    }
    if (t.startle !== undefined && t.startle !== null) {
      const st = t.startle;
      const owner2 = `${owner} startle`;
      const range = (v) => [].concat(v).every((n) => typeof n === 'number' && n > 0) && [].concat(v).length <= 2;
      if (t.kind !== 'decoration') err(`${owner}: only a decoration can be startled`);
      if (typeof st !== 'object') err(`${owner2}: { radius, bursts?, sound?, rest? }`);
      else {
        if (!(typeof st.radius === 'number' && st.radius > 0)) err(`${owner2}: radius is tiles, above 0`);
        if (st.rest !== undefined && !range(st.rest)) err(`${owner2}: rest is seconds above 0, or [min, max]`);
        if (st.sound !== undefined) checkSound(owner2, st.sound);
        if (st.bursts !== undefined) checkBursts(owner2, st.bursts);
        if (!st.bursts?.length && st.sound === undefined) err(`${owner2}: needs bursts or a sound (it would do nothing)`);
      }
    }
    if (t.kind === 'decoration' && t.unseen !== false) {
      // Only a sound source (or emitter): nothing to draw.
      if (t.unseen !== true) err(`${owner}: unseen is true or false`);
      else if (t.model || t.sheet) err(`${owner}: an unseen decoration has no model or sheet`);
      else if (!t.emit?.length && !t.startle) err(`${owner}: an unseen decoration needs an emit or a startle (it would do nothing)`);
      else if (t.solid || t.shootable) err(`${owner}: an unseen decoration can't be solid or shootable`);
    } else if (t.model) {
      if (!reg.models.has(t.model)) err(`${owner}: unknown model "${t.model}"`);
    } else if (t.kind !== 'projectile' || t.sheet) checkSheet(owner, t.sheet); // (a projectile with no sheet flies unseen)
    checkAnims(owner, t.anims);
    for (const s of Object.values(t.sounds ?? {})) checkSound(owner, s);
    if (t.kind === 'monster') {
      if (!t.anims.walk && !t.anims.idle) err(`${owner}: needs a "walk" or "idle" animation`);
      if (!t.anims.death) err(`${owner}: needs a "death" animation`);
      if (!t.attack && !t.melee) warn(`${owner}: has no attack or melee`);
      if (t.attack && !t.anims.attack) warn(`${owner}: has an attack but no "attack" animation (it will fire instantly)`);
      checkAttack(owner, t.attack);
      checkAttack(owner, t.melee);
      for (const d of t.drops) if (!reg.things.has(d.item)) err(`${owner}: drops unknown item "${d.item}"`);
      checkCalm(owner, t.calm, false, readsOf(t.id));
    }
    if (t.kind === 'item') {
      for (const [key, value] of Object.entries(t.pickup ?? {})) {
        if (PICKUP_MODIFIERS.includes(key)) continue;
        if (!BUILTIN_PICKUPS[key] && !reg.pickups.has(key)) err(`${owner}: unknown pickup effect "${key}"`);
        if (key === 'weapon' && !reg.weapons.has(value)) err(`${owner}: gives unknown weapon "${value}"`);
        if (key === 'ammo') for (const a of Object.keys(value)) if (!reg.ammo.has(a)) err(`${owner}: gives unknown ammo "${a}"`);
        if (key === 'key' && !(reg.config.keys ?? []).some((k) => k.id === value)) err(`${owner}: unknown key "${value}" (add it to config.keys)`);
      }
      checkSound(owner, t.sound);
    }
    if (t.kind === 'projectile' && t.sheet && !t.anims.fly && !t.anims.idle) err(`${owner}: needs a "fly" animation`);
    if (t.kind === 'projectile' && !(typeof t.proximity === 'number' && t.proximity >= 0)) err(`${owner}: proximity must be a number of tiles, 0 or more`);
    if (t.kind === 'projectile' && t.splash) {
      const sp = t.splash;
      if (!(sp.radius > 0)) err(`${owner} splash: radius must be above 0`);
      if (!(typeof sp.damage === 'number' && sp.damage >= 0)) err(`${owner} splash: damage must be a number, 0 or more`);
      if (sp.falloff !== undefined && typeof sp.falloff !== 'boolean') err(`${owner} splash: falloff is true or false`);
      if (sp.erupt !== undefined) checkExplosion(`${owner} splash erupt`, sp.erupt);
    }
    if (t.kind === 'npc') {
      if (!t.anims.idle) err(`${owner}: needs an "idle" animation`);
      if ((t.wander ?? 0) > 0 && !t.anims.walk) warn(`${owner}: wanders but has no "walk" animation (it will stand still)`);
      if (t.bubble && !reg.things.has(t.bubble)) err(`${owner}: unknown speech bubble effect "${t.bubble}"`);
      checkLines(owner, t.lines, readsOf(t.id));
      if (!(typeof t.health === 'number' && t.health >= 0)) err(`${owner}: health must be a number, 0 or more`);
      if (!(t.fleeSpeed > 0)) err(`${owner}: fleeSpeed must be above 0`);
      if (!(t.fleeDistance > 0)) err(`${owner}: fleeDistance must be above 0`);
      if (!(typeof t.shy === 'number' && t.shy >= 0)) err(`${owner}: shy must be a number of tiles, 0 or more`);
      else if (t.shy > 0 && t.shy >= t.fleeDistance) err(`${owner}: shy (${t.shy}) must be less than fleeDistance (${t.fleeDistance}), or it never stops running`);
      if (t.health > 0 && !t.anims.death) warn(`${owner}: can be hurt but has no "death" animation (it vanishes when killed)`);
    }
    if (t.kind === 'decoration' && typeof t.fixed !== 'boolean') err(`${owner}: fixed must be true or false`);
    if (t.kind === 'decoration' && t.sway !== undefined && !(t.sway && t.sway.amount >= 0 && t.sway.period > 0 && Object.keys(t.sway).every((k) => k === 'amount' || k === 'period'))) {
      err(`${owner}: "sway" needs an "amount" of 0 or more (units at its top) and a "period" above 0 (seconds), and nothing else`);
    }
    if (t.kind === 'decoration' && t.bob !== undefined && !(t.bob && t.bob.height >= 0 && t.bob.period > 0 && (t.bob.roll ?? 0) >= 0)) {
      err(`${owner}: "bob" needs a "height" of 0 or more, a "period" above 0 (seconds) and a "roll" of 0 or more (degrees)`);
    }
    if (t.kind === 'decoration' && t.explode?.effect && !reg.things.has(t.explode.effect)) {
      err(`${owner}: unknown explosion effect "${t.explode.effect}"`);
    }
  }

  for (const w of reg.weapons.values()) {
    const owner = `weapon "${w.id}"`;
    checkSheet(owner, w.sheet);
    checkAnims(owner, w.anims);
    checkLight(owner, w.light);
    if (!w.anims.idle) err(`${owner}: needs an "idle" animation`);
    // A weapon with no attack (a tracker) needs no fire animation.
    if (w.fire && !w.anims.fire) err(`${owner}: needs a "fire" animation`);
    else if (w.fire && !w.anims.fire.events.includes('fire')) err(`${owner}: its "fire" animation needs a fireAt frame`);
    if (w.cycle != null) {
      if (!Array.isArray(w.cycle) || !w.cycle.length) err(`${owner}: cycle must be a list of fire animations, played one a shot in turn`);
      else if (!w.fire) err(`${owner}: has no "fire" attack, so cycle does nothing`);
      else {
        for (const name of w.cycle) {
          if (!w.anims[name]) err(`${owner}: cycle names an animation it doesn't have, "${name}"`);
          else if (!w.anims[name].events.includes('fire')) err(`${owner}: its "${name}" animation (in cycle) needs a fireAt frame`);
        }
      }
    }
    if (w.barrels != null) {
      if (typeof w.barrels !== 'object' || Array.isArray(w.barrels)) err(`${owner}: barrels must map fire animations to tiles right of centre, like { fire: -0.5, fire2: 0.3 }`);
      else if (w.fire?.kind !== 'projectile') err(`${owner}: barrels only move where a projectile starts, and its attack isn't one`);
      else {
        for (const [name, x] of Object.entries(w.barrels)) {
          if (!w.anims[name]?.events.includes('fire')) err(`${owner}: barrels names "${name}", which isn't a fire animation it has (with a fireAt frame)`);
          if (!(typeof x === 'number' && Math.abs(x) <= 1)) err(`${owner}: barrel "${name}" must be a number of tiles from -1 to 1 (right of centre)`);
        }
      }
    }
    if (w.ammo && !reg.ammo.has(w.ammo)) err(`${owner}: unknown ammo "${w.ammo}"`);
    if (w.reraise !== undefined && typeof w.reraise !== 'boolean') err(`${owner}: reraise must be true or false`);
    if (w.charge) {
      const c = w.charge;
      if (!(c.time > 0)) err(`${owner}: charge.time must be above 0`);
      if (!(c.min >= 0 && c.min <= 1)) err(`${owner}: charge.min must be 0 to 1`);
      if (!(c.sink >= 0)) err(`${owner}: charge.sink must be 0 or more`);
      if (!(c.pull >= 0)) err(`${owner}: charge.pull must be 0 or more`);
      if (w.fire?.kind !== 'projectile') warn(`${owner}: charge only changes thrown or fired projectiles`);
    }
    if (w.fire) checkAttack(owner, w.fire);
    else if (w.charge || w.reraise) err(`${owner}: has no "fire" attack, so charge and reraise do nothing`);
    if (w.track) {
      const t = w.track;
      for (const k of Object.keys(t)) if (!TRACK_FIELDS.includes(k)) err(`${owner}: track has unknown field "${k}" (it takes ${TRACK_FIELDS.join(', ')})`);
      if (!(t.near >= 0 && t.far > t.near)) err(`${owner}: track needs near (tiles, 0 or more) below far`);
      if (typeof t.route !== 'boolean') err(`${owner}: track route must be true or false`);
      if (!(Array.isArray(t.blink) && t.blink.length === 2 && t.blink.every((b) => b > 0))) err(`${owner}: track blink must be [near, far] seconds between blinks, above 0`);
      // (Degrees, or [at near, at far].)
      const angles = (v) => (typeof v === 'number' || (Array.isArray(v) && v.length === 2)) && [].concat(v).every((a) => a >= 0 && a <= 180);
      if (!angles(t.facing)) err(`${owner}: track facing must be 0 to 180 degrees, or [near, far] of them`);
      if (t.warm != null) {
        if (!angles(t.warm)) err(`${owner}: track warm must be 0 to 180 degrees, or [near, far] of them`);
        if (!w.anims.litWarm) err(`${owner}: track warm needs a "litWarm" animation (its blink when roughly facing the signal)`);
      }
      if (!w.anims.lit) err(`${owner}: a tracker needs a "lit" animation (its blink)`);
    }
    for (const s of Object.values(w.sounds ?? {})) checkSound(owner, s);
  }

  const hero = reg.hero;
  if (!hero) err('Missing hero definition');
  else {
    for (const w of hero.startWeapons ?? []) if (!reg.weapons.has(w)) err(`hero: unknown start weapon "${w}"`);
    for (const a of Object.keys(hero.startAmmo ?? {})) if (!reg.ammo.has(a)) err(`hero: unknown start ammo "${a}"`);
    for (const [k, v] of Object.entries(hero.body ?? {})) {
      if (!(k in BODY)) err(`hero: unknown body field "${k}"`);
      else if (typeof v !== 'number' || !(v >= 0) || v === Infinity) err(`hero: body.${k} must be a number, 0 or more`);
    }
  }

  // A placement's conversation (things/talk.js): a list of lines, or of branches.
  const checkTalk = (who, talk, reads, sets) => {
    if (!Array.isArray(talk) || talk.length === 0) return err(`${who}: "talk" must be a list of lines, or of branches like { if, lines }`);
    if (talk.every((l) => typeof l === 'string')) return;
    talk.forEach((b, i) => {
      const where = `${who}: talk branch ${i + 1}`;
      if (!b || typeof b !== 'object' || Array.isArray(b)) return err(`${who}: "talk" is either all lines or all branches like { if, lines }, not a mix`);
      for (const k of Object.keys(b)) if (!TALK_FIELDS.includes(k)) err(`${where} has unknown field "${k}" (it takes ${TALK_FIELDS.join(', ')})`);
      if (!(Array.isArray(b.lines) && b.lines.length > 0 && b.lines.every((l) => typeof l === 'string'))) err(`${where} needs "lines", a list of one or more strings`);
      checkConditions(where, b, reads);
      if (b.set !== undefined) {
        if (!isFlags(b.set)) err(`${where}: "set" must be a story flag or a list of them`);
        else for (const f of [].concat(b.set)) sets.add(f);
      }
    });
  };

  for (const level of reg.levels.values()) {
    const owner = `Level "${level.id}"`;
    const keysPlaced = new Set();
    // Story flags the level sets, and where it reads them.
    const flagsSet = new Set();
    const flagReads = [];
    let built = null;
    for (let skill = 1; skill <= 5; skill++) {
      let b;
      try {
        b = buildLevel(reg, level, {
          skill,
          textureSlot: (id) => {
            if (!reg.textures.has(id) && skill === 3) err(`${owner}: unknown texture "${id}"`);
            return 0;
          },
        });
      } catch (e) {
        err(`${owner}: ${e.message}`);
        break;
      }
      if (skill === 3) {
        built = b;
        for (const e of b.errors) err(`${owner}: ${e}`);
      }
      for (const sp of b.spawns) {
        const def = reg.things.get(sp.type);
        if (!def) {
          if (skill === 3) err(`${owner}: unknown thing type "${sp.type}"`);
          continue;
        }
        if (def.kind === 'item' && def.pickup?.key) keysPlaced.add(def.pickup.key);
        if (sp.lit !== null && skill === 3 && !(typeof sp.lit === 'number' && sp.lit >= 0 && sp.lit <= 255)) err(`${owner}: a ${sp.type} at (${sp.x}, ${sp.y}): "lit" must be a light from 0 to 255`);
        if (sp.wander !== null && skill === 3) {
          if (def.kind !== 'npc') err(`${owner}: a ${sp.type} at (${sp.x}, ${sp.y}) has "wander", which only friendly characters take`);
          else if (!(typeof sp.wander === 'number' && sp.wander >= 0)) err(`${owner}: a ${sp.type} at (${sp.x}, ${sp.y}): "wander" must be a number of tiles, 0 or more`);
        }
        if ((sp.talk !== null || sp.name !== null) && skill === 3) {
          const who = `${owner}: a ${sp.type} at (${sp.x}, ${sp.y})`;
          const field = sp.talk !== null ? 'talk' : 'name';
          if (def.kind !== 'npc' && !(def.kind === 'monster' && sp.calm)) err(`${who} has "${field}", which only friendlies and calm monsters take`);
          if (sp.name !== null && !(typeof sp.name === 'string' && sp.name !== '')) err(`${who}: "name" must be a name to speak under`);
          if (sp.talk !== null) checkTalk(who, sp.talk, flagReads, flagsSet);
        } else if (sp.talk !== null) {
          // Flags set on other skills count as set.
          for (const b of Array.isArray(sp.talk) ? sp.talk : []) for (const f of [].concat(b?.set ?? [])) if (typeof f === 'string') flagsSet.add(f);
        }
        if (sp.calm !== null && skill === 3) {
          const who = `${owner}: a ${sp.type} at (${sp.x}, ${sp.y})`;
          if (def.kind !== 'monster') err(`${who} is placed "calm", which only monsters take (friendlies are always calm)`);
          else {
            const before = errors.length;
            checkCalm(who, sp.calm, true, flagReads);
            if (errors.length === before && sp.calm.patrol) checkPatrol(who, b.map, sp, def);
          }
        }
        const beatKey = `${owner}|${sp.type}|${sp.x}|${sp.y}`;
        if (sp.beat !== null && !beatsChecked.has(beatKey)) {
          beatsChecked.add(beatKey);
          const who = `${owner}: a ${sp.type} at (${sp.x}, ${sp.y})`;
          if (def.kind !== 'monster') err(`${who} has a "beat", which only monsters take`);
          else if (sp.calm !== null) err(`${who} has both "calm" and "beat" (a calm one patrols with calm.patrol)`);
          else {
            const before = errors.length;
            checkBeat(who, sp.beat);
            if (errors.length === before) checkPatrol(who, b.map, sp, def, sp.beat);
          }
        }
        for (const d of sp.drops ?? []) {
          const item = reg.things.get(d.item);
          if (!item) {
            if (skill === 3) err(`${owner}: a ${sp.type} drops unknown item "${d.item}"`);
          } else if (item.pickup?.key && d.chance >= 1) keysPlaced.add(item.pickup.key);
        }
      }
    }
    if (!built) continue;
    const widths = new Set(level.tiles.map((r) => r.length));
    if (widths.size > 1) warn(`${owner}: tile rows have different lengths (short rows are padded with solid void)`);
    if (level.things && level.things.length > level.tiles.length) warn(`${owner}: things grid has more rows than tiles`);
    const map = built.map;
    let hasExit = false;
    for (let i = 0; i < map.w * map.h; i++) if (map.flags[i] & F_EXIT) hasExit = true;
    for (const u of map.uses.values()) if (u.actions.some((a) => ['exit', 'secretExit', 'finale'].includes(a.action))) hasExit = true;
    for (const t of level.triggers ?? []) {
      if ([].concat(t.do ?? []).some((a) => ['exit', 'secretExit', 'finale'].includes(a.action))) hasExit = true;
    }
    if (!hasExit) warn(`${owner}: has no exit (exit tile, exit switch or exit trigger)`);
    // Open tiles must be fenced in by walls: rays that reach the void draw garbage.
    const leaks = [];
    for (let y = 0; y < map.h && leaks.length < 5; y++) {
      for (let x = 0; x < map.w; x++) {
        if (map.flags[y * map.w + x] & F_SOLID) continue;
        let open = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.flags[ny * map.w + nx] & F_VOID) open = true;
          }
        }
        if (open) leaks.push(`(${x}, ${y})`);
      }
    }
    if (leaks.length) err(`${owner}: floor touches the outside of the map (surround it with walls) at ${leaks.join(', ')}`);
    for (const d of map.doors) {
      if (d.lock && d.lock !== 'remote' && !keysPlaced.has(d.lock)) warn(`${owner}: door at (${d.x}, ${d.y}) needs key "${d.lock}" but none is placed`);
    }
    const checkActions = (where, list) => {
      for (const a of [].concat(list ?? [])) {
        const name = typeof a === 'string' ? a : a.action;
        if (!BUILTIN_ACTION_NAMES.includes(name) && !reg.actions.has(name)) err(`${owner}: ${where} uses unknown action "${name}"`);
        const lit = name === 'setLight' && map.sourcesWithTag(a.tag).length;
        // A signal can be on a placed thing.
        const placed = (name === 'setSignal' || name === 'remove') && built.spawns.some((sp) => sp.tag === a.tag);
        if (a.tag && !map.tags.has(a.tag) && !lit && !placed) err(`${owner}: ${where} refers to tag "${a.tag}" which no tile${name === 'setLight' ? ' or light' : name === 'setSignal' ? ' or placed thing' : ''} has`);
        if ((name === 'giveWeapon' || name === 'takeWeapon') && !reg.weapons.has(a.weapon)) err(`${owner}: ${where} ${name === 'giveWeapon' ? 'gives' : 'takes'} unknown weapon "${a.weapon}"`);
        if (a.thing && !reg.things.has(a.thing)) err(`${owner}: ${where} ${name === 'setSignal' ? 'tracks' : 'spawns'} unknown thing "${a.thing}"`);
        if (name === 'spawn') {
          if (a.wake !== undefined && typeof a.wake !== 'boolean') err(`${owner}: ${where}: spawn "wake" must be true or false`);
          if (a.angle !== undefined && typeof a.angle !== 'number' && typeof a.angle !== 'string') err(`${owner}: ${where}: spawn "angle" is content degrees`);
          if (a.skill !== undefined && !(Array.isArray(a.skill) && a.skill.length && a.skill.every((k) => Number.isInteger(k) && k >= 1 && k <= 5))) err(`${owner}: ${where}: spawn "skill" must be a list of skills, 1 to 5`);
        }
        if (name === 'remove' && !a.tag && !a.thing) err(`${owner}: ${where}: remove needs a "tag" (placed things) or a "thing" (a type)`);
        if (name === 'remove' && a.tag && !built.spawns.some((sp) => sp.tag === a.tag)) err(`${owner}: ${where} removes things tagged "${a.tag}" but none are placed`);
        if (name === 'explode' && !reg.explosions?.has(a.explosion)) err(`${owner}: ${where} sets off unknown explosion "${a.explosion}"`);
        if (a.action === 'music' && a.id && !reg.songs.has(a.id)) warn(`${owner}: ${where} plays unknown song "${a.id}"`);
        if (a.action === 'setLight' && a.lightFx !== undefined && LIGHT_FX[a.lightFx] === undefined) err(`${owner}: ${where} sets unknown lightFx "${a.lightFx}"`);
        if (name === 'fly') {
          if (!a.thing) err(`${owner}: ${where}: fly needs a "thing" to fly`);
          const bad = badPath(a.path, map);
          if (bad) err(`${owner}: ${where}: fly "path" ${bad}`);
          if (a.then !== undefined) checkActions(`${where}, fly's "then"`, a.then);
        }
        if (name === 'setFlag') {
          if (!(typeof a.flag === 'string' && a.flag !== '')) err(`${owner}: ${where} sets a flag but has no "flag" name`);
          if (a.value !== undefined && typeof a.value !== 'boolean') err(`${owner}: ${where}: setFlag "value" must be true or false`);
        }
      }
    };
    // (A flight's `then` actions set flags too.)
    const noteFlags = (list) => {
      for (const a of [].concat(list ?? [])) {
        if (a?.action === 'setFlag' && typeof a.flag === 'string') flagsSet.add(a.flag);
        if (a?.action === 'fly') noteFlags(a.then);
      }
    };
    for (const t of level.triggers ?? []) noteFlags(t.do);
    for (const u of map.uses.values()) noteFlags(u.actions);
    (level.triggers ?? []).forEach((t, i) => {
      const where = `trigger #${i + 1}`;
      if (!TRIGGER_EVENTS.includes(t.on)) err(`${owner}: ${where} has unknown event "${t.on}"`);
      if (t.on === 'killed' && t.tag) {
        if (!built.spawns.some((sp) => sp.tag === t.tag)) err(`${owner}: ${where} waits for monsters tagged "${t.tag}" but none are placed`);
      } else if (t.on === 'talk') {
        if (!t.thing && !t.tag) err(`${owner}: ${where} listens for talk but names no "thing" or "tag"`);
        else if (t.tag && !built.spawns.some((sp) => sp.tag === t.tag)) err(`${owner}: ${where} listens for talk from "${t.tag}" but nothing placed has that tag`);
      } else if (t.tag && !map.tags.has(t.tag)) err(`${owner}: ${where} refers to tag "${t.tag}" which no tile has`);
      if (t.thing && !reg.things.has(t.thing)) err(`${owner}: ${where} refers to unknown thing "${t.thing}"`);
      checkConditions(`${owner}: ${where}`, t, flagReads);
      checkActions(where, t.do);
    });
    for (const r of flagReads) if (!flagsSet.has(r.flag)) err(`${r.who} waits for flag "${r.flag}", which nothing in the level sets (a setFlag action, or a talk branch's "set")`);
    if (flagsSet.size > 0 && built) {
      for (const type of new Set(built.spawns.map((sp) => sp.type))) {
        for (const r of typeFlagReads.get(type) ?? []) if (!flagsSet.has(r.flag)) err(`${owner}: ${r.who} waits for flag "${r.flag}", which nothing in the level sets`);
      }
    }
    for (const u of map.uses.values()) checkActions('a switch', u.actions);
    if (level.music && !reg.songs.has(level.music)) warn(`${owner}: unknown music "${level.music}"`);
    if (level.sky && !reg.textures.has(level.sky)) err(`${owner}: unknown sky texture "${level.sky}"`);
    if (level.skyWrap !== undefined && !(Number.isInteger(level.skyWrap) && level.skyWrap >= 1)) err(`${owner}: skyWrap (how many times the sky goes round the horizon) must be a whole number, 1 or more`);
    if (level.haze) {
      const c = level.haze.color;
      if (!Array.isArray(c) || c.length !== 3 || !c.every((v) => typeof v === 'number' && v >= 0 && v <= 255)) err(`${owner}: haze needs a "color" of three numbers 0-255, like [40, 36, 64]`);
      if (level.haze.half !== undefined && !(level.haze.half > 0)) err(`${owner}: haze "half" (the distance in tiles at which it's halfway) must be above 0`);
      if (level.haze.indoors !== undefined && typeof level.haze.indoors !== 'boolean') err(`${owner}: haze "indoors" (the haze reaches into rooms seen from outside) must be true or false`);
      if (level.haze.gust !== undefined && !(level.haze.gust > 0)) err(`${owner}: haze "gust" (its half distance in a full gust of the weather) must be above 0`);
    }
    if (level.weather) {
      const layers = [].concat(level.weather);
      for (const w of layers) checkWeather(reg, w, owner, err);
      for (const f of ['wind', 'gusts']) if (layers.filter((w) => w[f] !== undefined).length > 1) err(`${owner}: weather gives "${f}" on more than one layer (it's the level's, give it once)`);
      const types = layers.map((w) => w.type);
      if (new Set(types).size < types.length) err(`${owner}: weather has a particle type in more than one layer`);
    }
    if (level.traffic !== undefined) checkTraffic(reg, level.traffic, map, owner, err);
    if (level.navReach !== undefined && !(typeof level.navReach === 'number' && level.navReach >= 1)) err(`${owner}: "navReach" (how many steps out the monsters plan their way to the player) must be a number, 1 or more`);
    if (typeof level.holster !== 'boolean') err(`${owner}: "holster" must be true or false`);
    else if (level.holster) {
      const actions = [...(level.triggers ?? []).flatMap((t) => [].concat(t.do ?? [])), ...[...map.uses.values()].flatMap((u) => u.actions)];
      if (!actions.some((a) => (typeof a === 'string' ? a : a?.action) === 'hostile')) err(`${owner}: "holster" keeps weapons down until the town turns, but no trigger or switch has the "hostile" action`);
    }
    if (level.hangings !== undefined) checkHangings(reg, level, map, owner, err);
    for (const id of [level.next, level.secretNext]) if (id && !reg.levels.has(id)) err(`${owner}: next level "${id}" does not exist`);
  }

  if (reg.episodes.size === 0) err('No episodes defined');
  for (const ep of reg.episodes.values()) {
    for (const id of ep.levels) if (!reg.levels.has(id)) err(`Episode "${ep.id}": unknown level "${id}"`);
  }
  checkTitleScene(reg, err);
  for (const f of ['small', 'big', 'hud', 'tiny']) if (!reg.fonts.has(f)) err(`Missing font "${f}"`);
  for (const c of reg.cheats) if (typeof c.run !== 'function') err(`Cheat "${c.code}" has no run()`);
  checkParticles(reg, err, warn);
  checkHangingTypes(reg, err);

  return { errors, warnings };
}

/** config.titleScene: a level that exists, and a path of two or more keyframes inside it. */
function checkTitleScene(reg, err) {
  const spec = reg.config?.titleScene;
  if (spec === undefined || spec === null) return;
  const owner = 'config.titleScene';
  const level = reg.levels.get(spec.level);
  if (!level) return err(`${owner}: unknown level "${spec.level}"`);
  if (spec.speed !== undefined && !(spec.speed > 0)) err(`${owner}: speed must be above 0 (tiles a second)`);
  if (spec.fade !== undefined && !(spec.fade >= 0)) err(`${owner}: fade must be 0 or more (seconds)`);
  if (spec.skill !== undefined && !(Number.isInteger(spec.skill) && spec.skill >= 1 && spec.skill <= 5)) err(`${owner}: skill must be 1 to 5`);
  if (!Array.isArray(spec.path) || spec.path.length < 2) return err(`${owner}: path needs two or more keyframes [x, y, z, angle, pitch?]`);
  const w = level.tiles[0].length;
  const h = level.tiles.length;
  spec.path.forEach((k, i) => {
    if (!Array.isArray(k) || k.length < 4 || k.length > 5 || !k.every(Number.isFinite)) return err(`${owner}: keyframe ${i} must be [x, y, z, angle, pitch?] (numbers)`);
    if (k[0] < 0 || k[1] < 0 || k[0] >= w || k[1] >= h) err(`${owner}: keyframe ${i} (${k[0]}, ${k[1]}) is outside ${level.id}'s ${w}x${h}`);
    return undefined;
  });
  return undefined;
}

/** What's wrong with a flight's path (the fly action's, a traffic lane's), or null. */
function badPath(path, map) {
  const keys = Array.isArray(path) ? path : [];
  const good = (k, i) => Array.isArray(k) && k.length === 5 && k.every((v) => typeof v === 'number' && Number.isFinite(v)) && (i === 0 || k[4] > 0);
  if (keys.length < 2 || !keys.every(good)) return 'is two or more keyframes [x, y, z, angle, seconds], seconds over 0 after the first';
  if (keys.some(([x, y]) => x < 0 || y < 0 || x >= map.w || y >= map.h)) return 'leaves the map';
  return null;
}

/** A level's traffic: lanes of a known thing, good paths and times. */
function checkTraffic(reg, traffic, map, owner, err) {
  if (!Array.isArray(traffic)) return err(`${owner}: "traffic" must be a list of lanes { thing, paths, every }`);
  const span = (v, low) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n)) && v[0] >= low && v[1] >= v[0];
  traffic.forEach((l, i) => {
    const where = `${owner}: traffic lane #${i + 1}`;
    if (!l || typeof l !== 'object') return err(`${where} must be { thing, paths, every }`);
    for (const k of Object.keys(l)) if (!['thing', 'paths', 'every', 'first', 'count', 'gap'].includes(k)) err(`${where} has unknown field "${k}" (it takes thing, paths, every, first, count, gap)`);
    const def = reg.things.get(l.thing);
    if (!def) err(`${where} flies unknown thing "${l.thing}"`);
    else if (def.solid) err(`${where} flies "${l.thing}", which is solid: traffic stops for nothing, so give it a thing that isn't`);
    if (!Array.isArray(l.paths) || l.paths.length === 0) err(`${where} needs "paths": a list of one or more paths of keyframes [x, y, z, angle, seconds]`);
    else l.paths.forEach((p, k) => { const bad = badPath(p, map); if (bad) err(`${where}: path #${k + 1} ${bad}`); });
    if (!span(l.every, 0) || !(l.every[0] > 0)) err(`${where}: "every" must be [shortest, longest] seconds between one and the next, above 0`);
    if (l.first !== undefined && !span(l.first, 0)) err(`${where}: "first" must be [shortest, longest] seconds before its first, 0 or more`);
    if (l.count !== undefined && !(Number.isInteger(l.count) && l.count >= 1 && l.count <= 8)) err(`${where}: "count" (how many go down the path together) must be a whole number, 1 to 8`);
    if (l.gap !== undefined && !(typeof l.gap === 'number' && l.gap > 0)) err(`${where}: "gap" (seconds between one of a group and the next) must be above 0`);
  });
}

/** A level's weather: a particle type it can keep that many of, and numbers in range. */
function checkWeather(reg, w, owner, err) {
  const nums = (v, n, lo) => Array.isArray(v) && v.length === n && v.every((k) => typeof k === 'number' && k >= lo);
  const type = reg.particles.get(w.type);
  if (!type) return err(`${owner}: weather uses unknown particle type "${w.type}"`);
  const cap = Math.min(type.cap ?? Infinity, type.shape === 'disc' ? DISC_CAP : POINT_CAP);
  if (!Number.isInteger(w.count) || w.count < 1 || w.count > cap) err(`${owner}: weather "count" must be a whole number, 1 to ${cap} (the most "${w.type}" there can be at once)`);
  if (w.range !== undefined && !(typeof w.range === 'number' && w.range >= 1 && w.range <= 64)) err(`${owner}: weather "range" (tiles each way round the camera) must be 1 to 64`);
  if (w.z !== undefined && !(nums(w.z, 2, 0) && w.z[1] > w.z[0])) err(`${owner}: weather "z" must be [low, high] heights above the floor, like [0.05, 2.5]`);
  if (w.drift !== undefined && !nums(w.drift, 2, 0)) err(`${owner}: weather "drift" must be [across, up or down] speeds of 0 or more, like [0.3, 0.1]`);
  if (w.fall !== undefined && !(typeof w.fall === 'number' && w.fall >= 0 && w.fall <= 60)) err(`${owner}: weather "fall" (the speed they're made going down at) must be 0 to 60 units a second`);
  if (w.wind !== undefined && !nums(w.wind, 3, -Infinity)) err(`${owner}: weather "wind" must be [x, y, z] in units per second, like [3, 1, 0]`);
  if (w.calm !== undefined && !(typeof w.calm === 'number' && w.calm >= 0 && w.calm <= 1)) err(`${owner}: weather "calm" (the share of its count in the air in a lull) must be 0 to 1`);
  if (w.shelter !== undefined && !(typeof w.shelter === 'number' && w.shelter >= 0)) err(`${owner}: weather "shelter" (how much higher something upwind keeps it off a tile) must be a height, 0 or more`);
  if (w.gusts !== undefined) {
    const g = w.gusts;
    const span = (v) => nums(v, 2, 0) && v[1] >= v[0];
    if (!g || typeof g !== 'object') err(`${owner}: weather "gusts" must be { every, hold, rise, fall, strength }`);
    else {
      for (const k of Object.keys(g)) if (!['every', 'hold', 'rise', 'fall', 'strength'].includes(k)) err(`${owner}: weather "gusts" has unknown field "${k}" (it takes every, hold, rise, fall, strength)`);
      if (g.every !== undefined && !(span(g.every) && g.every[0] > 0)) err(`${owner}: weather gusts "every" must be [shortest, longest] seconds between them, like [6, 14]`);
      if (g.hold !== undefined && !span(g.hold)) err(`${owner}: weather gusts "hold" must be [shortest, longest] seconds a full gust lasts, like [2, 5]`);
      for (const k of ['rise', 'fall']) if (g[k] !== undefined && !(typeof g[k] === 'number' && g[k] > 0)) err(`${owner}: weather gusts "${k}" must be seconds, above 0`);
      if (g.strength !== undefined && !(typeof g.strength === 'number' && g.strength >= 1)) err(`${owner}: weather gusts "strength" (the wind in a full gust, times its own) must be 1 or more`);
    }
  }
  return undefined;
}

/** Hanging types: the shape, a colour on a ramp, and numbers in range. */
function checkHangingTypes(reg, err) {
  const ramps = reg.paletteDef?.ramps ?? {};
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  const ranges = {
    width: [0.001, 1, "a rope's thickness in units"],
    spacing: [0.1, 4, 'units between points'],
    gravity: [0, 100, 'units per second per second'],
    drag: [0, 30, "how fast it takes up the air's speed, per second"],
    wind: [-10, 10, "the share of the level's wind that carries it"],
    breeze: [0, 10, 'units per second'],
    damping: [0, 1, 'the share of its speed kept each sixtieth of a second'],
    folds: [0, 1, 'units'],
  };
  for (const h of reg.hangings.values()) {
    const owner = `Hanging "${h.id}"`;
    if (!HANGING_SHAPES.includes(h.shape)) err(`${owner}: shape must be one of ${HANGING_SHAPES.join(', ')} (got "${h.shape}")`);
    if (h.color !== undefined) {
      const [ramp, t] = Array.isArray(h.color) ? h.color : [];
      if (!ramps[ramp] || !num(t ?? 0.5, 0, 1)) err(`${owner}: color must be [ramp, 0 to 1], like ['rust', 0.5]`);
    }
    for (const [key, [lo, hi, what]] of Object.entries(ranges)) {
      if (h[key] !== undefined && !num(h[key], lo, hi)) err(`${owner}: ${key} (${what}) must be ${lo} to ${hi}`);
    }
    if (h.stiffness !== undefined && !(Number.isInteger(h.stiffness) && h.stiffness >= 1 && h.stiffness <= 8)) err(`${owner}: stiffness (passes a step) must be a whole number, 1 to 8`);
    if (h.texture !== undefined) {
      if (h.shape !== 'cloth') err(`${owner}: only a cloth has a texture (a rope is its colour)`);
      else if (!reg.textures.has(h.texture)) err(`${owner}: unknown texture "${h.texture}"`);
    }
  }
}

/** A level's hangings: known types, points in the open, the numbers each shape needs, and room for them all. */
function checkHangings(reg, level, map, owner, err) {
  const list = level.hangings;
  if (!Array.isArray(list)) return err(`${owner}: "hangings" must be a list`);
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  let ok = true;
  list.forEach((s, k) => {
    const where = `${owner}: hanging ${k + 1}`;
    const bad = (m) => {
      err(`${where} ${m}`);
      ok = false;
    };
    const type = reg.hangings.get(s?.type);
    if (!type) return bad(`has unknown type "${s?.type}"`);
    const point = (key) => {
      const p = s[key];
      if (!Array.isArray(p) || p.length !== 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) return bad(`needs "${key}": [x, y, z]`);
      if (!map.inBounds(p[0] | 0, p[1] | 0) || p[0] < 0 || p[1] < 0) return bad(`"${key}" is off the map`);
      if (map.flags[(p[1] | 0) * map.w + (p[0] | 0)] & F_SOLID) return bad(`"${key}" is inside a wall (hang it just in front of one)`);
      if (map.floorAt(p[0], p[1], 0, p[2]) > p[2]) return bad(`"${key}" is below the floor there`);
      return undefined;
    };
    point('from');
    if (type.shape === 'cloth' || s.to !== undefined) point('to');
    if (type.shape === 'rope' && s.to !== undefined) {
      if (s.sag !== undefined && !num(s.sag, 0, 100)) bad('"sag" (how far its middle hangs below the line between its ends) must be 0 or more');
    } else if (s.length !== undefined && !num(s.length, 0.01, 100)) bad('"length" must be above 0');
    if (type.shape === 'cloth' && s.pin !== undefined && !HANGING_PINS.includes(s.pin)) bad(`"pin" must be one of ${HANGING_PINS.join(', ')}`);
    if (s.out !== undefined) {
      const o = s.out;
      if (type.shape !== 'cloth') bad('"out" is only for a cloth');
      else if (!Array.isArray(o) || o.length !== 3 || !o.every((v) => typeof v === 'number' && Number.isFinite(v))) bad('"out" must be [x, y, z]: the way from its top edge to its far edge');
      else if (!o.some((v) => v !== 0)) bad('"out" must not be [0, 0, 0]');
      else if (s.length !== undefined) bad('has both "out" and "length": a cloth with "out" is as long as it');
      if (s.sag !== undefined && !num(s.sag, 0, 100)) bad('"sag" (how far its middle sags) must be 0 or more');
    }
    if (s.light !== undefined && !num(s.light, 0, 255)) bad('"light" must be 0 to 255');
    return undefined;
  });
  // Room for them all (the level's hangings share one pool).
  if (ok) for (const e of new Hangings(map, [...reg.hangings.values()], list, reg.paletteDef?.ramps).errors) err(`${owner}: ${e}`);
  return undefined;
}

/** Particle types: colours by ramp and step, the enums, and numbers in range. */
function checkParticles(reg, err, warn) {
  const ramps = reg.paletteDef?.ramps ?? {};
  const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  const enums = { blend: PARTICLE_BLENDS, onFloor: PARTICLE_FLOORS, shape: PARTICLE_SHAPES, walls: PARTICLE_WALLS };
  if (reg.particles.size > 256) err(`At most 256 particle types (there are ${reg.particles.size})`);
  for (const p of reg.particles.values()) {
    const owner = `Particle "${p.id}"`;
    const step = (name, k) => {
      const r = ramps[name];
      if (!r) return err(`${owner}: unknown colour ramp "${name}"`);
      if (!Number.isInteger(k) || k < 0 || k >= r[1]) err(`${owner}: ramp "${name}" has steps 0 to ${r[1] - 1} (got ${k})`);
      return undefined;
    };
    for (const c of p.colors ?? []) {
      if (Number.isInteger(c) && c >= 0 && c < 255) continue;
      if (Array.isArray(c) && c.length === 2 && typeof c[0] === 'string') step(c[0], c[1]);
      else if (c && typeof c === 'object' && typeof c.ramp === 'string') {
        step(c.ramp, c.from);
        step(c.ramp, c.to);
      } else err(`${owner}: a colour must be [ramp, step], { ramp, from, to } or a palette index 0-254`);
    }
    for (const [key, list] of Object.entries(enums)) {
      if (p[key] !== undefined && !list.includes(p[key])) err(`${owner}: ${key} must be one of ${list.join(', ')} (got "${p[key]}")`);
    }
    const life = [].concat(p.life ?? 1);
    if (!life.every((v) => num(v, 0.001, 600)) || life.length > 2 || (life.length === 2 && life[1] < life[0])) err(`${owner}: life is seconds, or [min, max] (above 0)`);
    if (p.size !== undefined && !num(p.size, 0, 10)) err(`${owner}: size is in world units, 0 to 10`);
    if (p.maxPx !== undefined && !(Number.isInteger(p.maxPx) && p.maxPx >= 1 && p.maxPx <= 64)) err(`${owner}: maxPx must be a whole number of pixels, 1 to 64`);
    if (p.drag !== undefined && !num(p.drag, 0, 30)) err(`${owner}: drag (velocity lost per second) must be 0 to 30`);
    if (p.bounce !== undefined && !num(p.bounce, 0, 1)) err(`${owner}: bounce must be 0 to 1`);
    if (p.alpha !== undefined && !num(p.alpha, 0, 1)) err(`${owner}: alpha must be 0 to 1`);
    if (p.fadeIn !== undefined && !num(p.fadeIn, 0, 1)) err(`${owner}: fadeIn is a share of its life, 0 to 1`);
    if (p.fadeOut !== undefined && !num(p.fadeOut, 0.001, 1)) err(`${owner}: fadeOut is a share of its life, above 0 and at most 1`);
    for (const key of ['fadeIn', 'fadeOut']) {
      if (p[key] && p.blend !== 'dither' && !p.fade) warn(`${owner}: ${key} only works with blend 'dither', or with fade: true`);
    }
    if (p.fade && !['add', 'half'].includes(p.blend)) warn(`${owner}: fade is for blend 'add' or 'half' ('dither' always fades)`);
    if (p.streak !== undefined && !num(p.streak, 0, 1)) err(`${owner}: streak is seconds of travel, 0 to 1`);
    for (const key of ['gravity', 'wind']) if (p[key] !== undefined && typeof p[key] !== 'number') err(`${owner}: ${key} must be a number`);
    if (p.grow !== undefined && !num(p.grow, 0, 20)) err(`${owner}: grow is how many times its size it ends at, 0 to 20`);
    if (p.trail !== undefined) {
      const tr = p.trail;
      if (!reg.particles.has(tr?.type)) err(`${owner}: its trail has unknown particle type "${tr?.type}"`);
      else if (reg.particles.get(tr.type).trail) warn(`${owner}: its trail's type "${tr.type}" leaves a trail too`);
      if (tr?.every !== undefined && !num(tr.every, 0.001, 60)) err(`${owner}: trail.every is seconds between, above 0`);
      if (tr?.for !== undefined && !num(tr.for, 0, 600)) err(`${owner}: trail.for is seconds, 0 or more`);
    }
    if (p.splash !== undefined) {
      const sp = p.splash;
      if (!reg.particles.has(sp?.type)) err(`${owner}: its splash has unknown particle type "${sp?.type}"`);
      else if (reg.particles.get(sp.type).splash) err(`${owner}: its splash's type "${sp.type}" splashes too`);
      if ((p.onFloor ?? 'die') !== 'die') err(`${owner}: a splash is left where it dies on a floor, so it needs onFloor 'die'`);
      if (sp?.count !== undefined && !(Number.isInteger(sp.count) && sp.count >= 1 && sp.count <= 16)) err(`${owner}: splash.count must be a whole number, 1 to 16`);
      if (sp?.speed !== undefined && !(Array.isArray(sp.speed) && sp.speed.length === 2 && sp.speed.every((v) => typeof v === 'number' && v >= 0) && sp.speed[1] >= sp.speed[0])) err(`${owner}: splash.speed must be [slowest, fastest] in units per second`);
      if (sp?.spread !== undefined && !num(sp.spread, 0, 2)) err(`${owner}: splash.spread is 0 (straight up) to 2 (all round)`);
    }
    const classCap = p.shape === 'disc' ? DISC_CAP : POINT_CAP;
    if (p.cap !== undefined && !(p.cap >= 1)) err(`${owner}: cap must be at least 1`);
    else if (p.cap > classCap) warn(`${owner}: cap ${p.cap} is above the ${p.shape === 'disc' ? 'disc' : 'point'} cap of ${classCap}`);
  }
}
