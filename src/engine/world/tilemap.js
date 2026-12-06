import { shared } from '../core/shared.js';
// Tile flags.
export const F_SOLID = 1;
export const F_DOOR = 2;
export const F_SKY = 4;
export const F_SECRET = 8;
export const F_DAMAGE = 16;
export const F_EXIT = 32;
export const F_USE = 64;
export const F_VOID = 128;
/** The tile holds an angled wall (see slants.js): part solid, part open. */
export const F_SLANT = 256;
/**
 * The tile holds a slab: a solid layer from `slabBot` to `slabTop` inside its
 * open space. That gives two storeys: the lower one from the floor up to the
 * slab's underside, and the upper one from the slab's top up to the ceiling.
 */
export const F_SLAB = 512;

/** Tiles a side of a block of `TileMap.blockTops`. */
export const SKY_BLOCK = 8;

/** Tile edges, in the order of `TileMap.fenceAt`: north, east, south, west. */
export const EDGES = 'NESW';
/** The neighbour across each edge, and the edge that faces back. */
export const EDGE_DX = [0, 1, 0, -1];
export const EDGE_DY = [-1, 0, 1, 0];
export const OPPOSITE = [2, 3, 0, 1];

/** Light effects a tile can have (Doom sector light specials). */
export const LIGHT_FX = { none: 0, flicker: 1, strobe: 2, glow: 3, fire: 4, blink: 5 };

/**
 * A door living in one tile. Every door is a thin panel standing in the plane
 * `plane`: `axis: 'x'` means the plane is at constant x (you walk through it
 * along the x axis); `'y'` means constant y. Sliding and split doors run
 * through the tile centre. Rising doors (`style: 'rise'`, Dark Forces' kind)
 * stand across the middle of the whole doorway's depth, set back from both
 * faces; the door tiles are an open recess with their ceiling at `openZ`, and
 * the panel rises from the floor into it. Under the sky the door's tiles
 * have a slab instead (the wall over the opening, up to the roof): its
 * bottom is `openZ`, and the tiles' own ceiling is the sky over it.
 * `span0`..`span1` is the doorway's extent across (the other axis), so a
 * rising door's texture fits the door.
 */
export class Door {
  constructor(spec) {
    this.x = spec.x;
    this.y = spec.y;
    this.tex = spec.tex;
    this.jamb = spec.jamb ?? -1;
    this.axis = spec.axis ?? 'x';
    this.style = spec.style ?? 'slide'; // 'slide' | 'split' | 'rise'
    /** For rising doors: the ceiling height when fully open (set by the level builder). */
    this.openZ = spec.openZ ?? 2;
    /** Floor height of the doorway (set by the level builder). */
    this.floorZ = spec.floorZ ?? 0;
    /** Where the panel stands, and the doorway's extent across (set by the level builder). */
    this.plane = spec.plane ?? (this.axis === 'x' ? this.x : this.y) + 0.5;
    this.span0 = spec.span0 ?? (this.axis === 'x' ? this.y : this.x);
    this.span1 = spec.span1 ?? this.span0 + 1;
    this.lock = spec.lock ?? null; // key id, 'remote' (triggers only) or null
    this.secret = !!spec.secret;
    this.stayOpen = !!spec.stayOpen;
    this.tag = spec.tag ?? null;
    this.speed = spec.speed ?? 3.5; // fraction per second (Star Wars doors snap open)
    this.wait = spec.wait ?? 4;
    this.sounds = spec.sounds ?? {};
    // (A door that starts open, `startOpen`, stands open from the first
    // tick, and one that doesn't stay open shuts after its wait.)
    this.open = spec.startOpen ? 1 : 0;
    this.state = spec.startOpen ? 'open' : 'closed'; // closed | opening | open | closing
    this.timer = spec.startOpen ? this.wait : 0;
  }

  get passable() {
    return this.open >= 0.85;
  }

  /** A rising door's bottom edge (it rises from the floor to openZ). */
  get bottomZ() {
    return this.floorZ + this.open * (this.openZ - this.floorZ);
  }

  /**
   * Where a ray from (x, y) along (dx, dy) meets the panel's plane, or -1 if it
   * runs parallel or the plane is behind it.
   */
  planeHit(x, y, dx, dy) {
    const d = this.axis === 'x' ? dx : dy;
    if (d === 0) return -1;
    const t = (this.plane - (this.axis === 'x' ? x : y)) / d;
    return t >= 0 ? t : -1;
  }

  /** Does a body of radius r at (x, y) reach across the panel's plane? */
  touchesPanel(x, y, r) {
    return Math.abs((this.axis === 'x' ? x : y) - this.plane) < r;
  }
}

/** The runtime grid for a level. All per-tile data lives in flat typed arrays. */
export class TileMap {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.flags = shared(Uint16Array, n);
    this.wallTex = shared(Int16Array, n).fill(-1);
    this.floorTex = shared(Int16Array, n).fill(-1);
    this.ceilTex = shared(Int16Array, n).fill(-1);
    /** Floor and ceiling heights in world units (1 = one tile = 64 texels). */
    this.floorZ = shared(Float32Array, n);
    this.ceilZ = shared(Float32Array, n).fill(2);
    /** Texture for the faces of a raised floor (its sides) and of a lowered ceiling (its underside edge). */
    this.sideTex = shared(Int16Array, n).fill(-1);
    this.upperTex = shared(Int16Array, n).fill(-1);
    this.baseLight = new Uint8Array(n);
    this.light = new Uint8Array(n);
    this.lightFx = new Uint8Array(n);
    /** The low end of a tile's light effect (0: the default, 96 below its light). */
    this.lightMin = new Uint8Array(n);
    this.lightGroup = new Int32Array(n).fill(-1);
    /**
     * Slabs (`F_SLAB`): the solid layer's bottom and top, the textures on its
     * top (the upper storey's floor), underside (the lower storey's ceiling)
     * and edges, and how much lighter or darker the lower storey is than the
     * tile's light.
     */
    this.slabBot = shared(Float32Array, n);
    this.slabTop = shared(Float32Array, n);
    this.slabTopTex = shared(Int16Array, n).fill(-1);
    this.slabUnderTex = shared(Int16Array, n).fill(-1);
    this.slabSideTex = shared(Int16Array, n).fill(-1);
    this.belowLight = new Int16Array(n);
    /**
     * Light added by placed light sources (see lightsources.js), one array
     * per storey (the lower storey, or the only one, then the top of a slab),
     * and the sources themselves.
     */
    this.srcLight = [new Float32Array(n), new Float32Array(n)];
    /** The sources' light again, reaching further, for glints (lightsources.js), per storey. */
    this.glintLight = [new Float32Array(n), new Float32Array(n)];
    /** @type {import('./lightsources.js').LightSource[]} */
    this.sources = [];
    /**
     * Wall bands: a tile whose wall (or step faces) change texture with
     * height has a band set (`bandSets[bandIndex[i]]`): `{ from, to, tex }`
     * spans, first match winning, its own texture elsewhere.
     */
    this.bandIndex = shared(Int16Array, n).fill(-1);
    /** @type {{from:number, to:number, tex:number}[][]} */
    this.bandSets = [];
    /**
     * Decals (see decals.js): all of them, the ones on each tile edge
     * (tile * 4 + face), how many each edge has, and the ones on each
     * angled wall's tile. Laid out by the renderer when `decalsDirty`.
     */
    this.decals = [];
    this.edgeDecals = new Map();
    this.decalEdge = shared(Uint8Array, n * 4);
    this.slantDecals = new Map();
    this.decalsDirty = false;
    this.damage = new Uint8Array(n);
    /** Water's depth on the floor (units; 0 dry), and its splashes: an index into wadeSpecs (a texture's `wade`), -1 for none (world/water.js). */
    this.wade = new Float32Array(n);
    this.wadeKind = new Int16Array(n).fill(-1);
    /** @type {{depth:number, step?:string, shot?:string, fall?:string}[]} */
    this.wadeSpecs = [];
    this.doorIndex = shared(Int16Array, n).fill(-1);
    this.liftIndex = new Int16Array(n).fill(-1);
    this.slantIndex = shared(Int16Array, n).fill(-1);
    /** @type {import('./slants.js').Slant[]} */
    this.slants = [];
    /** @type {import('./lifts.js').Lift[]} */
    this.lifts = [];
    /**
     * See-through walls on tile edges (railings, bars, grates): `fenceAt[i * 4 + edge]`
     * is an index into `fences`, set on both tiles beside the edge, or -1.
     * @type {{tex:number, height:number, tile:number}[]}
     */
    this.fences = [];
    this.fenceAt = shared(Int16Array, n * 4).fill(-1);
    this.tag = new Int16Array(n).fill(-1);
    this.seen = shared(Uint8Array, n);
    /** @type {Door[]} */
    this.doors = [];
    /** tag name -> tile indices */
    this.tags = new Map();
    this.tagNames = [];
    /**
     * The highest anything can stand in the level (see computeSkyline): a
     * ray looking out over it sees only sky, so the renderer stops it there.
     */
    this.skyline = Infinity;
    /**
     * The same by block of SKY_BLOCK x SKY_BLOCK tiles, without the margin:
     * a ray stops once it looks out over every block it has still to cross
     * (render/columns.js). Null until computeSkyline.
     * @type {Float64Array|null}
     */
    this.blockTops = null;
    this.blockW = 0;
    this.blockH = 0;
    /** What the skyline adds to the highest surface (computeSkyline). */
    this.skyMargin = 0;
    /** tile index -> {actions, switchTo, repeat, used} for usable walls */
    this.uses = new Map();
  }

  index(x, y) {
    return y * this.w + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  /** Door object at a tile, or null. */
  doorAt(x, y) {
    if (!this.inBounds(x, y)) return null;
    const d = this.doorIndex[y * this.w + x];
    return d >= 0 ? this.doors[d] : null;
  }

  /**
   * True if the tile blocks movement (walls, void, closed doors, outside the
   * map). A rising door's tiles are an open recess: only its panel blocks
   * (see `panelBlocks`).
   */
  blocks(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    const i = y * this.w + x;
    const f = this.flags[i];
    if (f & F_SOLID) return true;
    if (f & F_DOOR) {
      const d = this.doors[this.doorIndex[i]];
      return d.style !== 'rise' && !d.passable;
    }
    return false;
  }

  /** Does the closed part of a rising door's panel in tile (x, y) stop a body of radius r at (px, py)? */
  panelBlocks(x, y, px, py, r) {
    const d = this.doorAt(x, y);
    return !!d && d.style === 'rise' && !d.passable && d.touchesPanel(px, py, r);
  }

  /**
   * Does a point moving from (x0, y0) to (x1, y1) at height z cross the closed
   * part of a rising door's panel (projectiles)?
   */
  panelCrossed(x0, y0, x1, y1, z) {
    for (const [px, py] of [[x0, y0], [x1, y1]]) {
      const d = this.doorAt(Math.floor(px), Math.floor(py));
      if (!d || d.style !== 'rise' || z < d.bottomZ) continue;
      const a = (d.axis === 'x' ? x0 : y0) - d.plane;
      const b = (d.axis === 'x' ? x1 : y1) - d.plane;
      if ((a < 0 && b >= 0) || (a > 0 && b <= 0)) return true;
    }
    return false;
  }

  /** The angled wall in a tile, or null. */
  slantAt(x, y) {
    if (!this.inBounds(x, y)) return null;
    const s = this.slantIndex[y * this.w + x];
    return s >= 0 ? this.slants[s] : null;
  }

  /** Is the point (x, y) inside something solid: a blocking tile or the solid side of an angled wall? */
  solidPoint(x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (this.blocks(tx, ty)) return true;
    const s = this.slantAt(tx, ty);
    return s ? s.solidAt(x, y) : false;
  }

  /** The fence on the edge between neighbouring tiles a and b, or null. */
  fenceBetween(a, b) {
    const d = b - a;
    const edge = d === -this.w ? 0 : d === 1 ? 1 : d === this.w ? 2 : d === -1 ? 3 : -1;
    if (edge < 0) return null;
    const k = this.fenceAt[a * 4 + edge];
    return k >= 0 ? this.fences[k] : null;
  }

  /**
   * A fence's bottom and top: it stands on its tile's floor (on the slab, in a
   * tile with one), `height` high or up to the ceiling.
   */
  fenceBottom(f) {
    return this.flags[f.tile] & F_SLAB ? this.slabTop[f.tile] : this.floorZ[f.tile];
  }

  fenceTop(f) {
    return f.height ? this.fenceBottom(f) + f.height : this.ceilZ[f.tile];
  }

  /**
   * The skyline: the top of every surface the renderer can draw (floors,
   * slabs, angled walls, fences, ceilings indoors, a solid wall as tall as
   * the ceilings beside it, lifts at their highest stop), plus `margin`.
   * Things may stand taller: a ray stopped here leaves its depth far, so
   * they still show over it. The same by block, in `blockTops`.
   */
  computeSkyline(margin = 3) {
    const { w, h } = this;
    const bw = Math.ceil(w / SKY_BLOCK);
    const bh = Math.ceil(h / SKY_BLOCK);
    const tops = shared(Float64Array, bw * bh).fill(-Infinity);
    const put = (i, t) => {
      const b = Math.floor(Math.floor(i / w) / SKY_BLOCK) * bw + Math.floor((i % w) / SKY_BLOCK);
      if (t > tops[b]) tops[b] = t;
    };
    for (let i = 0; i < w * h; i++) {
      const f = this.flags[i];
      if (f & F_VOID) continue;
      let t;
      // (A door with a slab is in a wall under the sky: its top is the slab's.)
      if (f & F_SOLID || (f & F_DOOR && !(f & F_SLAB))) {
        // A wall or door stands as tall as the ceilings in front of it.
        const x = i % w;
        t = this.floorZ[i];
        for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (n >= 0 && n < w * h && !(this.flags[n] & (F_SOLID | F_VOID))) t = Math.max(t, this.ceilZ[n]);
        }
        if (f & F_DOOR) t = Math.max(t, this.ceilZ[i]);
      } else if (!(f & F_SKY)) t = this.ceilZ[i];
      else {
        t = this.floorZ[i];
        if (f & F_SLAB) t = Math.max(t, this.slabTop[i]);
        if (f & F_SLANT) {
          const s = this.slants[this.slantIndex[i]];
          t = Math.max(t, s.top < this.ceilZ[i] ? s.top : this.ceilZ[i]);
        }
      }
      put(i, t);
    }
    // (A fence on a tile's edge, in the blocks of the tiles both sides.)
    for (let i = 0; i < w * h; i++) {
      for (let k = 0; k < 4; k++) if (this.fenceAt[i * 4 + k] >= 0) put(i, this.fenceTop(this.fences[this.fenceAt[i * 4 + k]]));
    }
    for (const lift of this.lifts) {
      const rise = Math.max(...lift.stops) - Math.min(...lift.stops);
      for (const i of lift.tiles) put(i, Math.max(Math.max(...lift.stops), lift.moves === 'both' ? this.ceilZ[i] + rise : -Infinity));
    }
    let top = -Infinity;
    for (const t of tops) if (t > top) top = t;
    this.blockTops = tops;
    this.blockW = bw;
    this.blockH = bh;
    this.skyMargin = margin;
    this.skyline = top + margin;
    return this.skyline;
  }

  /** True if the tile blocks sight/bullets. Doors block until mostly open. */
  blocksSight(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    const i = y * this.w + x;
    const f = this.flags[i];
    if (f & F_SOLID) return true;
    if (f & F_DOOR) return this.doors[this.doorIndex[i]].open < 0.6;
    return false;
  }

  /**
   * The storey of tile i that a body reaching up to height `reach` is in: 1
   * (on the slab) when the tile has a slab whose top is within reach, else 0.
   * A body's reach is its feet plus how high it can step; a point's (a
   * projectile, a ray) is its own height.
   */
  storeyAt(i, reach = Infinity) {
    return this.flags[i] & F_SLAB && this.slabTop[i] <= reach ? 1 : 0;
  }

  /** The floor of storey s of tile i. */
  storeyFloor(i, s) {
    return s ? this.slabTop[i] : this.floorZ[i];
  }

  /** The ceiling of storey s of tile i. */
  storeyCeil(i, s) {
    return !s && this.flags[i] & F_SLAB ? this.slabBot[i] : this.ceilZ[i];
  }

  /** The light of storey s of tile i. */
  storeyLight(i, s) {
    const l = (s || !(this.flags[i] & F_SLAB) ? this.light[i] : this.light[i] + this.belowLight[i]) + this.srcLight[s ? 1 : 0][i];
    return l < 0 ? 0 : l > 255 ? 255 : l;
  }

  /**
   * Highest floor under a box of half-size r centred at (x, y), ignoring solid
   * tiles. In a tile with a slab, the floor of the storey a body reaching up
   * to `reach` is in (see storeyAt): the slab's top by default. Over the solid
   * part of an angled wall that stops short of the ceiling (`wallTop`), its
   * top, if the body reaches it (a circle of radius r touching that part).
   */
  floorAt(x, y, r = 0, reach = Infinity) {
    let best = -Infinity;
    const x0 = Math.floor(x - r);
    const x1 = Math.max(x0, Math.ceil(x + r) - 1); // (a box exactly touching an edge stays out)
    const y0 = Math.floor(y - r);
    const y1 = Math.max(y0, Math.ceil(y + r) - 1);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!this.inBounds(tx, ty)) continue;
        const i = ty * this.w + tx;
        const f = this.flags[i];
        if (f & F_SOLID) continue;
        let z = f & F_SLAB && this.slabTop[i] <= reach ? this.slabTop[i] : this.floorZ[i];
        if (f & F_SLANT) {
          const sl = this.slants[this.slantIndex[i]];
          if (sl.top <= reach && sl.top > z && (r > 0 ? sl.touchesCircle(x, y, r) : sl.solidAt(x, y))) z = sl.top;
        }
        if (z > best) best = z;
      }
    }
    return best === -Infinity ? 0 : best;
  }

  /** Lowest floor under a box of half-size r centred at (x, y), ignoring solid tiles (storeys as in floorAt). */
  lowFloorAt(x, y, r = 0, reach = Infinity) {
    let best = Infinity;
    for (let ty = Math.floor(y - r); ty <= Math.max(Math.floor(y - r), Math.ceil(y + r) - 1); ty++) {
      for (let tx = Math.floor(x - r); tx <= Math.max(Math.floor(x - r), Math.ceil(x + r) - 1); tx++) {
        if (!this.inBounds(tx, ty)) continue;
        const i = ty * this.w + tx;
        const f = this.flags[i];
        if (f & F_SOLID) continue;
        const z = f & F_SLAB && this.slabTop[i] <= reach ? this.slabTop[i] : this.floorZ[i];
        if (z < best) best = z;
      }
    }
    return best === Infinity ? 0 : best;
  }

  /**
   * Lowest ceiling over a box of half-size r centred at (x, y), ignoring solid
   * tiles. In a tile with a slab, the ceiling of the storey a body reaching up
   * to `reach` is in: the slab's underside for the lower storey.
   */
  ceilAt(x, y, r = 0, reach = Infinity) {
    let best = Infinity;
    const x0 = Math.floor(x - r);
    const x1 = Math.max(x0, Math.ceil(x + r) - 1); // (a box exactly touching an edge stays out)
    const y0 = Math.floor(y - r);
    const y1 = Math.max(y0, Math.ceil(y + r) - 1);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!this.inBounds(tx, ty)) continue;
        const i = ty * this.w + tx;
        const f = this.flags[i];
        if (f & F_SOLID) continue;
        const z = f & F_SLAB && !(this.slabTop[i] <= reach) ? this.slabBot[i] : this.ceilZ[i];
        if (z < best) best = z;
      }
    }
    return best === Infinity ? 2 : best;
  }

  tilesWithTag(name) {
    return this.tags.get(name) ?? [];
  }

  sourcesWithTag(name) {
    return this.sources.filter((s) => s.tag === name);
  }
}
