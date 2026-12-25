import { TEXELS_PER_UNIT } from '../config.js';

/**
 * A model definition (defs.js defineModel) made ready for the renderer: flat
 * vertex arrays, colours as palette indices, texture slots, texture
 * coordinates in repeats, and a unit normal per face. A face in a grime
 * texture (`grime`) darkens what's behind it instead of covering it; a
 * `mirror` face shows what's above it upside down (see render/models.js).
 */
export class Model {
  /**
   * @param {any} def
   * @param {import('./palette.js').Palette} palette
   * @param {(id:string) => number} textureSlot
   * @param {{w:number, h:number}[]} [textures] by slot, to turn world-unit `uvw` into repeats
   */
  constructor(def, palette, textureSlot, textures = []) {
    this.id = def.id;
    const n = def.vertices.length;
    this.verts = new Float32Array(n * 3);
    let radius = 0;
    let zMin = Infinity;
    let zMax = -Infinity;
    def.vertices.forEach(([x, y, z], i) => {
      this.verts.set([x, y, z], i * 3);
      radius = Math.max(radius, Math.hypot(x, y));
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
    });
    /** Horizontal reach from the origin, and the height range (model units). */
    this.radius = radius;
    this.zMin = zMin;
    this.zMax = zMax;
    const corners = smoothNormals(def);
    this.faces = def.faces.map((f, k) => {
      const [nx, ny, nz] = newell(def.vertices, f.v);
      const slot = f.tex ? textureSlot(f.tex) : -1;
      let uv = null;
      if (f.uv) uv = Float32Array.from(f.uv.flat());
      else if (f.uvw) {
        const tex = textures[slot] ?? { w: 64, h: 64 };
        uv = Float32Array.from(f.uvw.flatMap(([u, v]) => [(u * TEXELS_PER_UNIT) / tex.w, (v * TEXELS_PER_UNIT) / tex.h]));
      }
      return {
        v: Int32Array.from(f.v),
        color: f.tex ? -1 : colorIndex(palette, f.color, !!f.glow),
        slot,
        uv: f.tex ? uv : null,
        glow: !!f.glow,
        twoSided: !!f.twoSided,
        flat: !!f.flat,
        smooth: corners[k],
        grime: !!textures[slot]?.shade,
        mirror: !!f.mirror,
        nx,
        ny,
        nz,
      };
    });
    /**
     * Its idle motions (defs.js defineModel `idle`), ready for the renderer:
     * the pivot, the unit axis, the swing in radians, the swell, the period
     * and phase, and a weight per vertex. `idleReach` is the furthest any
     * vertex can be drawn from its place, to widen the culling by.
     */
    this.idle = null;
    this.idleReach = 0;
    if (def.idle?.length) {
      this.idle = def.idle.map((mo) => {
        const [ax, ay, az] = mo.axis ?? [0, 0, 1];
        const al = Math.hypot(ax, ay, az) || 1;
        return {
          pivot: Float64Array.from(mo.pivot),
          axis: Float64Array.from([ax / al, ay / al, az / al]),
          swing: ((mo.degrees ?? 0) * Math.PI) / 180,
          swell: Float64Array.from(mo.swell ?? [0, 0, 0]),
          period: mo.period,
          phase: mo.phase ?? 0,
          weights: Float32Array.from(mo.weights),
        };
      });
      // (Each vertex moves at most its weight times its distance from the
      // pivot times the swing plus the swell; the motions add up.)
      for (let i = 0; i < n; i++) {
        let reach = 0;
        for (const mo of this.idle) {
          const w = mo.weights[i];
          if (!w) continue;
          const d = Math.hypot(def.vertices[i][0] - mo.pivot[0], def.vertices[i][1] - mo.pivot[1], def.vertices[i][2] - mo.pivot[2]);
          reach += Math.abs(w) * d * (Math.abs(mo.swing) + Math.max(...mo.swell.map(Math.abs)));
        }
        if (reach > this.idleReach) this.idleReach = reach;
      }
    }
    this.lines = (def.lines ?? []).map((l) => Float32Array.from(l));
    /** How far the lines reach from the origin (model units), for the collision grid. */
    this.linesReach = 0;
    for (const l of this.lines) this.linesReach = Math.max(this.linesReach, Math.hypot(l[0], l[1]), Math.hypot(l[2], l[3]));
  }
}

/** A face colour: [ramp name, 0..1] or [r, g, b]. Glowing colours may use the fullbright entries. */
export function colorIndex(palette, color, glow = false) {
  if (typeof color?.[0] === 'string') return palette.ramp(color[0], color[1] ?? 0.5);
  const [r, g, b] = color;
  return palette.lookup(r | 0, g | 0, b | 0, !glow);
}

/**
 * For each `smooth` face, the way the surface faces at each of its corners
 * (x, y, z each): the mean of the smooth faces that share the corner, the
 * bigger ones counting for more. Null for the other faces.
 */
function smoothNormals(def) {
  if (!def.faces.some((f) => f.smooth)) return def.faces.map(() => null);
  const sum = new Float64Array(def.vertices.length * 3);
  for (const f of def.faces) {
    if (!f.smooth) continue;
    const n = newell(def.vertices, f.v, false);
    for (const i of f.v) for (let k = 0; k < 3; k++) sum[i * 3 + k] += n[k];
  }
  return def.faces.map((f) => {
    if (!f.smooth) return null;
    return Float64Array.from(
      f.v.flatMap((i) => {
        const len = Math.hypot(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]) || 1;
        return [sum[i * 3] / len, sum[i * 3 + 1] / len, sum[i * 3 + 2] / len];
      }),
    );
  });
}

/** Unit normal of a polygon by Newell's method (robust for slightly non-planar quads); not `unit`, as long as twice its area. */
function newell(vertices, idx, unit = true) {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < idx.length; i++) {
    const [x0, y0, z0] = vertices[idx[i]];
    const [x1, y1, z1] = vertices[idx[(i + 1) % idx.length]];
    nx += (y0 - y1) * (z0 + z1);
    ny += (z0 - z1) * (x0 + x1);
    nz += (x0 - x1) * (y0 + y1);
  }
  const len = unit ? Math.hypot(nx, ny, nz) || 1 : 1;
  return [nx / len, ny / len, nz / len];
}
