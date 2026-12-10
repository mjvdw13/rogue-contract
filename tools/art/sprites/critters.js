// Small wildlife: friendlies that dart off when you come near (`shy`).
// Built in 3D from spheres and tapered capsules in the critter's own space
// (x forward, y to its left, z up, in pixels) and drawn from each side, at
// twice the game's texel size (the defs draw them at 0.75).
//
// Frame layouts (both critters):
//   the walk from five sides, four frames each (front 0-3, front
//   three-quarter 4-7, side 8-11, back three-quarter 12-15, back 16-19),
//   then standing from the same five sides (20-24)
//
//   lizard (48x24): a low ridge-backed lizard, olive with rust spots down
//     its back, a pale belly and a long tail; it runs with its body bending
//   scurrier (40x28): a round furry runner with big ears, a pale muzzle, a
//     dark stripe down its back and a long bare tail
import { C } from '../lib/pal.js';
import { Model, MAT } from '../lib/model.js';
import { sheet } from '../lib/sprite.js';

const PITCH = 0.35; // looking down a little, as at something on the floor
const CP = Math.cos(PITCH);
const SP = Math.sin(PITCH);
const RENDER = { light: [-0.5, -0.6, 0.62], ambient: 0.34, aoStrength: 0.4 };

// Which way it faces ([east, north], the viewer to the south).
const VIEWS = [
  [0, -1],
  [-Math.SQRT1_2, -Math.SQRT1_2],
  [-1, 0],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [0, 1],
];

/**
 * A model that takes the critter's own coordinates: `ball` and `limb` turn
 * them to face `view` and tip them to the camera's pitch.
 */
function rig(w, h, view, seed) {
  const m = new Model(w, h, { seed });
  const [fx, fy] = view;
  const gy = h - 1.5;
  const p = (x, y, z) => {
    const r = x * fx - y * fy;
    const t = -(x * fy + y * fx); // toward the viewer
    return [w / 2 + r, gy - z * CP + t * SP, t * CP + z * SP];
  };
  return {
    m,
    ball(x, y, z, r, col, mat) {
      const [sx, sy, sz] = p(x, y, z);
      m.sphere(sx, sy, sz, r, col, mat);
    },
    limb(a, b, r0, r1, col, mat) {
      m.capsule(...p(...a), ...p(...b), r0, r1, col, mat);
    },
  };
}

// ------------------------------------------------------------------ lizard

const LW = 48;
const LH = 24;
const SCALE = { spec: 0.35, shine: 20, grain: 0.1 };

/** `phase` 0-1 through the stride; `still` stands it square. */
function lizardFrame(view, phase, still = false) {
  const { m, ball, limb } = rig(LW, LH, view, 71);
  const a = phase * Math.PI * 2;
  const bend = still ? 0 : 1.6;
  // The spine bends side to side as it runs: a wave down its length.
  const side = (x) => bend * Math.sin(a + x * 0.16);
  const back = C('olive', 0.6);
  const dark = C('olive', 0.38);
  const belly = C('beige', 0.68);
  // Body and head along the spine (x from the tail's tip, -26, to the snout, 16).
  const spine = [
    [14, 3.6, 2.1],
    [11, 3.8, 2.6],
    [8, 3.9, 2.9],
    [5, 3.9, 3.4],
    [1.5, 3.9, 3.6],
    [-2, 3.8, 3.4],
    [-5, 3.6, 2.9],
  ];
  for (const [x, z, r] of spine) {
    ball(x, side(x), z, r, back, SCALE);
    ball(x, side(x), z - r * 0.45, r * 0.8, belly, SCALE);
  }
  // The head: a wedge of two balls, a dark eye each side.
  ball(16.2, side(16), 3.3, 1.5, back, SCALE);
  for (const s of [-1, 1]) ball(12.6, side(12.6) + s * 1.7, 4.6, 0.7, C('gray', 0.05), MAT.eye);
  // The tail, tapering, low, its tip swinging.
  let prev = [-5, side(-5), 2.6];
  for (let x = -9; x >= -27; x -= 4) {
    const k = (-5 - x) / 22;
    const pt = [x, side(x) * (1 + k * 1.5), 2.6 - k * 1.6];
    limb(prev, pt, 2.6 - (k - 0.18) * 2.6, 2.4 - k * 2.1, back, SCALE);
    prev = pt;
  }
  // Rust spots down the ridge.
  for (const x of [9, 5, 1.5, -2, -6, -10]) ball(x, side(x), x > -5 ? 6.7 : 4.9, 0.9, C('orange', 0.55), SCALE);
  // Legs, splayed out: front left with hind right, then the other pair.
  for (const [hx, sy, ph] of [[7, 1, 0], [7, -1, 0.5], [-3.5, 1, 0.5], [-3.5, -1, 0]]) {
    const q = a + ph * Math.PI * 2;
    const reach = still ? 0 : Math.cos(q) * 3.2;
    const lift = still ? 0 : Math.max(0, Math.sin(q)) * 1.6;
    const hip = [hx, side(hx) + sy * 2.6, 2.8];
    const knee = [hx + reach * 0.5, side(hx) + sy * 5.6, 2.4 + lift];
    const foot = [hx + reach + (hx > 0 ? 1 : -1), side(hx) + sy * 6.4, 0.6 + lift];
    limb(hip, knee, 1.3, 1, dark, SCALE);
    limb(knee, foot, 1, 0.8, dark, SCALE);
  }
  return m.render(RENDER);
}

function lizardSheet() {
  const frames = [];
  for (const v of VIEWS) for (let k = 0; k < 4; k++) frames.push(lizardFrame(v, k / 4));
  for (const v of VIEWS) frames.push(lizardFrame(v, 0, true));
  return sheet(frames);
}

// ------------------------------------------------------------------ scurrier

const SW = 40;
const SH = 28;
const FUR = MAT.fur;

/** `phase` 0-1 through a bound; `still` sits it up a little, ears high. */
function scurrierFrame(view, phase, still = false) {
  const { m, ball, limb } = rig(SW, SH, view, 89);
  const a = phase * Math.PI * 2;
  // A bounding run: the body rises and stretches, then bunches.
  const bob = still ? 0.6 : Math.max(0, Math.sin(a)) * 2;
  const stretch = still ? 0 : Math.cos(a) * 1.3;
  const fur = C('sand', 0.42);
  const stripe = C('rust', 0.22);
  const pale = C('beige', 0.78);
  const skin = C('flesh', 0.55);
  // Rump and chest, a darker stripe along the top.
  ball(-3 - stretch, 0, 6.2 + bob, 5.6, fur, FUR);
  ball(2.5 + stretch, 0, 6 + bob, 4.8, fur, FUR);
  ball(2.5 + stretch, 0, 4.4 + bob, 3.6, pale, FUR);
  for (const x of [-5, -2, 1]) ball(x + (x < 0 ? -stretch : stretch), 0, 9.6 + bob, 2.2, stripe, FUR);
  // The head: a round skull, a pale snout with a dark nose, big eyes.
  const hx = 7.5 + stretch;
  const hz = 7.6 + bob + (still ? 1 : 0);
  ball(hx, 0, hz, 3.8, fur, FUR);
  ball(hx + 3.2, 0, hz - 1.1, 2.1, pale, FUR);
  ball(hx + 5, 0, hz - 0.9, 0.8, C('gray', 0.08), MAT.flesh);
  for (const s of [-1, 1]) ball(hx + 1.8, s * 2.6, hz + 0.8, 1, C('gray', 0.04), MAT.eye);
  // Ears: wide and round, pink inside.
  for (const s of [-1, 1]) {
    ball(hx - 1, s * 2.8, hz + 4.2, 2.6, fur, FUR);
    ball(hx - 0.4, s * 2.8, hz + 4.1, 1.7, skin, MAT.skin);
  }
  // The tail: long, bare and thin, curving up behind then trailing.
  const sway = still ? 0 : Math.sin(a) * 2;
  const tail = [[-8 - stretch, 0, 5.5 + bob], [-12, sway * 0.5, 7.5], [-15.5, sway, 6.5], [-18, sway * 1.2, 4]];
  for (let i = 1; i < tail.length; i++) limb(tail[i - 1], tail[i], 1.3 - i * 0.25, 1.05 - i * 0.25, skin, MAT.skin);
  // Legs: the fore pair together, the hind pair together, out of step.
  for (const [lx, sy, ph, hind] of [[3, 1, 0.5, false], [3, -1, 0.5, false], [-4, 1, 0, true], [-4, -1, 0, true]]) {
    const q = a + ph * Math.PI * 2;
    const reach = still ? 0 : Math.cos(q) * 2.6;
    const lift = still ? 0 : Math.max(0, -Math.sin(q)) * 1.2;
    const top = [lx + (hind ? -stretch : stretch), sy * 2.8, 4.5 + bob];
    const foot = [lx + reach + (hind ? 0.8 : 0.5), sy * 3, 0.8 + lift];
    limb(top, foot, hind ? 2.2 : 1.4, 0.9, hind ? fur : C('sand', 0.36), FUR);
  }
  return m.render(RENDER);
}

function scurrierSheet() {
  const frames = [];
  for (const v of VIEWS) for (let k = 0; k < 4; k++) frames.push(scurrierFrame(v, k / 4));
  for (const v of VIEWS) frames.push(scurrierFrame(v, 0, true));
  return sheet(frames);
}

export default [
  { name: 'lizard', out: 'assets/sprites/npcs/lizard.png', draw: lizardSheet },
  { name: 'scurrier', out: 'assets/sprites/npcs/scurrier.png', draw: scurrierSheet },
];
