import { World } from '../world/world.js';
import { Rng } from '../core/rng.js';
import { contentAngle } from '../world/level.js';
import { LIGHT_LEVELS } from '../config.js';

/**
 * The title screen's backdrop: a level running on its own, seen from a
 * camera flown slowly along a path (content `config.titleScene`). Nobody
 * fights: the player is a spectator the monsters can't see, and the world
 * is silent under the title music. At the path's end the picture fades to
 * black and the flight starts again.
 */
export class Attract {
  /**
   * @param {*} services `{ registry, assets }`
   * @param {{level:string, path:number[][], speed?:number, skill?:number, fade?:number}} spec
   */
  constructor(services, spec) {
    const level = services.registry.levels.get(spec.level);
    if (!level) throw new Error(`titleScene: unknown level "${spec.level}"`);
    this.world = new World(
      {
        registry: services.registry,
        assets: services.assets,
        audio: null,
        // Its own RNG, so the title doesn't change what a new game rolls.
        rng: new Rng(1),
        settings: { spectator: true, noMonsters: !!spec.noMonsters },
        hooks: {},
      },
      level,
      { skill: spec.skill ?? 3 },
    );
    const pt = this.world.player;
    pt.player.notarget = true;
    pt.solid = false;
    this.speed = spec.speed ?? 1.2;
    this.fade = spec.fade ?? 1.5;
    // Keyframes [x, y, z, angle, pitch?]; each leg takes its length over the speed.
    this.keys = spec.path.map(([x, y, z, angle, pitch = 0]) => ({ x, y, z, angle, pitch }));
    this.starts = [0];
    for (let i = 1; i < this.keys.length; i++) {
      const a = this.keys[i - 1];
      const b = this.keys[i];
      this.starts.push(this.starts[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / this.speed);
    }
    this.length = this.starts[this.starts.length - 1];
    this.t = 0;
    this.place(this.at(0));
  }

  /** The camera `t` seconds along the path (Catmull-Rom through the keyframes). */
  at(t) {
    const keys = this.keys;
    const n = keys.length;
    t = Math.max(0, Math.min(this.length, t));
    let i = 0;
    while (i < n - 2 && t > this.starts[i + 1]) i++;
    const span = this.starts[i + 1] - this.starts[i] || 1;
    const u = (t - this.starts[i]) / span;
    const p0 = keys[Math.max(0, i - 1)];
    const p1 = keys[i];
    const p2 = keys[i + 1];
    const p3 = keys[Math.min(n - 1, i + 2)];
    const cr = (k) => {
      const a = p0[k];
      const b = p1[k];
      const c = p2[k];
      const d = p3[k];
      return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    };
    return { x: cr('x'), y: cr('y'), z: cr('z'), angle: contentAngle(cr('angle')), horizonOffset: cr('pitch') };
  }

  /** Put the (unseen) player under the camera, so the weather and hangings follow it. */
  place(cam) {
    const pt = this.world.player;
    pt.x = cam.x;
    pt.y = cam.y;
    pt.angle = cam.angle;
  }

  /** One tick: fly on, and let the level run. */
  update(dt) {
    this.t += dt;
    // The path, then the fade's length held in black, then round again.
    if (this.t > this.length + this.fade) this.t = 0;
    this.place(this.at(this.t));
    this.world.tick(dt, null);
  }

  /** The camera for a frame `ahead` seconds past the last tick. */
  camera(ahead = 0) {
    const cam = this.at(this.t + ahead);
    return { ...cam, extraLight: 0, fixedColormap: -1 };
  }

  /**
   * How dark to draw the picture (0 to 1): fading in at the start and out
   * at the end of the path.
   */
  darkness() {
    const f = this.fade;
    if (f <= 0) return 0;
    if (this.t < f) return 1 - this.t / f;
    if (this.t > this.length) return 1;
    return Math.max(0, 1 - (this.length - this.t) / f);
  }
}

/** The colormap level for a darkness of 0..1 (the last level is the inverse map, so stop short of it). */
export function darknessLevel(d) {
  return Math.round(d * (LIGHT_LEVELS - 1));
}
