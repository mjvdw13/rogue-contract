/**
 * A backdrop: terrain past the edge of play (distant cliffs, mesas and
 * ridges), a coarse height grid drawn wherever the sky would show (see
 * render/backdrop.js), so the skyline has depth: layer behind layer, fading
 * into the haze. It's scenery only; nothing stands on it or hits it.
 *
 * A level gives `backdrop: { x, y, cell, w, h, heights, tex, bands?, areas?,
 * light?, moon?, far? }`: the grid's corner (x, y) in tiles, its size in
 * cells of `cell` tiles, and the heights at its (w + 1) x (h + 1) corners,
 * row by row. Its faces take `tex`, or a band's texture by height (`bands`
 * as for walls); inside one of its `areas` ({ x, y, w, h } in tiles, the
 * last listed on top) they take that area's `tex` and `bands` instead. It's lit by `light` (moonlight), shaded by its slope against the
 * `moon` direction, and drawn out to `far` tiles.
 */
/** The size (in cells) of the blocks whose highest point is kept. */
export const BLOCK = 8;

export class Backdrop {
  /**
   * @param {*} def the level's `backdrop`
   * @param {(id:string)=>number} slot a texture's slot
   */
  constructor(def, slot) {
    this.x0 = def.x;
    this.y0 = def.y;
    this.cell = def.cell;
    this.w = def.w;
    this.h = def.h;
    this.heights = Float32Array.from(def.heights);
    this.far = def.far ?? 256;
    this.tex = slot(def.tex);
    const bands = (list) => (list ?? []).map((b) => ({ from: b.from ?? -Infinity, to: b.to ?? Infinity, tex: slot(b.tex) }));
    this.bands = bands(def.bands);
    // Areas with their own texture (a temple standing in the jungle): each
    // cell keeps the last area over it (1 on), 0 for none.
    this.areas = (def.areas ?? []).map((a) => ({ tex: slot(a.tex), bands: bands(a.bands) }));
    this.areaOf = null;
    if (this.areas.length) {
      this.areaOf = new Uint8Array(this.w * this.h);
      (def.areas ?? []).forEach((a, k) => {
        const i0 = Math.max(0, Math.floor((a.x - this.x0) / this.cell));
        const j0 = Math.max(0, Math.floor((a.y - this.y0) / this.cell));
        const i1 = Math.min(this.w, Math.ceil((a.x + a.w - this.x0) / this.cell));
        const j1 = Math.min(this.h, Math.ceil((a.y + a.h - this.y0) / this.cell));
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) this.areaOf[j * this.w + i] = k + 1;
      });
    }
    // The light at each corner: brighter where the slope faces the moon.
    const [mx, my, mz] = def.moon ?? [-0.45, -0.55, 0.7];
    const ml = Math.hypot(mx, my, mz);
    const base = def.light ?? 150;
    const cw = this.w + 1;
    this.light = new Uint8Array(cw * (this.h + 1));
    // Which way each corner's slope faces: 1 if more along x (its texture
    // then runs along y, as on a wall), else 0.
    this.facesX = new Uint8Array(cw * (this.h + 1));
    for (let j = 0; j <= this.h; j++) {
      for (let i = 0; i <= this.w; i++) {
        const hx = (this._corner(i + 1, j) - this._corner(i - 1, j)) / (2 * this.cell);
        const hy = (this._corner(i, j + 1) - this._corner(i, j - 1)) / (2 * this.cell);
        const nl = Math.hypot(hx, hy, 1);
        const lit = Math.max(0, (-hx * mx - hy * my + mz) / (nl * ml));
        // (The slope's shading is what makes it read as ground going back.)
        this.light[j * cw + i] = Math.max(0, Math.min(255, base * (0.62 + 0.55 * lit)));
        this.facesX[j * cw + i] = Math.abs(hx) > Math.abs(hy) ? 1 : 0;
      }
    }
    // The highest corner in each block of BLOCK x BLOCK cells, so the
    // renderer can pass over blocks too low to show.
    this.bw = Math.ceil(this.w / BLOCK);
    this.bh = Math.ceil(this.h / BLOCK);
    this.blockMax = new Float32Array(this.bw * this.bh).fill(-Infinity);
    for (let j = 0; j <= this.h; j++) {
      for (let i = 0; i <= this.w; i++) {
        const hgt = this.heights[j * cw + i];
        // (A corner on a block's edge belongs to the blocks either side.)
        for (let bj = Math.max(0, Math.ceil(j / BLOCK) - 1); bj <= Math.min(this.bh - 1, Math.floor(j / BLOCK)); bj++) {
          for (let bi = Math.max(0, Math.ceil(i / BLOCK) - 1); bi <= Math.min(this.bw - 1, Math.floor(i / BLOCK)); bi++) {
            const k = bj * this.bw + bi;
            if (hgt > this.blockMax[k]) this.blockMax[k] = hgt;
          }
        }
      }
    }
  }

  _corner(i, j) {
    const ci = i < 0 ? 0 : i > this.w ? this.w : i;
    const cj = j < 0 ? 0 : j > this.h ? this.h : j;
    return this.heights[cj * (this.w + 1) + ci];
  }

  /** The height at (x, y), between the corners round it; -Infinity off the grid. */
  heightAt(x, y) {
    const fx = (x - this.x0) / this.cell;
    const fy = (y - this.y0) / this.cell;
    if (fx < 0 || fy < 0 || fx >= this.w || fy >= this.h) return -Infinity;
    const i = fx | 0;
    const j = fy | 0;
    const u = fx - i;
    const v = fy - j;
    const cw = this.w + 1;
    const k = j * cw + i;
    const hs = this.heights;
    const a = hs[k] + (hs[k + 1] - hs[k]) * u;
    const b = hs[k + cw] + (hs[k + cw + 1] - hs[k + cw]) * u;
    return a + (b - a) * v;
  }

  /** How far a ray from (x, y) along (dx, dy) goes before it leaves the grid (in multiples of (dx, dy)). */
  exit(x, y, dx, dy) {
    const tx = dx > 0 ? (this.x0 + this.w * this.cell - x) / dx : dx < 0 ? (this.x0 - x) / dx : Infinity;
    const ty = dy > 0 ? (this.y0 + this.h * this.cell - y) / dy : dy < 0 ? (this.y0 - y) / dy : Infinity;
    return tx < ty ? tx : ty;
  }

  /** The light at (x, y) (the nearest corner's). */
  lightAt(x, y) {
    const i = Math.round((x - this.x0) / this.cell);
    const j = Math.round((y - this.y0) / this.cell);
    return this.light[(j < 0 ? 0 : j > this.h ? this.h : j) * (this.w + 1) + (i < 0 ? 0 : i > this.w ? this.w : i)];
  }

  /**
   * The texture's column coordinate (in tiles) at (x, y): along the face, so
   * it's fixed to the world whichever way it's seen from (y where the slope
   * there faces along x, else x).
   */
  faceU(x, y) {
    const i = Math.round((x - this.x0) / this.cell);
    const j = Math.round((y - this.y0) / this.cell);
    return this.facesX[(j < 0 ? 0 : j > this.h ? this.h : j) * (this.w + 1) + (i < 0 ? 0 : i > this.w ? this.w : i)] ? y : x;
  }

  /** The area (1 on) whose cell (x, y) is in, or 0 for none. */
  areaAt(x, y) {
    if (!this.areaOf) return 0;
    const i = Math.floor((x - this.x0) / this.cell);
    const j = Math.floor((y - this.y0) / this.cell);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.areaOf[j * this.w + i];
  }

  /** The texture for faces at height z, in area `area` (areaAt; 0: the backdrop's own). */
  texAt(z, area = 0) {
    const a = area ? this.areas[area - 1] : this;
    for (const b of a.bands) if (z >= b.from && z < b.to) return b.tex;
    return a.tex;
  }
}

/** Problems with a level's backdrop. */
export function checkBackdrop(def) {
  if (!def) return [];
  const errors = [];
  for (const k of ['x', 'y', 'cell', 'w', 'h']) if (typeof def[k] !== 'number') errors.push(`backdrop needs a number "${k}"`);
  if (!(def.cell > 0)) errors.push('backdrop "cell" must be above 0');
  if (!def.tex) errors.push('backdrop needs a "tex"');
  const n = (def.w + 1) * (def.h + 1);
  if (!def.heights || def.heights.length !== n) errors.push(`backdrop needs ${n} "heights" ((w + 1) x (h + 1) corners), has ${def.heights?.length ?? 0}`);
  if (def.areas !== undefined) {
    if (!Array.isArray(def.areas) || def.areas.length > 255) errors.push('backdrop "areas" is a list of at most 255 { x, y, w, h, tex }');
    else {
      def.areas.forEach((a, k) => {
        if (!a || ['x', 'y', 'w', 'h'].some((q) => typeof a[q] !== 'number') || !(a.w > 0 && a.h > 0)) errors.push(`backdrop area ${k}: needs numbers x, y and w, h above 0 (tiles)`);
        else if (!a.tex) errors.push(`backdrop area ${k}: needs a "tex"`);
      });
    }
  }
  return errors;
}
