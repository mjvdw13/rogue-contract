// Game-wide settings the engine reads from content.
export default {
  /** Font ids used by the engine for each role. */
  fonts: { small: 'small', big: 'big', hud: 'hud', tiny: 'tiny', gold: 'gold' },
  /** Keys (keycards). `icon` is the frame in assets/ui/hud-icons.png; `ramp` colours the automap. */
  keys: [
    { id: 'blue', name: 'BLUE KEYCARD', icon: 0, ramp: 'steel' },
    { id: 'yellow', name: 'YELLOW KEYCARD', icon: 1, ramp: 'yellow' },
    { id: 'red', name: 'RED KEYCARD', icon: 2, ramp: 'blood' },
  ],
  colors: { message: 'beige' },
  /** Pixels every first-person weapon sits below its own offset, so it hides less of the view. */
  weaponDrop: 24,
  titleMusic: 'title',
  /**
   * Behind the title's logo: Mos Eisley's main street in its calm half,
   * flown down slowly from the west end towards the blast doors, then round
   * again. `path` is keyframes [x, y, z, angle, pitch]: z is the eye's
   * height (the street's floor is 0), pitch in pixels up.
   */
  titleScene: {
    level: 'm1',
    speed: 1.4,
    fade: 1.5,
    path: [
      [4, 69, 2.6, 0, -8],
      [24, 68, 2.2, 8, -4],
      [46, 70, 1.9, -6, 0],
      [68, 69, 2.3, 5, -4],
      [96, 68, 3, 0, -10],
    ],
  },
  intermissionMusic: 'intermission',
};
