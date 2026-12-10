import { buildLevel } from './level.js';
import { waterThink } from './water.js';
import { F_SECRET, F_DAMAGE, F_EXIT, F_USE } from './tilemap.js';
import { Backdrop } from './backdrop.js';
import { initNpc, npcThink, npcReact, npcPain } from '../things/npc.js';
import { castRay, traceRay3D, blockedByMap, fenceBlocks, rayCircle } from './physics.js';
import { updateDoors, openDoor, closeDoor } from './doors.js';
import { updateLifts, startLift, liftAt } from './lifts.js';
import { LightEffects } from './lights.js';
import { LightMap } from './lightmap.js';
import { Particles } from './particles.js';
import { Weather } from './weather.js';
import { Hangings } from './hangings.js';
import { Explosions } from './explosions.js';
import { GLINT_REACH } from './lightsources.js';
import { FlowField, WALKER, UNREACHABLE } from './nav.js';
import { noiseAlert } from './noise.js';
import { Triggers } from './triggers.js';
import { runActions } from './actions.js';
import { updateFlights, Traffic } from './flights.js';
import { Thing } from '../things/thing.js';
import { overlap } from '../things/shape.js';
import { PlayerState, playerThink, playerCamera } from '../things/player.js';
import { monsterThink, wakeMonster, monsterPain, applyMomentum } from '../things/monster.js';
import { makeCalm, makeBeat, endCalm, calmReact } from '../things/calm.js';
import { makeTalk } from '../things/talk.js';
import { pushable } from '../things/push.js';
import { projectileThink, launchProjectile, effectThink } from '../things/projectile.js';
import { tryPickup } from '../things/pickups.js';
import { damage, radiusDamage, hitscan, meleeTarget, corpseThink } from '../combat/damage.js';
import { emitThink, startleNear } from '../things/emit.js';
import { weaponSprites, bestWeapon } from '../things/weapons.js';
import { TEXELS_PER_UNIT } from '../config.js';
import { ThingGrid } from './thinggrid.js';

/** Difficulty settings (1 = easiest .. 5 = nightmare). Placement per skill is up to each level. */
export const SKILLS = {
  1: { damageTaken: 0.5, ammoMultiplier: 2, monsterSpeed: 1, cooldownMultiplier: 1.35, fast: false },
  2: { damageTaken: 1, ammoMultiplier: 1, monsterSpeed: 1, cooldownMultiplier: 1.15, fast: false },
  3: { damageTaken: 1, ammoMultiplier: 1, monsterSpeed: 1, cooldownMultiplier: 1, fast: false },
  4: { damageTaken: 1, ammoMultiplier: 1, monsterSpeed: 1.05, cooldownMultiplier: 0.9, fast: false },
  5: { damageTaken: 1, ammoMultiplier: 2, monsterSpeed: 1.45, cooldownMultiplier: 0.55, fast: true },
};

const USE_RANGE = 2.6;
/** How far the player can talk to someone (tiles): across a booth's table or the bar. */
const TALK_RANGE = 3.5;
/**
 * Items are in reach from slightly above them (Doom allows 8 map units, about
 * a quarter of a tile here) up to the top of the player's body. Jumping over
 * an item doesn't pick it up.
 */
const PICKUP_BELOW_FEET = 0.3;
const FLOOR_DAMAGE_INTERVAL = 0.9;
/** Gravity for everything but the player (who has its own in the hero's body). */
const GRAVITY = 28;
/** How far a walking body may hang over the edge of a drop it won't step off. */
const OVERHANG = 0.15;
/** The widest turn a blocked move tries when sliding (80 degrees): a push nearly straight into a wall stops. */
const SLIDE_TURN = (80 * Math.PI) / 180;
/** A sprite frame's height in world units, as the sprite renderer draws it. */
const spriteHeight = (sheet, def) => (sheet.fh * (def?.scale ?? 1) * (sheet.scale ?? 1)) / TEXELS_PER_UNIT;
/** While a lift moves, flow fields are refreshed this often (seconds). */
const NAV_REFRESH = 0.25;
/** How many steps along the route signalWay looks for the furthest one in a straight walk. */
const ROUTE_AHEAD = 48;
/** Further than this between two ticks, the eye jumped (a teleport): drawn there, not between. */
const CAM_SNAP = 2;

/**
 * One running level: the map, every thing in it, and the rules that tie
 * them together. Rendering, input and audio live outside; the world only
 * calls `services` (audio, hud messages, music) when it needs them.
 */
/** How far through its animation a thing is (0-1). */
function animProgress(t) {
  const a = t.anim;
  if (!a) return 0;
  let done = t.animTime;
  let total = 0;
  for (let k = 0; k < a.durations.length; k++) {
    total += a.durations[k];
    if (k < t.animPos) done += a.durations[k];
  }
  return t.animDone ? 1 : total > 0 ? Math.min(1, done / total) : 0;
}

/**
 * How far a bobbing decoration (`bob: { height, period }`) is drawn above
 * its place at `time`: a slow sine `height` up and down, each thing at its
 * own point in it (from where it was put), so two don't bob together.
 * Drawn only: its z, collision and shots stay where it is.
 */
function bobAt(t, time) {
  if (t.bobPhase === undefined) {
    const k = Math.sin(t.x * 12.9898 + t.y * 78.233) * 43758.5453;
    t.bobPhase = k - Math.floor(k);
  }
  const { height, period, roll = 0 } = t.def.bob;
  const a = (time / period + t.bobPhase) * Math.PI * 2;
  // The roll leads the rise by a quarter swing, so it sways as it floats.
  t.bobRoll = ((roll * Math.PI) / 180) * Math.cos(a);
  return height * Math.sin(a);
}

/**
 * The time a model's idle motions (defs.js defineModel `idle`) are drawn at:
 * the world's, plus up to a minute of its own (from where it was put), so
 * two of them don't breathe and turn together.
 */
function idleAt(t, time) {
  if (t.idlePhase === undefined) {
    const k = Math.sin(t.x * 39.3468 + t.y * 11.135) * 24634.6345;
    t.idlePhase = (k - Math.floor(k)) * 60;
  }
  return time + t.idlePhase;
}

/**
 * How far a swaying decoration (`sway: { amount, period }`) leans at its
 * top at `time`, as t.swayX and t.swayY (units): a swing of `amount`
 * either way over `period` seconds, along the level's wind (east with
 * none), its phase travelling with the wind so neighbours move a little
 * apart, as a gust crosses a field; in a full gust (the weather's `gust`,
 * 0 to 1) it swings half as far again, leaning downwind, never back past
 * upright.
 */
function swayAt(t, time, weather) {
  const { amount, period } = t.def.sway;
  const w = weather?.wind;
  let dx = 1;
  let dy = 0;
  if (w && (w[0] || w[1])) {
    const l = Math.hypot(w[0], w[1]);
    dx = w[0] / l;
    dy = w[1] / l;
  }
  if (t.swayPhase === undefined) {
    const k = Math.sin(t.x * 12.9898 + t.y * 78.233) * 43758.5453;
    t.swayPhase = (k - Math.floor(k)) * 0.35;
  }
  const g = weather ? weather.gust : 0;
  // (Along the wind, a wave a dozen tiles long; plus each one's own bit.)
  const a = (time / period - (t.x * dx + t.y * dy) / 12 + t.swayPhase) * Math.PI * 2;
  // (In a full gust it swings half as far again round a lean as big, so
  // never back past upright.)
  const sw = Math.sin(a);
  const lean = amount * (sw + g * 1.5 * (1 + sw) - g * sw);
  t.swayX = dx * lean;
  t.swayY = dy * lean;
}

export class World {
  /**
   * @param {{registry:any, assets?:any, audio?:any, rng:any, settings?:any, hooks?:any}} services
   * @param {*} level a defineLevel() result
   * @param {{skill?:number, snapshot?:any}} [opts]
   */
  constructor(services, level, { skill = 3, snapshot = null } = {}) {
    this.registry = services.registry;
    this.assets = services.assets ?? null;
    this.audio = services.audio ?? null;
    this.rng = services.rng;
    this.settings = services.settings ?? {};
    this.hooks = services.hooks ?? {};
    this.game = services.game ?? null;
    this.level = level;
    this.skill = skill;
    this.skillInfo = SKILLS[skill] ?? SKILLS[3];
    this.time = 0;
    this.things = [];
    /** Things with a `startle` (things/emit.js), kept apart so a shot needn't look through every thing. */
    this.startlers = [];
    this.exitRequested = null;
    this.restartRequested = false;
    this.lastNoise = -1;
    this.floorTimer = 0;
    /** The friendly NPC the player last walked into (it reacts on its next think). */
    this.playerBumped = null;
    /** Where the eye was before the last tick ({ x, y, z }), for camera(). */
    this.camFrom = null;
    /** Story flags (the setFlag action), for triggers' and conversations' `if` and `unless`. */
    this.flags = new Set();
    /** Things being flown along keyframes (the fly action, world/flights.js). */
    this.flights = [];
    /** The level's lanes of passing ships (`traffic`, world/flights.js). */
    this.traffic = level.traffic?.length ? new Traffic(this, level.traffic) : null;
    /** What a tracker weapon tracks (the setSignal action): `{ tag }` or `{ thing }`, or null. */
    this.signal = null;
    /** The flow field toward the signal, for trackers that follow the route (signalWay); made when first wanted. */
    this.signalNav = null;
    /** Has the town's switch been thrown (turnHostile)? */
    this.hostile = false;

    const slot = this.assets ? (id) => this.assets.textureSlot(id) : () => 0;
    const built = buildLevel(this.registry, level, { skill, textureSlot: slot });
    this.buildErrors = built.errors;
    this.map = built.map;
    /** Solid things by block, for checkPosition. */
    this.grid = new ThingGrid(this.map.w, this.map.h);
    this.fog = level.fog ?? 0.05;
    /** Outdoors, surfaces fade toward this colour with distance (halfway at `half` tiles) instead of darkening. */
    this.haze = level.haze ? { color: level.haze.color, half: level.haze.half ?? 40, indoors: !!level.haze.indoors } : null;
    /** The haze's half distance in a lull, and in a full gust (`haze.gust`: it swells with the weather's gusts). */
    this.hazeHalf = this.haze ? [this.haze.half, level.haze.gust ?? this.haze.half] : null;
    /** Terrain past the edge of play, drawn where the sky shows (world/backdrop.js). */
    this.backdrop = level.backdrop ? new Backdrop(level.backdrop, (id) => (this.assets ? this.assets.textureSlot(id) : 0)) : null;
    /** How many times the sky's texture goes round the horizon. */
    this.skyWrap = level.skyWrap ?? 2;
    this.skyTexture = level.sky && this.assets ? this.assets.textures[this.assets.textureSlot(level.sky)] : null;
    /** Smooth light, interpolated between tile centres (the renderer reads `map.lightmap`). */
    this.lightmap = new LightMap(this.map, { occlusion: level.occlusion ?? 0 });
    this.map.lightmap = this.lightmap;
    /** Light from sources only, reaching further, for glints on sprites (the renderer reads `map.glintmap`). */
    this.glintmap = new LightMap(this.map, { glint: true });
    this.map.glintmap = this.glintmap;
    /** Sparks, smoke, sand: cosmetic, drawn as points (render/particles.js). */
    this.particles = new Particles(this.map, [...this.registry.particles.values()], this.registry.paletteDef?.ramps);
    /** Dust or sand in the air round the camera, under the sky (world/weather.js); filled on the first tick. */
    this.weather = level.weather ? new Weather(this.particles, this.map, level.weather) : null;
    /** Ropes and cloth hanging from fixed points, moving in the air (world/hangings.js): cosmetic. */
    const texture = (id) => {
      if (!this.assets) return null;
      const s = this.assets.textureSlot(id);
      const t = this.assets.textures[s];
      return t ? { slot: s, w: t.w, h: t.h } : null;
    };
    this.hangings = new Hangings(this.map, [...this.registry.hangings.values()], level.hangings ?? [], this.registry.paletteDef?.ramps, [].concat(level.weather ?? []).find((w) => w.wind)?.wind, texture);
    this.buildErrors.push(...this.hangings.errors);
    /** Explosions made of particles, a flash and a sound (world/explosions.js), set off with explode(). */
    this.explosions = new Explosions(this);
    this.lights = new LightEffects(this.map, this.rng, this.lightmap);
    this.nav = new FlowField(this.map, WALKER, level.navReach);
    /** Flow fields per kind of body (see navFor), the walker's being `nav`. */
    this.navFields = new Map([[navKey(WALKER), this.nav]]);
    this.navRefresh = 0;
    this.triggers = new Triggers(this, level.triggers);

    this.stats = { kills: 0, totalKills: 0, items: 0, totalItems: 0, secrets: 0, totalSecrets: 0, time: 0 };
    this._initSecrets();

    // Player.
    const hero = this.registry.hero ?? {};
    const start = built.playerStart ?? { x: 1.5, y: 1.5, angle: 0 };
    this.playerDef = {
      id: 'player',
      kind: 'player',
      radius: hero.radius ?? 0.5,
      height: hero.body?.height ?? 1.7,
      health: hero.health ?? 100,
      solid: true,
      shootable: true,
      anims: {},
      sounds: hero.sounds ?? {},
      hooks: {},
      bleeds: true,
      blood: hero.blood ?? 'blood',
      mass: 100,
    };
    this.player = new Thing(this.playerDef, start.x, start.y, start.angle);
    this.player.player = new PlayerState(this.registry, snapshot);
    // (The lower storey under a slab, unless the start's `z` puts it on top.)
    this.player.z = this.map.floorAt(start.x, start.y, this.player.radius, (start.z ?? -Infinity) + 0.5);
    this.player.pitch = 0;
    this.player.health = this.player.player.health;
    this.things.push(this.player);
    this.grid.update(this.player);
    this._lastTile = -1;

    for (const s of built.spawns) {
      if (this.settings.noMonsters && this.registry.things.get(s.type)?.kind === 'monster') continue;
      const t = this.spawn(s.type, s.x, s.y, s.angle);
      if (!t) continue;
      t.ambush = s.ambush;
      t.tag = s.tag;
      t.drops = s.drops;
      if (s.z !== null && s.z !== undefined) t.z = s.z;
      if (s.lit !== null && s.lit !== undefined) t.fixedLight = s.lit;
      if (s.wander !== null && s.wander !== undefined && t.kind === 'npc') {
        t.wanderReach = s.wander;
        initNpc(this, t);
      }
      if (s.calm && t.kind === 'monster') makeCalm(this, t, s.calm);
      else if (s.beat && t.kind === 'monster') makeBeat(this, t, s.beat);
      // Who they are in what they say, and what they say when used (things/talk.js).
      if (s.name) t.speaker = s.name;
      if (s.talk) t.talk = makeTalk(s.talk);
      if (t.kind === 'monster' && t.def.countKill) this.stats.totalKills++;
      if (t.kind === 'item' && t.def.countItem) this.stats.totalItems++;
    }
    this.nav.update(Math.floor(start.x), Math.floor(start.y), true, this.reach(this.player));
    this.triggers.start();
  }

  _initSecrets() {
    const map = this.map;
    this.secretGroup = new Int16Array(map.w * map.h).fill(-1);
    let groups = 0;
    for (let i = 0; i < map.w * map.h; i++) {
      if (!(map.flags[i] & F_SECRET) || this.secretGroup[i] >= 0) continue;
      const g = groups++;
      const stack = [i];
      this.secretGroup[i] = g;
      while (stack.length) {
        const c = stack.pop();
        const cx = c % map.w;
        const cy = (c / map.w) | 0;
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (!map.inBounds(nx, ny)) continue;
          const n = ny * map.w + nx;
          if (map.flags[n] & F_SECRET && this.secretGroup[n] < 0) {
            this.secretGroup[n] = g;
            stack.push(n);
          }
        }
      }
    }
    this.secretFound = new Uint8Array(groups);
    this.stats.totalSecrets = groups;
  }

  // ------------------------------------------------------------ things

  /**
   * Create a thing of a registered type. Returns null for unknown types. Under
   * a slab it goes in the lower storey, unless `z` (a height it's dropped
   * from, say a monster's feet) reaches the slab's top.
   */
  spawn(type, x, y, angle = 0, z = null) {
    const def = this.registry.things.get(type);
    if (!def) {
      console.warn(`Unknown thing type "${type}"`);
      return null;
    }
    const t = new Thing(def, x, y, angle);
    t.sheet = this.assets?.sheetFor(def) ?? null;
    t.model = this.assets?.modelFor(def) ?? null;
    if (def.kind === 'projectile') {
      if (!t.setAnim('fly')) t.setAnim('idle');
    } else if (!t.setAnim('idle')) {
      t.setAnim('walk');
    }
    // (Model scenery with lines collides as them, drawn to fit where it's
    // put, often back to a wall: its radius says nothing, so it stays.)
    if (t.solid && !t.model?.lines?.length) this.unstick(t);
    if (def.kind === 'monster') t.timer = this.rng.range(0, 0.3);
    if (def.kind === 'npc') initNpc(this, t);
    const reach = (z ?? -Infinity) + 0.5;
    if (def.kind === 'decoration' && def.hanging) t.z = this.map.ceilAt(x, y, 0, reach) - (t.sheet ? spriteHeight(t.sheet, def) : t.height);
    else if (def.kind !== 'projectile' && def.kind !== 'effect') t.z = this.map.floorAt(x, y, 0, reach) + (def.z ?? 0);
    this.things.push(t);
    if (def.startle) this.startlers.push(t);
    def.hooks?.onSpawn?.(this, t);
    this.grid.update(t);
    return t;
  }

  /**
   * Things wider than half a tile, placed at a tile centre beside a wall,
   * would start with their body in the wall and be stuck there. Move them to
   * the nearest spot that's clear (searching outward a little at a time).
   */
  unstick(t) {
    if (!blockedByMap(this.map, t.x, t.y, t.radius, t.z)) return;
    for (let d = 0.05; d <= 1; d += 0.05) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const x = t.x + Math.cos(a) * d;
        const y = t.y + Math.sin(a) * d;
        if (!blockedByMap(this.map, x, y, t.radius, t.z)) {
          t.x = x;
          t.y = y;
          this.grid.update(t);
          return;
        }
      }
    }
  }

  remove(t) {
    t.removed = true;
    this.grid.update(t);
  }

  spawnEffect(id, x, y, z = 0) {
    if (!id || !this.registry.things.has(id)) return null;
    const e = this.spawn(id, x, y);
    if (e) e.z = z - (e.sheet ? spriteHeight(e.sheet, e.def) * 0.5 : 0);
    return e;
  }

  /**
   * Set off explosion `id` (defineExplosion) at (x, y, z): particles, a flash
   * and a sound, for looks only. `dir` is the way it faces (out of what it
   * hit); near the floor it faces up.
   */
  explode(id, x, y, z, opts) {
    return this.explosions.explode(id, x, y, z, opts);
  }

  spawnProjectile(id, owner, angle, spec, aim, side = 0) {
    return launchProjectile(this, id, owner, angle, spec, aim, side);
  }

  // ------------------------------------------------------------ movement

  /**
   * Highest floor under a box of half-size r at (x, y). Under a slab, the
   * floor of the storey a body reaching up to `reach` is in (see reach()).
   */
  floorAt(x, y, r = 0, reach = Infinity) {
    return this.map.floorAt(x, y, r, reach);
  }

  /** Lowest ceiling over a box of half-size r at (x, y) (storeys as in floorAt). */
  ceilAt(x, y, r = 0, reach = Infinity) {
    return this.map.ceilAt(x, y, r, reach);
  }

  /**
   * How high thing `t` reaches for a floor: its feet plus the step it can
   * take. A slab whose top is within reach is under it (it's on the upper
   * storey); a higher one is over it.
   */
  reach(t) {
    return t.z + this.stepHeight(t);
  }

  /**
   * Can thing `t` stand at (x, y)? Checks walls, closed doors, floors too high
   * to step onto, ceilings too low to fit under, and solid things at the same
   * height. A `walk` also won't leave the body straddling a drop deeper than
   * the thing steps down (Doom's dropoff rule): monsters and friendlies don't
   * walk off ledges or hang over their edges, but can be knocked off.
   */
  checkPosition(t, x, y, walk = false) {
    const map = this.map;
    if (blockedByMap(map, x, y, t.radius, t.z)) return false;
    if (t.kind !== 'projectile' && fenceBlocks(map, x, y, t.radius, t.z, t.z + t.height)) return false;
    const reach = this.reach(t);
    const floor = map.floorAt(x, y, t.radius, reach);
    const ceil = map.ceilAt(x, y, t.radius, reach);
    if (floor - t.z > this.stepHeight(t)) return false;
    if (walk && !t.player && !t.def.flying) {
      // A body may hang a little over an edge (OVERHANG), so it needn't be
      // exactly centred on a one-tile-wide step to stand on it.
      const r = Math.max(0, t.radius - OVERHANG);
      const straddle = map.floorAt(x, y, r, reach) - map.lowFloorAt(x, y, r, reach);
      // (Already straddling one, say after a push, it may still move to straddle less.)
      const now = map.floorAt(t.x, t.y, r, reach) - map.lowFloorAt(t.x, t.y, r, reach);
      if (straddle > this.dropHeight(t) + 1e-6 && straddle > now - 1e-6) return false;
    }
    if (ceil - Math.max(floor, t.z) < t.height) return false;
    if (!t.solid || t.kind === 'projectile') return true;
    // The solid things listed in the blocks round the body (thinggrid.js).
    const g = this.grid;
    if (!g.fresh) g.sync(this.things);
    const x1 = g.col(x + t.radius);
    const y1 = g.row(y + t.radius);
    for (let by = g.row(y - t.radius); by <= y1; by++) {
      for (let bx = g.col(x - t.radius); bx <= x1; bx++) {
        const cell = g.cells[by * g.bw + bx];
        for (let i = 0; i < cell.length; i++) {
          const o = cell[i];
          if (o === t || !o.solid || o.removed || o.kind === 'projectile') continue;
          if (o.z >= t.z + t.height || t.z >= o.z + o.height) continue;
          // (Model scenery with `lines` collides as those walls, others as cylinders.)
          const depth = overlap(o, x, y, t.radius);
          if (depth > 0) {
            // Allow moving apart if already overlapping.
            if (depth > overlap(o, t.x, t.y, t.radius)) {
              if (t === this.player && (o.kind === 'npc' || o.calm)) this.playerBumped = o;
              return false;
            }
          }
        }
      }
    }
    return true;
  }

  /** How high a step thing `t` can walk up right now. */
  stepHeight(t) {
    if (t.player) {
      const body = t.player.body;
      return t.player.onGround ? body.stepHeight : body.airStep;
    }
    return t.def.stepHeight ?? WALKER.step;
  }

  /** How far down a monster or friendly will walk off a ledge (Doom: no further than it steps up). */
  dropHeight(t) {
    return t.def.dropHeight ?? this.stepHeight(t);
  }

  /**
   * Where a walking thing stands at its position: the floor, plus any `z`
   * offset of its def (a flyer's `z` is its hover height, so not for those).
   */
  groundZ(t) {
    return this.map.floorAt(t.x, t.y, t.radius, this.reach(t)) + (t.def.flying ? 0 : (t.def.z ?? 0));
  }

  /**
   * Move with wall sliding. Returns true if the thing moved at all. `walk`
   * moves (a monster's own steps) won't go off ledges; pushes can. Walkers
   * step straight up onto higher floors and fall down to lower ones (see fall).
   */
  tryMove(t, dx, dy, walk = false) {
    const moved = this._slide(t, dx, dy, walk);
    if (moved && !t.player && !(t.def.flying && !t.dead)) t.z = Math.max(t.z, this.groundZ(t));
    return moved;
  }

  /**
   * Gravity for things other than the player: falling to the floor (riding a
   * lift down included). Live flyers instead stay between the floor and
   * ceiling; dead ones drop.
   */
  fall(t, dt) {
    // (A fixed decoration stays where it was put: against a wall, on one, on a stack.)
    if (t.def.hanging || t.def.fixed) return;
    if (t.def.flying && !t.dead) {
      const reach = this.reach(t);
      const floor = this.map.floorAt(t.x, t.y, t.radius, reach);
      const top = this.map.ceilAt(t.x, t.y, t.radius, reach) - t.height;
      t.z = Math.max(floor, Math.min(Math.max(floor, top), t.z));
      return;
    }
    const ground = this.groundZ(t);
    if (t.z <= ground) {
      t.z = ground;
      t.vz = 0;
      return;
    }
    t.vz -= GRAVITY * dt;
    t.z += t.vz * dt;
    if (t.z <= ground) {
      t.z = ground;
      t.vz = 0;
    }
  }

  /** The flow field toward the player for a monster's kind of body. */
  navFor(t) {
    if (t.navField) return t.navField;
    const profile = {
      step: this.stepHeight(t),
      drop: this.dropHeight(t),
      height: t.height,
      flying: !!t.def.flying,
    };
    const key = navKey(profile);
    let field = this.navFields.get(key);
    if (!field) {
      field = new FlowField(this.map, profile, this.level.navReach);
      field.update(Math.floor(this.player.x), Math.floor(this.player.y), true, this.reach(this.player));
      this.navFields.set(key, field);
    }
    t.navField = field;
    return field;
  }

  _slide(t, dx, dy, walk = false) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.4));
    const sx = dx / steps;
    const sy = dy / steps;
    let moved = false;
    for (let i = 0; i < steps; i++) {
      if (this.checkPosition(t, t.x + sx, t.y + sy, walk)) {
        t.x += sx;
        t.y += sy;
        moved = true;
        continue;
      }
      // Blocked: first close the gap to what's in the way (to a sixteenth of
      // the step), so the slide starts touching it and turns the right way.
      let f = 0;
      for (let h = 0.5; h > 0.05; h /= 2) {
        if (this.checkPosition(t, t.x + sx * (f + h), t.y + sy * (f + h), walk)) f += h;
      }
      if (f > 0) {
        t.x += sx * f;
        t.y += sy * f;
        moved = true;
      }
      const m = this._slideMove(t, sx * (1 - f), sy * (1 - f), walk);
      if (!m) {
        if (t.player) t.vx = t.vy = 0;
        break;
      }
      t.x += m[0];
      t.y += m[1];
      moved = true;
      // The player keeps only the part of its velocity along the slide, so
      // pressing into a wall at any angle doesn't brake it.
      if (t.player) {
        const len = Math.hypot(m[0], m[1]);
        const ux = m[0] / len;
        const uy = m[1] / len;
        const v = Math.max(0, t.vx * ux + t.vy * uy);
        t.vx = v * ux;
        t.vy = v * uy;
      }
    }
    if (moved) this.grid.update(t);
    return moved;
  }

  /**
   * A blocked move (sx, sy): the free move that gets furthest along it, or
   * null. Tries each axis (exact along a flat wall) and, on each side, the
   * move turned toward the wall's line and shortened by the cosine of the
   * turn, bisecting for the smallest turn that's free (within 2.5 degrees):
   * close to the move projected on the surface, whatever its angle or shape.
   */
  _slideMove(t, sx, sy, walk) {
    const d2 = sx * sx + sy * sy;
    let best = null;
    // (Gain is how far a move gets along the step, times the step's length.
    // Under a hundredth of the step, like cos(90 degrees), isn't a slide: a
    // body creeping along a wall by a hair each tick hasn't moved.)
    let gain = d2 * 1e-4;
    if (sx * sx > gain && this.checkPosition(t, t.x + sx, t.y, walk)) {
      best = [sx, 0];
      gain = sx * sx;
    }
    if (sy * sy > gain && this.checkPosition(t, t.x, t.y + sy, walk)) {
      best = [0, sy];
      gain = sy * sy;
    }
    // (Walking into someone who gives way (push.js), the player leans on
    // them rather than slipping round them.)
    if (t.player && this._pushableAt(t, t.x + sx, t.y + sy)) return best;
    for (const side of [1, -1]) {
      let lo = 0;
      let hi = SLIDE_TURN;
      if (!this._turnFree(t, sx, sy, side * hi, walk)) continue;
      for (let k = 0; k < 5; k++) {
        const mid = (lo + hi) / 2;
        if (this._turnFree(t, sx, sy, side * mid, walk)) hi = mid;
        else lo = mid;
      }
      const g = d2 * Math.cos(hi) ** 2;
      if (g > gain) {
        const c = Math.cos(side * hi);
        const s = Math.sin(side * hi);
        best = [(sx * c - sy * s) * c, (sx * s + sy * c) * c];
        gain = g;
      }
    }
    return best;
  }

  /** Is someone the player can push in the way of body `t` at (x, y)? */
  _pushableAt(t, x, y) {
    for (const o of this.things) {
      if (o === t || !pushable(o) || o.z >= t.z + t.height || t.z >= o.z + o.height) continue;
      if (overlap(o, x, y, t.radius) > 0) return true;
    }
    return false;
  }

  /** Is the move (sx, sy) turned by `turn` and shortened by its cosine free? */
  _turnFree(t, sx, sy, turn, walk) {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return this.checkPosition(t, t.x + (sx * c - sy * s) * c, t.y + (sx * s + sy * c) * c, walk);
  }

  /** Is any solid thing standing in tile (tx, ty)? */
  tileOccupied(tx, ty) {
    for (const t of this.things) {
      if (!t.solid || t.removed) continue;
      if (t.x + t.radius > tx && t.x - t.radius < tx + 1 && t.y + t.radius > ty && t.y - t.radius < ty + 1) return true;
    }
    return false;
  }

  // ------------------------------------------------------------ combat

  damage(target, amount, inflictor, source, opts) {
    damage(this, target, amount, inflictor, source, opts);
    if (target?.player) target.health = target.player.health;
  }

  radiusDamage(x, y, radius, amount, inflictor, source, z, opts) {
    return radiusDamage(this, x, y, radius, amount, inflictor, source, z, opts);
  }

  hitscan(shooter, angle, range, amount, spec, aim) {
    return hitscan(this, shooter, angle, range, amount, spec, aim);
  }

  meleeTarget(attacker, angle, range, arc) {
    return meleeTarget(this, attacker, angle, range, arc);
  }

  wakeMonster(m, target) {
    wakeMonster(this, m, target);
  }

  /** Are any monsters still calm (calm.js)? */
  calmLeft() {
    return !this.hostile && this.things.some((t) => t.calm && !t.dead && !t.removed);
  }

  /**
   * The town's switch: every calm monster turns normal at once, and the
   * level's `on: 'hostile'` triggers run. Only the first time.
   */
  turnHostile() {
    if (this.hostile) return;
    this.hostile = true;
    for (const t of this.things) if (t.calm) endCalm(t);
    // (A level's `holster`) The town turns and Kyle draws: from a tool with
    // no attack (the fob) to his best weapon, which comes up out of the holster.
    const p = this.player?.player;
    if (p && this.level?.holster && !this.registry.weapons.get(p.pendingWeapon ?? p.weapon)?.fire) {
      const best = bestWeapon(this.registry, p);
      if (best) p.pendingWeapon = best;
    }
    this.triggers.hostile();
  }

  /**
   * Where the signal is, or null with none: the thing placed with the
   * signal's tag (else the middle of the tiles with it), or the nearest of
   * the signal's thing type.
   */
  signalAt() {
    const s = this.signal;
    if (!s) return null;
    const p = this.player;
    if (s.tag) {
      const t = this.things.find((o) => o.tag === s.tag && !o.removed);
      if (t) return t;
      const tiles = this.map.tilesWithTag(s.tag);
      if (!tiles.length) return null;
      let x = 0;
      let y = 0;
      for (const i of tiles) {
        x += (i % this.map.w) + 0.5;
        y += Math.floor(i / this.map.w) + 0.5;
      }
      return { x: x / tiles.length, y: y / tiles.length };
    }
    let best = null;
    for (const o of this.things) {
      if (o.removed || o.def.id !== s.thing) continue;
      if (!best || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y)) best = o;
    }
    return best;
  }

  /**
   * Which way the route to the signal goes from `t`, for a tracker that
   * follows it (`track.route`): the furthest point along the walkable route
   * that `t` can walk to in a straight line, looking up to ROUTE_AHEAD steps
   * on, and `d`, how far the signal is along the route from `t`. The route
   * is a walker's, through the doors that are open or can be (routeDoor), so
   * it leads to a shut gate the story opens, never round by a door that
   * stays locked. Straight at the signal where there's no route, and null
   * with no signal.
   * @returns {{x:number, y:number, d:number}|null}
   */
  signalWay(t = this.player) {
    const s = this.signalAt();
    if (!s) return null;
    const map = this.map;
    const straight = { x: s.x, y: s.y, d: Math.hypot(s.x - t.x, s.y - t.y) };
    const [sx, sy] = [Math.floor(s.x), Math.floor(s.y)];
    if (!map.inBounds(sx, sy)) return straight;
    const field = (this.signalNav ??= new FlowField(map, { ...WALKER, doors: (d) => this.routeDoor(d) }));
    field.update(sx, sy, false, (s.z ?? map.floorZ[sy * map.w + sx]) + WALKER.step);
    const reach = this.reach(t);
    const from = field.nodeAt(Math.floor(t.x), Math.floor(t.y), reach);
    if (field.dist[from] === UNREACHABLE) return straight;
    if (field.dist[from] === 0) return straight;
    // Walk the route a step at a time, keeping the furthest step t can walk
    // to in a straight line (the first always: it's next door).
    const N = field.n;
    let aim = null;
    let [x, y, r] = [t.x, t.y, reach];
    for (let k = 0; k < ROUTE_AHEAD; k++) {
      const n = field.next(x, y, r);
      if (!n || (aim && field.straight(t.x, t.y, reach, n.tx, n.ty) < 0)) break;
      aim = n;
      if (field.dist[n.node] === 0) return straight;
      [x, y] = [n.x, n.y];
      r = map.storeyFloor(n.node % N, n.node >= N ? 1 : 0) + WALKER.step;
    }
    if (!aim) return straight;
    return { x: aim.x, y: aim.y, d: Math.hypot(aim.x - t.x, aim.y - t.y) + field.dist[aim.node] };
  }

  /**
   * Is door `d` on a tracker's route, shut or not? Not a secret one; and if
   * it's locked by triggers only ('remote'), only one a trigger or a switch
   * opens or unlocks (by its tag), so the many locked doors with nothing
   * behind them (or a way that stays shut) don't count.
   */
  routeDoor(d) {
    if (d.secret) return false;
    if (d.lock !== 'remote') return true;
    if (!this.openedTags) {
      this.openedTags = new Set();
      const scan = (actions) => {
        for (const a of actions ?? []) if ((a.action === 'openDoors' || a.action === 'unlockDoors') && a.tag) this.openedTags.add(a.tag);
      };
      for (const t of this.triggers.list) scan([].concat(t.do ?? []));
      for (const u of this.map.uses.values()) scan(u.actions);
    }
    return d.tag != null && this.openedTags.has(d.tag);
  }

  npcPain(t) {
    npcPain(this, t);
  }

  monsterPain(m) {
    monsterPain(this, m);
  }

  /** A shot or a blast at (x, y): startles flocks near it (things/emit.js). */
  startle(x, y) {
    startleNear(this, x, y);
  }

  noiseAlert(source) {
    if (this.time - this.lastNoise < 0.15) return;
    this.lastNoise = this.time;
    noiseAlert(this, source);
  }

  playerDied(source) {
    const pt = this.player;
    const p = pt.player;
    if (p.dead) return;
    p.dead = true;
    p.deathTime = this.time;
    p.killer = source ?? null;
    pt.dead = true;
    pt.shootable = false;
    this.playSound('player-death');
    this.hooks.onPlayerDeath?.(this);
  }

  /** After picking up ammo with an empty gun, switch to something that can use it. */
  autoSwitchForAmmo(ammoId) {
    const p = this.player?.player;
    if (!p) return;
    const cur = this.registry.weapons.get(p.weapon);
    const curEmpty = cur?.ammo && (p.ammo[cur.ammo] ?? 0) < cur.ammoPerShot;
    if (cur && cur.fire?.kind !== 'melee' && !curEmpty) return;
    let best = null;
    for (const id of p.weapons) {
      const w = this.registry.weapons.get(id);
      if (w?.ammo === ammoId && (!best || (w.priority ?? 0) > (best.priority ?? 0))) best = w;
    }
    if (best && best.id !== p.weapon) p.pendingWeapon = best.id;
  }

  // ------------------------------------------------------------ interaction

  openDoor(d) {
    return openDoor(this, d);
  }

  /**
   * Who use would talk to: the nearest friendly character (NPC) or calm
   * monster on the line `pt` faces, out to TALK_RANGE (across a table or a
   * counter) and short of the first wall, standing at `pt`'s height (not
   * under a roof `pt` stands on). Null with none.
   */
  talkTarget(pt) {
    const dx = Math.cos(pt.angle);
    const dy = Math.sin(pt.angle);
    const wall = castRay(this.map, pt.x, pt.y, dx, dy, TALK_RANGE);
    let talkTo = null;
    let nearest = Math.min(wall.dist, TALK_RANGE);
    for (const t of this.things) {
      if (!(t.kind === 'npc' || t.calm) || t.removed || t.dead) continue;
      if (t.z > pt.z + pt.height || t.z + t.height < pt.z) continue;
      const d = rayCircle(pt.x, pt.y, dx, dy, t.x, t.y, t.radius + 0.1);
      if (d >= 0 && d < nearest) {
        talkTo = t;
        nearest = d;
      }
    }
    return talkTo;
  }

  /** The player presses "use": doors, switches and tagged walls in front of them. */
  use(pt) {
    const dx = Math.cos(pt.angle);
    const dy = Math.sin(pt.angle);
    const hit = castRay(this.map, pt.x, pt.y, dx, dy, USE_RANGE);
    // Friendly characters (NPCs) and calm monsters in front of the player get
    // talked to first.
    const talkTo = this.talkTarget(pt);
    if (talkTo) {
      if (talkTo.calm ? calmReact(this, talkTo, true) : npcReact(this, talkTo, true)) this.triggers.talk(talkTo);
      return;
    }
    if (hit.door) {
      this._useDoor(hit.door, pt);
      return;
    }
    if (hit.passedDoor && hit.passedDoor.state === 'open' && !hit.passedDoor.stayOpen) {
      closeDoor(this, hit.passedDoor);
      return;
    }
    // Most walls in a height grid are raised floor (a town's buildings),
    // which the flat ray passes over: the first face at eye height instead.
    let { tx, ty, dist } = hit;
    if (dist >= USE_RANGE && pt.player) {
      const eye = traceRay3D(this.map, pt.x, pt.y, pt.z + pt.player.viewHeight, dx, dy, 0, USE_RANGE);
      if (eye.hit === 'wall') ({ tx, ty, dist } = eye);
    }
    if (dist < USE_RANGE && this.map.inBounds(tx, ty)) {
      const i = this.map.index(tx, ty);
      if (this.map.flags[i] & F_USE) {
        this._useSwitch(i, tx, ty);
        return;
      }
      if (this.triggers.useTile(i)) return;
    }
    // A lift underfoot or just ahead.
    const map = this.map;
    for (const d of [0, 0.9]) {
      const tx = Math.floor(pt.x + dx * d);
      const ty = Math.floor(pt.y + dy * d);
      const lift = map.inBounds(tx, ty) ? liftAt(map, ty * map.w + tx) : null;
      if (lift?.on.has('use')) {
        if (!startLift(this, lift)) this.playSound('oof');
        return;
      }
    }
    if (dist < USE_RANGE) this.playSound('oof');
  }

  _useDoor(d, pt) {
    const p = pt.player;
    if (d.lock === 'remote') {
      this.playSound('door-locked');
      return;
    }
    if (d.lock && !p.keys.has(d.lock)) {
      const key = this.registry.config.keys?.find((k) => k.id === d.lock);
      this.message(this.registry.text('needKey', { key: key?.name ?? d.lock }));
      this.playSound('door-locked');
      return;
    }
    if (d.state === 'open' || d.state === 'opening') {
      if (!d.stayOpen) closeDoor(this, d);
    } else {
      openDoor(this, d);
    }
  }

  _useSwitch(i, tx, ty) {
    const u = this.map.uses.get(i);
    if (!u || (u.used && !u.repeat)) {
      this.playSound('oof');
      return;
    }
    u.used = true;
    if (u.switchTo >= 0) {
      const old = this.map.wallTex[i];
      this.map.wallTex[i] = u.switchTo;
      if (u.repeat) u.switchTo = old;
    }
    this.playSoundAt(u.sound ?? 'switch', tx + 0.5, ty + 0.5);
    runActions(this, u.actions, { tile: i });
    this.triggers.useTile(i);
  }

  requestExit(kind = 'normal') {
    if (!this.exitRequested) this.exitRequested = kind;
  }

  requestRestart() {
    this.restartRequested = true;
  }

  message(text) {
    this.hooks.message?.(text);
  }

  // ------------------------------------------------------------ audio

  playSound(id, opts) {
    if (id) this.audio?.play(id, opts);
  }

  playSoundAt(id, x, y) {
    if (!id || !this.audio) return;
    const p = this.player;
    this.audio.playAt(id, x, y, p.x, p.y, p.angle);
  }

  playSoundFrom(id, thing) {
    if (!id || !thing) return;
    if (thing === this.player) this.playSound(id);
    else this.playSoundAt(id, thing.x, thing.y);
  }

  // ------------------------------------------------------------ simulation

  /** The haze's half distance from the weather's gust (in half-tile steps: the view rebuilds its haze table when it changes). */
  hazeGust() {
    if (!this.weather || !this.hazeHalf) return;
    const [calm, gust] = this.hazeHalf;
    this.haze.half = Math.round((calm + (gust - calm) * this.weather.gust) * 2) / 2;
  }

  tick(dt, input) {
    this.time += dt;
    this.stats.time += dt;
    this.lights.update(dt);
    updateDoors(this, dt);
    updateLifts(this, dt);
    this.traffic?.update(dt);
    updateFlights(this, dt);
    // Where the eye was, for frames drawn before the next tick (camera()).
    const was = playerCamera(this, this.player);
    this.camFrom = { x: was.x, y: was.y, z: was.z };
    // (Moves keep the collision grid up to date; this catches anything moved
    // some other way, turned non-solid or removed since.)
    this.grid.sync(this.things);
    this.grid.fresh = true;

    const pt = this.player;
    // A spectator (the title's flight) is placed from outside: it doesn't
    // move itself, step on triggers or pick things up.
    if (!this.settings.spectator) {
      playerThink(this, pt, input, dt, this.settings);
      if (!pt.player.noclip) waterThink(this, pt, dt);
    }
    pt.health = pt.player.health;
    if (!pt.player.dead && !this.settings.spectator) {
      this._playerTile();
      this._pickups();
    }

    const list = this.things;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.removed || t === pt) continue;
      switch (t.kind) {
        case 'monster':
          monsterThink(this, t, dt);
          this.fall(t, dt);
          waterThink(this, t, dt);
          corpseThink(this, t, dt);
          break;
        case 'projectile':
          projectileThink(this, t, dt);
          break;
        case 'effect':
          effectThink(this, t, dt);
          break;
        case 'npc':
          applyMomentum(this, t, dt);
          npcThink(this, t, dt);
          this.fall(t, dt);
          waterThink(this, t, dt);
          break;
        default:
          if (t.def.spin) t.angle += t.def.spin * dt;
          if (t.def.bob) t.bobZ = bobAt(t, this.time);
          if (t.def.sway) swayAt(t, this.time, this.weather);
          if (t.model?.idle) t.idleT = idleAt(t, this.time);
          applyMomentum(this, t, dt);
          this.fall(t, dt);
          t.stepAnim(dt);
          corpseThink(this, t, dt);
          emitThink(this, t, dt);
          t.def.hooks?.onThink?.(this, t, dt);
      }
    }
    if (list.some((t) => t.removed)) {
      for (const t of list) if (t.removed) this.grid.update(t);
      this.things = list.filter((t) => !t.removed);
    }
    this.explosions.update(dt);
    this.particles.update(dt);
    this.weather?.update(pt.x, pt.y, dt);
    this.hazeGust();
    this.hangings.update(dt, pt.x, pt.y);
    const dyn = this.dynamicLights();
    this.lightmap.setDynamic(dyn);
    this.lightmap.update();
    this.glintmap.setDynamic(dyn.map((l) => ({ ...l, radius: l.radius * GLINT_REACH })));
    this.glintmap.update();
    // Moving lifts change floor heights, so routes are refreshed while they run.
    this.navRefresh -= dt;
    const refresh = this.navRefresh <= 0 && this.map.lifts.some((l) => l.state === 'moving');
    if (refresh) this.navRefresh = NAV_REFRESH;
    for (const field of this.navFields.values()) field.update(Math.floor(pt.x), Math.floor(pt.y), refresh, this.reach(pt));
    // (The signal's route is planned again the next time it's wanted.)
    if (refresh && this.signalNav) this.signalNav.origin = -1;
    this.grid.fresh = false;
  }

  /**
   * This frame's dynamic lights: things with a `light` while they glow (a
   * fullbright frame: a bolt, a muzzle flash, an explosion), effects and
   * bursting bolts fading as their animation plays, explosions' flashes and
   * the player's muzzle flash.
   */
  dynamicLights() {
    const out = this.explosions.lights([]);
    for (const t of this.things) {
      const l = t.def.light;
      if (!l || !t.fullbright || t.removed) continue;
      let light = l.light;
      if (t.kind === 'effect' || (t.kind === 'projectile' && t.animName === 'explode')) light *= 1 - animProgress(t);
      if (light >= 1) out.push({ x: t.x, y: t.y, z: t.z, radius: l.radius, light });
    }
    const pt = this.player;
    const ws = pt?.player?.weaponState;
    const wl = ws?.def?.light;
    if (wl && ws.state === 'fire' && ws.fullbright) out.push({ x: pt.x, y: pt.y, z: pt.z + pt.player.viewHeight, radius: wl.radius, light: wl.light });
    return out;
  }

  _playerTile() {
    const pt = this.player;
    const tx = Math.floor(pt.x);
    const ty = Math.floor(pt.y);
    if (!this.map.inBounds(tx, ty)) return;
    const i = ty * this.map.w + tx;
    const f = this.map.flags[i];
    if (i !== this._lastTile) {
      this._lastTile = i;
      if (f & F_SECRET) {
        const g = this.secretGroup[i];
        if (g >= 0 && !this.secretFound[g]) {
          this.secretFound[g] = 1;
          this.stats.secrets++;
          this.message(this.registry.text('secretFound'));
          this.playSound('secret');
        }
      }
      this.triggers.enterTile(i);
      const lift = liftAt(this.map, i);
      if (lift?.on.has('enter')) startLift(this, lift);
      if (f & F_EXIT) this.requestExit('normal');
    }
    if (f & F_DAMAGE) {
      this.floorTimer -= 1 / 60;
      if (this.floorTimer <= 0) {
        this.floorTimer = FLOOR_DAMAGE_INTERVAL;
        this.damage(pt, this.map.damage[i], null, null, { environment: true, noThrust: true, ignoreArmor: false });
      }
    } else {
      this.floorTimer = 0.3;
    }
  }

  _pickups() {
    const pt = this.player;
    for (const t of this.things) {
      if (t.kind !== 'item' || t.removed) continue;
      const r = t.radius + pt.radius;
      if ((t.x - pt.x) ** 2 + (t.y - pt.y) ** 2 > r * r) continue;
      const dz = t.z - pt.z;
      if (dz < -PICKUP_BELOW_FEET || dz > pt.height) continue;
      if (!tryPickup(this, pt, t)) continue;
      t.removed = true;
      const p = pt.player;
      p.bonusCount = Math.min(p.bonusCount + 18, 60);
      if (t.def.message) this.message(t.def.message);
      this.playSound(t.def.sound ?? 'item');
      if (t.def.countItem && !t.dropped) this.stats.items++;
      this.triggers.pickup(t);
    }
    pt.health = pt.player.health;
  }

  // ------------------------------------------------------------ rendering helpers

  /**
   * The player's view. Ticks run at 60 Hz and frames at the screen's rate,
   * so a frame `f` of the way (0 to 1) from the last tick to the next is
   * drawn from between where the last two ticks left the eye: steady motion
   * on a 120 or 144 Hz screen, and no judder when a frame gets no tick or
   * two. Turning and looking (per frame, with the mouse) aren't blended,
   * nor is a jump of more than a couple of tiles (a teleport, a respawn).
   */
  camera(f = 1) {
    const cam = playerCamera(this, this.player);
    const a = this.camFrom;
    if (f >= 1 || !a) return cam;
    const dx = cam.x - a.x;
    const dy = cam.y - a.y;
    const dz = cam.z - a.z;
    if (dx * dx + dy * dy + dz * dz > CAM_SNAP * CAM_SNAP) return cam;
    const g = f > 0 ? 1 - f : 1;
    cam.x -= dx * g;
    cam.y -= dy * g;
    cam.z -= dz * g;
    return cam;
  }

  psprites() {
    return weaponSprites(this, this.player);
  }

  bestWeapon() {
    return bestWeapon(this.registry, this.player.player);
  }
}

function navKey(p) {
  return `${p.flying ? 'fly' : 'walk'}:${p.step}:${p.drop}:${p.height}`;
}
