import { defineMonster } from '../../engine/defs.js';

// Greedo, the Rodian bounty hunter: quick on the draw and quick on his feet,
// but no great shot and easily hurt. His art is built from three pose sheets
// by assets/custom/greedo/cut.py, at the Dark Forces sprites' pixel size
// (hence the scale). Only in the sandbox so far.
export default defineMonster({
  id: 'greedo',
  name: 'Greedo',
  glyph: 'g',
  sheet: { src: 'assets/sprites/monsters/greedo.png', frameWidth: 84, frameHeight: 66 },
  scale: 0.85,
  health: 60,
  speed: 4.8,
  radius: 0.5, // like the player: a body fits one tile width, so it can stand on one stair
  height: 1.74,
  painChance: 0.4,
  reactionTime: 0.35,
  cooldown: [0.8, 1.8],
  attack: { kind: 'projectile', projectile: 'trooper-bolt', spread: 0.1, range: 56, sound: 'blaster-enemy' },
  light: { radius: 3.5, light: 80 }, // the muzzle flash, on the attack's fullbright frame
  anims: {
    // The frames, in order: the walk (0-5), aim, fire, pain and death from the
    // front; the walk from the other views (13-36: front three-quarter, side,
    // back three-quarter, back); standing from all five (37-41); then from the
    // other views pain (42-45), aiming (51-54) and firing (55-58), and
    // standing breathed out from all five (46-50).
    idle: { frames: [37, 46], durations: [1.5, 1.1], loop: true, views: { frontSide: [38, 47], side: [39, 48], backSide: [40, 49], back: [41, 50] } },
    walk: { frames: [0, 1, 2, 3, 4, 5], fps: 8, views: { frontSide: [13, 14, 15, 16, 17, 18], side: [19, 20, 21, 22, 23, 24], backSide: [25, 26, 27, 28, 29, 30], back: [31, 32, 33, 34, 35, 36] } },
    attack: { frames: [6, 7, 6], durations: [0.3, 0.12, 0.2], fireAt: 1, fullbright: [1], views: { frontSide: [51, 55, 51], side: [52, 56, 52], backSide: [53, 57, 53], back: [54, 58, 54] } },
    pain: { frames: [8], durations: [0.2], views: { frontSide: [42], side: [43], backSide: [44], back: [45] } },
    death: { frames: [9, 10, 11, 12], fps: 7 },
  },
  sounds: { pain: 'villager-pain', death: 'villager-death' },
  drops: [{ item: 'energy-cell', chance: 1 }],
  // Placed calm: a hunter killing time, in Huttese.
  calm: { lines: ['Oota goota?', "Koona t'chuta, hunter?"], speed: 1.2, stride: 1.4 },
});
