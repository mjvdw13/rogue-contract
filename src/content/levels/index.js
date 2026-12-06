// Levels and episodes. To add a level: create a file like m3.js, import it
// here and add its id to an episode's `levels` list (or make a new episode).
import { defineEpisode } from '../../engine/defs.js';
import strings from '../strings.js';
import m0 from './m0.js';
import m1 from './m1.js';
import m2 from './m2.js';
import m3 from './m3.js';
import m4 from './m4.js';
import m5 from './m5.js';
import sandbox from './sandbox.js';

// The sandbox is a test map for the height engine (?map=sandbox), outside the
// episode. Mission 0 (Yavin 4) is the prologue, before Mos Eisley.
export const levels = [m0, m1, m2, m3, m4, m5, sandbox];

export const episodes = [
  defineEpisode({
    id: 'e1',
    name: strings.episodeName,
    levels: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'],
    // Where each level is on the intermission picture: the first three on
    // the planet in its bottom right (Tatooine), Yavin 4, the station and
    // Corellia out in space (Yavin's spot has no planet drawn under it yet).
    map: { spots: { m0: [126, 36], m1: [232, 158], m2: [250, 128], m3: [284, 148], m4: [170, 70], m5: [70, 110] } },
    finale: { text: strings.finale, background: 'intermission', endImage: 'title', endText: 'TO BE CONTINUED', music: 'title' },
  }),
];
