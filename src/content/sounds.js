import { defineSound } from '../engine/defs.js';

// Every sound effect, synthesized from parameters (see src/engine/audio/synth.js).
// To use a recorded sound instead: defineSound({ id: 'blaster-fire', src: 'assets/sounds/blaster.wav' }).

const crunch = { bits: 7 };

// Reusable building blocks.
const thump = (freq = 120, end = 45, duration = 0.18, volume = 0.8) => ({ wave: 'sine', freq, freqEnd: end, duration, attack: 0.002, release: duration * 0.9, volume });
const burst = (duration = 0.2, lowpass = [6000, 800], volume = 0.8, noiseHold = 1) => ({ wave: 'noise', duration, attack: 0.001, release: duration * 0.95, lowpass, volume, noiseHold });
const click = (freq = 1400, volume = 0.4) => ({ wave: 'square', freq, freqEnd: freq * 0.7, duration: 0.025, attack: 0.001, release: 0.02, volume });
const groan = (freq, end, duration, volume = 0.7, extra = {}) => ({
  wave: 'saw', freq, freqEnd: end, duration, attack: 0.04, release: duration * 0.4, lowpass: 900,
  vibrato: { rate: 5, depth: 0.6 }, volume, distortion: 0.3,
  layers: [{ wave: 'noise', duration, attack: 0.05, release: duration * 0.5, lowpass: 700, volume: 0.25 }],
  ...extra,
});
const hiss = (duration, volume = 0.5) => ({ wave: 'noise', duration, attack: 0.04, release: duration * 0.6, highpass: 3500, volume });
const oof = groan(150, 95, 0.22, 0.6);
const enemyBlaster = {
  wave: 'saw', freq: 1100, freqEnd: 140, duration: 0.24, attack: 0.002, release: 0.2, lowpass: [4500, 700], volume: 0.45,
  layers: [{ wave: 'square', freq: 700, freqEnd: 100, duration: 0.18, release: 0.14, volume: 0.25 }],
};
const blip = { wave: 'square', freq: 880, freqEnd: 1320, duration: 0.09, attack: 0.002, release: 0.05, volume: 0.35, duty: 0.25 };

export default [
  // --------------------------------------------------------- weapons
  // Blasters: a bright descending zap over a crack of noise.
  defineSound({
    id: 'blaster-fire',
    synth: {
      wave: 'saw', freq: 1500, freqEnd: 180, duration: 0.22, attack: 0.002, release: 0.18, lowpass: [6000, 900], volume: 0.55,
      layers: [{ wave: 'square', freq: 900, freqEnd: 120, duration: 0.16, release: 0.12, volume: 0.3 }, burst(0.06, [8000, 2000], 0.5)],
      echo: { time: 0.07, feedback: 0.3, mix: 0.35 },
    },
    pitchVariance: 0.05,
  }),
  defineSound({ id: 'blaster-enemy', synth: enemyBlaster, pitchVariance: 0.08 }),
  // The Imperial repeater: a short, hard chatter, one per shot.
  defineSound({
    id: 'repeater-fire',
    synth: {
      wave: 'square', freq: 700, freqEnd: 160, duration: 0.09, attack: 0.001, release: 0.07, lowpass: [5000, 900], volume: 0.4,
      layers: [burst(0.04, [7000, 2000], 0.4)],
    },
    pitchVariance: 0.08,
  }),
  // The Jeron fusion cutter: a rising electric whine with a crack.
  defineSound({
    id: 'fusion-fire',
    synth: {
      wave: 'saw', freq: 300, freqEnd: 1400, duration: 0.2, attack: 0.005, release: 0.15, lowpass: [3000, 6000], volume: 0.4,
      layers: [burst(0.06, [6000, 1500], 0.35)],
    },
    pitchVariance: 0.05,
  }),
  // An I.M. mine arming: a quick high double beep.
  defineSound({ id: 'mine-arm', synth: { wave: 'square', freq: 1760, duration: 0.05, volume: 0.3, duty: 0.25, repeat: { count: 2, interval: 0.07, pitch: 1 } } }),
  // The Packered mortar gun: a deep hollow thump.
  defineSound({ id: 'mortar-fire', synth: { ...thump(140, 50, 0.3, 0.6), layers: [burst(0.08, [2500, 600], 0.35)] }, pitchVariance: 0.06 }),
  // The assault cannon: a heavy, falling electric blast.
  defineSound({
    id: 'cannon-fire',
    synth: {
      wave: 'saw', freq: 900, freqEnd: 70, duration: 0.3, attack: 0.003, release: 0.25, lowpass: [4000, 500], volume: 0.55,
      layers: [thump(160, 60, 0.2, 0.5), burst(0.08, [6000, 1200], 0.4)],
    },
    pitchVariance: 0.05,
  }),
  // The E-11 rifle: a shorter, higher zap than the pistol's.
  defineSound({
    id: 'rifle-fire',
    synth: {
      wave: 'saw', freq: 1900, freqEnd: 260, duration: 0.16, attack: 0.002, release: 0.13, lowpass: [7000, 1100], volume: 0.5,
      layers: [{ wave: 'square', freq: 1100, freqEnd: 180, duration: 0.12, release: 0.1, volume: 0.25 }, burst(0.05, [8000, 2500], 0.45)],
    },
    pitchVariance: 0.06,
  }),
  // The probe droid's shot (sounds like the troopers' unless overridden).
  defineSound({ id: 'droid-fire', synth: enemyBlaster, pitchVariance: 0.08 }),
  // The Jawas' ion blaster: a buzzing electric zap, and a crackle where it hits.
  defineSound({
    id: 'ion-fire',
    synth: {
      wave: 'square', duty: 0.3, freq: 520, freqEnd: 180, duration: 0.3, attack: 0.002, release: 0.22, lowpass: [5000, 900], volume: 0.4,
      vibrato: { rate: 70, depth: 5 },
      layers: [{ ...burst(0.25, [7000, 2500], 0.3, 6), highpass: 1500 }],
      bits: 6,
    },
    pitchVariance: 0.08,
  }),
  defineSound({ id: 'ion-hit', synth: { ...burst(0.05, [8000, 3000], 0.45, 8), highpass: 1200, repeat: { count: 4, interval: 0.035, decay: 0.75, pitch: 1.2 }, bits: 6 }, pitchVariance: 0.1 }),
  defineSound({ id: 'bolt-hit', synth: { ...burst(0.12, [6000, 900], 0.55, 2), layers: [thump(220, 90, 0.08, 0.4)] }, pitchVariance: 0.1 }),
  defineSound({
    id: 'explode',
    synth: {
      wave: 'noise', duration: 1.1, attack: 0.002, decay: 0.2, sustain: 0.45, release: 0.8, lowpass: [2400, 150], noiseHold: 4,
      distortion: 0.5, volume: 1, layers: [thump(70, 28, 0.7, 1)], ...crunch,
    },
    pitchVariance: 0.08,
  }),
  // Boba Fett's rocket: a rushing whoosh as it leaves, a smaller blast where it hits.
  defineSound({
    id: 'rocket-fire',
    synth: { wave: 'noise', duration: 0.45, attack: 0.01, release: 0.35, lowpass: [6000, 700], noiseHold: 2, volume: 0.47, layers: [thump(180, 60, 0.2, 0.39)] },
    pitchVariance: 0.08,
  }),
  defineSound({
    id: 'rocket-hit',
    synth: { wave: 'noise', duration: 0.6, attack: 0.002, decay: 0.12, sustain: 0.4, release: 0.45, lowpass: [3200, 250], noiseHold: 3, distortion: 0.4, volume: 0.8, layers: [thump(90, 35, 0.4, 0.8)], ...crunch },
    pitchVariance: 0.08,
  }),
  // The concussion rifle: a hollow thump-and-crack (yours and Bossk's), the
  // trigger's sharp crack (yours only), and a deep boom where it bursts.
  defineSound({
    id: 'concussion-crack',
    synth: { ...burst(0.12, [6000, 900], 0.3, 2), layers: [thump(320, 120, 0.1, 0.25)] },
    pitchVariance: 0.06,
  }),
  defineSound({
    id: 'concussion-fire',
    synth: { ...thump(260, 70, 0.22, 0.34), layers: [burst(0.18, [5000, 600], 0.22, 2), { wave: 'saw', freq: 420, freqEnd: 90, duration: 0.2, release: 0.16, lowpass: 2000, volume: 0.13 }] },
    pitchVariance: 0.06,
  }),
  defineSound({
    id: 'concussion-hit',
    synth: { wave: 'noise', duration: 0.8, attack: 0.002, decay: 0.15, sustain: 0.35, release: 0.6, lowpass: [1800, 120], noiseHold: 5, distortion: 0.3, volume: 0.6, layers: [thump(60, 25, 0.6, 0.66)], ...crunch },
    pitchVariance: 0.08,
  }),
  defineSound({ id: 'punch-swing', synth: { wave: 'noise', duration: 0.16, attack: 0.03, release: 0.1, highpass: 1200, lowpass: [5000, 1500], volume: 0.5 }, pitchVariance: 0.1 }),
  defineSound({ id: 'punch-hit', synth: { ...thump(140, 50, 0.14, 0.9), layers: [burst(0.06, [3000, 600], 0.6)] }, pitchVariance: 0.1 }),
  // The thermal detonator: a quick whoosh as it leaves the hand, a metal
  // clank each time it bounces, and a big blast.
  defineSound({ id: 'detonator-throw', synth: { wave: 'noise', duration: 0.14, attack: 0.02, release: 0.1, highpass: 900, lowpass: [4000, 1200], volume: 0.45 }, pitchVariance: 0.1 }),
  defineSound({
    id: 'detonator-bounce',
    synth: {
      wave: 'square', duty: 0.3, freq: 1900, freqEnd: 1500, duration: 0.09, attack: 0.001, release: 0.08, lowpass: 5000, volume: 0.3,
      layers: [{ wave: 'triangle', freq: 2700, duration: 0.12, release: 0.11, volume: 0.25 }, burst(0.03, [7000, 2500], 0.35)],
    },
    pitchVariance: 0.12,
  }),
  defineSound({
    id: 'detonator-explode',
    synth: {
      wave: 'noise', duration: 1.4, attack: 0.002, decay: 0.25, sustain: 0.5, release: 1, lowpass: [2200, 120], noiseHold: 5,
      distortion: 0.55, volume: 1, layers: [thump(60, 22, 0.9, 1)], ...crunch,
    },
    pitchVariance: 0.06,
  }),

  // --------------------------------------------------------- world
  // The battle station's machinery, played by decorations' emitters
  // (decor.js): a live cable's crackle, a pipe's jet of steam, the welder's
  // arc on the TIE, and the pump room's hum (3.9 s, the length of DF's
  // MACHINE2 that stands in for it on the site, so it runs on without a gap).
  defineSound({
    id: 'spark-crackle',
    synth: { wave: 'noise', duration: 0.35, attack: 0.001, release: 0.2, highpass: 1800, volume: 0.35, noiseHold: 3, repeat: { count: 4, interval: 0.06, decay: 0.7, pitch: 1.1 } },
    pitchVariance: 0.15,
  }),
  defineSound({ id: 'steam-hiss', synth: { ...hiss(1.4, 0.35), attack: 0.08, release: 0.9 }, pitchVariance: 0.1 }),
  defineSound({
    id: 'weld-arc',
    synth: { wave: 'saw', freq: 120, duration: 0.9, attack: 0.01, release: 0.3, lowpass: 2400, volume: 0.25, vibrato: { rate: 40, depth: 0.4 }, layers: [{ wave: 'noise', duration: 0.9, release: 0.3, highpass: 2500, volume: 0.25, noiseHold: 2 }] },
    pitchVariance: 0.08,
  }),
  // Mission 5's yard: a works horn far off (two low notes), and a ship's
  // reactor coming up (a drone climbing for 2.6 s, a thump as it catches).
  defineSound({
    id: 'yard-horn',
    synth: { wave: 'saw', freq: 110, duration: 2.6, attack: 0.15, sustain: 1, release: 0.6, lowpass: 600, volume: 0.3, layers: [{ wave: 'saw', freq: 82, duration: 2.6, attack: 0.5, release: 0.6, lowpass: 500, volume: 0.25 }, { wave: 'sine', freq: 55, duration: 2.6, attack: 0.3, release: 0.6, volume: 0.2 }] },
    pitchVariance: 0.03,
  }),
  // The yard's steady background, each from the machine that makes it and
  // repeated by its emitter without a gap: the works under a smokestack (a
  // low rumble with a slow beat), the furnace's roar, the great crane's
  // motors (a drone with a whine over it).
  defineSound({
    id: 'works-rumble',
    synth: { wave: 'saw', freq: 41, duration: 4.4, attack: 0.4, sustain: 1, release: 0.4, lowpass: 220, volume: 0.2, vibrato: { rate: 1.5, depth: 0.25 }, layers: [{ wave: 'noise', duration: 4.4, attack: 0.4, release: 0.4, lowpass: 300, noiseHold: 3, volume: 0.1 }, { wave: 'sine', freq: 62, duration: 4.4, attack: 0.4, release: 0.4, volume: 0.1, vibrato: { rate: 0.7, depth: 0.3 } }] },
  }),
  defineSound({
    id: 'furnace-roar',
    synth: { wave: 'noise', duration: 3.6, attack: 0.35, sustain: 1, release: 0.35, lowpass: 700, volume: 0.3, layers: [{ wave: 'saw', freq: 48, duration: 3.6, attack: 0.35, release: 0.35, lowpass: 260, volume: 0.18, vibrato: { rate: 3, depth: 0.3 } }, { wave: 'noise', duration: 3.6, attack: 0.35, release: 0.35, highpass: 2500, volume: 0.04 }] },
  }),
  defineSound({
    id: 'crane-motor',
    synth: { wave: 'saw', freq: 73, duration: 4.1, attack: 0.35, sustain: 1, release: 0.35, lowpass: 420, volume: 0.22, vibrato: { rate: 6, depth: 0.12 }, layers: [{ wave: 'square', freq: 438, duration: 4.1, attack: 0.5, release: 0.5, lowpass: 900, volume: 0.03, vibrato: { rate: 0.5, depth: 0.5 } }, { wave: 'noise', duration: 4.1, attack: 0.35, release: 0.35, lowpass: 350, volume: 0.08 }] },
  }),
  // The Moldy Crow on her repulsors, coming in (repeated by the ship while
  // she flies), and her landing: the engines winding down, the gear's thump
  // and a hiss of vented gas.
  defineSound({
    id: 'crow-engine',
    synth: { wave: 'saw', freq: 92, duration: 1.6, attack: 0.25, sustain: 1, release: 0.3, lowpass: 1100, volume: 0.42, vibrato: { rate: 11, depth: 0.2 }, layers: [{ wave: 'saw', freq: 276, duration: 1.6, attack: 0.25, release: 0.3, lowpass: 1600, volume: 0.12, vibrato: { rate: 7, depth: 0.4 } }, { wave: 'noise', duration: 1.6, attack: 0.25, release: 0.3, lowpass: [1800, 900], volume: 0.22 }] },
    pitchVariance: 0.03,
  }),
  defineSound({
    id: 'crow-land',
    synth: { wave: 'saw', freq: 92, freqEnd: 30, duration: 2.2, attack: 0.05, release: 1.6, lowpass: [1100, 200], volume: 0.3, layers: [{ ...thump(70, 30, 0.4, 0.5), delay: 0.5 }, { ...hiss(1.2, 0.3), delay: 0.7 }] },
  }),
  // Ships passing over the yard (the level's traffic), each repeated by the
  // ship while it's near: a TIE's howl falling as it goes by, a skyhopper's
  // whine, a skiff's repulsor hum, a freighter's heavy drone.
  defineSound({
    id: 'tie-pass',
    synth: { wave: 'saw', freq: 520, freqEnd: 190, duration: 1.5, attack: 0.25, sustain: 1, release: 0.7, lowpass: [2600, 700], volume: 0.3, vibrato: { rate: 38, depth: 0.5 }, layers: [{ wave: 'square', freq: 260, freqEnd: 95, duration: 1.5, attack: 0.25, release: 0.7, lowpass: [1800, 500], volume: 0.12, vibrato: { rate: 38, depth: 0.5 } }, { wave: 'noise', duration: 1.5, attack: 0.3, release: 0.8, lowpass: [3000, 600], volume: 0.14 }] },
    pitchVariance: 0.04,
  }),
  defineSound({
    id: 'hopper-pass',
    synth: { wave: 'saw', freq: 240, freqEnd: 170, duration: 1.4, attack: 0.3, sustain: 1, release: 0.4, lowpass: [1600, 900], volume: 0.24, vibrato: { rate: 14, depth: 0.2 }, layers: [{ wave: 'noise', duration: 1.4, attack: 0.3, release: 0.4, lowpass: 1400, volume: 0.14 }] },
    pitchVariance: 0.03,
  }),
  defineSound({
    id: 'skiff-hum',
    synth: { wave: 'sine', freq: 118, duration: 1.8, attack: 0.3, sustain: 1, release: 0.3, volume: 0.16, vibrato: { rate: 9, depth: 0.25 }, layers: [{ wave: 'saw', freq: 59, duration: 1.8, attack: 0.3, release: 0.3, lowpass: 400, volume: 0.1 }] },
  }),
  defineSound({
    id: 'freighter-drone',
    synth: { wave: 'saw', freq: 52, duration: 2.8, attack: 0.4, sustain: 1, release: 0.4, lowpass: 420, volume: 0.34, vibrato: { rate: 5, depth: 0.2 }, layers: [{ wave: 'noise', duration: 2.8, attack: 0.4, release: 0.4, lowpass: 600, volume: 0.2 }, { wave: 'sine', freq: 104, duration: 2.8, attack: 0.4, release: 0.4, volume: 0.1, vibrato: { rate: 2, depth: 0.3 } }] },
  }),
  defineSound({
    id: 'reactor-start',
    synth: { wave: 'saw', freq: 34, freqEnd: 120, duration: 2.6, attack: 0.4, sustain: 1, release: 0.5, lowpass: 700, volume: 0.4, vibrato: { rate: 9, depth: 0.3 }, layers: [{ ...thump(60, 30, 0.5, 0.7) }, { wave: 'sine', freq: 60, freqEnd: 240, duration: 2.6, attack: 0.8, release: 0.5, volume: 0.2 }, { wave: 'noise', duration: 2.6, attack: 1, release: 0.5, lowpass: 900, volume: 0.1 }] },
  }),
  defineSound({
    id: 'pump-hum',
    synth: { wave: 'saw', freq: 55, duration: 3.9, attack: 0.3, sustain: 1, release: 0.3, lowpass: 300, volume: 0.25, vibrato: { rate: 2, depth: 0.15 }, layers: [{ wave: 'noise', duration: 3.9, attack: 0.3, release: 0.3, lowpass: 400, volume: 0.08 }] },
  }),
  // The tractor beam's coupling: an electric drone (3.4 s, DF's ELECTRIC on
  // the site), repeated by its ring's emitter until the beam is off.
  defineSound({
    id: 'beam-hum',
    synth: { wave: 'saw', freq: 98, duration: 3.4, attack: 0.25, sustain: 1, release: 0.25, lowpass: 900, volume: 0.22, vibrato: { rate: 30, depth: 0.25 }, layers: [{ wave: 'square', freq: 49, duration: 3.4, attack: 0.25, release: 0.25, lowpass: 400, volume: 0.12 }] },
  }),
  // A magnetic field across an opening to space: a deep, steady drone
  // (3.7 s, DF's RUMBLE1 on the site), repeated by a beacon beside it.
  defineSound({
    id: 'field-hum',
    synth: { wave: 'sine', freq: 46, duration: 3.7, attack: 0.3, sustain: 1, release: 0.3, volume: 0.3, vibrato: { rate: 0.8, depth: 0.2 }, layers: [{ wave: 'saw', freq: 92, duration: 3.7, attack: 0.3, release: 0.3, lowpass: 250, volume: 0.1 }] },
  }),
  // Yavin 4's jungle (Mission 0), each played by an unseen source in the
  // level (decor.js, `amb-*`). The steady ones run on: insects chirring in
  // the thicket (a high whine over hiss, 4 s with a slow swell in and out,
  // the next starting 0.4 s before one ends), the river (3.34 s, DF's
  // WATER1 on the site) and the wind on the temple's terrace (4.86 s,
  // either half of DF's WIND1), each repeated as it ends.
  defineSound({
    id: 'jungle-insects',
    synth: { wave: 'square', freq: 4300, duration: 4, attack: 0.5, sustain: 1, release: 0.5, lowpass: 6000, volume: 0.045, duty: 0.3, vibrato: { rate: 34, depth: 0.04 }, layers: [{ wave: 'noise', duration: 4, attack: 0.5, release: 0.5, highpass: 5200, volume: 0.05, noiseHold: 1 }, { wave: 'sine', freq: 3100, duration: 4, attack: 0.9, release: 0.9, volume: 0.025, vibrato: { rate: 23, depth: 0.08 } }] },
    pitchVariance: 0.06,
  }),
  defineSound({
    id: 'river-flow',
    synth: { wave: 'noise', duration: 3.34, attack: 0.06, sustain: 1, release: 0.06, lowpass: 1100, highpass: 180, volume: 0.2, noiseHold: 2, layers: [{ wave: 'noise', duration: 3.34, attack: 0.06, release: 0.06, highpass: 2600, lowpass: 4500, volume: 0.04 }] },
  }),
  defineSound({
    id: 'terrace-wind',
    synth: { wave: 'noise', duration: 4.86, attack: 0.1, sustain: 1, release: 0.1, lowpass: [500, 900], volume: 0.16, noiseHold: 3, layers: [{ wave: 'sine', freq: 340, freqEnd: 300, duration: 4.86, attack: 1.6, release: 1.6, volume: 0.02, vibrato: { rate: 0.6, depth: 0.5 } }] },
  }),
  // Now and then: birds in the canopy (a rising whistle three times, a
  // warbling trill, a low two-note hoot), frogs in the swamp, and water
  // dripping off the roots in the undercroft, ringing in the stone.
  defineSound({
    id: 'bird-whistle',
    synth: { wave: 'sine', freq: 2100, freqEnd: 3300, duration: 0.16, attack: 0.01, release: 0.1, volume: 0.22, repeat: { count: 3, interval: 0.21, decay: 0.85, pitch: 0.94 }, echo: { time: 0.18, feedback: 0.2, mix: 0.2 } },
    pitchVariance: 0.12,
  }),
  defineSound({
    id: 'bird-trill',
    synth: { wave: 'triangle', freq: 2600, freqEnd: 2200, duration: 0.7, attack: 0.02, release: 0.25, volume: 0.16, vibrato: { rate: 26, depth: 3 }, echo: { time: 0.2, feedback: 0.25, mix: 0.25 } },
    pitchVariance: 0.15,
  }),
  defineSound({
    id: 'bird-hoot',
    synth: { wave: 'sine', freq: 520, freqEnd: 430, duration: 0.32, attack: 0.04, release: 0.2, volume: 0.24, repeat: { count: 2, interval: 0.42, decay: 0.8, pitch: 0.86 }, echo: { time: 0.25, feedback: 0.3, mix: 0.3 } },
    pitchVariance: 0.08,
  }),
  defineSound({
    id: 'frog-croak',
    synth: { wave: 'pulse', freq: 150, freqEnd: 120, duration: 0.13, attack: 0.01, release: 0.08, lowpass: 900, volume: 0.22, duty: 0.2, vibrato: { rate: 45, depth: 4 }, repeat: { count: 3, interval: 0.17, decay: 0.9, pitch: 1.03 } },
    pitchVariance: 0.15,
  }),
  // Wildlife bolting from you (npcs/wildlife.js): a lizard's scuttle through
  // the litter (quick soft pats of noise), and the same under a scurrier's
  // two squeaks.
  defineSound({
    id: 'critter-scuttle',
    synth: { wave: 'noise', duration: 0.03, attack: 0.003, release: 0.025, lowpass: 2600, highpass: 500, volume: 0.16, noiseHold: 2, repeat: { count: 7, interval: 0.04, decay: 0.85, pitch: 1 } },
    pitchVariance: 0.1,
  }),
  defineSound({
    id: 'critter-squeak',
    synth: {
      wave: 'noise', duration: 0.03, attack: 0.003, release: 0.025, lowpass: 2600, highpass: 500, volume: 0.16, noiseHold: 2, repeat: { count: 7, interval: 0.04, decay: 0.85, pitch: 1 },
      layers: [{ wave: 'sine', freq: 3400, freqEnd: 4200, duration: 0.05, attack: 0.004, release: 0.03, volume: 0.1, repeat: { count: 2, interval: 0.08, decay: 0.8, pitch: 1.08 } }],
    },
    pitchVariance: 0.12,
  }),
  // A flock flushed by a shot: a clatter of wings (fast soft thumps of
  // noise) under alarmed shrieks.
  defineSound({
    id: 'birds-flush',
    synth: {
      wave: 'noise', duration: 0.05, attack: 0.005, release: 0.04, lowpass: 1800, volume: 0.32, noiseHold: 2,
      repeat: { count: 18, interval: 0.045, decay: 0.92, pitch: 1 },
      layers: [
        { wave: 'square', freq: 2900, freqEnd: 3600, duration: 0.09, attack: 0.005, release: 0.06, lowpass: 5000, volume: 0.1, duty: 0.3, repeat: { count: 4, interval: 0.13, decay: 0.8, pitch: 0.92 } },
        { wave: 'square', freq: 2300, freqEnd: 3100, duration: 0.07, attack: 0.005, release: 0.05, lowpass: 5000, volume: 0.08, duty: 0.3, delay: 0.2, repeat: { count: 3, interval: 0.16, decay: 0.8, pitch: 1.05 } },
      ],
    },
    pitchVariance: 0.1,
  }),
  defineSound({
    id: 'cave-drip',
    synth: { wave: 'sine', freq: 1500, freqEnd: 700, duration: 0.07, attack: 0.001, release: 0.06, volume: 0.25, echo: { time: 0.16, feedback: 0.45, mix: 0.45 } },
    pitchVariance: 0.25,
  }),
  defineSound({
    id: 'door-open',
    synth: { ...hiss(0.32, 0.55), layers: [{ wave: 'saw', freq: 70, freqEnd: 130, duration: 0.28, attack: 0.01, release: 0.12, lowpass: 700, volume: 0.35, vibrato: { rate: 30, depth: 0.5 } }] },
  }),
  defineSound({
    id: 'door-close',
    synth: { ...hiss(0.28, 0.5), layers: [{ wave: 'saw', freq: 130, freqEnd: 70, duration: 0.26, attack: 0.01, release: 0.08, lowpass: 700, volume: 0.35 }, { ...thump(90, 40, 0.2, 0.8), delay: 0.27 }] },
  }),
  defineSound({
    id: 'lift-start',
    synth: { wave: 'saw', freq: 40, freqEnd: 70, duration: 0.9, attack: 0.08, release: 0.3, lowpass: 500, volume: 0.4, vibrato: { rate: 18, depth: 0.6 }, layers: [{ ...thump(70, 40, 0.15, 0.6) }, { wave: 'noise', duration: 0.9, lowpass: 900, volume: 0.15, release: 0.3 }] },
  }),
  // A turbolift (Mission 4's): a rising electric whine as it goes, a soft
  // chime as it stops (DF's ELEV3 on the site).
  defineSound({
    id: 'turbolift-start',
    synth: { wave: 'saw', freq: 90, freqEnd: 260, duration: 1.1, attack: 0.15, release: 0.4, lowpass: 1400, volume: 0.3, vibrato: { rate: 12, depth: 0.3 }, layers: [{ wave: 'noise', duration: 1.1, attack: 0.2, release: 0.4, lowpass: 1200, volume: 0.1 }] },
  }),
  defineSound({
    id: 'turbolift-stop',
    synth: { wave: 'sine', freq: 660, duration: 0.3, attack: 0.01, release: 0.25, volume: 0.25, layers: [{ ...thump(70, 40, 0.2, 0.5) }] },
  }),
  defineSound({
    id: 'lift-stop',
    synth: { ...thump(80, 35, 0.25, 0.9), layers: [burst(0.08, [1800, 300], 0.45), { ...click(500, 0.4), delay: 0.05 }] },
  }),
  defineSound({ id: 'switch', synth: { ...click(1200, 0.6), layers: [burst(0.04, [4000, 2000], 0.4), { ...click(800, 0.5), delay: 0.09 }] } }),
  defineSound({
    id: 'secret',
    synth: { wave: 'triangle', freq: 523, duration: 0.14, attack: 0.005, release: 0.1, volume: 0.5, repeat: { count: 4, interval: 0.09, pitch: 1.26 }, echo: { time: 0.12, feedback: 0.4, mix: 0.5 } },
  }),
  defineSound({ id: 'oof', synth: oof }),
  // A locked door (or one opened from elsewhere): the same grunt unless overridden.
  defineSound({ id: 'door-locked', synth: oof }),
  defineSound({
    id: 'teleport',
    synth: { wave: 'sine', freq: 200, freqEnd: 1600, duration: 0.7, attack: 0.02, release: 0.3, vibrato: { rate: 18, depth: 2 }, volume: 0.5, layers: [{ wave: 'noise', duration: 0.7, highpass: 3000, volume: 0.2, release: 0.5 }] },
  }),

  // --------------------------------------------------------- items
  defineSound({ id: 'item', synth: blip }),
  // The tracking fob's blink: a short, high pip.
  defineSound({ id: 'fob-beep', synth: { wave: 'square', freq: 1980, freqEnd: 1900, duration: 0.05, attack: 0.002, release: 0.03, volume: 0.25, duty: 0.3 } }),
  defineSound({ id: 'health-pickup', synth: blip }),
  defineSound({ id: 'item-ammo', synth: { ...click(1800, 0.45), layers: [{ ...click(2600, 0.35), delay: 0.05 }, { ...burst(0.05, [6000, 3000], 0.3), delay: 0.02 }] } }),
  defineSound({
    id: 'weapon-pickup',
    synth: { wave: 'saw', freq: 110, duration: 0.45, attack: 0.01, release: 0.3, lowpass: 2500, volume: 0.45, layers: [{ wave: 'saw', freq: 165, duration: 0.45, release: 0.3, lowpass: 2500, volume: 0.4 }, { wave: 'square', freq: 440, duration: 0.07, volume: 0.25, duty: 0.25, repeat: { count: 4, interval: 0.06, pitch: 1.19 }, delay: 0.05 }], ...crunch },
  }),
  defineSound({ id: 'key-pickup', synth: { wave: 'triangle', freq: 1046, duration: 0.3, release: 0.25, volume: 0.45, layers: [{ wave: 'triangle', freq: 1568, duration: 0.35, delay: 0.08, release: 0.3, volume: 0.4 }] } }),
  defineSound({
    id: 'powerup',
    synth: { wave: 'square', duty: 0.25, freq: 392, duration: 0.09, release: 0.06, volume: 0.35, repeat: { count: 6, interval: 0.07, pitch: 1.122 }, echo: { time: 0.1, feedback: 0.45, mix: 0.6 } },
  }),

  // --------------------------------------------------------- player
  defineSound({ id: 'player-pain', synth: groan(240, 130, 0.25, 0.7) }),
  defineSound({ id: 'player-pain-low', synth: groan(200, 110, 0.3, 0.7, { vibrato: { rate: 9, depth: 1.5 } }) }),
  // A soft push off the ground, and the old landing grunt.
  defineSound({ id: 'player-jump', synth: { ...burst(0.12, [1500, 400], 0.3), attack: 0.01, layers: [thump(90, 60, 0.08, 0.25)] }, pitchVariance: 0.06 }),
  defineSound({ id: 'player-land', synth: oof }),
  // Water (a floor texture's `wade` splashes, src/content/explosions.js): a
  // stride sloshing through it, a soft rush with a bubble in it ...
  defineSound({
    id: 'wade-step',
    synth: {
      wave: 'noise', duration: 0.28, attack: 0.03, release: 0.22, lowpass: [1800, 450], volume: 0.32,
      layers: [{ wave: 'sine', freq: 320, freqEnd: 560, duration: 0.07, attack: 0.005, release: 0.05, volume: 0.1 }],
    },
    pitchVariance: 0.15,
  }),
  // ... water pouring off as a body climbs out of it (Dark Forces' SWIM-OUT
  // in the hosted game) ...
  defineSound({
    id: 'wade-out',
    synth: { wave: 'noise', duration: 0.5, attack: 0.04, release: 0.4, lowpass: [2400, 700], volume: 0.28 },
    pitchVariance: 0.1,
  }),
  // ... a shot coming down on it: a sharp plip ...
  defineSound({
    id: 'water-hit',
    synth: { ...burst(0.14, [5000, 1200], 0.3), layers: [{ wave: 'sine', freq: 650, freqEnd: 1200, duration: 0.06, attack: 0.002, release: 0.05, volume: 0.15 }] },
    pitchVariance: 0.12,
  }),
  // ... and something landing in it: a heavy splash (Dark Forces' SPLASH1 in the hosted game).
  defineSound({
    id: 'splash-in',
    synth: { wave: 'noise', duration: 0.7, attack: 0.005, release: 0.6, lowpass: [4000, 500], volume: 0.55, layers: [thump(120, 50, 0.25, 0.35)] },
    pitchVariance: 0.08,
  }),
  defineSound({
    id: 'player-death',
    synth: {
      ...groan(230, 60, 1.1, 0.8),
      // ...and then, finally, a snore.
      layers: [
        { wave: 'noise', duration: 1.1, release: 0.5, lowpass: 700, volume: 0.25 },
        { wave: 'noise', duration: 0.7, delay: 1.3, attack: 0.3, release: 0.3, lowpass: 260, noiseHold: 12, volume: 0.5 },
        { wave: 'noise', duration: 0.7, delay: 2.3, attack: 0.3, release: 0.3, lowpass: 260, noiseHold: 12, volume: 0.45 },
      ],
    },
  }),

  // --------------------------------------------------------- menus / screens
  defineSound({ id: 'menu-open', synth: { wave: 'square', freq: 440, freqEnd: 660, duration: 0.06, volume: 0.3, duty: 0.25 } }),
  defineSound({ id: 'menu-move', synth: { wave: 'square', freq: 600, duration: 0.03, volume: 0.25, duty: 0.25 } }),
  defineSound({ id: 'menu-select', synth: { ...burst(0.12, [6000, 900], 0.6, 2), layers: [thump(180, 70, 0.1, 0.5)], ...crunch } }),
  defineSound({ id: 'menu-back', synth: { wave: 'square', freq: 500, freqEnd: 300, duration: 0.07, volume: 0.3, duty: 0.25 } }),
  defineSound({ id: 'tally', synth: { wave: 'square', freq: 1100, duration: 0.02, volume: 0.25 } }),
  defineSound({ id: 'tally-done', synth: { ...burst(0.25, [5000, 500], 0.8, 2), layers: [thump(110, 45, 0.2, 0.8)], ...crunch } }),
  defineSound({
    id: 'quit',
    synth: { wave: 'saw', freq: 300, duration: 0.32, attack: 0.02, release: 0.1, lowpass: 1200, volume: 0.5, vibrato: { rate: 6, depth: 0.4 }, repeat: { count: 4, interval: 0.36, pitch: 0.94 } },
  }),

  // --------------------------------------------------------- enemies
  // Troopers: a burst of radio static and a clipped two-tone chirp.
  defineSound({
    id: 'trooper-sight',
    synth: { ...burst(0.25, [3500, 1800], 0.35, 3), highpass: 900, layers: [{ wave: 'square', freq: 1250, duration: 0.05, release: 0.03, volume: 0.25, delay: 0.22 }, { wave: 'square', freq: 940, duration: 0.05, release: 0.03, volume: 0.25, delay: 0.29 }] },
  }),
  defineSound({ id: 'trooper-pain', synth: groan(240, 170, 0.22, 0.5, { lowpass: 1400, distortion: 0.5 }), pitchVariance: 0.1 }),
  defineSound({ id: 'trooper-death', synth: groan(260, 90, 0.6, 0.6, { lowpass: 1200, distortion: 0.5 }), pitchVariance: 0.08 }),
  // Jawas: quick, high chattering, and squeaks.
  defineSound({
    id: 'jawa-sight',
    synth: { wave: 'square', duty: 0.4, freq: 820, freqEnd: 1150, duration: 0.06, release: 0.04, lowpass: 3000, volume: 0.3, repeat: { count: 5, interval: 0.075, pitch: 1.12, decay: 0.92 } },
    pitchVariance: 0.12,
  }),
  defineSound({ id: 'jawa-pain', synth: groan(620, 430, 0.14, 0.45, { lowpass: 2600 }), pitchVariance: 0.12 }),
  defineSound({ id: 'jawa-death', synth: groan(700, 220, 0.5, 0.5, { lowpass: 2400, vibrato: { rate: 14, depth: 2 } }), pitchVariance: 0.1 }),
  // Villagers: a short cry when hurt, a longer one when they fall.
  defineSound({ id: 'villager-pain', synth: groan(330, 230, 0.2, 0.5, { lowpass: 1800, distortion: 0.15 }), pitchVariance: 0.15 }),
  defineSound({ id: 'villager-death', synth: groan(360, 120, 0.7, 0.55, { lowpass: 1600, distortion: 0.15 }), pitchVariance: 0.12 }),
  // The probe droid: electronic warbles.
  defineSound({
    id: 'droid-sight',
    synth: { wave: 'square', duty: 0.25, freq: 600, duration: 0.07, release: 0.05, volume: 0.3, repeat: { count: 5, interval: 0.08, pitch: 1.3, decay: 0.9 } },
  }),
  defineSound({ id: 'droid-active', synth: { wave: 'sine', freq: 900, freqEnd: 1400, duration: 0.3, release: 0.1, volume: 0.25, vibrato: { rate: 18, depth: 1.5 } } }),
  // Bossk: low, rasping reptile growls.
  defineSound({ id: 'bossk-sight', synth: groan(110, 70, 0.7, 0.27, { lowpass: 1100, distortion: 0.6, vibrato: { rate: 22, depth: 3 } }), pitchVariance: 0.06 }),
  defineSound({ id: 'bossk-pain', synth: groan(150, 95, 0.3, 0.56, { lowpass: 1300, distortion: 0.6, vibrato: { rate: 26, depth: 3 } }), pitchVariance: 0.1 }),
  defineSound({ id: 'bossk-death', synth: groan(140, 45, 1.1, 0.4, { lowpass: 1000, distortion: 0.6, vibrato: { rate: 18, depth: 4 } }), pitchVariance: 0.06 }),
  // The mouse droid's squeal: a quick rising chatter.
  defineSound({ id: 'mouse-droid-squeal', synth: { wave: 'square', duty: 0.25, freq: 900, freqEnd: 2600, duration: 0.09, release: 0.04, volume: 0.22, repeat: { count: 4, interval: 0.07, decay: 0.9, pitch: 1.12 } }, pitchVariance: 0.08 }),
  // The station (m4): the cell block's alarm, two notes over and over, and
  // the tractor beam winding down.
  // The station's PA: two soft tones before an announcement.
  defineSound({
    id: 'pa-chime',
    synth: { wave: 'sine', freq: 784, duration: 0.35, attack: 0.01, release: 0.3, volume: 0.3, layers: [{ wave: 'sine', freq: 587, duration: 0.5, attack: 0.01, release: 0.45, volume: 0.3, delay: 0.3 }], echo: { time: 0.12, feedback: 0.35, mix: 0.4 } },
  }),
  defineSound({ id: 'alarm-klaxon', synth: { wave: 'square', duty: 0.4, freq: 620, freqEnd: 470, duration: 0.42, attack: 0.01, release: 0.08, lowpass: 2200, volume: 0.3, repeat: { count: 6, interval: 0.5, decay: 0.92 } } }),
  defineSound({
    id: 'beam-down',
    synth: {
      wave: 'saw', freq: 220, freqEnd: 28, duration: 2.4, attack: 0.02, release: 1.2, lowpass: [1800, 200], volume: 0.5, vibrato: { rate: 9, depth: 0.8 },
      layers: [{ wave: 'sine', freq: 110, freqEnd: 30, duration: 2.4, release: 1.4, volume: 0.5 }, { wave: 'noise', duration: 1.6, attack: 0.05, release: 1.4, lowpass: [3000, 300], volume: 0.15 }],
    },
  }),
  defineSound({ id: 'droid-pain', synth: { wave: 'square', duty: 0.3, freq: 1600, freqEnd: 400, duration: 0.15, release: 0.08, volume: 0.3, ...crunch } }),
];
