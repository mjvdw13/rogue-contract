import { prisoner } from './prisoners.js';

// The Rebel patrol at the shrine on Yavin 4 (m0): pinned in its door,
// they hold it and talk. Stand-ins until there's a Rebel trooper sheet
// (PLAN.md item 15): the adventurer's, the spacer's and the drifter's.
// They can't be hurt and they stay where they're placed.
export default [
  prisoner({ id: 'rebel-sergeant', name: 'SERGEANT', glyph: 'Ɓ', sheet: 'villager-adventurer', frameWidth: 56, frameHeight: 65, lines: ['We hold the door.'] }),
  prisoner({ id: 'rebel-trooper', name: 'REBEL', glyph: 'Ƈ', sheet: 'villager-man', frameWidth: 58, frameHeight: 69, lines: ['Go. We hold the door.'] }),
];
