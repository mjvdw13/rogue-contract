# Mission 0: The Old Temple, Yavin 4 (design)

A jungle level on Yavin 4 (Mark, 2026-12-04): the Massassi trees, a
stream, mist, the temple's stone, and the gas giant Yavin in the sky.
It's the game's first green, wet, living place; every other mission is
desert, rock or metal. Painted in code as Missions 3 to 5 are
(`src/content/levels/m0.js`, `lib/painter.js`), playable at `?map=m0`.
It isn't in the episode yet.

The idea in one line (Mark, 2026-12-05: forest, then the temples, then
inside them, during the early Rebel occupation): **the Alliance has just
moved onto Yavin 4, an Imperial survey team has a relay on an old
temple's east terrace, by their landing pad, and Kyle goes through the
jungle, into the temple and up through it to cut the relay before it
reports.**

Where it stands (2026-12-05): **blocked out**, the whole level from the
river to the east terrace (reworked after Mark's first play, below), and first in the episode (the prologue). The fights
are stand-ins, the Rebels use stand-in sprites, and the dressing is
borrowed from other missions. Details (fights by skill, models, sound)
are to-dos in PLAN.md, item 15. The slice (2026-12-04) worked out the
kit, which the level keeps; its map was replaced.

## Story (Mark, 2026-12-05: the prologue, with Dodonna)

**A prologue.** Mission 0 comes before Mos Eisley. It's how Kyle starts
working for the Alliance, and why, in Mission 1's briefing, "the
Alliance wants him first". It replaces the slice's first idea (an
Imperial team following a tracer to Yavin after Mission 1), which would
have had the Empire know the base before *A New Hope*.

- **When.** A few months before the film. The Alliance moved into the
  Great Temple three weeks ago: transports still landing, crates on the
  apron, half the hangar still roots and rubble. Not one fighter ready.
- **Kyle.** Fresh out of the Empire, a mercenary. Jan has vouched for
  him; the base commander hasn't decided what an ex-Imperial is worth.
  This is the audition, and Kyle charges his standard rate for it.
- **The Imperials.** A survey team, dropped two days ago to map Yavin's
  moons for the Empire's charts (routine, nobody in it knows what it's
  found). They camped by the old temple, ten kilometres west of the
  base, and saw the transports come over. The canopy and the gas giant
  drown a field set's signal, so they put a relay on the temple's
  east terrace, above the trees, where they land. Their report goes out with the next window.
  If it does, the Alliance loses Yavin before it's unpacked.
- **The patrol.** The commander sent a patrol. It stopped answering an
  hour ago. Kyle finds it pinned down at the shrine on the way.
- **The irony of a prequel.** The base stays hidden until the Falcon
  leads the Empire to it with a tracer (in the film). Mission 1 is about
  a tracer too; the last line can nod at it.
- **The ending.** Kyle wipes the uplink on the terrace, the Crow comes in
  over the canopy, and the commander says to come and talk about work:
  the Guild's contract on Rusk, Mission 1.

Sample lines (stand-ins, like every level's):

> DODONNA (radio): Your pilot vouches for you, Katarn. There's an
> Imperial survey team at the old temple west of here, and a relay on
> the temple itself. If they report what they've seen, we lose this moon.
>
> KYLE: And you can't spare the troops.
>
> DODONNA: I sent a patrol. They stopped answering an hour ago.
>
> JAN: I'll put you down on the river. The canopy's too thick anywhere
> closer.

At the end:

> JAN: That's their relay down. I'm coming in.
>
> DODONNA: Good work, Katarn. Come and see me. I may have something
> on Tatooine.

**Decided (Mark, 2026-12-05):** the prologue, before Mission 1; the
commander is General Dodonna (on the radio only); the Rebel patrol
doesn't fight (friendlies that shoot back can wait). **Still open:**
Kyle's rate as a joke or left out.

## What makes it work

Mark's first play (2026-12-05): the jungle fine, but in places unclear
where to go (so: one way through, the other ways cut back to ways back
up if you fall); the way into the temple and down into its depths
"sublime"; the climb up the light well too much (so: short flights with
rooms between, and their pad partway up, no summit); more weather and
moving foliage (so: the leaves sway, `sway`; a downpour, which Mark then
swapped for lazy floating pollen and glowing motes).

- **The goal is named early and seen late.** The briefing and the
  camp's datapad name the relay; from the causeway on, its red beacon
  blinks on the temple's east side, and the forecourt looks up at the
  terrace it stands on.
- **A chain, not a hub.** Sixteen areas in a line, one way on from each.
  The gully under the trunk and the swamp under the causeway are only
  ways back up for anyone who falls; the shrine is the only way onto the
  terrace.
- **Three acts, outside to inside, low to high.** The jungle (river,
  trail, ravine, camp), the temples' outsides (the shrine, the causeway,
  the forecourt), then inside: in, down into the depths, and up in three
  short flights through rooms to their pad, out in the rain again.
- **The air.** Pollen and seed fluff hanging in it on a light breeze,
  a few motes glowing green in the shade (`pollen`, `jungle-mote`); the
  leaves and vines sway. None of it inside.
- **The Imperials have moved in.** Their work lamps, cables and crates
  lead the way through the temple (two lamps mark their path from the
  camp to the shrine, too). Each piece of their gear is where it'd be
  used (the cutting rig at the breach, the generator by the relay).
- **Length.** About as long as the others: par 600 s.

## Flow

```
ACT 1, THE JUNGLE
[1 the sandbar: the Crow] -> wade north -> [2 the trail]
   -> [3 the ravine: over the fallen trunk]
   -> [4 the survey camp: the datapad names the relay and the causeway]
ACT 2, THE TEMPLES
   -> west along their path, past their lamps -> [5 the shrine's apron: the patrol pinned in its door]
   -> [5a through the shrine's chamber, up its inner stair] -> [6 the terrace]
   -> [7 the causeway: jump the fallen span] -> [8 the forecourt: the great door sealed; the cable leads east]
ACT 3, INSIDE
   -> [9 the breach] -> [10 the lower gallery] -> [11 the great hall: the main fight]
   -> down the west stair -> [12 the undercroft, flooded] -> the passage east
   -> 8 steps up -> [13 the cloister: their stores, quarters off it]
   -> 8 steps up -> [14 the upper gallery; the carvings' room off it]
   -> 8 steps up -> [15 the relay room] -> the door east
   -> [16 the east terrace: the relay, their pad] -> the uplink -> the squad behind you, the Crow in.
```

| Step | Goal | How the player knows |
|---|---|---|
| 1 | The temple | The briefing; the trail is the one way off the sandbar |
| 2-3 | Across the ravine | The trunk across it is seen from the trail's end |
| 4 | The relay, by the causeway | The datapad, read on entering the shelter; their lamps on the path west |
| 5 | The patrol | Blaster fire ahead; the sergeant: up the stair at the back |
| 6-7 | Over the causeway | The terrace looks straight down it; the beacon on the temple |
| 8 | The breach | The great door is sealed (it says so); crates and cable east |
| 9-12 | West, then down | The work lamps; the cable down the west stair |
| 13-15 | Up | Jan: their pad is partway up; each flight leads to the next room |
| 16 | The uplink | Daylight through the relay room's door; the mast and its console |
| 16 | The Crow | Jan's line as the uplink dies; it comes in over the trees |

## Areas (x, y in tiles; heights in units)

The map is 240 x 288 (120 x 144 m), south to north; north is up (y 0).
Everything not painted is thicket (outside) or the temples' stone. As
blocked out (`m0.js`). The jungle's sky is 16 (where the trunks end, as
in the slice); over the old temple and its forecourt it's 60, so the
temple rises over the canopy as Mos Eisley's comm tower rises over the
roofs.

### Act 1: the jungle

| # | Area | Box | Floor / sky | Notes |
|---|------|-----|-------------|-------|
| 1 | The river and the sandbar | river ~140..206, ~252..282 (only a stretch open, so there's nowhere to wade off to); sandbar round 172, 268 | water -1, banks -0.5, sandbar -0.25 / 16 | The drop-off. A broad slow river running east, open to the sky. Start (172, 270) facing north; the Crow rises off the sandbar and goes east down the river. The bank north of it (around 172, 250) opens onto the trail. Nothing to fight. |
| 2 | The trail | 164..182, 207..252 | 0 to 0.5 / 16 | The scouts' trail, winding north between two Massassi trees (158, 230 and 188, 220), a pocket round the first. Two troopers at the bend (one from skill 2). Secret 1: a tunnel west (140..152, 240..242), a bush over its mouth, to a nook (134..141, 236..245): an energy pack. |
| 3 | The ravine | 100..228, ~187..211 | rims 0.5, bed -4 / 16 | A stream in a gully 2 m deep across the way, running east. Rims only near the crossing (146..190). The fallen trunk (168..172: a slab of bark at 0.5 over the water) is the way. Fall in, and the north bank's fallen blocks (146..152, 184..199) are the way back up. A rock face closes its west end; a cave behind it (92..102, 195..202, secret 2: a shield unit). A probe droid over the water, a trooper on the far rim from skill 3. |
| 4 | The survey camp | round 180, 168 (26 by 15) | 0.5 / 16 | The clearing they cut, the burned ring where their shuttle set down (190, 172). Two prefab shelters (166..180, 152..162, with a doorway and a room; 196..206, 154..162, shut). Their gear: a terminal (the datapad, read on entering the shelter), a field comm set, a generator, crates, bedrolls, a work lamp. An officer and two to four troopers. Their path west (160, 162 to 138, 152) to the shrine, two of their work lamps along it. |

### Act 2: the temples

| # | Area | Box | Floor / sky | Notes |
|---|------|-----|-------------|-------|
| 5 | The shrine's apron | 44..138, 140..160 | 0.25 / 16 | Paving and moss, its south edge ragged into the jungle, a tree up through it (66, 148). The patrol holds the shrine's door; a trooper on the apron from skill 2, three or four on the terrace above. |
| 5a | The shrine's chamber | 80..100, 124..138 | 0.25 / 8 | In by a doorway from the apron (88..92). Dark, one lamp's worth of light. The sergeant and two troopers (stand-ins: `rebel-sergeant`, `rebel-trooper` in `npcs/rebels.js`), a med kit. The inner stair up its west wall (81..84, 126..138) to a landing and an arch (81..84, 122..124) out onto the terrace's north side. The shrine itself is a block of weathered faces 5 m high (78..102, 122..140) on the terrace. |
| 6 | The terrace | 52..128, 112..140 | 4.25 / 16 | Its south face 2 m of blocks over the apron, a few fallen blocks at its foot, too low to climb by. The one way up is the shrine's inner stair. From its north edge: the causeway and the old temple. |
| 7 | The causeway | 84..92, 88..112 | 4.25 / 16 | A stone road 4 m wide over the swamp: piers (solid) at 90, 96 and 106, spans (slabs, the water under them) between. The span at 100..103 has fallen: a 1.5 m gap to jump, a block of it in the water below. A probe droid alongside, troopers at the far end. |
| 7a | The swamp | round 92, 100 (26 by 11), and 72..112, 88..92 | -1, water and mud islands / 16 | Under and either side of the causeway, dark (120 to 128). Only for anyone who falls: the buttress stair (74..78, 88..95) back up to the forecourt. |
| 8 | The forecourt | 24..176, 72..88; east 152..176, 50..72 | 4.25 / 60 | Paving in full sun along the temple's south face. The great door (84..92, 68..72) is a sealed recess (entering it says so). Crates along it east; round the corner the cutting rig (a generator, a cable reel) at the breach. Four to six troopers. |

### Act 3: inside the old temple

The temple is 24..152, 8..72: a ziggurat whose outer tier is 20 high and
6 tiles deep, the second tier 28, its crown (56..112, 16..52) 40. None
of it is reachable from outside. Inside, rooms are the lower storey of a
slab whose top is the tier over them; the upper rooms stand on solid
stone, never over another room (a tile holds one slab). Columns are
raised floor up to the tier (not walls: see Engine notes). Dark stone
(light 88 to 128), lit by the Imperials' work lamps on stands (light
sources) and the slits' light along the gallery and the hall.

| # | Area | Box | Floor / ceiling | Notes |
|---|------|-----|-----------------|-------|
| 9 | The breach | 140..152, 57..63 | 4.25 / 8 | The cut through the east flank, a few blocks fallen in it. |
| 10 | The lower gallery | 104..140, 56..64 | 4.25 / 10 | West, columns along its north side, two alcoves off its south (112..118, 126..132; 64..68) with troopers waiting in them (`ambush`). |
| 11 | The great hall | 52..104, 40..64 | 4.25 / 24 | Two rows of columns (y 50 and 58), the dais at the north end (68..88, 40..45, at 6.25, four steps up), the fallen stair's rubble on it. The Imperials' base: crates, bedrolls. An officer on the dais and four to six troopers, a probe droid from skill 4. |
| 12 | The undercroft | 28..52, 14..60 | -1.75, water / 2.75 | Down the stair from the hall's west wall (40..52, 52..58, twelve steps). Low halls, columns every 3.5 m, roots hanging from the roof, light 88. Secret 3: a niche in the west wall (25..28, 30..34): the repeater. The passage east (52..104, 28..32, same heights). |
| 13 | The cloister | 112..132, 24..40 | 4.25 / 10 | Eight steps up from the passage (104..112, 28..32). Four columns, the Imperials' crates, a lamp; their quarters off its south side (113..125, 42..50, a doorway at 117..121), bedrolls, a trooper waiting from skill 3, a shield unit. |
| 14 | The upper gallery and the carvings' room | gallery 104..140, 14..20; room 86..104, 12..24 | 10.25 / 16 and 18 | Eight steps up the cloister's east side (128..132, 20..30, rising north). The gallery runs west; the carvings' room off its west end, six columns, dark (a med kit, one trooper): somewhere to look, off the way. |
| 15 | The relay room | 132..146, 30..44 | 16.25 / 22 | Eight steps up from the gallery's east end (136..140, 20..30, rising south). The generator, the operator's terminal, an officer and two troopers. A doorway east (146..152, 34..38) through the outer tier. |
| 16 | The east terrace | 152..182, 10..50 | 16.25 / sky | Partway up the temple's east side, 8 m over the forecourt (seen from it), a parapet round its open sides, the canopy below. The relay (`sensor-mast` and `sensor-dish`, 172.5, 18.5), its beacon blinking red, the uplink console (168..170, 17..19), a block whose face you use. The pad (160..176, 28..40), four lamps glowing at its corners. Using the console wipes the log, kills the beacon, sends three troopers out of the relay room behind you (`squad`) and calls the Crow: it comes in from the south-east and sets down at 168, 34; the level ends when Kyle walks into it. |

**Secrets:** the nook through the bush (an energy pack), the cave behind
the waterfall (a shield unit), the burial niche in the undercroft (a
better weapon early: the repeater). Pickups are first guesses.

**Who's there.** Imperials only, with the Rebel patrol as friendlies:
stormtroopers (scout troopers once there's a sheet), an officer at the
camp and in the hall, probe droids over the open places. 22, 37 and 39
monsters on skills 1, 3 and 5 (Mission 3: 25 to 53), plus the last
squad's three. The placement by skill is a first guess; a table, as
`docs/mission3.md` has, is a to-do.

## Details for later (to-dos, also in PLAN.md item 15)

- **Characters:** a Rebel trooper sheet (Yavin fatigues, Mark's AI-tool
  sheets); scout troopers (or stormtroopers for now); the commander only
  on the radio. Friendlies can't fight today: the patrol just holds its
  door. Rebels who shoot back would be new engine work (optional).
- **Models:** speeder bikes, prefab shelters, the sensor tripod, the
  field comm, the relay mast and dish with its beacon, the cutting rig,
  work lamps on stands, the Imperials' generator and cots, Massassi
  carved faces and figures, the Great Temple on the horizon (a model
  past the map's edge), rubble.
- **Textures:** the temple's inside (darker, carved, from the DF pack),
  the waterfall (a wall texture scrolling down: check `scroll` on walls),
  the swamp's black water.
- **Light and air:** mist low on the river and the swamp, shafts of
  daylight inside.
- **Sound and music:** jungle birds and insects (a loop: the engine has
  no ambient sounds yet), the waterfall, a jungle track
  (original), the temple's hush.
- **The opening and ending:** done as Missions 3 and 5 do (`fly`); a
  `cutscene` for the drop-off would be new for every mission.
- **The episode:** in, first (2026-12-05). Still to do: Yavin drawn on
  the intermission picture under its spot (126, 36), and whether
  Mission 1's opening line should follow on from Dodonna's.
- **Speeder bikes** at the trail's bend: no model yet, so the scouts
  stand there without them.
- **The fallen trunk** is a slab of bark: a log model laid over it, big
  enough to walk on, would read better. **The secret niche** is open:
  a loose face (a secret door) over it.
- **Fights and pickups:** placement by skill, par checked by a play.

## The slice (2026-12-04)

The kit was first tried on a 96 x 80 map (a clearing, a trail, a stream,
the apron and terrace, a sealed door). Its trail, stream, apron and
terrace grew into areas 2, 3, 5 and 6; the map itself was replaced by
the full level (in git history before 2026-12-05).

## The kit

**Textures from Dark Forces** (`assets/custom/derive.mjs`, `YAVIN`):

| Texture | From | Use |
|---|---|---|
| `massassi-block` | ZPBRICK3 | The temple's walls: big blocks, warm grey, moss in the joints |
| `massassi-face` | ZWCLIFMD | Its weathered faces, fallen blocks, stepping stones |
| `temple-flags` | TPCRAKS1 | Its paving: cracked flags, moss in the cracks |
| `massassi-grey`, `-grey-face`, `temple-flags-grey` | the same three | The stone weathered pale cool grey, little moss: laid in patches over the warm (broad on walls, smaller in the paving) to balance the green |
| `jungle-floor` | ZPROCK02 | The ground: leaf litter over earth |
| `jungle-moss` | ZPGRASS3 | Moss on the paving; the thicket's top |
| `jungle-mud` | GWDIRTMD | The stream's banks |
| `bark` | IWGRAN5 | The Massassi trees' trunks |
| `yavin-water` | CFWATER4 | The stream, running east (`scroll`) |
| `sky-yavin` | RESKY01 | Humid pale haze, and Yavin: a banded disc (`planets`, new in derive.mjs) |

**Drawn** (`tools/art/textures/jungle.js`; DF has no plants): `leaves` (a
spray with gaps; `leaves-fence` is the same as a fence), `canopy` (one
ragged mass of lit leaves, 256 square) and `bush` (the same, smaller
leaves), `thicket` (leaves packed solid, the jungle's walls) with
`thicket-trunks` and `thicket-flowers` laid over it in patches, `fern`,
`frond` (one frond lengthwise), `big-leaf`, `reeds`, `leaf-litter`
(fallen leaves, fading out at the edges), and the vines' cloths
`vine-strands` and `vine-strands-long`.

**Models** (`models/jungle.js`; Mark, 2026-12-06: more real): ferns in
three sizes, each six to nine fronds arching from one root (strips bent
in three); bushes, a ragged mass crossed four ways; broad-leaved plants
(big leaves on stalks); young trees (a slim bent trunk, a crown of
fronds); sedge by the water; a Massassi tree's buttress roots (lit as
the ground beside the trunk); `canopy-a`/`-b`, spreads of leaves laid
nearly flat 6 to 7 m up; `crown`/`crown-big`, upright leaves round a
trunk's top, so where it ends never shows; a fallen trunk. All you walk
through but the trunk. Detail: leaf litter on the floor (it hides the
tiles' grid), stumps round the camp's clearing, shelf fungus low on the
big trunks, the Massassi's fallen stones and column drums toward the
temple, mossy rocks by the water (`boulder.js`). Solid ones only on an
edge with room round them.

**Vines**, each tied to something: `vine` and `vine-strands-long` down
the big trunks' flat faces from inside their crowns, vines down the thin
trunks near the way, thick `liana`s strung trunk to trunk where nothing
is in the way (a vine dropping from some), and `vine-strands` over the
thicket's edge. More lianas hang low across the way (2 to 3.5 m
over it). In the temple, a few: leafy strands from its rooms' ceilings
and down their walls, long ones spilling over its tiers outside.

**How the jungle is built:**

- Everything is **thicket** until an area is cut into it: raised floor 2
  to 3 m high with thicket walls, its top uneven, and always 2 m over any
  ground near it, so it can't be stood on.
- **Trunks** stand up out of it every few metres (1 to 1.5 m across; the
  big trees 3 to 4 m, octagons), each with a crown. The sky is 8 m
  (`SKY` 16), where they end.
- **Bushes along the thicket's top** where it faces open ground break its
  outline, which otherwise reads as a hedge.
- **Plants** along the foot of every open place: ferns, broad leaves,
  bushes, now and then a young tree; sedge by the water.
- **Past the map**, the backdrop is jungle hills (`canyonBackdrop` in
  thicket, `low`, so it doesn't rise over the trunks).
- **Light and air:** shade 144 under the canopy, pools of 168 to 184 where
  the sky gets through; a green-grey haze, 15 m to half.

## Engine notes and risks

- **Frame time.** After the rework and sway: 11.6 ms a frame on
  average, 25 at worst, at 640 x 400 on one thread, against Mission 5's
  15.8 in the same run (the first blockout: 22.6 to Mission 5's 19.3 in
  an earlier, slower run). The air's particles cost about 0.05 ms. Models are 6.2 ms of it: the foliage. Trunks and their crowns
  grow only within 20 tiles of somewhere you can stand, canopy within
  12 (the first cut grew them everywhere: 739 crowns, 440 canopies,
  12.8 ms of models). The worst views look along the jungle's edges
  past close bushes (`node tools/bench.mjs m0 --res 2 --worst 5`).
- **The palette** has few greens: `olive` (khaki) and 4 `toxic`. Leaves
  come out in two or three greens, the olive mid-tones go grey-khaki, and
  the moss is muddy. A green ramp for the jungle would take colours from
  the fitted ones: that's a game-wide change, Mark's call.
- **Walls can't be see-through,** so the thicket's top edge is straight;
  the bushes on top hide it.
- `seal()` (lib/town.js) lowers the sky beside every solid wall, which
  cut the trunks off at the thicket's height; the level seals only the
  map's edge itself.
- **No solid walls in or by the temple.** A solid wall is drawn up to
  the ceiling of the tile you see it from, so under the temple's sky of
  60 a column was a 30 m pole through the roof. Columns and the great
  door's back are raised floor up to the tier over them. Likewise a
  room's walls must stand at least as high as its ceiling: the hall
  (ceiling 24) showed the sky over its south wall until the outer tier
  (16) was made 6 tiles deep, not 8.

## Checked (2026-12-05)

Validates on every skill (reachability included), the tests and the
smoke test pass. Snapshots (`--custom`) from the river, the trail, the
ravine, the camp, the apron, the terrace, the causeway, the forecourt,
the gallery, the hall, the undercroft, and after the rework the
cloister, the upper gallery, the carvings' room, the relay room, the
terrace and the forecourt's view up to it; the pollen and motes. Mark played the first blockout; the rework isn't played yet.
