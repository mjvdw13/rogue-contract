import { defineNpc } from '../../engine/defs.js';

// Townsfolk: friendly characters who stroll about and say a line when Kyle
// bumps into them or uses them. Shot, they hunch over, then run from him for
// good. The art is cut from Mark's villager sheets by
// assets/custom/villagers/cut.py, at the Dark Forces sprites' pixel size
// (hence the scale), in one frame order: 0-5 walk, 6 stand, 7-8 flinch, 9
// hunch (pain) and 10-13 a fall-back death; then the walk from the other
// views (14-19 front three-quarter, 20-25 side, 26-31 back three-quarter,
// 32-37 back), the stand from them (38-41), the hunch from them (42-45), and
// the stand breathing out from all five (46-50).
const range = (a, n) => Array.from({ length: n }, (_, i) => a + i);

// Mos Eisley's story, a step at a time (the flags its conversations and
// triggers set, levels/m1.js). Each townsperson has a hint for some of the
// steps among four ordinary lines, so about one bump in five points the way.
const BROKER = { unless: 'contract' }; // to the broker in the cantina
const OLD_QUARTER = { if: 'contract', unless: 'loud' }; // through the checkpoint, to Rusk in the derelict bay
const WAY_OUT = { if: 'loud' }; // round the blast doors, through the cantina, to the bay
const hint = (when, line) => ({ ...when, lines: [line] });

function villager({ id, sheet = id, name, glyph, frameWidth, frameHeight, height, lines }) {
  return defineNpc({
    id,
    name,
    glyph,
    sheet: { src: `assets/sprites/npcs/${sheet}.png`, frameWidth, frameHeight },
    scale: 0.85,
    radius: 0.5,
    height,
    wander: 5,
    speed: 2,
    idleTime: [2, 6],
    health: 20,
    fleeSpeed: 6,
    fleeDistance: 20,
    anims: {
      // Breathing, the small ones quicker.
      idle: {
        frames: [6, 46],
        durations: [height * 0.9, height * 0.7],
        loop: true,
        views: { frontSide: [38, 47], side: [39, 48], backSide: [40, 49], back: [41, 50] },
      },
      walk: {
        frames: range(0, 6),
        fps: Math.round(10 / height), // a stride covers about 1.2 times their height, so the feet don't slide
        views: { frontSide: range(14, 6), side: range(20, 6), backSide: range(26, 6), back: range(32, 6) },
      },
      react: { frames: [7, 8, 6], durations: [0.3, 0.7, 0.8] },
      pain: { frames: [9], durations: [0.4], views: { frontSide: [42], side: [43], backSide: [44], back: [45] } },
      // The walk, quicker.
      flee: {
        frames: range(0, 6),
        fps: 13,
        views: { frontSide: range(14, 6), side: range(20, 6), backSide: range(26, 6), back: range(32, 6) },
      },
      death: { frames: range(10, 4), fps: 8 },
    },
    sounds: { pain: 'villager-pain', death: 'villager-death' },
    lines,
  });
}

export default [
  villager({
    id: 'villager-boy',
    name: 'FARM BOY',
    glyph: 'u',
    frameWidth: 54,
    frameHeight: 49,
    height: 1.25,
    lines: [
      'You a bounty hunter? Really?',
      'My uncle says to stay off the streets after dark.',
      "I'm going to the Academy one day. You'll see.",
      "Don't tell anyone you saw me in town.",
      hint(BROKER, "Hunters always go to the cantina first. It's on the market."),
      hint(OLD_QUARTER, "The old quarter's past the checkpoint, at the end of the street."),
      hint(WAY_OUT, 'You can get round the blast doors through the cantina. I do it all the time.'),
    ],
  }),
  villager({
    id: 'villager-woman',
    name: 'TOWNSWOMAN',
    glyph: 'w',
    frameWidth: 54,
    frameHeight: 63,
    height: 1.64,
    lines: [
      'Watch where you walk, hunter.',
      "The water seller's raised his prices again.",
      "Troopers on every corner. It wasn't like this last season.",
      'Keep that blaster holstered around my children.',
      hint(BROKER, "If it's work you want, the Guild's man drinks at the cantina."),
      hint(OLD_QUARTER, 'The checkpoint only lets you through with a pass. Have you got one?'),
      hint(WAY_OUT, "They've sealed the blast doors! Folk are going round through the cantina's back door."),
    ],
  }),
  villager({
    id: 'villager-man',
    name: 'SPACER',
    glyph: 'm',
    frameWidth: 62,
    frameHeight: 69,
    height: 1.76,
    lines: [
      'Looking for passage? Not on my ship.',
      'Customs grounded half the port this week.',
      "I don't know anyone. I didn't see anything.",
      "Buy me a drink and maybe I'll remember.",
      hint(BROKER, 'The Guild keeps a broker in the cantina. Back alcove, west side.'),
      hint(OLD_QUARTER, "Nothing past that gate but squatters, and a dead freighter in the old bay."),
      hint(WAY_OUT, "They've sealed the blast doors. The cantina's back door is the only way round."),
    ],
  }),
  villager({
    id: 'villager-adventurer',
    name: 'DRIFTER',
    glyph: 'e',
    frameWidth: 64,
    frameHeight: 65,
    height: 1.68,
    lines: [
      "Another hunter. The Guild's busy this month.",
      "If you're after someone, I never met them.",
      'I came for a week. That was three years ago.',
      { unless: 'pass', lines: ["The checkpoint's closed. Has been for days."] },
      hint(BROKER, 'Ask at the cantina. Everybody does.'),
    ],
  }),
  villager({
    id: 'villager-wanderer',
    name: 'HERMIT',
    glyph: 'n',
    frameWidth: 62,
    frameHeight: 69,
    height: 1.78,
    lines: [
      'Hot suns today, friend.',
      'Sand gets into everything. Even your thoughts.',
      'Tuskens were out past the Dune Sea last night.',
      "Leave me be. I've walked a long way.",
      hint(OLD_QUARTER, 'Someone has been living in the old freighter, in the dead bay. He does not come out by day.'),
    ],
  }),
  // Corellia's own (Mission 5, the Bottoms): the same sheets, with nothing
  // to say about Mos Eisley.
  villager({
    id: 'corellian-woman',
    sheet: 'villager-woman',
    name: 'RESIDENT',
    glyph: 'ƈ',
    frameWidth: 54,
    frameHeight: 63,
    height: 1.64,
    lines: [
      'They cut ships here. Lately they cut them for the Empire.',
      "Stay off the upper street. The sweep's out.",
      'We want no trouble with the yard.',
    ],
  }),
  villager({
    id: 'corellian-boy',
    sheet: 'villager-boy',
    name: 'BOY',
    glyph: 'ƀ',
    frameWidth: 54,
    frameHeight: 49,
    height: 1.25,
    lines: [
      "Are you a spacer? I'm going to be a spacer.",
      'The big crane never stops now. Not even at night.',
      'I saw your ship come in. The black one.',
    ],
  }),
  villager({
    id: 'corellian-mender',
    sheet: 'villager-man',
    name: 'MENDER',
    glyph: 'ɱ',
    frameWidth: 62,
    frameHeight: 69,
    height: 1.76,
    lines: [
      "Droids, I fix. Blasters, I don't see.",
      'The yard pays in scrip now. Imperial scrip.',
      "That astromech's been in three hulls. Outlived all of them.",
    ],
  }),
  villager({
    id: 'corellian-breaker',
    sheet: 'villager-adventurer',
    name: 'BREAKER',
    glyph: 'ƃ',
    frameWidth: 64,
    frameHeight: 65,
    height: 1.68,
    lines: [
      "Berth Four's off limits. Navy crates, no manifests.",
      'Twenty years cutting hulls. Never saw them take the reactors out whole before.',
      "You didn't hear it from me.",
    ],
  }),
  // Yard hands on the Bottoms' streets, between shifts.
  villager({
    id: 'corellian-hand',
    sheet: 'villager-man',
    name: 'YARD HAND',
    glyph: 'ɗ',
    frameWidth: 62,
    frameHeight: 69,
    height: 1.76,
    lines: [
      'Double shifts since the Navy came. Same pay.',
      "Shift's over. I saw nothing, I'm going home.",
      'They search us at the gate now. Going in and coming out.',
      'Mind the upper street. Troopers are turning out the shacks.',
    ],
  }),
  villager({
    id: 'corellian-cutter',
    sheet: 'villager-adventurer',
    name: 'CUTTER',
    glyph: 'ƙ',
    frameWidth: 64,
    frameHeight: 65,
    height: 1.68,
    lines: [
      'A torch in your hands all day, you stop feeling them.',
      'That hauler on Berth Two came in under guard. Nobody on our crew gets near it.',
      "Smog's bad today. It's bad every day.",
      'You want the yard? Up the street and through the pump house. Not that I told you.',
    ],
  }),
];
