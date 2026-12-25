# Modding Rogue Contract

Everything that makes this game *Rogue Contract* lives in `src/content/` as
plain data. The engine in `src/engine/` never mentions Star Wars. It only
reads that content pack. Each new monster, weapon, item, level, sound or song
is a small definition in a file, plus one line in an index.

This guide covers each kind of content in turn: monsters, friendly characters, weapons,
items, scenery, levels, textures, sounds, music, cheats and custom behaviour.
All paths are relative to the repository root.

## The workflow

1. Add or change a definition in `src/content/`.
2. Run `npm run validate`. It checks every reference (sprites, sounds,
   projectiles, glyphs, textures), that every file exists, and that each level's
   exit, keys and secrets can be reached from the start. It also prints an
   ammo budget for each level.
3. Reload the game. Jump straight to a level with
   `index.html?map=m3&skill=3`, and add `&god` or `&nomonsters` while
   testing.
4. Run `npm test` before you push.

The game also validates the content when it boots, and prints any problem in
the browser console.

Every `define*()` helper used below lives in `src/engine/defs.js`, together
with JSDoc types, so editors like VS Code autocomplete the fields.

## Art

- **Format:** PNG. Transparency comes from the alpha channel, or use magenta
  `#FF00FF`.
- **Palette:** when a PNG loads, each pixel is snapped to the nearest colour of
  the 256-colour palette in `src/content/palette.js`. Art from any source ends
  up with the same gritty look. The 31 glow colours at the end of the palette
  are *fullbright*: they ignore lighting, so use them for eyes, flames, screens
  and LEDs. A texture defined with `fullbright: false` (rock, sand) only
  snaps to the lit colours, so no stray pixel of it glows.
- **Sprite sheets:** frames of equal size, left to right and wrapping onto new
  rows. Frame 0 is the top-left frame. A thing shows its front from every
  side unless its animations list `views` (below), and the bottom of the
  frame stands on the floor.
  32 pixels is one tile, so a person about 56 pixels tall stands about 1.75
  tiles high, and fills a 64×64 frame.
- **Glints and glows:** a sheet can list exact colours (`[r, g, b]`) that
  behave differently from the rest of its art. `glint` colours are
  highlights that catch the light, like the shine on a stormtrooper's
  armour: they're lit like the rest of the sprite, but brighten toward
  fullbright when a light source can see the thing, even if it stands in
  shadow, and flash with muzzle flashes and passing bolts. With no source
  about (a canyon at night) they're plain lit white. `glow` colours always
  shine, as if they were fullbright (sparks in an explosion):
  `sheet: { src: '...', frameWidth: 64, frameHeight: 64, glint: [[255, 255, 255]] }`.
  An art override (`assets/custom/overrides.json`) can set its own `glint`
  and `glow` for its art.
- **Textures:** walls and flats are usually 64×64, and span two tiles (32
  texels per tile), about the height of a person. Any power-of-two size from
  16 to 256 works (a door's art is one whole door). Textures are laid out by
  world position, so they run on across tiles; a rising door's art is laid
  out on the door instead. An animated texture is a horizontal strip of
  frames.
- **The built-in art** comes from code in `tools/art/`. Run `npm run art`, or
  `node tools/art/generate.mjs --only stormtrooper --preview`. It uses a small
  software "clay" renderer (`tools/art/lib/model.js`), and a rig for
  humanoids (`lib/rig.js`). You can also just draw PNGs by hand. If you
  hand-edit a generated PNG, don't regenerate that asset afterwards, or your
  edits will be overwritten.

## Monsters

Make a file in `src/content/monsters/`, import it in
`src/content/monsters/index.js`, and draw the sheet.

```js
import { defineMonster } from '../../engine/defs.js';

export default defineMonster({
  id: 'scout-trooper',        // unique id
  name: 'Scout Trooper',
  glyph: 'q',                 // its letter in level maps (must be unused)
  sheet: { src: 'assets/sprites/monsters/scout-trooper.png', frameWidth: 64, frameHeight: 64 },
  health: 40,
  speed: 2.6,                 // tiles per second
  radius: 0.3,                // collision radius in tiles
  painChance: 0.6,            // chance to flinch when hit
  reactionTime: 0.4,          // seconds before reacting after being woken
  cooldown: [1, 2.2],         // seconds between attacks (random in range)
  aggression: 0.65,           // how eagerly it attacks when it could
  attack: { kind: 'projectile', projectile: 'trooper-bolt', spread: 0.07, range: 60, sound: 'blaster-enemy' },
  melee: { kind: 'melee', damage: [6, 18], range: 1.1, hitSound: 'punch-hit' },
  anims: {
    idle: { frames: [0, 1], fps: 2, loop: true },
    walk: { frames: [0, 1, 2, 3], fps: 6 },
    attack: { frames: [4, 5, 4], durations: [0.3, 0.15, 0.2], fireAt: 1, fullbright: [1] },
    melee: { frames: [4, 5], fps: 8, fireAt: 1 },
    pain: [6],
    death: { frames: [7, 8, 9, 10], fps: 8 },
  },
  sounds: { sight: 'trooper-sight', pain: 'trooper-pain', death: 'trooper-death' },
  drops: ['energy-cell', { item: 'med-kit', chance: 0.25 }],
});
```

**Animations.** Each one is either a list of frame numbers or
`{ frames, fps | durations, loop, fireAt, fullbright, events }`. `fireAt` is
the position (within `frames`) at which the attack happens. `fullbright` lists
the positions that ignore lighting (muzzle flashes). `events` maps a position
to a string such as `'sound:droid-active'`, or to anything a hook wants.
A monster needs `walk` (or `idle`) and `death`. The last death frame stays on
the floor as the corpse.

**Views.** `frames` is the animation seen from the front. Add `views` to show
it from the other sides, as Dark Forces did:

```js
walk: {
  frames: [0, 1, 2, 3], fps: 6,
  views: { frontSide: [12, 13, 14, 15], side: [16, 17, 18, 19], backSide: [20, 21, 22, 23], back: [24, 25, 26, 27] },
},
```

Each view is as long as `frames`, drawn with the figure facing the
viewer's left (so it shows its left side): `frontSide` is the front
three-quarter view, `side` the profile, `backSide` the back three-quarter.
Seen from its right, the art is mirrored, so five views cover eight
directions. A view left out uses the nearest one given. Which one shows
depends on where the thing faces (its placed `angle`; monsters turn to
where they walk and to whom they shoot, NPCs to where they stroll and to
whoever bumps them). Attacks and pain usually face the player, and deaths
can look the same from every side, so `walk` and `idle` are the ones that
need views. A view frame past the end of the sheet draws the front frame,
so an art override can add views the committed sheet lacks.

**Attacks.** An attack is one of:

- `{ kind: 'hitscan', damage: [3, 12], spread: 0.1, range: 24, pellets: 1, sound }`
- `{ kind: 'projectile', projectile: 'trooper-bolt', count: 1, spread: 0 }`
- `{ kind: 'melee', damage: [10, 30], range: 1.1, hitSound }`
- a custom kind (see *Custom behaviour*)

Damage is either a `[min, max]` range or a number.

Attacks are 3D. Monsters aim at the middle of their target's body, and shots
start most of the way up the monster (the player fires from the eye, along
the view's pitch, with a gentle vertical auto-aim that can be switched off in
Options). Bullets and projectiles stop at floors, ceilings and the faces of
steps and ledges, and shots into the sky simply vanish. Explosions measure
3D distance, so a blast on the floor below a ledge doesn't reach over it.

**Other fields:** `scale` (sprite size), `height`, `mass` (knockback, and how
quickly a calm one gives way to a push: see *Friendly characters*),
`sightRange`, `splashImmune`, `bleeds: false` (a puff instead of `blood` when hit: droids), `infighting: false`, `boss: true`,
`renderStyle: 'fuzz'` (shimmering, partly invisible), `countKill: false`,
`stepHeight`, `dropHeight`, `flying: true` with `z` and `flySpeed` (see
*Heights* under Levels).

**Calm.** A level can place a monster calm (see *Things* under Levels): a
trooper on patrol or a Jawa about town, before the shooting starts. A calm
monster never looks for the player, hears no gunfire and never attacks. It
stands its post, strolls round its spot as friendly characters do (out of
doorways and one-tile passages), or walks a patrol. Bumped or used, it
turns to the player and says one of its `lines` (shown as `NAME: line`;
story groups among them as for friendlies, see *Story lines*). Hurt, it turns normal and fights back, and so does the rest of the town:
every calm monster on the level turns at once (the town's switch). The
player firing a weapon with `noise` (not fists) or hurting anyone while
some are calm throws it too, and so does the `hostile` action; the
level's `on: 'hostile'` triggers then run (close the blast doors, spawn
reinforcements, change the music). Those that hear it come for the
player; the rest look out for them from then on. Its type's `calm` sets
how it behaves; a placement can override any of it:

```js
calm: {
  lines: ['Move along.', 'Keep your hands where I can see them.'],
  speed: 2,          // tiles per second while calm (default 2)
  stride: 1.4,       // tiles one walk cycle covers, so the feet keep pace (unset: the walk
                     // plays at speed over the chase speed, the chase's stride)
  wander: 4,         // tiles it may stroll from its spot (default 4; 0 stands its post)
  idleTime: [2, 5],  // seconds standing between walks, and at each patrol point
},
```

A level with `holster: true` keeps the player's weapons that attack down
(out of sight, unable to fire) until the town turns, so the player can't
turn it early: only the `hostile` action does (the validator wants one).
Number keys still switch weapons, and one with no attack (a tracker)
comes up as usual. When the town turns, a player holding one with no
attack draws their best weapon.

**Hooks** run your own code: `onSpawn(world, self)`, `onSight(world, self)`,
`onThink(world, self, dt)` (return `true` to skip the normal AI that tick),
`onAttack(world, self, attack)`, `onPain(world, self, source, amount)`,
`onDeath(world, self, source)` and `onEvent(world, self, eventName)`.

## Friendly characters

`src/content/npcs/villagers.js` defines the townsfolk with `defineNpc()`.
Friendlies are solid, so you bump into them, and monsters never target
them. Without `health` they can't be hurt: bullets, projectiles and
explosions pass through them (a `splash.erupt` blast still goes up under
them, harmlessly). Each one idles and wanders up to `wander` tiles from where it was
placed (or its placement's own `wander`: see Things). It stays out of doorways, hazards and one-tile passages, so it never
blocks the way. When the player bumps into one or presses use on it, it turns to
them, plays `react`, says one of its `lines` (shown as `NAME: line`), plays
`sounds.react` and pops up a `bubble` effect.

With `health` (the villagers have 20), a friendly can be shot, and your aim
locks on to it as it does to a monster. The first hit plays its `pain`
animation; then it runs from you for good, at `fleeSpeed` (tiles a second,
default 6) along the way monsters find to you, but uphill (through doors,
round walls, up steps), until it's `fleeDistance` tiles away (default 20)
or cornered, where it cowers on its `idle` frame until you come near
again. A frightened friendly says nothing when bumped or used. `flee` is its
running animation (else `walk`), `death` its fall (it lies there; without
one it vanishes), and `sounds.pain` and `sounds.death` its cries. Killing
one doesn't count as a kill. Knockback uses `mass` as for monsters.

**Wildlife.** A friendly with `shy` (tiles, default 0: never) bolts when
you come within that distance: it plays `sounds.startle` and runs as a
frightened one does, until `fleeDistance` away or cornered. Then it settles
where it stopped and strolls round there; it won't bolt again for 1.5 s.
`shy` must be less than `fleeDistance`. Small critters are best `solid:
false` with no `health`, so you walk over them and your aim ignores them.

**Pushing.** Walk into a friendly or a calm monster and keep walking, and
after `pushDelay` seconds (0.3) they give way: they turn to face you and
step back on their `walk`, slowed to the pace, at `pushSpeed` (1.2 tiles a
second) times 100 / their `mass` (default 100, so a 40 Jawa goes 3 and
Bossk at 150 goes 0.8), while you follow at their pace. They go along the
line between you, so a push off-centre moves them aside and lets you by.
Walls, ledges they wouldn't walk off and other bodies stop them, and then
you slide round them. Let go, and they stand where they were pushed; one
that strolls walks back into its area. The two speeds are the hero's
(`body` in `hero.js`). Monsters fighting can't be pushed.

```js
defineNpc({
  id: 'moisture-farmer',
  name: 'FARMER',
  glyph: 'z',
  sheet: { src: 'assets/sprites/npcs/moisture-farmer.png', frameWidth: 64, frameHeight: 64 },
  wander: 3,                // tiles from the spot; 0 = stays put
  speed: 0.8,
  idleTime: [3, 6],         // seconds between strolls
  anims: { idle: { frames: [0, 1], durations: [2.8, 1.6], loop: true }, walk: [2, 3, 4, 5], react: [6],
           pain: [7], death: { frames: [8, 9, 10], fps: 8 } },
  lines: ['Vaporators don't fix themselves.', 'Storm's coming in off the Dune Sea.'],
  bubble: 'bubble-dots',    // optional: an effect (defineEffect) that pops up over them
  sounds: { react: 'npc-hmph', pain: 'villager-pain', death: 'villager-death' }, // optional: any sound ids
  health: 20,               // optional: can be shot, and flees once hurt
  fleeSpeed: 6,
  fleeDistance: 20,
});
```

**Story lines.** An entry in `lines` (a friendly's, or a calm monster's)
can be a group, `{ if?, unless?, lines }`, whose lines join the others only
while the story flags allow (`if` and `unless`, as on triggers). It's still
one line at random, so one group line among five comes up about one bump in
five: a townsperson now and then points the way to the story's next step,
among ordinary talk.

```js
lines: [
  'Hot suns today.',
  "The water seller's raised his prices again.",
  { unless: 'contract', lines: ["If it's work you want, the Guild's man drinks at the cantina."] },
  { if: 'contract', unless: 'signal', lines: ['The Jawas tag everything they sell.'] },
],
```

The validator wants each flag set somewhere: by the level, for a
placement's `calm.lines`; by some level, for a type's `lines`.

Animation frame events like `events: { 2: 'sound:npc-sigh' }` play a sound.
`hooks.onReact(world, self)`, `hooks.onThink(world, self, dt)`,
`hooks.onPain(world, self, source, amount)` and
`hooks.onDeath(world, self, source)` add custom behaviour.

The villagers' sheets are cut from character sheets by
`assets/custom/villagers/cut.py` (Python, Pillow), like the sandtroopers and
the Jawa; see `assets/custom/README.md`.

## Weapons

Make a file in `src/content/weapons/`, add it to `weapons/index.js`, and make a
pickup item for it (see *Items*).

```js
import { defineWeapon } from '../../engine/defs.js';

export default defineWeapon({
  id: 'repeater',
  name: 'REPEATER',
  slot: 3,                        // number key (slot 10 is key 0); several weapons can share a slot
  ammo: 'energy',                 // or null for melee
  ammoPerShot: 1,
  priority: 3,                    // auto-switch preference when picking up ammo
  light: { radius: 5, light: 96 }, // the muzzle flash lights the room round you
  sheet: { src: 'assets/sprites/weapons/repeater.png', frameWidth: 128, frameHeight: 96 },
  anims: {
    idle: [0],
    fire: { frames: [1, 2, 0], durations: [0.08, 0.15, 0.2], fireAt: 0, fullbright: [0] },
  },
  fire: { kind: 'hitscan', damage: [5, 15], pellets: 3, spread: 0.06, range: 40 },
  sounds: { fire: 'blaster-fire' },
});
```

View sprites are drawn at the bottom centre of the screen, which is 320×200
pixels at 4:3 (wider on widescreen; the centre stays put). Use `offset: [x, y]`
to nudge yours. `weaponDrop` in `src/content/config.js` lowers every weapon by
the same number of pixels. The HUD panels in the bottom corners draw over the
weapon. The fire animation's length sets the rate of fire. `accurateFirstShot: true` makes a single shot perfectly
accurate when you aren't holding the trigger. New ammo types go in
`src/content/ammo.js` as `defineAmmo({ id, name, short, max, clip })`.
The game has Dark Forces' own: `energy` (pistol, rifle), `power` (repeater,
fusion cutter, concussion rifle), `plasma` (assault cannon), `shell`,
`mine` and `detonator`.
`lockOn: 5` in `fire` aims it Dark Forces' way: of the monsters (and
friendlies that can be hurt) you can see, the nearest one within 5° either side of the crosshair (or under it, so
one close up is hard to miss) gets the shot, turned and tilted onto it
however high or low it stands (see `concussion-rifle.js`). Without it,
shots only get Doom's small nudge up or down onto a body already under the
crosshair. Turning auto-aim off in the options turns both off.
`light` is the muzzle flash: on the fire animation's `fullbright` frames it
lights the room round you (see *Glowing things* below). `flashLight: 1`
(0-2) instead brightens the whole view, Doom's way.
`reraise: true` drops the hand out of view after each shot and brings the
next one up (a thrown weapon: see `thermal-detonator.js`); with none left,
it switches to your best weapon with ammo.
A weapon with no `fire` has no attack: pressing fire does nothing, and it's
never switched to when another weapon runs dry. `track` makes such a
weapon a tracker of the level's signal (the `setSignal` action), like the
tracking fob (`fob.js`):

```js
anims: {
  idle: [0],                                                    // dark
  lit: { frames: [1, 0], durations: [0.09, 0.01], fullbright: [0] },       // a blink: turned away
  litWarm: { frames: [2, 0], durations: [0.09, 0.01], fullbright: [0] },   // roughly toward it
  litFacing: { frames: [3, 0], durations: [0.09, 0.01], fullbright: [0] }, // facing it
},
track: { near: 4, far: 80, blink: [0.15, 1.4], facing: [45, 25], warm: [100, 70], route: true },
sounds: { beep: 'fob-beep' },
```

Held, it blinks and plays its `beep` sound every `blink[0]` seconds at
`near` tiles from the signal or closer, every `blink[1]` at `far` or
further, and in proportion between (in a straight line, through walls,
unless it follows the `route`). Each blink shows how near the player
faces the signal: `litFacing` within `facing` degrees, `litWarm` within
`warm` degrees, else `lit`. Leave out
`litFacing` or `warm` (and `litWarm`) for fewer bands. `facing` and `warm`
are degrees, or `[at near, at far]` in proportion as `blink` is, so the
bands can widen as the player closes in. Turning into another band blinks
at once (but no sooner than `blink[0]` after the last), so far off the
light answers a turn without waiting out a long blink. With no signal it
stays on `idle`. Give it with the `giveWeapon` action and take it back
with `takeWeapon`.

`route: true` (default false) points it along the way a walker would go
instead of straight at the signal: at the furthest point of the route the
player could walk to in a straight line (so round the next corner, it
points at the corner), and `near` and `far` count along the route too. The
route goes through open and unlocked doors, keyed doors, and doors locked
for triggers only (`lock: 'remote'`) when a trigger or a switch opens or
unlocks them by their tag, shut or not: so it leads to a gate the story
will open, and never round by one that stays shut. Never through a secret
door. With no route at all, it points straight at the signal.

`cycle: ['fire', 'fire2', 'fire3', 'fire4', 'fire3', 'fire2']` plays those
fire animations in turn, one a shot, round and round (each needs its
`fireAt`), starting again from the first when the weapon comes back up:
barrels that fire one after another, each lit after its shot, like the
fusion cutter's (`fusion-cutter.js`).

`barrels: { fire: -0.5, fire2: -0.2, fire3: 0, fire4: 0.3 }` (projectile
weapons) starts each shot from the barrel its fire animation lights: that
many tiles right of centre (left if negative, -1 to 1), flying straight
ahead. A fire animation it doesn't name shoots from the centre.

`charge: { time: 1, min: 0.2, sink: 36, pull: 0.18 }` throws when fire is
let go instead of when it's pressed. Pressing fire pulls the hand back,
down `sink` pixels over `pull` seconds, and it stays there while fire is
held. The throw's power runs from `min` for a tap to
1 for a hold of `time` seconds or more, and it scales the projectile's
`speed` (and a bouncer's `loft`), so a tap is a short, low toss. Changing
weapon while winding up drops the throw.

## Items

Items live in `src/content/items/` (health, armor, ammo, weapons, keys and
powerups).

```js
defineItem({
  id: 'energy-drink',
  name: 'Energy Drink',
  glyph: 'v',
  sheet: { src: 'assets/sprites/items/energy-drink.png', frameWidth: 16, frameHeight: 24 },
  pickup: { health: 15, maxHealth: 150 },
  message: 'Chugged an energy drink. Your eye twitches.',
  sound: 'item-slurp',
  countItem: true,             // counts toward ITEMS on the tally screen
});
```

Built-in `pickup` effects (combine as many as you like):

| Effect | Meaning |
|---|---|
| `health: n` | Heal `n`, up to `maxHealth` (default 100) |
| `armor: n` | Add shields (armor), up to `maxArmor` (default 200). With `armorClass: 1` or `2`, set it to `n` with that absorption (⅓ or ½) |
| `ammo: { energy: 15 }` | Give ammo (doubled on the easiest and hardest skills) |
| `weapon: 'id'` | Give a weapon and switch to it |
| `key: 'blue'` | Give a key (the ids are listed in `config.keys`) |
| `powerup: 'invulnerable' \| 'nightvision' \| 'hazard' \| 'berserk'` | Timed powerup (`duration` in seconds, default 30). Berserk lasts the whole level |
| `backpack: true` | Double ammo capacity and give a clip of each ammo type |
| `map: true` | Reveal the automap |

Add `always: true` to pick an item up even when it gives nothing.
`hooks: { onPickup(world, player, item) }` runs extra code. New effect kinds can
be added with `definePickup` (see *Custom behaviour*).

## Scenery, projectiles and effects

- **Decorations** are defined in `src/content/decor.js` with
  `defineDecoration({ id, glyph, sheet, solid, radius, hanging, fixed, anims })`. Give
  one `health` and `explode: { radius, damage, sound, effect }` to make a
  barrel that explodes (see `toxic-drum`). A decoration settles on the
  highest floor its `radius` reaches, so one standing against a raised
  floor climbs onto it; `fixed: true` keeps it at the height it's placed
  at (the floor under its middle, or the level thing's `z`): props against
  a wall, fixtures on one, things stacked on others. `spin` turns one
  (radians a second), and `bob: { height, period }` floats one up and down
  by `height` either way over `period` seconds, like the hovering
  `landspeeder`; add `roll` (degrees) to sway a model side to side as it
  floats, like the `moldy-crow`. Bobbing is drawn only: the thing collides and stops shots
  where it stands, each bobs at its own point in the swing, and a model's
  grime faces (its shadow) stay on the ground.
  `sway: { amount, period }` bends a model in the wind, as the jungle's
  ferns, bushes, crowns and canopy do (Mission 0): its top swings `amount`
  units either way over `period` seconds along the level's wind (its
  `weather.wind`; east with none), less further down by the square of
  the height, so its foot stays put. Neighbours swing a little apart (a
  wave along the wind, a dozen tiles long), and in a full gust it swings
  half as far again and leans downwind, never back past upright. Drawn
  only, like `bob`.
- **Projectiles** are defined in `src/content/effects.js` with
  `defineProjectile({ id, sheet, anims: { fly, explode }, speed, damage, splash: { radius, damage }, gravity, sounds })`.
  Give one `bounce` to make it bounce instead of bursting on what it hits
  (a thrown detonator, `detonator-thrown`):

  ```js
  gravity: 28,
  bounce: {
    toss: 4.25,         // thrown along your aim, plus this much upward speed
    loft: 8.75,         // and this much more times the throw's power (a weapon's `charge`)
    restitution: 0.55,  // share of its speed into a wall or floor it keeps (0-1)
    friction: 0.75,     // share of the rest it keeps at each bounce (0-1)
    minSpeed: 1.5,      // slower than this into the floor, it stops bouncing and rolls
    roll: 3,            // rolling, it loses this much of its speed a second
    fuse: 2.5,          // seconds until it goes off (at once on a body)
  },
  sounds: { bounce: 'detonator-bounce', explode: 'detonator-explode' },
  ```

  It bounces off walls, floors, ceilings, doors and solid scenery, and a
  lift rising under it carries it up. Its `bounce` sound plays on each
  knock harder than `minSpeed`. It goes off where it lies (its `explosion`
  facing up off the floor), with its `splash`, which can hurt its thrower.

  A `splash` hurts every body within `radius` of the burst (walls and
  floors shelter them), `damage` falling off with distance. Dark Forces'
  concussion rifle (`concussion-shot`) works another way:

  ```js
  damage: 0,          // no damage itself; the splash does it all
  splash: {
    radius: 3.3,
    damage: 60,
    falloff: false,   // every body caught takes the full damage
    erupt: 'concussion', // an explosion going up from the floor under each one
  },
  ```

  With `erupt`, one more goes up from the floor where it struck a wall or
  floor, but none where it hit a body (that body erupts already). A
  projectile with no `sheet` flies unseen. Villagers in the splash are
  hurt and erupt as monsters do; friendlies that can't be hurt, and
  scenery (except hanging scenery), erupt as well, unharmed.

  `proximity: 2` bursts a projectile that passes within 2 tiles of an
  enemy's body (monsters and villagers for your shots, you for theirs) where it passes
  nearest, if it can see them, so a near miss in the open still lands its
  splash on them. The concussion
  shot has it; without it, a shot just wide of a trooper in the open flies
  on to the far wall.
- **Effects** such as puffs, blood and sprite explosions use
  `defineEffect({ id, sheet, anims: { idle } })`. An effect disappears when its
  animation ends.

**Glowing things.** Any thing can have `light: { radius, light }`: while it
shows a fullbright frame (all the time, if the whole thing is `fullbright`,
like a bolt or an explosion) it lights the tiles round it, adding up to
`light` at its centre and fading out at `radius` tiles. The light spreads
through open tiles, never through walls or shut doors, and is worked out
every frame, so a bolt lights the walls it flies past. Effects and bursting
projectiles fade as their animation plays. On a monster it's the muzzle
flash, on its attack's `fullbright` frames:

```js
light: { radius: 3.5, light: 80 }, // a stormtrooper's muzzle flash
```

### 3D models

Low-poly models are drawn in true 3D, like Dark Forces' 3DO objects:
clipped by walls and ledges, and hiding sprites behind them. A model is
defined with `defineModel` (see `src/engine/defs.js`) and listed in
`src/content/models/index.js`; a decoration places it:

```js
defineDecoration({ id: 'terminal', model: 'terminal', solid: true, radius: 0.55, height: 1.1 })
defineDecoration({ id: 'reactor-ring', model: 'reactor-ring', spin: 0.5 }) // radians per second
```

- **Units and axes:** world units (a tile is 1, the player 1.76 tall), the
  origin on the floor under the thing; at angle 0 the model faces east (+x),
  y is south, z up. The level's `angle` turns it, `scale` sizes it, and a
  thing's `z` places it at a height instead of on the floor.
- **Faces** are convex polygons wound so the right-hand normal points out.
  Each has a `color` (`[ramp, 0..1]` or `[r, g, b]`) or a `tex` with `uv`
  (texture repeats) or `uvw` (world units, at the walls' scale). `glow`
  makes a face fullbright (animated textures keep animating), and `twoSided`
  draws it from behind too. Faces are shaded by a fixed light from above,
  north-west, unless `flat`: then they're lit as a wall in their place
  would be (for a face flush with a wall, or meant to read as part of one,
  such as a rounded arch): by the light map at each corner, a hair in
  front of the face and in its storey, blended across it, with the walls'
  contrast by the way it faces, their dithering and their haze. So a flat
  face meets the wall beside it at the same light, sun, shadow and lamps
  included. Other faces take one light for the whole model.
  `smooth` faces are shaded by the way the surface faces at each corner (the
  mean of the smooth faces that share it), blended across, so a rounded
  body's edges don't show (the `dewback-sculpted`); not with `flat`, `glow`
  or `mirror`.
  A `mirror` face is a puddle: it must lie level, facing up, and its
  `tex` is only its shape. Where the texture has a texel the face shows
  what's drawn over it upside down (the sky, the skyline, the wall behind
  it, the models drawn before it; not sprites or particles), 2 colormap
  levels darker along it and up to 12 looking steeply down. The picture
  is turned over about the row where the column's far wall would meet the
  puddle's level, so a wall standing on that level is right and the sky
  nearly so. Like grime it hides nothing.
  A face in a grime texture (`grime: true`, see Decals) darkens what's
  behind it instead of covering it and hides nothing: a soft shadow on the
  ground (`speeder-shadow`, a grey oval).
- **Building in code:** `ModelBuilder` in `src/content/models/lib/build.js`
  makes boxes, prisms, lofts (tapered prisms) and cylinders along any axis,
  winds their faces, and projects textures upright at the walls' scale.
- **Idle:** `idle` on a model gives it a little life, drawn only (it
  collides as built). Each motion is a slow sine over `period` seconds
  (from `phase`, 0 to 1): it turns the model's vertices `degrees` either
  way about `axis` ([x, y, z], default up) through `pivot`, and swells them
  by `swell` ([x, y, z] fractions) from the pivot, each vertex by its
  weight (0 still, 1 the whole motion). A ramp of weights bends a part (a
  tail swishing), 1 across a part and 0 elsewhere turns it whole (a head),
  a swell breathes. Up to 8 motions, which add up; keep them small (45
  degrees at most). Each thing runs at its own point in them. In code,
  `m.idle({ pivot, axis, degrees, swell, period, phase }, (p) => weight)`
  on the `ModelBuilder` works out the weights from each vertex's place
  when the model's built (the `dewback`: breath, head and tail).
- **From Blender:** export OBJ (Y up, -Z forward) with materials, then
  `node tools/import-model.mjs ship.obj --glow Lights`. A material whose
  texture file is named after a game texture uses it; others use their
  colour. Keep models to a few hundred triangles (the validator warns over
  400, or over the model's own `budget`, 1000 at most: for one seen up
  close, a few to a level).
- **Collision:** a solid model collides as its cylinder (`radius`,
  `height`), or as its `lines` (wall segments in model space) when it has
  them, for long shapes like a ship. A solid thing whose cylinder starts
  in a wall is nudged clear of it, but one with `lines` stays where it is
  put (back to a wall, say). Solid models stop shots and projectiles.
  The level checker treats the tiles under the lines as
  blocked, and the map viewer draws them in pink.

### Particles

Sparks, embers, shrapnel, smoke, steam and dust are **particles**: points
and small discs drawn straight into the frame, far cheaper than sprites, so
a scene can have hundreds. They're defined in `src/content/particles.js`:

```js
defineParticle({
  id: 'spark',
  colors: [{ ramp: 'glow-yellow', from: 6, to: 0 }], // white-hot to red over its life
  life: [0.4, 1],     // seconds, picked at random between the two
  size: 0.02,         // world units; drawn 1 to maxPx pixels across
  streak: 0.04,       // draw a streak back along its velocity, this many seconds long
  fullbright: true,   // glows (otherwise it's lit by the light where it is)
  blend: 'add',
  gravity: 6,         // units per second per second (negative rises)
  bounce: 0.5,
  onFloor: 'bounce',
  walls: 'bounce',
  cap: 400,
})
```

- `colors`: the colour over the particle's life, first to last. Each entry
  is a palette ramp and a step counted from its dark end (`['gray', 9]`),
  or `{ ramp, from, to }` for every step between two (either way round).
- `shape`: `'square'` (the default; dots and small squares, `maxPx`
  default 3) or `'disc'` (round puffs for smoke and steam). `maxPx` is at
  most 64: a big disc right in front of you still stops at 64 pixels.
- `blend`: `'solid'`, `'add'` (glows: sparks, fire), `'half'` (see-through:
  smoke) or `'dither'` (a screen-door pattern that thins out as the particle
  ages; `alpha` sets how solid it is at its most, and `fadeIn`, the share
  of its life it takes to fade in, so mist doesn't pop up). `fade: true`
  makes an `add` or `half` type thin out the same way: soft while it's
  strong, and still fading in and out. `fadeOut` is the share of its life
  it spends fading out, at the end (1, the default: its whole life), so a
  fireball can stay solid and then go.
- `grow`: a disc or square swells to this many times its `size` by the end
  of its life (a fireball 2.5, smoke 2); below 1 it shrinks.
- `trail: { type: 'smoke-wisp', every: 0.08, for: 0.8 }`: while it flies,
  it drops one particle of `type` every `every` seconds, for its first
  `for` seconds (all its life if left out), and none once it lies on the
  floor. Burning debris trails smoke this way. Trails count against their
  own type's cap.
- `drag`: the share of its speed lost per second (toward the wind, for
  types with `wind`). `wind`: how much of the level's wind carries it (1:
  all of it).
- `onFloor`: `'die'` (the default), `'bounce'` or `'stick'` (lies there
  until its life is up; it still bounces off a hard landing). `walls`:
  `'die'` (the default) or `'bounce'`. Particles stop at ceilings.
- `splash: { type: 'rain-splash', count: 2, speed: [0.6, 1.5] }`: where
  it dies on a floor it leaves `count` (1) particles of `type`, thrown up
  at `speed` within `spread` of straight up (1, a hemisphere; 0 straight
  up). A raindrop's splash. It needs `onFloor: 'die'`, and the splash's
  type can't splash too. Splashes count against their own type's cap.
- **Caps:** at most 1000 points and 150 discs live at once (discs cost by
  the pixels they cover); past that, new ones aren't made. `cap` limits one
  type within those, so smoke can't crowd out sparks.

Code makes them with `world.particles.burst('spark', x, y, z, { count: 20,
dir: [1, 0, 0.5], spread: 0.6, speed: [2, 5] })` (`spread` 0 is straight
along `dir`, 1 a hemisphere round it, 2 all round) or one at a time with
`world.particles.spawn('smoke', x, y, z, vx, vy, vz)`. Particles are only
for looks: they never touch the game's random numbers, so they can't change
what happens.

Content throws bursts too. A monster (or a shootable decoration) with
`death: { particles: [{ type: 'shrapnel', count: 30, speed: [2, 6] }] }`
throws them from the middle of its body when it's killed; each burst takes
the same `count`, `dir`, `spread` and `speed`. With `corpse`, the wreck
keeps sparking once it has landed, as the probe droid's does:

```js
corpse: {
  bursts: [3, 5],      // how many (a number, or a range)
  every: [0.25, 0.9],  // seconds between them; the first comes this long after it lands
  z: 0.3,              // how high above the floor they start (the default)
  particles: [{ type: 'spark', count: 14, speed: [2, 5] }],
},
```

Each corpse burst shoots one way, picked at random (up and out), in a tight
jet (`spread` 0.3 unless it says otherwise).

A decoration can give off particles all the time it stands, with `emit`:
a list of bursts, each with `every` (seconds between them, or a range) and
`at`, where they start, in its own frame as its model is built (x ahead at
angle 0, y to its right, z up), turned and scaled with it. `radius` lets
each particle start anywhere within that distance of the spot. A `dir`
turns with it too. The smelter in the junk yard:

```js
emit: [
  // Embers off the melt, a pair every 0.1 to 0.25 s.
  { type: 'ember', count: 2, every: [0.1, 0.25], at: [0, 0, 1.1], radius: 0.8, dir: [0, 0, 1], spread: 0.5, speed: [0.4, 1.2] },
],
```

A burst with a `sound` plays it from the decoration each time it goes
off: put it on the occasional big burst (a spray of sparks, a jet of
steam), not on a trickle every tenth of a second. A burst with a `sound`
and no `type` is only the sound: a machine's hum, `every` as long as the
sound, so it runs on without a gap.

A sound with nothing to see (a river's gurgle, birds in the canopy,
drips in a cellar) comes from an **unseen** decoration: `unseen: true`,
no `sheet` or `model`, and an `emit` of sound-only bursts. Nothing is
drawn, and it can't be solid or shot. Mission 0's jungle is full of them
(`amb-birds`, `amb-river` ... in `decor.js`):

```js
defineDecoration({ id: 'amb-birds', unseen: true, fixed: true, emit: [{ every: [7, 19], sound: 'bird-whistle' }, { every: [16, 38], sound: 'bird-hoot' }] }),
```

Sound goes through walls, out to 48 tiles, so keep outdoor ones well
away from rooms; and each plays on one of 18 voices, so a few far apart
beat many close together.

A decoration can be **startled** by gunfire: `startle: { radius, bursts,
sound, rest }`. A shot (any attack but a punch, from you or a monster,
where the shooter stands) or a blast within `radius` tiles sets it off
once: its `bursts` (as an emit's, `at` in its own frame) and its `sound`.
Then it rests `rest` seconds (or `[min, max]`; 30 by default): it can't
be startled again, and its `emit` is quiet, as birds are once they've
flown. Only within 32 tiles of you, as emitters. Mission 0's flocks
(`amb-birds`) call from the canopy and burst out of it at the first
shots:

```js
startle: { radius: 14, rest: [40, 70], sound: 'birds-flush', bursts: [
  { type: 'bird', count: 8, at: [0, 0, 1.5], radius: 3, dir: [0, 0, 1], spread: 1, speed: [3, 5.5] },
] },
```

`if` and `unless` on a burst (story flags, as on triggers) hold it back
while the flags don't allow it: the tractor beam's coupling crackles
`unless: 'beam-off'`, and falls quiet once the switch sets the flag.

A decoration that bobs carries its bursts up and down with it; `bob:
false` on a burst starts it from the thing's resting height instead
(bubbles round the compactor's eye come up at the surface, however its
stalk sways).

They're cosmetic (the particles' own RNG) and only run while the player
is within 32 tiles (`EMIT_RANGE` in `things/emit.js`), and not once the
decoration is dead.

To see what they cost, serve the repo and open `tools/particles.html`: it
runs Mission 3 with any number of one type in front of you, and times them.

### Explosions

An **explosion** is a named recipe of particle bursts with a flash of light,
set off by id wherever one is wanted. The styles are in
`src/content/explosions.js`:

```js
defineExplosion({
  id: 'small',
  light: { radius: 5, light: 112, time: 0.45 }, // a flash that fades over `time` seconds
  sound: 'rocket-hit',  // optional
  effect: 'explosion',  // optional: a sprite effect played with it
  particles: [
    { type: 'fire', count: 10, speed: [0.5, 2.5], radius: 0.15 },
    { type: 'spark', count: 10, speed: [3, 7] },
    { type: 'debris', count: 5, speed: [3, 6] },
    { type: 'ember', count: 10, speed: [0.5, 1.5], dir: 'up', spread: 0.8, delay: 0.1, over: 0.4 },
    { type: 'blast-smoke', count: 6, speed: [0.2, 0.6], radius: 0.25, dir: 'up', delay: [0.15, 0.25], over: 0.4 },
  ],
})
```

Each burst takes `type`, `count`, `speed` and `spread` as above, and:

- `delay`: seconds before it starts (or `[min, max]`), so smoke can follow
  the fire. `over`: its `count` comes out spread over this many seconds
  instead of all at once.
- `radius`: each particle starts anywhere within this distance of the
  centre, so a fireball fills a ball rather than growing from a point.
- `z`: start this far above the centre.
- `dir`: `'up'`, a vector `[x, y, z]`, or `'out'` (the default): the way
  the explosion faces. One set off against a wall or on the floor faces
  out of it, and its `'out'` bursts keep to that side (a hemisphere at
  most); one in mid-air throws them all round.
  `'ring'` throws them flat instead, across the way it faces: a ring
  running out along the floor or the wall it hit (round the upright in
  mid-air), like the flat flash of the `concussion` style.

A style can set off others after it with `then`, say a second, smaller
blast beside the first (`large` does this with `secondary`, a fireball
with no shrapnel or smoke of its own):

```js
then: [{ explosion: 'secondary', delay: [0.2, 0.3], offset: [0.6, 0.9], z: 0.2 }],
```

`delay` is seconds after this one, `offset` how far to the side (a random
way, never back into the wall or floor it hit, and stopping short of any
wall), `z` how much higher. Each can be a number or `[min, max]`. The
validator refuses a loop (a style that, through `then`, sets itself off).

A style can shake the view too. `extra-large` shakes it the hardest:

```js
shake: { amount: 1, time: 0.6, radius: 16 },
```

The rest shake it less, the smaller the blast, for a shorter time and from
nearer: `large` 0.6, `concussion` 0.45, `small` 0.35, `dirt` 0.3,
`secondary` 0.25 (on top of the blast that set it off), `sparks` just a
tick (0.1, within 4 tiles). Keep 1 for the really big ones.

`amount` is how hard right beside it, above 0 and at most 1 (the hardest
the engine shakes). It dies away fast, then slowly, over `time` seconds
(0.5 if left out), and is weaker the farther you are, with none from
`radius` (12) away. Shakes close together add up, still at most 1. Only
the view moves: the eye jolts up and down, the view tips and turns a
little, and your aim stays where it was.

Set one off with:

- `death: { explosion: 'large' }` on a monster or shootable decoration
  (where it dies, from the middle of its body);
- `explosion: 'small'` on a projectile (where it bursts, facing out of the
  wall, floor or ceiling it hit);
- the trigger action `{ action: 'explode', explosion: 'large', tag:
  'reactor' }` (or `x, y`), `z` above the floor (0.5 by default);
- code: `world.explode('large', x, y, z, { dir: [1, 0, 0] })`.

Explosions are only for looks: the damage stays with `explode` (things)
and `splash` (projectiles). Keep an eye on the caps: one `large` (with its
`secondary` after it) uses about 73 of the 150 discs at its peak, and one
`extra-large` (a fireball that fills a hall, of discs up to 64 pixels
across) about 70, so two at once already crowd each other. The bench page (`tools/particles.html`) sets them off on the floor,
in the air or on the wall in front of you, once or every few seconds, with
the real caps and a count of what's live.

### Hangings: ropes, cables and cloth

Cables strung between buildings, ropes and ragged cloth that sway in the
air. They're only for looks: nothing in play touches them (you walk and
shoot through them). Types are in `src/content/hangings.js`:

```js
defineHanging({
  id: 'rag',
  shape: 'cloth',          // 'rope' (the default) or 'cloth'
  texture: 'cloth-rag',    // a cloth's weave; its transparent texels are its tears
  color: ['rust', 0.55],   // a palette ramp and a place on it, 0 dark to 1 light
                           // (a rope's colour, or a cloth's with no texture)
  breeze: 1.2,             // the breeze that comes and goes, units per second
  drag: 3.25,              // how fast it takes up the air's speed, per second
})
```

- `texture`: drawn at the world's scale (32 texels a tile) with its
  bottom row on the cloth's hem, and repeating across, so a torn hem
  painted at the bottom of the texture is torn on every cloth. Draw it as
  tall as your longest cloth (a longer cloth stretches it to fit). Holes
  and tears are transparent pixels, frayed edges a darker colour; see
  `cloth-rag` (generated by `tools/art/textures/cloth.js`). Its size must
  be a power of two.
- `width`: a rope's thickness in units (0.04); it's never drawn thinner
  than a pixel, nor thicker than 4.
- `spacing`: units between its points (0.5 for a rope, 0.4 for a cloth).
  Closer is smoother and costs more.
- `wind`: the share of the level's wind (its `weather.wind`) that carries
  it (1). `breeze` moves it even in still air, in slow waves that travel
  down the street, so neighbours move a little differently, and a quicker
  flutter in closer ripples, so a short cloth moves too. It comes and goes
  in gusts. Cloth catches more of it than rope: a higher `drag`.
- `gravity` (20), `damping` (0.98, the share of its speed kept each
  sixtieth of a second), `stiffness` (2, passes a step that hold its
  length), `folds` (a cloth's pleats: every other column of points this
  far forward or back, 0.08, so the light picks them out),
  `fullbright`.

A level places them in its `hangings` list. Points are `[x, y, z]`, z the
height above 0, not above the floor; tie them just in front of a wall
(0.05 out), not in it. A wall within 0.3 of where a hanging is tied is
behind it, and it sways against the wall, never into it (a rope strung
between two points is out in the air, so it isn't checked):

```js
hangings: [
  // A cable across the street, its middle 1.2 below its ends.
  { type: 'cable', from: [13.8, 63.05, 5.6], to: [10, 77.95, 5.4], sag: 1.2 },
  // A rope hanging 1.6 down from a wall.
  { type: 'rope', from: [12, 63.05, 5], length: 1.6 },
  // A cloth hanging 1.8 from the line between two points.
  { type: 'rag', from: [19.5, 66.05, 3.9], to: [22.5, 66.05, 3.9], length: 1.8 },
  // Laundry: pinned only at its top corners, so it sags between them.
  { type: 'cloth-pale', from: [7, 77.95, 5.8], to: [9, 77.95, 5.8], length: 2.5, pin: 'corners' },
]
```

A rope with a `to` is strung between two points (`sag`, 0.3 by default);
without one it hangs `length` (1) from `from`. A cloth always has both.

A tarp is a cloth with `out`: its far edge runs from `from + out` to
`to + out` instead of hanging straight down (and it is as long as `out`,
so it has no `length`). With `pin: 'corners'` all four corners are tied,
and `sag` is how far its middle hangs below them (half that at the middle
of each edge). `light` (0 to 255) lights it with that instead of the light
map's: a tarp over a stall is in the sun, though the ground under it is in
its shade.

```js
// A tarp over a stall, 2 m square, tied to four poles, its back edge higher.
{ type: 'tarp-red', from: [50, 83.9, 3.25], to: [50, 80.1, 3.25], out: [-3.8, 0, -0.5], sag: 0.3, pin: 'corners', light: 216 },
```

A cloth's drawing costs mostly by the pixels it covers: a 2 m tarp filling
a third of the view costs about 0.4 ms.
They settle before the level starts, and ones more than 40 tiles from you
hold still. Cost (Chromium, the Mos Eisley street, ms a frame): a cable
right across the view about 0.012 to draw, a 1 x 1 m cloth about 0.032;
both about 0.003 to move. A level has room for 8192 points in all.

## Levels

A level is an ASCII map. Add a file in `src/content/levels/`, import it in
`src/content/levels/index.js`, and put its id in an episode's `levels` list.
`sandbox.js` is a typed map like the one below; Mission 3 (`m3.js`) is too
big to type, so it's painted in code by `levels/lib/painter.js` (rooms,
chamfers, stairs, lifts), which hands the game an ordinary map. Mos Eisley
(`m1.js`) adds the town kit, `levels/lib/town.js`: buildings as blocks of
raised floor under the sky (each with its own roofline), with rounded
corners and storeys set back (low angled walls, `wallTop`), doorways
through them as slab arches, rooms inside them as the lower storey of a
slab, doors (pictures, or with `door({ opens: true })` rising doors into a
room, the wall over them a slab), cloth awnings, slatted roofs (`town.slats()`: slabs a
tile apart, the suns straight through the gaps in stripes), round buildings, domes on the roofs (models in
five widths, placed by `house({ dome })` or `town.dome()`), and shade from
two suns (and the domes) worked out from the heights (see docs/mission1.md, "How it's
built").

```js
import { defineLevel } from '../../engine/defs.js';

export default defineLevel({
  id: 'm2',
  mapLabel: 'M2',
  name: 'THE HOMESTEAD',
  music: 'garrison',
  sky: 'sky-night',
  par: 120,                  // seconds, shown on the tally screen
  fog: 0.05,                 // extra darkness with distance (the default)
  haze: { color: [32, 24, 64], half: 40 }, // outdoors, fade to this colour
  skyWrap: 2,                // times the sky goes round the horizon (1: a sunset on one side)
  weather: { type: 'glint', count: 60 }, // particles in the air round you, outdoors
  hangings: [],              // ropes, cables and cloth (see Hangings)
  holster: false,            // true: weapons stay down until the town turns (see Calm)
  navReach: 120,             // steps out the monsters plan their way to you (the whole map by default)
  tiles: [
    '###########',
    '#....#....#',
    '#.:..D..:.#',           // D: a door, : a bright floor tile
    '#....#....#',
    '#1#########',           // 1: a door that needs the blue keycard
    '#.#',                   // short rows are padded with solid nothing
    '#X#',                   // X: the exit switch
  ],
  things: [
    '',
    ' >  b  t',              // player start facing east, blue keycard, stormtrooper
    '        h',             // a med kit
  ],
  legend: {},                // per-level tile glyphs (see below)
  thingLegend: {},           // per-level thing glyphs
  triggers: [],
});
```

Surfaces get darker with distance: nearby ones brighten (like Doom), and
`fog` darkens far ones a little more (colormap levels per tile). A space lit
at 144 reads at 10 m; one at 104 stays dark. With `haze`, surfaces under the
sky (seen from a sky tile) fade toward the haze colour with distance
instead, halfway there at `half` tiles (40 by default): a night canyon
fades into purple air rather than black. Pick a colour like the sky's near
the horizon. Indoors, haze changes nothing, so a room seen from far down a
hazy street is a black hole in it. `haze: { ..., indoors: true }` fixes
that: a ray that has run through the open air before it comes indoors
keeps the haze it came through, and the fog counts only from where it came
in. A hold seen across a yard fades into the smog; step inside and nothing
has changed. Models and sprites in the room fade with it, by the share of
the way to them that's under the sky. It costs about 5% of the world pass
on a level with many such views.

The sky's texture goes round the horizon `skyWrap` times, twice by
default (Dark Forces' skies span 180 degrees). With `skyWrap: 1` it goes
round once, so it can be different all the way round: Mission 2's
evening sky (`sky-dusk`) has its glow and the two suns in the
west-south-west and dims toward the east. A sky that goes round once wants
a texture twice as wide for the same detail. Its texel `u` looking along
content angle `a` is `(360 - a) / 360` of its width (the engine's angles
run clockwise).

Monsters find their way to the player round walls, drops and locked doors
by a plan of the whole map, worked out again each time the player crosses
into a new tile. `navReach` (steps, the whole map by default) plans only
that far out from the player: a monster further off heads straight for the
player, as one with no way round does. Set it on a big open map, where the
plan has tens of thousands of tiles to cover (on a 288 x 256 open desert,
an early blockout of Mission 2, 96 steps cut the time each plan took by
about four fifths); keep it longer than the longest way round anything a
monster should find. In a maze of tunnels it's no help: a monster beyond
it walks straight into the walls.

`weather` keeps `count` particles of one type (see Particles) in the air
round the player, in a square `range` tiles each way (10), and only in
tiles under the sky. Each is made `z` above the floor (`[0.05, 2.5]`), or
above the slab's top where the tile has one (a roof with a room under it:
nothing is made in the room, and what blows in is taken away), with
a random speed of up to `drift` (`[0.3, 0.1]`: across, and up or down).
`fall` (units per second, 0 by default) makes them already going down at
that speed: rain, which would otherwise start still and speed up. Give it
the speed the type settles at (its `gravity` over its `drag`).
`wind: [x, y, z]` (units per second) is the level's wind, which carries
every particle type with `wind`, smoke included. Ones the player leaves
behind come round to the far side of the square; ones that die are made
again somewhere in it. About a quarter of the square is in view at once, so
360 round you look like 100 in front of you. The count can't be
more than the type's `cap` or the cap for its kind (1000 points, 150
discs).

`weather` can also be a list of these, one per particle type (a layer
each), for weather made of several kinds at once. Mission 2's blowing
sand:

```js
haze: { color: [176, 120, 88], half: 48, gust: 14 },
weather: [
  { type: 'sand-grain', count: 360, calm: 0.35, range: 8, shelter: 3, wind: [2.8, -1, 0],
    gusts: { every: [6, 14], hold: [2, 5], rise: 1.5, fall: 2, strength: 2.5 } },
  { type: 'sand-veil', count: 30, calm: 0.2, range: 10, z: [0.2, 1.4], shelter: 3 },
  { type: 'sand-snake', count: 200, calm: 0.3, range: 8, z: [0.02, 0.12], shelter: 3 },
],
```

- `wind` and `gusts` are the level's, given on one layer. With `gusts`
  the wind comes and goes on a clock of its own: a lull of `every`
  seconds (a range), then a gust rising over `rise` seconds, holding for
  `hold` (a range) and dying over `fall`. In a full gust the wind is
  `strength` times its own (so every type with `wind` flies faster), each
  layer has its whole `count` in the air rather than its `calm` share (1
  by default: no change), and the haze's half distance falls to its
  `gust` (if it has one), the sky's lower part fading into it too. In
  between, everything follows the gust's strength together. The extra
  particles a gust made aren't taken away when it dies: they live out
  their lives, and fewer are made again.
- `shelter` (units): none of that layer is made where the wind is kept
  off, in a tile with something upwind standing more than `shelter` over
  its floor, near enough for its lee to reach (3 times as far as it
  stands over the floor, 32 tiles at most). Raised floors and slabs make
  a lee (a town's walls and roofs, a pit's rim); solid walls don't. What
  blows over a sheltered tile at the height it was made keeps going, so
  sand streams over a pit's mouth while its floor stays clear.
- `node tools/snapshot.mjs m2 --custom --gust` shows a level in a full gust.

### Tiles

The shared glyphs are in `src/content/levels/legend.js`, and each level can add
more or override them in `legend`. A glyph means one of these:

```js
// A wall:
'#': { wall: 'imp-panel' },
// A floor (the ceiling: 'sky' opens it to the sky):
'.': { floor: 'imp-floor', ceiling: 'imp-ceiling', light: 160 },
// A door ('rise', 'slide' or 'split'; lock: 'blue' | 'yellow' | 'red' | 'remote'):
'D': { door: 'imp-door', jamb: 'imp-jamb', upper: 'imp-lintel', style: 'rise' },
// A switch (use it to run actions):
'X': { wall: 'imp-switch', use: 'exit', switchTo: 'imp-switch-on' },
// Copy another glyph and change some of it:
'a': { base: '.', light: 220, lightFx: 'flicker', tag: 'hall' },
```

Floor options:

- `light`: 0–255. 120 is dark, 160 is normal, 200 and up is bright. Light
  is smooth: a tile's light is its centre's, and in between it blends from
  tile to tile (never through a wall), dithered between shades. So a pool of
  light fades into the floor round it, and lights the walls beside it.
- `lightFx`: `'flicker'`, `'strobe'`, `'blink'`, `'glow'` or `'fire'`.
  Neighbouring tiles that share a glyph flicker together.
- `lightMin`: the low end of the effect (16–255). By default it is 96 below
  `light`; a pulse that barely dims, say, is `light: 152, lightMin: 120`.
- `lightSync`: a name. Tiles with the same name and effect change together,
  wherever they are, each between its own `light` and `lightMin`: a graded
  pool pulses as one.
- `damage`: hurts every second while standing on it (waders protect).
- `wade`: the water's depth on this tile, changing its floor texture's
  (see *Water to wade in* under Textures); 0 makes it dry.
- `secret: true`: entering a connected group of these counts as one secret.
- `exit: true`: stepping here ends the level.
- `tag`: a name that triggers and actions can refer to.

A level's `occlusion` (light units, 0 by default) darkens the light toward
walls, as if corners caught less of it. In a painted level,
`p.pool(cx, cy, r, light, extra)` paints a round pool of light: tiles within
`r` of the centre brighten toward `light`, fading to their own light at the
rim, and get `extra` (say `{ lightFx: 'glow', lightSync: 'core' }`).

### Wall bands

A wall can change texture with height: Imperial panels with the cliff's
rock above them, or a trim along the floor.

```js
'W': { wall: 'imp-panel', bands: [{ from: 8, tex: 'sandstone' }, { to: 0.5, tex: 'imp-stripe' }] },
```

A band covers from `from` up to `to` (leave one out and it runs on up or
down); the first band that covers a height wins, and the wall's own texture
fills the rest. A band's texture hangs from its top (from the face's top if
it runs on up), so it lines up across walls of different heights. On an
open tile or a doorway, `bands` change the faces of its raised floor and
lowered ceiling (a gate's lintel) the same way, the edge of its slab (the
wall over a doorway dug through a wall), and on an angled wall its
face (Mos Eisley's rounded corners carry the skirt round). The map viewer
shows a wall by its top band.

A band's texture can have see-through texels: what's under them shows (the
wall's own texture, or a band later in the list). The homestead's pits
(`lib/farm.js`, `pitWalls()`) use one for the whitewash's wavy top edge
over the bare earth: a tile-tall band, see-through above a wandering line,
its height set per tile so the line rises over each doorway.

### Decals

Signs, crests, hazard stripes and vents go on wall faces as decals: see-through
pictures over the wall (or a step's face, a doorway's lintel, or a slab's
edge, such as the wall over an arch). A level
lists them in `decals`:

```js
decals: [
  // The crest over the gate: on the face looking south along the edge at y 40.
  { x: 48, y: 40, z: 6, face: 'S', tex: 'decal-crest', scale: 1.5 },
  { x: 56, y: 16, z: 8.4, face: 'S', tex: 'decal-sign' },
],
```

- `face`: the way the face looks, `'N'`, `'E'`, `'S'` or `'W'`. It's the face
  along the tile edge nearest (`x`, `y`): `face: 'S'` at `y: 40` is the south
  face of the walls in row 39, seen from row 40.
- `x` or `y` along the edge is the decal's middle, and `z` the height of its
  middle.
- Its size is its texture's (32 texels a tile, so a 64x64 picture is 2 tiles,
  a metre) times `scale`. Transparent texels show the wall.
- `glow: true` ignores the light (a lit screen); `flip: true` mirrors it.
- `face: 'angled'` puts it on an angled wall instead (`diagonal` or
  `line`): the one nearest (`x`, `y`), within a tile, its middle where
  that point is along the wall. On a curve whose tiles say where their
  texture starts (`wallU`, as the town kit's `circle({ seam })` does), it
  runs on round the curve from tile to tile; otherwise it stops at its
  own tile's edge. A soot mark on a round pit's wall:
  `{ x: 12.3, y: 120.6, z: 3, face: 'angled', tex: 'grime-scorch-1' }`.

Decal textures are defined with `decal: true` (`src/content/textures.js`), any
size, and drawn by `tools/art/textures/decals.js`; Mos Eisley's doors and
windows are cut from Dark Forces textures by `assets/custom/derive.mjs`
(`DECALS`), and the town kit places them (`town.door()`, `town.window()`).
The map viewer marks decals with a white tick.

**Grime** is a decal that darkens the wall under it instead of covering
it: rain streaks, stains, cracks, dust. Its texture is defined with
`grime: true` (which makes it a decal too) and is a grey picture: each
pixel's brightness is the share of light it leaves, white none taken and
black all of it, so the same streak dirties a rose wall darker rose and an
ochre one darker ochre. Grime keeps the picture's own greys (finer than
the palette's), and fades out with the haze in the distance. Place it like
any decal. The generated ones (`grime-streaks-1` and so on) are drawn by
`tools/art/textures/grime.js`, and `town.grime()` weathers a whole town
with them (docs/mission1.md); `town.grimeIndoors(box)` dirties the walls
inside rooms, floor to ceiling. For a floor, lay a model face in a grime
texture on it (the stains in `models/stains.js`). The map viewer doesn't
mark grime.

### Backdrop: terrain past the edge of play

A level under the sky can have a backdrop: rock (cliffs, slopes, mesas)
beyond where anyone can go, drawn wherever the sky would show, in real
perspective. It's a coarse height grid, so the skyline has depth: slopes
going back, ridges behind ridges, fading into the haze as you move.
Nothing stands on it, hits it or sees through it; it only replaces sky.

```js
backdrop: { x: -96, y: -96, cell: 1, w: 320, h: 292, heights, tex: 'sandstone', light: 168 },
```

`x`, `y` are its corner in tiles, `w` x `h` its size in cells of `cell`
tiles, and `heights` the (w + 1) x (h + 1) corner heights, row by row. Its
faces take `tex` (or `bands` of textures by height, as for walls). It's lit
by `light`, shaded by its slopes against the `moon` direction (default from
the north-west, high up), and drawn out to `far` tiles (256). Keep it low
over the playable area: it's drawn behind the level's walls, so a peak in
the middle of a canyon would show above the canyon's rims.

`areas` gives parts of it their own texture: each `{ x, y, w, h, tex,
bands? }` (tiles, the last listed on top) covers the cells inside it, and
their faces take its `tex` (or its `bands` by height) instead of the
backdrop's. Mission 0 raises a stepped temple of grey stone in its
jungle this way, far off over the canopy: its tiers are heights in the
grid, and an area over them makes them stone. (A model can't stand in
for something that far off: models are only drawn up to the first wall
in each column, and the backdrop is behind every wall.)

`canyonBackdrop(p, { rim, tex, light })` (`src/content/levels/lib/backdrop.js`)
makes one for a painted level: low over its open sky, starting at the
canyon's rim (`rim(x, y, floor)` gives its height) and climbing away in
smooth slopes and ridges, out to 96 tiles past the map. With `low: true`
it stays a tile under the rim over the level's own rock and climbs only
past the map's edge: use it when the passages wind through big masses of
rock, where the backdrop would otherwise grow hills a few tiles from the
player. The backdrop only replaces sky, so a taller wall further off
would show in front of such a hill, the edge between them shifting as
you move (Mission 3's first cut). Mission 3 ends its
canyon walls in a low rim of rock (one tile out of reach, with its sky just
above it so the view ends there) and lets the backdrop take over above it.

### Light sources

A lamp, a light strip or a floodlight is a light source: it adds light to
the floor, walls and things round it, and walls cast its shadows. A level
lists them in `lights`:

```js
lights: [
  // A ceiling lamp: 96 more light under it, fading out 5 tiles away.
  { x: 20.5, y: 14.5, radius: 5, light: 96 },
  // A warning beacon, pulsing with the tiles that have `lightSync: 'alarm'`.
  { x: 31, y: 8, radius: 4, light: 120, fx: 'glow', min: 20, sync: 'alarm' },
  // A lamp on a catwalk (a slab whose top is at 3): it lights the top.
  { x: 12.5, y: 6.5, z: 4, radius: 4, light: 80, tag: 'gen-lamps' },
],
```

- `x`, `y`: where it is (tiles; 20.5 is the middle of tile 20).
- `radius`: how far its light reaches (tiles). It's brightest at its centre
  and fades smoothly to nothing at the radius.
- `light`: how much light it adds at its centre (light units; tiles have
  0–255, and the total stops at 255).
- `z`: its height. Where a slab is, it lights the storey it's in: on the
  slab, or (without a `z`) under it. Elsewhere there's one storey to light.
- `fx`, `min`, `sync`: an effect like a tile's (`'flicker'`, `'glow'` ...),
  swinging between `light` and `min` (0 by default: fully off). With a
  `sync` name it keeps time with the tiles of that `lightSync` and the other
  sources with that `sync`.
- `tag`: `setLight` with the tag sets its `light` (and effect), so a
  trigger can switch it off: `{ action: 'setLight', tag: 'gen-lamps', light: 0 }`.
- `glint: false`: it doesn't make glints shine (see Art). Otherwise a source
  makes glints catch its light out to twice its radius, where it can see.

It lights the tiles whose centres it can see. Walls, angled walls and doors
block it (doors are shut when it's worked out, so it stays in its room). A
light source shows as a ringed white dot in `tools/mapview.mjs`, and its light
in the floor round it. Light sources cost nothing to draw; one with an effect
costs a little each time it changes.

### Heights

Every floor tile has its own floor and ceiling height, in world units: one
unit is one tile, or 32 texels of a wall texture. The grid is fine: a person
is about two tiles tall and one tile wide, so a corridor is usually 3-4 tiles
wide and a doorway 2-3. The defaults, `floorZ: 0` and `ceilZ: 2`, give a low,
flat room.

```js
'h': { floor: 'imp-floor', ceiling: 'imp-ceiling-light', floorZ: 1, ceilZ: 5, side: 'imp-panel-dark' },
'p': { base: 'h', floorZ: -1.5 },                // a pit
'v': { base: '.', floorZ: 0.5, ceilZ: 2 },       // a crawl space: crouch to get in
```

A map drawn for the old coarse grid (one tile per metre) can be converted
with `node tools/upscale-map.mjs <level-id>`: every tile becomes 2x2, heights
double, things move with them, and angled walls are split across the new
tiles. Copy the comments across by hand, and halve the level's own `fog` if it
set one.

- `floorZ` / `ceilZ`: the heights. A solid wall is drawn from the floor to the
  ceiling of the tile in front of it, so a tall sky courtyard (`ceiling: 'sky',
  ceilZ: 6`) gets tall walls.
- `side`: the texture on the faces of a raised floor (steps, ledges, platform
  edges). It defaults to the floor texture.
- `upper`: the texture under a lowered ceiling (the lintel above a door, the
  mouth of a vent). It defaults to `side`, then to the ceiling texture.
- Level-wide defaults go in the level's `defaults: { floorZ, ceilZ, side, upper }`.

For stairs and terrain, a level can paint heights over the tiles with
`floorHeights` and `ceilHeights`. These grids line up with `tiles`. Each
character is a number of `heightStep`s (default 0.25) above `heightBase`
(default 0): `0`-`9`, then `a`-`z` for 10-35. A space or `.` keeps the
legend's height.

```js
floorHeights: [
  '',
  '         1234',    // four steps of 0.25 up to a 1-high platform
],
```

How the player moves (all overridable in `hero.js` as `body: {...}`): steps up
to 0.8 are walked up, a jump rises about 1.26, and anything up to about 1.56
can be jumped onto. The standing body is 1.7 tall and 1 wide (radius 0.5), or
1 tall crouched. A space must be at least that tall to move through, measured
as the lowest ceiling minus the highest floor under the player. Falls faster
than 18 units per second (about a 6-unit drop) hurt. Pressing against a
friendly or a calm monster for `pushDelay` (0.3 s) pushes them back at
`pushSpeed` (1.2, see *Pushing* under Friendly characters). The validator
rejects unknown `body` fields and negative values.

Monsters walk up steps of up to 0.8 (their `stepHeight`) and won't walk off a
drop deeper than their `dropHeight` (by default the same as the step), so a
monster on a ledge stays up there unless stairs lead down. A blast can still
knock it off, and it falls. Monsters find their way along routes their body
fits: the step and drop limits, and ceilings at least as high as they are
tall. A `flying: true` monster ignores floors: it hovers `z` above the floor
its target stands on (the probe droid hovers at 0.9), climbs over ledges in
its way at `flySpeed` (default 3 a second), and falls when it dies. Give
walking monsters a radius of 0.5 at most, so they fit on a one-tile step.

Doorways are usually wider than one tile. Neighbouring door tiles of the
same door (the same `door` texture, `style`, `lock` and `tag`) are one door:
they open and close together. Their other fields may differ, say a different
`upper` on each side.

Door options:

- `jamb`: the texture of the walls beside the door (a rising door's recess).
- `style`: how it opens.
  - `'rise'` (the shared doors): Dark Forces-style. The doorway is an open
    recess, and the door is a thin panel standing across the middle of its
    depth (in a doorway 2 tiles deep, 1 tile back from each face), which
    slides up into the top of the opening. You can step into the recess;
    the panel stops bodies, sight and shots, and a half-open door lets shots
    pass under it. The opening is as tall as its own `ceilZ` if you give
    one, else the lowest ceiling beside it. Where a room's ceiling is
    higher, the wall above the opening is the door tile's `upper` texture
    (the lintel; default: the jamb). The door's art is fitted to the doorway,
    centred and hung from its bottom edge, so a texture the doorway's size
    shows once (the shared `imp-door` is 2×2, `imp-gate` 4×4). The jambs
    are half the wall's thickness deep: in a wall 1 tile thick they're half
    a tile, so use `imp-jamb` (16 wide); in a wall 2 tiles thick use
    `imp-gate-jamb` (32 wide). `imp-lintel` (lights along its bottom edge,
    for a lintel 1-2 tall) goes above.

    Under the sky (a door in a building's outside wall), give the door's
    tiles `ceiling: 'sky'` and a `slab` for the wall over the opening: its
    `bottom` is the top of the opening (the panel rises into it), its `top`
    the roof, and its `side` the wall. The tile's own `ceilZ` is the sky
    over the roof, as on the street. Beside such a door, a raised floor at
    least as high as the opening counts as the doorway's wall, so a door
    can stand in a building made of raised floor:

    ```js
    'D': { door: 'door-red-rising', style: 'rise', floor: 'flagstone', ceiling: 'sky', ceilZ: 24,
           slab: { bottom: 3, top: 6, floor: 'adobe-roof', ceiling: 'adobe', side: 'adobe' } },
    ```
  - `'slide'` (the default): a panel through the middle of the tile slides
    sideways.
  - `'split'`: an elevator-style panel that opens from the middle.
- `secret: true`: the door looks exactly like the wall around it (give it that
  wall's texture), stays open, and hides from the automap and from monsters
  until it's found.
- `lock: 'remote'`: only triggers can open the door. Like any door it shuts
  again after `wait` seconds, and the player can't reopen it, so a remote
  door opened once (a one-shot switch or trigger) on the way through needs
  `stayOpen: true`. The level checker counts a remote door as passable only
  if it stays open, or if what opens it can be used again (`repeat` on a
  switch, `once: false` on a trigger).
- `stayOpen: true`: once open, the door stays open.
- `startOpen: true`: the door stands open when the level begins, with no
  sound, as if opened before Kyle arrived. With `stayOpen` it stays so
  until a trigger shuts it (`closeDoors`); without, it shuts after its
  `wait`. Mos Eisley's blast doors are open until the town turns, so their
  shutting comes as a surprise. The level checker counts one that starts
  and stays open as a way through.
- `speed`: how much of the door opens (or closes) per second, default 3.5:
  under 0.3 seconds, Star Wars-fast.
- `wait`, `tag` and `sounds` are also available.

Doors need walls on two opposite sides. A space is solid nothingness: keep
every floor tile enclosed by walls (the validator checks this).

### Angled walls

A floor tile can hold one angled wall: a line across the tile, solid on one
side and open floor (with the tile's own floor, ceiling and heights) on the
other. Give the entry a `wall` texture plus either a 45° preset or a line:

```js
'{': { base: '.', wall: 'tech-panel', diagonal: 'NW' },        // chamfered corner, NW solid
'i': { base: '.', wall: 'concrete', line: [1, 0.5, 0, 1] },    // any angle
```

- `diagonal`: `'NE'`, `'NW'`, `'SE'` or `'SW'` names the corner that is
  solid. Four of them around a point make a diamond pillar.
- `line: [ax, ay, bx, by]`: two points on the tile's edges, in tile units
  (0 to 1, y down). The solid side is on the right as you go from the first
  point to the second, looking at the map as drawn. Chain tiles for longer
  or shallower walls. For example `[1, 0.5, 0, 1]` then `[1, 0, 0, 0.5]` in
  the tile to its east makes a wall about 26.6° off horizontal across two
  tiles.
- `wallTop`: the wall stops at this height instead of the tile's ceiling,
  and you see over it, from the front and from behind. Under the sky it's a
  round building's wall or a rounded corner as tall as its roof, with the
  sky (and anything taller behind it) above. Without it, an angled wall
  under the sky stands as tall as the sky over the tile in front of it, and
  hides everything behind. It must lie between the tile's floor and ceiling.
  It stops bodies, shots and sight only below its top: over its solid part
  the top is a floor, drawn in the tile's floor texture, that bodies stand
  on and shots come down on, so a pit's rim built of them (the open side
  the pit's floor, `wallTop` the ground round it) can be walked off, and
  seen and shot down into, as a raised floor's edge can. A body whose feet
  are below the top is stopped at the line.
- `wallU`: where along its texture the wall starts, in tiles, at its second
  point (the texture runs right to left from there, seen from the open
  side). Without it each tile's wall starts its texture afresh, so a wide
  texture on a curve of chained tiles comes out cut up; give each tile how
  far round the curve it is and the texture runs on. The town kit's
  `circle({ seam })` does this.

The wall texture runs along the line at 32 texels per unit, so it isn't
stretched. Players and monsters slide along angled walls, and shots, sight
and projectiles stop at them. Monsters path through these tiles like open
floor and let collision keep them out of the solid part. Put walls (or more
angled tiles) against the solid side; it renders as wall if you can see it.

### Fences: railings, bars and grates

A floor tile can carry a see-through wall on any of its edges, like Dark
Forces' transparent walls. Transparent pixels in the texture are holes you
see and shoot through:

```js
'r': { base: '.', fence: { tex: 'imp-railing', edges: 'E', height: 0.75 } },  // a railing on the east edge
'b': { base: '.', fence: { tex: 'imp-bars', edges: 'NS' } },                  // bars, floor to ceiling
```

- `tex`: a fence texture (see Textures).
- `edges`: which edges of the tile, any of `N`, `E`, `S` and `W`. The tile
  beyond the edge must be open floor too (not a wall).
- `height`: how high the fence stands on the tile's floor. Without it, it
  runs from the floor to the ceiling. The texture hangs from the fence's top
  and repeats down. A fence on a lift rides with it.

Bodies can't pass a fence below its top, so you can jump over a low railing
but not through bars. Sight, shots and projectiles go through (the holes and
the bars alike). Monsters don't path across a fenced edge, except flyers over
a low one, and the validator's reachability check never crosses one. Sprites
and 3D models behind a fence show only through its holes. The map viewer
draws fences as pale lines (dashed when low).

In a painted level, `p.fence(x0, y0, x1, y1, 'E', { tex, height })` puts a
fence on that edge of every open tile in the box.

### Two storeys: slabs

A floor tile can hold a slab: a solid layer partway up its open space. That
gives the tile two storeys, one under the slab and one on top, so you can
walk under a bridge, dig a room under a courtyard, or put a walkway over a
hall:

```js
// A bridge across a tall hall: walk under it on the floor, or along its top.
'=': { base: 'h', slab: { bottom: 3, top: 3.5, floor: 'imp-grate', side: 'imp-stripe', ceiling: 'imp-panel-dark', light: 120 } },
// The same with a railing along its north side (it stands on the slab).
'n': { base: '=', fence: { tex: 'imp-railing', edges: 'N', height: 0.75 } },
```

- `bottom` / `top`: the slab's underside and top. The lower storey runs from
  the tile's floor up to `bottom`, the upper one from `top` up to the
  tile's ceiling (or sky). Both must have some height.
- `floor`: the texture on the slab's top. It defaults to the tile's floor.
- `ceiling`: its underside. It defaults to the tile's ceiling (or its
  `floor`, under a sky).
- `side`: its edges, seen where the slab ends. It defaults to the tile's
  `side`.
- `light`: the lower storey's light. The tile's own `light` lights the upper
  one.

Each storey can have its own walls, with the heights you already have. A
wall on the upper storey standing over open space below is a tile whose
ceiling stops at the slab's underside (`ceilZ: 3`, no slab); a wall on the
lower storey under an open upper floor is a raised floor up to the slab's
top (`floorZ: 3.5`). So rooms can stand on rooms with different layouts.

The player and monsters are in the upper storey when the slab's top is
within their step (or a jump's reach), else in the lower one: you can't
walk into a slab's edge, you bump your head on its underside, and you drop
off the end of a bridge. Shots, projectiles, sight and explosions keep to
their storey too. A fence on a slab tile stands on the slab, so a railing
along a bridge stops bodies on top and lets them walk underneath.
Monsters plan routes over and under bridges.

Things are placed in the lower storey unless their `z` puts them on the
slab: `{ type: 'stormtrooper', x: 20.5, y: 12, z: 3.5 }` stands on the
bridge, and so can the player start. A monster's drops land on the storey
it died on.

A rising door's tiles can have a slab: the wall over a door under the sky
(see Door options). Not yet: a slab in any other door, a lift or an
angled-wall tile (the validator says so), more than one slab per tile, and
slabs that stop sound.

### Lifts

Give a floor glyph a `lift` and its tiles become a lift (an elevator, in Dark
Forces' terms). Connected tiles with the same glyph move together.

```js
'e': { base: '.', floor: 'elevator-floor', side: 'rust-panel', tag: 'cargo',
       lift: { stops: [0, 1.25], mode: 'return', speed: 1.5, wait: 3 } },
```

- `stops`: floor heights it moves between. It starts at `stops[start ?? 0]`.
- `mode`:
  - `'return'` (the default): goes to the next stop, waits `wait` seconds,
    and comes back.
  - `'toggle'`: moves one stop per activation and stays there.
  - `'cycle'`: runs between its stops on its own (`auto: false` to hold it).
- `on`: what starts it, `['enter', 'use']` by default. `'enter'` means
  stepping onto it. `'use'` means pressing use while on it or facing it.
  Triggers can start it too, with `{ action: 'lift', tag, to }`.
- `moves: 'both'` carries the ceiling along too (a closed cab).
- `speed` is in units per second. `sounds: { start, stop }` override
  `lift-start` and `lift-stop`.

Things standing on a lift ride with it. A lift that would squeeze someone
against the ceiling turns back.

### Things

The `things` grid lines up with `tiles`. Put a thing's glyph on a floor tile.
The player start is `^ > v <` (facing north, east, south or west). Every
monster, item and decoration has a `glyph` in its definition. Glyphs for
skill-specific placement are in the shared `things` legend: `!` is a
stormtrooper on skill 3 and up, and `+` is a med kit on skills 1–2. Add your own in
`thingLegend`:

```js
thingLegend: {
  Z: { type: 'probe-droid', tag: 'closet-droids' }, // tag it for triggers
  9: { type: 'sandtrooper', skill: [3, 4, 5] },     // only on these skills
  8: { type: 'jawa', ambush: true, angle: 'W' }     // ambush: waits until it sees you
},
```

A monster can carry extra drops of its own, on top of its type's `drops`:
`{ type: 'officer', drops: ['keycard-red'] }` drops the red keycard where
it dies. The validator and the reachability check count a key that a
reachable monster always drops (chance 1) as placed.

You can also place things precisely with
`list: [{ type: 'med-kit', x: 3.5, y: 7.25 }]`. A `z` there puts a thing (or
the player start) on top of a slab rather than under it. A friendly
character's `wander` there replaces its type's for that one (tiles; 0
stands still): `{ type: 'villager-man', x: 80.5, y: 74.5, wander: 0 }` is
a shopkeeper behind his counter or someone waiting in a queue.
`lit` (0-255) draws a model at that light whatever the light map says
where it stands: a model on a wall, lit as the wall is (the town kit's
arch hoods), when the ground in front of it is in shade. Its `flat` faces
ignore it: they're lit by the light map in front of them.

A monster placed with `calm` starts calm (see *Calm* under Monsters):
`calm: true` behaves as its type's `calm` says, and an object overrides
some of it (`lines`, `speed`, `wander`, `idleTime`). `patrol` is a list of
two or more `[x, y]` points: it walks to the nearest, then from point to
point in straight lines, pausing `idleTime` at each, to the end and back,
or round and round with `loop: true`. Someone in the way, it walks round
them. Patrols all set off together, half a second in, so two placed side
by side on parallel routes with a fixed `idleTime` (`[3, 3]`) walk as a
pair.

```js
{ type: 'jawa', x: 50.5, y: 47.5, calm: { wander: 6 } },
{ type: 'sandtrooper', x: 30.5, y: 70.5, calm: { patrol: [[30.5, 70.5], [60.5, 70.5], [90.5, 68.5]] } },
{ type: 'sandtrooper', x: 104.5, y: 66.5, angle: 270, calm: { wander: 0, lines: ["Checkpoint's shut."] } },
```

The validator checks that every patrol point has room for the body and
that each walk, from the spot to the nearest point too, is a clear
straight line.

A monster that isn't calm can walk a patrol too, as a guard on his
rounds: `beat` takes `patrol`, `loop`, `speed`, `stride` and `idleTime`
(over its type's `calm`, as above). It walks the beat while it looks out
for the player, exactly as one standing would, and drops it for good once
it wakes (it sees the player, hears gunfire or is hurt). It says nothing
when bumped. A placement has `calm` or `beat`, not both.

```js
{ type: 'stormtrooper', x: 106.5, y: 98.5, beat: { patrol: [[106.5, 98.5], [124.5, 98.5]], idleTime: [3, 3] } },
```

A friendly or a calm monster can hold a conversation. `talk` is a list
of lines: each press of use says the next, and it stays on the last.
Bumping into them repeats what they last said without moving on (and says
nothing before you've spoken). `name` is who they speak as, instead of
their type's name (`SPACER` standing in for the broker), and it floats
over their head, in capitals, while the player can see them, up to 24
tiles off (across a big room or a square). Give a name only to the
people who matter, so a name over a head means "talk to this one":

```js
{ type: 'villager-man', x: 92.5, y: 104.5, wander: 0, tag: 'broker', name: 'BROKER',
  talk: ["Katarn. Sit.", "The Guild wants a deserter. Rusk.", "Take the fob. Go."] },
```

For lines that depend on the story, `talk` is a list of branches instead.
Each use takes the first branch whose story flags allow it (`if` and
`unless`, as on triggers), says its next line (each branch keeps its own
place) and, once its last line has been said, sets its `set` flags:

```js
talk: [
  { unless: 'contract', lines: ["Katarn. Sit.", "Take the fob. Go."], set: 'contract' },
  { lines: ["You've got the fob. Go."] },
],
```

A conversation stops when they can't talk any more: a friendly who's been
hurt, or a calm monster once the town turns. The player can talk to
someone up to 3.5 tiles off (doors and switches: 2.6), so across a booth's
table or the bar; use picks the nearest character in line.

### Triggers and actions

```js
triggers: [
  { on: 'start', do: [{ action: 'message', text: 'THE HOMESTEAD. TWIN SUNSET.' }] },
  { on: 'enter', tag: 'hall', do: [{ action: 'openDoors', tag: 'closet' }] },
  { on: 'use', tag: 'panel', do: ['exit'] },
  { on: 'pickup', thing: 'keycard-red', do: [{ action: 'spawn', thing: 'stormtrooper', tag: 'spawn-spot' }] },
  { on: 'killed', tag: 'closet-droids', do: [{ action: 'setLight', tag: 'hall', light: 200 }] },
  { on: 'killed', thing: 'boba-fett', do: [{ action: 'finale' }] },
],
```

Events:

- `start`: when the level begins.
- `enter`: the player steps on a tile with that tag.
- `use`: the player uses a wall with that tag: a solid wall, or the face
  of a raised floor at eye height (a town's building, `town.js`).
- `pickup`: the player picks up that item.
- `killed`: every monster of that type (`thing`) or with that tag is dead.
- `hostile`: the calm monsters turn (see *Calm* under Monsters), by the
  `hostile` action or the player's gunfire.
- `talk`: the player uses a friendly or calm monster of that type
  (`thing`) or with that tag, and they react (each line of a conversation;
  bumping into them doesn't count). A conversation's `set` flags are set
  before its talk triggers run, so `if` on the flag fires on its last line.

A trigger fires once unless you add `once: false`.

Story flags tie triggers and conversations together. The `setFlag` action
sets one; `if` and `unless` on any trigger (a flag, or a list) let it fire
only while every `if` flag is set and no `unless` flag is. A `once`
trigger skipped for its flags stays armed. Flags last for the level. The
validator rejects a flag that's read but that nothing in the level sets.

```js
{ on: 'talk', tag: 'broker', if: 'contract', do: [{ action: 'message', text: 'GOT THE FOB.' }] },
{ on: 'enter', tag: 'checkpoint', unless: 'pass', do: [{ action: 'message', text: 'NO PASS, NO ENTRY.' }], once: false },
```

Actions:

- `openDoors` / `closeDoors` `{ tag }`
- `lockDoors` / `unlockDoors` `{ tag }`: `lockDoors` locks the doors with
  the tag as `lock: 'remote'` (only triggers open them; one standing open
  still shuts after its `wait`). `unlockDoors` takes any lock off them, a
  key's too, so anyone can open them. For a door the story shuts on the
  player and a switch gives back.
- `exit`, `secretExit` (goes to the level's `secretNext`) and `finale` (ends
  the episode)
- `message` `{ text }`, `sound` `{ id }` and `music` `{ id }`
- `spawn` `{ thing, tag, wake?, angle?, skill?, fog? }`: a monster or item
  appears in teleport fog on every tile with the tag, and a monster comes
  for the player at once. `fog: false` brings it in unseen; `wake: false`
  leaves it waiting where it appears, facing `angle` (content degrees),
  until it sees or hears the player: a squad sent ahead to wait somewhere
  the player hasn't reached. `skill` (a list) spawns only on those skills.
- `setLight` `{ tag, light, lightFx?, lightMin? }`: without `lightFx`,
  tiles keep their effect and its range. With it (`'none'` for still), all
  the tagged tiles change together with the new effect, from `light` down to
  `lightMin`. Light sources with the tag get `light` as their strength (and
  `lightFx` and `lightMin` as their effect). Tags given an effect in the
  same instant (one trigger's actions) keep time with each other, so
  several areas can pulse as one.
- `lift` `{ tag, to }`: starts the lifts with the tag (to stop index `to`, or
  the next stop)
- `teleport` `{ tag, angle }`: moves the player to the first tile with the tag
- `hostile`: the town's switch: every calm monster turns normal at once,
  and the `on: 'hostile'` triggers run (only the first time)
- `setFlag` `{ flag, value? }`: sets a story flag (`value: false` clears
  it)
- `setSignal` `{ tag }` or `{ thing }`: points trackers (a weapon's
  `track`) at the thing placed with the tag (or, with none, the middle of
  the tiles with it), or at the nearest thing of that type. With neither,
  they go dark.
- `remove` `{ tag }` or `{ thing }`: takes away at once the placed things
  with the tag, or with no tag every thing of that type: someone who has
  gone while the player wasn't looking (Mission 3's general, behind a door
  that has shut). The validator wants the tag on something placed.
- `giveWeapon` `{ weapon }`: gives the player a weapon and switches to it;
  `takeWeapon` `{ weapon }` takes it away (held, they switch to their best
  weapon)
- `fly` `{ thing, path, then? }`: flies the first thing of that type
  along `path`, a list of keyframes `[x, y, z, angle, seconds]` (tiles,
  the height, content degrees). The first is where it starts (its
  seconds don't count); each next one is reached that many seconds after
  the one before, easing in and out, turning the short way. If the level
  has no such thing, one is made at the first keyframe, so a ship can
  come in from nowhere. When it arrives the actions in `then` run: set
  a flag there, and let an `enter` trigger `if` that flag end the level
  under it. Nothing stops a flight: keep its path clear. Mission 5's
  pickup:

  ```js
  { on: 'killed', thing: 'bossk', do: [{ action: 'fly', thing: 'moldy-crow',
    path: [[344, 50, 36, 135, 0], [338, 34, 16, 160, 4], [328, 29, 0, 180, 3.5]],
    then: [{ action: 'setFlag', flag: 'crow-down' }] }] },
  { on: 'enter', tag: 'crow', if: 'crow-down', do: ['exit'] },
  ```

### Traffic: ships passing

`traffic` on a level is a list of lanes. Each sends a thing down a path
every so often, for as long as the level runs, and takes it away at the
end: ships crossing the sky, a skiff over the water. Mission 5's patrol:

```js
traffic: [
  { thing: 'tie-patrol', count: 2, gap: 0.45, first: [20, 40], every: [50, 110], paths: [
    [[70, 4, 14, 300, 0], [110, 50, 37, 320, 1], [200, 76, 35, 350, 1.8], [349, 140, 38, 310, 3]],
  ] },
],
```

- `thing`: what flies. It mustn't be solid (nothing stops a flight), so
  give a ship its own decoration: a model, `fixed: true`, and an `emit`
  with a `sound` so it's heard as it goes by (emitters only run within 32
  tiles of the player, which makes the pass).
- `paths`: one or more paths, one picked at random each time. A path is
  keyframes `[x, y, z, angle, seconds]` as the `fly` action's, but flown
  at an even pace along a smooth curve through them, with no stop at a
  keyframe. The angle turns evenly from one keyframe's to the next's: give
  the way it heads, turned by however the model is built (a model with
  its nose along -x wants 180 added).
- `every: [shortest, longest]`: seconds from one arriving to the next
  setting off. `first` is the same for the first one (`every` if left
  out).
- `count` (1) sends that many down the same path one behind the other,
  `gap` seconds apart (1).

A thing is made where its path starts and vanishes where it ends, so
start and end out of sight: behind a roofline, inside a raised block, or
far off in the haze. Traffic is cosmetic and has its own dice: the game
plays out the same with it or without.

### Checking a level

- `npm run validate` reports problems such as an unreachable exit, a key that
  can't be found, a sealed-off secret, a thing inside a wall, unknown glyphs,
  doors without walls, or a low ammo budget.
- Reachability knows heights, using the hero's `body`. The player walks up
  steps of up to 0.8 and jumps onto ledges of up to about 1.56, less under a
  low ceiling. Any drop is allowed. Crouching gets through spaces 1 high.
  Lifts reach every stop. A running jump clears a gap of up to four tiles,
  landing no higher than a step.
- `npm run validate -- --verbose` also lists unreachable items and one-way
  areas: places the player can drop into but never get back out of to the
  start. Some are on purpose, but a pit with no lift or stairs out is a trap.
- `node tools/mapview.mjs m3` writes `tools/art/out/maps/m3.png`, a
  top-down picture with monsters in red, items in yellow, keys in their colour
  and unreachable floor cross-hatched. Floors are shaded by height (higher is
  brighter), with a black edge where a ledge is too high to walk up and a grey
  one at a step. Lifts have an orange frame, and crouch-only spaces a cyan
  one. A slab tile shows the slab's top in a dotted white frame. Add
  `--skill 5` to see nightmare placement.
- The reachability check treats each storey of a slab tile as its own place:
  an item on a bridge you can't climb onto is unreachable, even if you can
  walk under it.

Tips from the built-in maps:

- Give each level two or three secrets and a key or two.
- Aim for an ammo budget of about 2× (the validator shows it).
- Make the start room quiet. Monsters wake up when they hear gunfire, unless
  a closed door is in the way.

### Episodes

`src/content/levels/index.js` defines the episodes:
`defineEpisode({ id, name, levels: [...], map, finale: { text, background, endImage, endText, music } })`.
If there is more than one episode, the menu asks which one to play.

`map: { spots: { m3: [160, 100], ... } }` places each level on the
intermission picture (`assets/ui/intermission.png`). Spots are in the
picture's centre 320×200, which is all a 4:3 screen shows. Full-screen
pictures can be 560×200 so they also fill a 21:9 screen; a 320-wide picture is
mirrored and darkened at the sides instead. Between levels,
finished levels are crossed out and a blinking "YOU ARE HERE" marks the next
one.

## Textures

Put a 64×64 PNG (or any power-of-two size from 16 to 256) in `assets/textures/` and add its name to the `STATIC` list in
`src/content/textures.js`. For an animated texture, add it to `ANIMATED` with
`{ frames, fps }`. Sky textures (`sky: true`) are wide panoramas. Fence
textures (`fence: true`, the `FENCES` list) may be any size and use
transparent pixels for their holes; at 32 texels per unit, a 64×24 railing
is 2 units wide and 0.75 tall. Textures that should never glow (the
`DESERT` list: sandstone, sand, gravel) are defined with `fullbright:
false`.

A texture with `scroll: [x, y]` moves across the floors and ceilings it's
on, that many tiles a second toward the map's east and south (negative
for west and north): water with a current, sludge creeping, a belt.
Walls and models show it still, and it carries nothing along. To have
the same picture both moving and still, define it twice under two ids
with the same `src`:

```js
defineTexture({ id: 'harbour-water', src: 'assets/custom/textures/harbour-water.png', scroll: [0.35, 0.1] }),
defineTexture({ id: 'bilge-water', src: 'assets/custom/textures/harbour-water.png' }),
```

### Water to wade in

A floor texture with `wade` is water: the floor drawn is its surface, and
the player, monsters and friendly characters standing on it are in it up
to `depth` units (at most 1.2; 0.5 is about knee-deep on a trooper):

```js
defineTexture({ id: 'yavin-water', src: '...', scroll: [0.4, 0],
  wade: { depth: 0.5, step: 'wade-step', shot: 'water-hit', fall: 'water-fall', out: 'wade-out' } }),
```

- **Looks:** a body in it is drawn `depth` lower, cut off at the surface,
  so its feet stay where they'd be on dry ground and its head goes down.
  It sinks over a moment as it wades in off a bank (2.5 units a second),
  and comes up as it jumps. A body lying dead in it sinks half the depth.
  Pickups, scenery, models and projectiles don't sink.
- **The player:** the eye goes down by the depth too (so does where the
  player's shots start from).
- **Shots:** a body's hit box loses its top by as much: a shot just over
  the head that shows goes over. The monsters aim at what shows.
- **Splashes** are explosions (see Explosions; their sound goes with
  them): `step` at every stride through the water (every 0.42 s walking,
  0.3 s moving faster than 11 units a second; none standing still), and
  as a body steps in; `fall` as one comes down into it faster than 6
  units a second (a jump, a fall off a ledge) and 0.35 s after one drops
  dead in it (`step` if there's no `fall`); `shot` where a hitscan shot
  or a projectile comes down on it, instead of the shot's puff; `out` as
  a body climbs out onto dry ground (not as it jumps). Any of them can be
  left out.

A tile's own `wade` (in the legend) changes the depth on that tile: a
shallow edge, or `wade: 0` for a dry spot of the same picture. Only the
floor is water: a slab's top over it is dry. Water's in every level that
has it: Yavin's river, stream and swamp, the Homestead's reservoir, the
station's compactor, Corellia's harbour and bilge.

## Sounds

Sounds are defined in `src/content/sounds.js`. Each one is either synthesized
from parameters or loaded from a file:

```js
defineSound({ id: 'droid-beep', synth: { wave: 'square', freq: 300, freqEnd: 80, duration: 0.2, bits: 6 } }),
defineSound({ id: 'scream', src: 'assets/sounds/scream.wav', volume: 0.8 }),
```

Synth parameters:

- `wave`: `square`, `pulse`, `saw`, `triangle`, `sine` or `noise`.
- `freq` / `freqEnd` (a slide), `duty`, `noiseHold`.
- An envelope: `attack`, `decay`, `sustain`, `release`.
- `vibrato`, `lowpass` (a cutoff, or `[start, end]` for a sweep) and
  `highpass`.
- `distortion`, `bits` and `downsample` for crunch.
- `repeat` (`{ count, interval, decay, pitch }`), `echo` and `layers` (extra
  sounds mixed on top).

The full list is at the top of `src/engine/audio/synth.js`. `pitchVariance`
randomizes the pitch a little each time the sound plays. A file's leading
silence (MP3s start with some) is cut so it plays the moment it's triggered.

To swap recorded files in for synthesized sounds without touching
`sounds.js`, list them in `assets/custom/sound-overrides.json` (see
`assets/custom/README.md`); `tools/soundboard.html` plays them side by side.

## Music

Songs are tracker patterns, in `src/content/music/`:

```js
defineSong({
  id: 'roof',
  bpm: 120,
  instruments: { bass, lead, kick, snare, hat },   // patches from music/instruments.js
  patterns: {
    a: {
      bass: 'A1 . A2 A1 . A1 C2 A1 | G1 . G2 G1 . G1 E1 G1',
      kick: 'x . . . x . . . | x . . . x . x .',
      hat:  'x o x o x o x o',                     // shorter patterns loop
    },
  },
  sequence: ['a', 'a'],
});
```

Each token is one step (16th notes by default):

- A note: `C#3`. Join notes with `+` for a chord (`A2+C3+E3`). Add `!` for an
  accent.
- `.` holds the previous note.
- `-` releases it.
- `x`, `X` and `o` are drum hits (normal, accented and soft).
- `|` is ignored, so use it to make bars easier to read.

Instruments are synth patches (`wave`, `cutoff`, `resonance`, an envelope,
`unison`, `vibrato`, `echo`) or drums (`{ drum: 'kick' }`). A song can also be
an audio file: `defineSong({ id, src: 'assets/music/theme.ogg' })`.

## Cheats, strings, hero and config

- `src/content/cheats.js`: `defineCheat({ code: 'idclev##', run(game, world, a, b) {...} })`.
  Each `#` matches one digit, and the digits are passed as arguments.
  Return a message to show it.
- `src/content/strings.js` holds all the text: menus, skill names, quit
  messages, the help screen and the finale.
- `src/content/hero.js` sets the starting health, weapons, ammo, speed,
  body and `sounds` (`jump` and `land`).
- `src/content/config.js` sets the key colours and names, the title and
  intermission music, and how far below the screen's edge weapons sit.
- `titleScene` in `config.js` runs a level behind the title's logo
  (`title-logo`), seen from a camera flown along a path:
  `{ level, path: [[x, y, z, angle, pitch?], ...], speed?, fade?, skill?, noMonsters? }`.
  The camera passes smoothly through each keyframe: `z` is the eye's
  height in world units (not above the floor), `angle` content degrees,
  `pitch` pixels up (0). It flies at `speed` tiles a second (1.2), fades
  to black over `fade` seconds (1.5) at the path's end, and starts again.
  The level runs as on `skill` (3), its start triggers and all, but the
  player is a spectator: it steps on no triggers, picks nothing up, and
  monsters can't see it. Nothing is heard but the title music. Without
  `titleScene`, or if the level fails to build, the title shows the
  `title` picture.
- `src/content/palette.js` holds the colour ramps and the fitted colours
  after them. Change one and run `npm run art` to re-theme everything.
  `node tools/fit-palette.mjs` scores how well the palette fits the art
  (the average colour error once lit), and `--fit 40` fits 40 free colours
  where the art needs them most.

## Custom behaviour

When data isn't enough, register code in `src/content/index.js`:

```js
import { defineAction, defineAttack, definePickup } from '../engine/defs.js';

export default {
  // ...
  actions: [
    // { action: 'rumble' } in any trigger
    defineAction('rumble', (world, params) => world.message('THE GARRISON SHUDDERS')),
  ],
  attacks: [
    // { kind: 'triple-bolt' } in any monster or weapon
    // opts.aim is { z, slope }: where the attack starts and how steeply it climbs.
    defineAttack('triple-bolt', (world, attacker, spec, angle, opts) => {
      for (const d of [-0.2, 0, 0.2]) world.spawnProjectile('trooper-bolt', attacker, angle + d, spec, opts.aim);
      return true;
    }),
  ],
  pickups: [
    // pickup: { bacta: 5 } in any item
    definePickup('bacta', (world, player, value) => {
      player.health = Math.min(200, player.health + value);
      return true; // consumed
    }),
  ],
};
```

`world` (see `src/engine/world/world.js`) offers:

- `spawn(type, x, y, angle)`
- `damage(target, amount, inflictor, source)`
- `radiusDamage(x, y, radius, damage, inflictor, source)`
- `hitscan(shooter, angle, range, damage)`
- `message(text)`
- `playSound(id)` and `playSoundFrom(id, thing)`
- `map`, `things`, `player`, `rng` and `stats`

## Making a different game

The engine knows nothing about Star Wars. To start a different game, copy
`src/content/` and change it: the palette, strings, hero, art and levels. Then
point `src/main.js` at the new pack.
