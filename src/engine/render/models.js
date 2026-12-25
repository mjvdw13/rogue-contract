import { TRANSPARENT, LIGHT_LEVELS, SHADE_STEP } from '../config.js';
import { F_SKY, F_SOLID } from '../world/tilemap.js';
import { HAZE_STEPS, HAZE_ROW } from '../gfx/palette.js';

/** Nearest depth drawn; polygons are clipped here. */
export const NEAR = 0.05;
/** Direction the light comes from (x east, y south, z up): from above, north-west. */
const LIGHT = (() => {
  const v = [-0.5, -0.35, 0.8];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();
/** Colormap levels darker for a face turned fully away from the light. */
export const SHADE = 8;
const MAX_POLY = 16;
/** A mirror face darkens what it shows by this many colormap levels looking along it, */
const MIRROR_DARK = 2;
/** and by this many more for each unit of slope the eye looks down it at (1: 45 degrees down), */
const MIRROR_STEEP = 9;
/** up to this many. */
const MIRROR_MAX = 12;
/** 4 x 4 ordered dither thresholds, centred on 0, for grime faces' fractional levels (as columns.js). */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
/** Idle motions a model may have (more are left out). */
const MAX_IDLE = 8;
/**
 * A frame's idle motions, IDLE_N numbers each: the pivot (3), the full
 * swing's rotation as a matrix (9), the swell now (3).
 */
const IDLE_N = 15;
const IDLE = new Float64Array(MAX_IDLE * IDLE_N);

// Scratch space: per-vertex camera space, and the clipped polygon.
let camD = new Float64Array(256);
let camX = new Float64Array(256);
let camZ_ = new Float64Array(256);
let worldX = new Float64Array(256);
let worldY = new Float64Array(256);
let worldZ = new Float64Array(256);
const inD = new Float64Array(MAX_POLY);
const inX = new Float64Array(MAX_POLY);
const inZ = new Float64Array(MAX_POLY);
const inU = new Float64Array(MAX_POLY);
const inV = new Float64Array(MAX_POLY);
// A flat face's light, or a smooth one's shade, at each corner (faceL), carried through clipping (inL)
// and projected as light / depth (slz), like u and v.
const faceL = new Float64Array(MAX_POLY);
const inL = new Float64Array(MAX_POLY);
const sx = new Float64Array(MAX_POLY);
const sy = new Float64Array(MAX_POLY);
const siz = new Float64Array(MAX_POLY);
const suz = new Float64Array(MAX_POLY);
const svz = new Float64Array(MAX_POLY);
const slz = new Float64Array(MAX_POLY);

/**
 * Draw every visible thing that has a `model` (gfx/model.js), in true 3D.
 *
 * Vertices go into camera space with the sprite transform. Faces pointing away
 * from the camera are dropped, the rest are clipped at the near plane and
 * filled column by column: 1/depth (and u/depth, v/depth for textures) is
 * linear in screen space, so it is interpolated along the edges and down each
 * column. Every pixel is checked at its own depth against the wall depth
 * (`zbuf`), the ledge windows (`segDist` / `segTop` / `segBot`) and the
 * model depth buffer (`mdepth`), which sprites test against afterwards.
 *
 * @param {import('./view.js').View} view
 * @param {Array<any>} things
 * @param {import('../world/tilemap.js').TileMap} map
 * @param {import('../assets.js').Texture[]} textures
 * @param {number} [xa] the first column to draw (render/pool.js shares them out among threads)
 * @param {number} [xb] the column after the last; a pixel comes out the same whatever range it's drawn in
 * @returns {boolean} whether the depth buffer is in use (a fence or model may have drawn)
 */
export function drawModels(view, things, map, textures, fb, fbW, colormaps, skip, xa = 0, xb = Infinity) {
  const { W, H, x: px, y: py, dirX, dirY, planeX, planeY, fy, camZ, horizon, zbuf, mdepth } = view;
  const { segDist, segTop, segBot, segFirst, segCount, SEG } = view;
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  const halfW = W / 2;
  const XA = xa > 0 ? xa : 0;
  const XB = xb < W ? xb : W;
  let cleared = view.depthValid;

  for (const t of things) {
    const model = t.model;
    if (!model || t === skip || t.removed || t.hidden) continue;
    const s = t.def?.scale ?? 1;
    // Cull on the bounding cylinder (widened by a sway's lean and the idle's reach).
    // (A cloth, world/hangings.js, isn't a Model and has none.)
    const reach = model.idleReach > 0 ? model.idleReach * s : 0;
    const r = model.radius * s + Math.abs(t.swayX ?? 0) + Math.abs(t.swayY ?? 0) + reach;
    const cdx = t.x - px;
    const cdy = t.y - py;
    const cDepth = invDet * (-planeY * cdx + planeX * cdy);
    if (cDepth + r < NEAR) continue;
    const cTx = invDet * (dirY * cdx - dirX * cdy);
    if (Math.abs(cTx) - r > cDepth + r) continue;
    // Hidden in every column it could cover, behind the walls (its nearest
    // point is no nearer than where they end) or behind ledges and roofs (no
    // window open at its depth meets the rows it could cover): nothing would
    // draw. Over a town's roofs the rays go on past the buildings, so most
    // hidden models are only caught by the windows.
    const dMin = cDepth - r > NEAR ? cDepth - r : NEAR;
    const dMax = cDepth + r;
    const rl = r / view.planeLen;
    const qLo = Math.min((cTx - rl) / dMin, (cTx - rl) / dMax);
    const qHi = Math.max((cTx + rl) / dMin, (cTx + rl) / dMax);
    // Its rows: the box from its lowest to its highest point (all rows for a
    // rolling thing, which may reach further, and a cloth, which has no
    // height range).
    let yLo = 0;
    let yHi = H;
    if (!t.bobRoll && model.zMax !== undefined) {
      const z0 = (t.z ?? 0) + model.zMin * s;
      const bz = t.bobZ ?? 0;
      const a = z0 + (bz > 0 ? 0 : bz) - reach - camZ;
      const b = z0 + (model.zMax - model.zMin) * s + (bz > 0 ? bz : 0) + reach - camZ;
      yLo = Math.floor(horizon - (b * fy) / (b > 0 ? dMin : dMax)) - 1;
      yHi = Math.ceil(horizon - (a * fy) / (a < 0 ? dMin : dMax)) + 2;
    }
    let hidden = true;
    for (let x = Math.max(XA, Math.floor(halfW * (1 + qLo)) - 1), x1 = Math.min(XB, Math.ceil(halfW * (1 + qHi)) + 1); x < x1; x++) {
      if (zbuf[x] <= dMin - 1e-6) continue;
      // The windows of the last batch nearer than its nearest point, and of
      // every batch within its depth.
      const sb = x * SEG;
      const ns = segCount[x];
      let k = 0;
      let hi = ns;
      while (k < hi) {
        const mid = (k + hi) >> 1;
        if (segDist[sb + mid] < dMin) k = mid + 1;
        else hi = mid;
      }
      if (k === 0) {
        hidden = false;
        break;
      }
      k--;
      while (k > 0 && !segFirst[sb + k]) k--;
      for (; k < ns && (segDist[sb + k] < dMax || !segFirst[sb + k]); k++) {
        if (segTop[sb + k] < yHi && segBot[sb + k] > yLo) {
          hidden = false;
          break;
        }
      }
      if (!hidden) break;
    }
    if (hidden) continue;

    const nv = model.verts.length / 3;
    if (camD.length < nv) {
      const n = nv * 2;
      [camD, camX, camZ_, worldX, worldY, worldZ] = [0, 0, 0, 0, 0, 0].map(() => new Float64Array(n));
    }
    const c = Math.cos(t.angle ?? 0);
    const sn = Math.sin(t.angle ?? 0);
    // (A bobbing thing, `bob`, is drawn `bobZ` off its place; its grime
    // faces, a shadow on the ground, stay where they are.)
    const bob = t.bobZ ?? 0;
    const tz = (t.z ?? 0) + bob;
    // (It rolls `bobRoll` about its long axis, through its base.)
    const rc = Math.cos(t.bobRoll ?? 0);
    const rs = Math.sin(t.bobRoll ?? 0);
    // (A swaying thing, `sway`, leans `swayX`, `swayY` at its top, less
    // further down: by the square of a point's height over its top's, so
    // its foot stays put and it bends.)
    const swx = t.swayX ?? 0;
    const swy = t.swayY ?? 0;
    const swk = (swx !== 0 || swy !== 0) && model.zMax > 0 ? 1 / (model.zMax * s) : 0;
    // (An idle model, `idle`: each motion's full swing now, as a rotation
    // about its pivot, and its swell now. A vertex moves its weight of the
    // way from where it was built to where those put it.)
    const idle = model.idle;
    const ni = idle ? (idle.length < MAX_IDLE ? idle.length : MAX_IDLE) : 0;
    const it = t.idleT ?? 0;
    for (let k = 0; k < ni; k++) {
      const mo = idle[k];
      const sw = Math.sin((it / mo.period + mo.phase) * 6.283185307179586);
      const th = mo.swing * sw;
      const co = Math.cos(th);
      const si = Math.sin(th);
      const ux = mo.axis[0];
      const uy = mo.axis[1];
      const uz = mo.axis[2];
      const q = 1 - co;
      const o = k * IDLE_N;
      IDLE[o] = mo.pivot[0];
      IDLE[o + 1] = mo.pivot[1];
      IDLE[o + 2] = mo.pivot[2];
      IDLE[o + 3] = co + ux * ux * q;
      IDLE[o + 4] = ux * uy * q - uz * si;
      IDLE[o + 5] = ux * uz * q + uy * si;
      IDLE[o + 6] = uy * ux * q + uz * si;
      IDLE[o + 7] = co + uy * uy * q;
      IDLE[o + 8] = uy * uz * q - ux * si;
      IDLE[o + 9] = uz * ux * q - uy * si;
      IDLE[o + 10] = uz * uy * q + ux * si;
      IDLE[o + 11] = co + uz * uz * q;
      IDLE[o + 12] = mo.swell[0] * sw;
      IDLE[o + 13] = mo.swell[1] * sw;
      IDLE[o + 14] = mo.swell[2] * sw;
    }
    const vs = model.verts;
    for (let i = 0; i < nv; i++) {
      let vx = vs[i * 3];
      let vy = vs[i * 3 + 1];
      let vz = vs[i * 3 + 2];
      if (ni !== 0) {
        let ox = 0;
        let oy = 0;
        let oz = 0;
        for (let k = 0; k < ni; k++) {
          const w = idle[k].weights[i];
          if (w === 0) continue;
          const o = k * IDLE_N;
          const dx = vx - IDLE[o];
          const dy = vy - IDLE[o + 1];
          const dz = vz - IDLE[o + 2];
          ox += w * (IDLE[o + 3] * dx + IDLE[o + 4] * dy + IDLE[o + 5] * dz - dx + IDLE[o + 12] * dx);
          oy += w * (IDLE[o + 6] * dx + IDLE[o + 7] * dy + IDLE[o + 8] * dz - dy + IDLE[o + 13] * dy);
          oz += w * (IDLE[o + 9] * dx + IDLE[o + 10] * dy + IDLE[o + 11] * dz - dz + IDLE[o + 14] * dz);
        }
        vx += ox;
        vy += oy;
        vz += oz;
      }
      const mx = vx * s;
      const my0 = vy * s;
      const mz0 = vz * s;
      const my = my0 * rc - mz0 * rs;
      let wx = t.x + mx * c - my * sn;
      let wy = t.y + mx * sn + my * c;
      const wz = tz + my0 * rs + mz0 * rc;
      if (swk !== 0 && mz0 > 0) {
        const h = mz0 * swk;
        wx += swx * h * h;
        wy += swy * h * h;
      }
      worldX[i] = wx;
      worldY[i] = wy;
      worldZ[i] = wz;
      const dx = wx - px;
      const dy = wy - py;
      camD[i] = invDet * (-planeY * dx + planeX * dy);
      camX[i] = invDet * (dirY * dx - dirX * dy);
      camZ_[i] = wz - camZ;
    }

    const tile = map.inBounds(t.x | 0, t.y | 0) ? (t.y | 0) * map.w + (t.x | 0) : -1;
    // (A thing may carry its own light: a tarp over the shade it makes.)
    const light = t.fixedLight >= 0 ? t.fixedLight : tile >= 0 && map.lightmap ? map.lightmap.sample(t.x, t.y, map.storeyAt(tile, (t.z ?? 0) + 0.5)) : 128;
    // Outdoors or in, by the air it's seen through: its own tile, or for a
    // thing centred in a solid one (a tree's crown on its trunk) the first
    // open tile on the way back to the eye.
    const air = tile >= 0 && (map.flags[tile] & F_SOLID) !== 0 ? airToward(map, t.x, t.y, px, py) : tile;
    const outdoor = air >= 0 && (map.flags[air] & F_SKY) !== 0;
    // (Indoors with the haze reaching in: the share of the way to it that's
    // under the sky, so it fades as the walls round it do.)
    const skyShare = outdoor ? 0 : +view.skyShare(map, t.x, t.y);
    const fixed = view.fixedColormap;

    for (const f of model.faces) {
      const idx = f.v;
      const m = idx.length;
      if (m > MAX_POLY - 2) continue;
      // Facing: the world-space normal against the eye.
      let nx = f.nx * c - f.ny * sn;
      let ny = f.nx * sn + f.ny * c;
      let nz = f.nz;
      if (ni !== 0) {
        // (Moving, it faces the way its corners are drawn: Newell's normal.)
        nx = 0;
        ny = 0;
        nz = 0;
        for (let i = 0; i < m; i++) {
          const a = idx[i];
          const b = idx[i + 1 < m ? i + 1 : 0];
          nx += (worldY[a] - worldY[b]) * (worldZ[a] + worldZ[b]);
          ny += (worldZ[a] - worldZ[b]) * (worldX[a] + worldX[b]);
          nz += (worldX[a] - worldX[b]) * (worldY[a] + worldY[b]);
        }
        const nl = Math.hypot(nx, ny, nz);
        if (nl > 0) {
          nx /= nl;
          ny /= nl;
          nz /= nl;
        }
      }
      const v0 = idx[0];
      const facing = nx * (px - worldX[v0]) + ny * (py - worldY[v0]) + nz * (camZ - worldZ[v0]);
      if (facing <= 0) {
        if (!f.twoSided) continue;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      // A flat face (flush with a wall, or meant to read as part of it) is
      // lit as a wall is, not by the thing's one light: by the light map at
      // each of its corners, a hair in front of it and in its storey (so the
      // sun's shadows and the lamps reach it, and where it meets a wall it
      // has the wall's light), blended across it; with the walls' contrast
      // by the way it faces (+1 looking along x, -1 along y, none level or
      // slanting), their fog and haze from the tile it looks into, and their
      // dithering.
      let flatLit = false;
      let flatContrast = 0;
      let flatOut = false;
      if (f.flat && fixed < 0 && map.lightmap) {
        flatLit = true;
        let cx = 0;
        let cy = 0;
        for (let i = 0; i < m; i++) {
          const lx = worldX[idx[i]] + nx * 0.05;
          const ly = worldY[idx[i]] + ny * 0.05;
          const lt = map.inBounds(lx | 0, ly | 0) ? (ly | 0) * map.w + (lx | 0) : -1;
          faceL[i] = lt >= 0 ? map.lightmap.sample(lx, ly, map.storeyAt(lt, worldZ[idx[i]] + nz * 0.05)) : light;
          cx += lx;
          cy += ly;
        }
        const ft = map.inBounds((cx / m) | 0, (cy / m) | 0) ? ((cy / m) | 0) * map.w + ((cx / m) | 0) : -1;
        flatContrast = nx * nx - ny * ny;
        flatOut = ft >= 0 && (map.flags[ft] & F_SKY) !== 0 && view.hazeOn;
      }

      // A smooth face is shaded by the way the surface faces at each of its
      // corners, blended across it (carried as a flat face's light is), so
      // the edges between smooth faces don't show.
      const sm = flatLit || !f.smooth ? null : f.smooth;
      const blended = flatLit || sm !== null;
      if (sm !== null) {
        const side = facing <= 0 ? -1 : 1;
        for (let i = 0; i < m; i++) {
          const ax = sm[i * 3];
          const ay = sm[i * 3 + 1];
          faceL[i] = SHADE * (0.5 - (side * ((ax * c - ay * sn) * LIGHT[0] + (ax * sn + ay * c) * LIGHT[1] + sm[i * 3 + 2] * LIGHT[2])) / 2);
        }
      }

      // Clip at the near plane (Sutherland-Hodgman), in camera space.
      const dz = f.grime ? -bob : 0;
      let k = 0;
      const uv = f.uv;
      for (let i = 0; i < m; i++) {
        const a = idx[i];
        const b = idx[(i + 1) % m];
        const da = camD[a];
        const db = camD[b];
        if (da >= NEAR) {
          inD[k] = da;
          inX[k] = camX[a];
          inZ[k] = camZ_[a] + dz;
          if (uv) {
            inU[k] = uv[i * 2];
            inV[k] = uv[i * 2 + 1];
          }
          if (blended) inL[k] = faceL[i];
          k++;
        }
        if (da >= NEAR !== db >= NEAR) {
          const q = (NEAR - da) / (db - da);
          inD[k] = NEAR;
          inX[k] = camX[a] + (camX[b] - camX[a]) * q;
          inZ[k] = camZ_[a] + (camZ_[b] - camZ_[a]) * q + dz;
          if (uv) {
            const j = (i + 1) % m;
            inU[k] = uv[i * 2] + (uv[j * 2] - uv[i * 2]) * q;
            inV[k] = uv[i * 2 + 1] + (uv[j * 2 + 1] - uv[i * 2 + 1]) * q;
          }
          if (blended) inL[k] = faceL[i] + (faceL[(i + 1) % m] - faceL[i]) * q;
          k++;
        }
      }
      if (k < 3) continue;

      // Project.
      let minX = Infinity;
      let maxX = -Infinity;
      for (let i = 0; i < k; i++) {
        const iz = 1 / inD[i];
        sx[i] = halfW * (1 + inX[i] * iz);
        sy[i] = horizon - inZ[i] * fy * iz;
        siz[i] = iz;
        if (uv) {
          suz[i] = inU[i] * iz;
          svz[i] = inV[i] * iz;
        }
        if (blended) slz[i] = inL[i] * iz;
        if (sx[i] < minX) minX = sx[i];
        if (sx[i] > maxX) maxX = sx[i];
      }
      let x0 = Math.ceil(minX - 0.5);
      let x1 = Math.ceil(maxX - 0.5);
      if (x0 < XA) x0 = XA;
      if (x1 > XB) x1 = XB;
      if (x1 <= x0) continue;

      if (!cleared) {
        mdepth.fill(Infinity);
        cleared = true;
      }

      // Light: the tile's light and distance, darkened on faces turned from
      // the light. The shading wraps all the way round, so faces turned away
      // still differ from each other.
      const lit = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + 1) / 2;
      const shade = f.flat ? 0 : Math.round(SHADE * (1 - lit));
      const glow = f.glow;
      const color = f.color;
      const tex = f.slot >= 0 ? textures[f.slot] : null;
      const tw = tex ? tex.w : 0;
      const th = tex ? tex.h : 0;
      const wm = tex ? tex.wMask : 0;
      const hm = tex ? tex.hMask : 0;
      const pix = tex ? tex.cur : null;
      // Grime darkens what's there by its texels' levels, less in haze, and
      // hides nothing behind it (it writes no depth).
      const grime = f.grime ? tex.shade : null;
      const hazy = outdoor && view.hazeOn;
      // A mirror (a puddle: level, facing up) shows the rows over it upside
      // down, as they're drawn already: the world, and the models before
      // this one. A wall `D` away standing on the mirror's level meets it
      // at the row `e * fy / D` under the horizon (`e`: the eye over the
      // mirror), and its picture in the mirror is its own turned over about
      // that row. D is where this column's ray ends: right for that wall,
      // and for the sky over it when it's far. Only this column is read (a
      // column may not depend on another: render/pool.js).
      const mirror = f.mirror && pix !== null;
      const mirrorE = mirror ? (camZ - worldZ[v0]) * fy : 0;

      for (let x = x0; x < x1; x++) {
        const xc = x + 0.5;
        // Where the column crosses the polygon's edges: the top and bottom of its span.
        let n = 0;
        let yA = 0;
        let izA = 0;
        let uA = 0;
        let vA = 0;
        let lA = 0;
        let yB = 0;
        let izB = 0;
        let uB = 0;
        let vB = 0;
        let lB = 0;
        for (let i = 0; i < k; i++) {
          const j = i + 1 === k ? 0 : i + 1;
          const xa = sx[i];
          const xb = sx[j];
          if (!((xa <= xc && xc < xb) || (xb <= xc && xc < xa))) continue;
          const q = (xc - xa) / (xb - xa);
          const y = sy[i] + (sy[j] - sy[i]) * q;
          const iz = siz[i] + (siz[j] - siz[i]) * q;
          const u = uv ? suz[i] + (suz[j] - suz[i]) * q : 0;
          const v = uv ? svz[i] + (svz[j] - svz[i]) * q : 0;
          const l = blended ? slz[i] + (slz[j] - slz[i]) * q : 0;
          if (n === 0) {
            yA = y;
            izA = iz;
            uA = u;
            vA = v;
            lA = l;
          } else {
            yB = y;
            izB = iz;
            uB = u;
            vB = v;
            lB = l;
          }
          if (++n === 2) break;
        }
        if (n < 2) continue;
        if (yB < yA) {
          let tmp = yA;
          yA = yB;
          yB = tmp;
          tmp = izA;
          izA = izB;
          izB = tmp;
          tmp = uA;
          uA = uB;
          uB = tmp;
          tmp = vA;
          vA = vB;
          vB = tmp;
          tmp = lA;
          lA = lB;
          lB = tmp;
        }
        const span = yB - yA;
        if (span <= 0) continue;
        let y0 = Math.ceil(yA - 0.5);
        let y1 = Math.ceil(yB - 0.5);
        if (y0 < 0) y0 = 0;
        if (y1 > H) y1 = H;
        if (y1 <= y0) continue;

        const wallT = zbuf[x];
        const sb = x * SEG;
        const ns = segCount[x];
        const dIz = (izB - izA) / span;
        // Ledge windows nearer than the pixel: segments [0, seg). Found for the
        // first pixel by a binary search (a town's columns record many), then
        // moved along pixel by pixel.
        const d0 = 1 / (izA + dIz * (y0 + 0.5 - yA));
        let seg = 0;
        let hi = ns;
        while (seg < hi) {
          const mid = (seg + hi) >> 1;
          if (segDist[sb + mid] < d0) seg = mid + 1;
          else hi = mid;
        }
        const dU = (uB - uA) / span;
        const dV = (vB - vA) / span;
        const dL = (lB - lA) / span;
        for (let y = y0; y < y1; y++) {
          const along = y + 0.5 - yA;
          const iz = izA + dIz * along;
          const depth = 1 / iz;
          if (depth >= wallT) continue;
          const o = y * fbW + x;
          if (depth >= mdepth[o]) continue;
          while (seg < ns && segDist[sb + seg] < depth) seg++;
          while (seg > 0 && segDist[sb + seg - 1] >= depth) seg--;
          if (seg > 0) {
            // Inside one of the windows of the last batch nearer than the pixel?
            let k = seg - 1;
            while (!(y >= segTop[sb + k] && y < segBot[sb + k]) && !segFirst[sb + k]) k--;
            if (!(y >= segTop[sb + k] && y < segBot[sb + k])) continue;
          }
          let ci;
          if (mirror) {
            const u = (uA + dU * along) * depth;
            const v = (vA + dV * along) * depth;
            if (pix[(Math.floor(v * th) & hm) * tw + (Math.floor(u * tw) & wm)] === TRANSPARENT) continue;
            let my = Math.floor(2 * (horizon + (wallT < 1e6 ? mirrorE / wallT : 0)) - y - 0.5);
            if (my >= y) my = y - 1;
            if (my < 0) my = 0;
            let l = (MIRROR_DARK + ((y + 0.5 - horizon) / fy) * MIRROR_STEEP + DITHER[(x & 3) + (y & 3) * 4] + 0.5) | 0;
            if (l < 0) l = 0;
            else if (l > MIRROR_MAX) l = MIRROR_MAX;
            fb[o] = colormaps[l * 256 + fb[my * fbW + x]];
            continue;
          }
          if (grime) {
            const u = (uA + dU * along) * depth;
            const v = (vA + dV * along) * depth;
            const sh = grime[(Math.floor(u * tw) & wm) * th + (Math.floor(v * th) & hm)];
            if (sh === 0) continue;
            const g = hazy ? (1 - view.hazeF(depth) / (HAZE_STEPS - 1)) / SHADE_STEP : skyShare > 0 ? (1 - view.hazeF(depth * skyShare) / (HAZE_STEPS - 1)) / SHADE_STEP : 1 / SHADE_STEP;
            let l = (sh * g + DITHER[(x & 3) + (y & 3) * 4] + 0.5) | 0;
            if (l <= 0) continue;
            if (l >= LIGHT_LEVELS) l = LIGHT_LEVELS - 1;
            fb[o] = colormaps[l * 256 + fb[o]];
            continue;
          }
          if (pix) {
            const u = (uA + dU * along) * depth;
            const v = (vA + dV * along) * depth;
            ci = pix[(Math.floor(v * th) & hm) * tw + (Math.floor(u * tw) & wm)];
            if (ci === TRANSPARENT) continue;
          } else ci = color;
          let lv;
          if (fixed >= 0) lv = fixed;
          else if (glow) lv = 0;
          else if (flatLit) {
            const d = DITHER[(x & 3) + (y & 3) * 4];
            const fl = (lA + dL * (y + 0.5 - yA)) * depth;
            // (Under the sky the whole way is hazy; indoors, the run under it.)
            const run = flatOut ? depth : depth * skyShare;
            lv = (view.levelF(fl, depth) + flatContrast - run * view.fog + d) | 0;
            if (lv < 0) lv = 0;
            else if (lv >= LIGHT_LEVELS) lv = LIGHT_LEVELS - 1;
            if (run > 0) {
              const h = (view.hazeF(run) + d + 0.5) | 0;
              if (h) lv += HAZE_ROW + (h - 1) * LIGHT_LEVELS;
            }
          } else {
            const sh = sm !== null ? ((lA + dL * along) * depth + DITHER[(x & 3) + (y & 3) * 4] + 0.5) | 0 : shade;
            lv = skyShare > 0 ? view.rowIn(light, depth, depth * skyShare, sh) : view.row(light, depth, outdoor, sh);
          }
          mdepth[o] = depth;
          fb[o] = colormaps[lv * 256 + ci];
        }
      }
    }
  }
  return cleared;
}

/**
 * The first tile that isn't solid on the way from (x, y) to the eye at
 * (ex, ey), stepping half a tile at a time; -1 if there's none.
 */
function airToward(map, x, y, ex, ey) {
  const dx = ex - x;
  const dy = ey - y;
  const n = Math.ceil(Math.sqrt(dx * dx + dy * dy) * 2);
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    const tx = (x + dx * f) | 0;
    const ty = (y + dy * f) | 0;
    if (!map.inBounds(tx, ty)) return -1;
    const i = ty * map.w + tx;
    if ((map.flags[i] & F_SOLID) === 0) return i;
  }
  return -1;
}
