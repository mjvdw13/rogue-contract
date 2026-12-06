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
temple's summit, and Kyle goes through the jungle, into the temple and
up it to cut the relay before it reports.**

Where it stands (2026-12-05): **blocked out**, the whole level from the
river to the summit, and first in the episode (the prologue). The fights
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
  summit, above the trees. Their report goes out with the next window.
  If it does, the Alliance loses Yavin before it's unpacked.
- **The patrol.** The commander sent a patrol. It stopped answering an
  hour ago. Kyle finds it pinned down at the shrine on the way.
- **The irony of a prequel.** The base stays hidden until the Falcon
  leads the Empire to it with a tracer (in the film). Mission 1 is about
  a tracer too; the last line can nod at it.
- **The ending.** Kyle wipes the uplink on the summit, the Crow comes in
  over the canopy, and the commander says to come and talk about work:
  the Guild's contract on Rusk, Mission 1.

Sample lines (stand-ins, like every level's):

> DODONNA (radio): Your pilot vouches for you, Katarn. There's an
> Imperial survey team at the old temple west of here, and a relay on
> its summit. If they report what they've seen, we lose this moon.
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

- **The goal is seen first and all the way.** The relay's mast, a red
  beacon blinking on it, on the old temple's summit 18 m up, over the
  trees. It's ahead from the sandbar at the start, from the camp, from
  the shrine's terrace and along the causeway. Inside, it's gone, until
  the light well shows the sky and the mast's top over its rim.
- **A chain, not a hub.** Fifteen areas in a line, south to north, one
  way on from each. Two routes inside some areas (the ravine, the
  shrine, the causeway), merging again.
- **Three acts, outside to inside, low to high.** The jungle (river,
  trail, ravine, camp), the temples' outsides (the shrine, the causeway,
  the forecourt), then inside (gallery, hall, undercroft, the light
  well's climb) and out on top. The light builds with it: morning mist
  under the trees, dark halls lit by the Imperials' work lamps, full sun
  on the summit with Yavin overhead.
- **Explore, don't walk** (as Mission 3's canyon): no stretch of plain
  trail. Roots to climb, a fallen trunk to cross, a waterfall, a gap to
  jump, a swamp under the causeway.
- **The Imperials have moved in.** Their work lamps, cables and crates
  lead the way through the temple: the player follows the cable. Each
  piece of their gear is where it'd be used (the cutting rig at the
  breach, the generator under the relay).
- **Length.** About as long as the others: par 600 s, a route of about
  160 s at a walk (Mission 3: 156).

## Flow

```
ACT 1, THE JUNGLE
[1 the sandbar: the Crow] -> wade north -> [2 the trail: the scouts' cut, their speeder bikes]
   -> [3 the ravine: over the fallen trunk, or down through the water and up the roots]
   -> [4 the survey camp: the officer's datapad names the relay and the causeway]
ACT 2, THE TEMPLES
   -> west along the scouts' path -> [5 the shrine's apron: the patrol pinned in its door]
   -> up the broad stair under fire, or through the shrine's chamber and its inner stair
   -> [6 the terrace: the causeway and the old temple ahead]
   -> [7 the causeway, over the swamp: a span fallen; jump it, or down through the swamp]
   -> [8 the forecourt: the great door sealed; the Imperials' cable leads east to their breach]
ACT 3, INSIDE
   -> [9 the breach] -> [10 the lower gallery, west, along the work lamps]
   -> [11 the great hall: the main fight; the dais stair has fallen]
   -> down the west aisle's stair -> [12 the undercroft, flooded, roots through its roof]
   -> [13 the light well: its foot in the water, stairs round its walls, three galleries up]
   -> [14 the generator room] -> the stair up -> [15 the summit: the relay, the uplink]
   -> the last squad up the well -> the Crow comes in -> reach it.
```

| Step | Goal | How the player knows |
|---|---|---|
| 1 | The temple | The briefing; the mast's red beacon over the trees to the north |
| 2-3 | Across the ravine | One way on; the trunk across it is seen from the trail's end |
| 4 | The relay, by the causeway | The officer's datapad in the camp, read as you come up to it |
| 5 | The patrol | Blaster fire ahead on the path; their sergeant's lines: up to the terrace |
| 6-7 | Over the causeway | The terrace looks straight down it to the temple |
| 8 | The breach | The great door is sealed (it says so); a cable runs from the Imperials' crates along the forecourt to the hole in the east flank |
| 9-11 | West | The work lamps on stands, one after another |
| 11-12 | Down | The dais stair is rubble; the cable goes down the west aisle's stair |
| 13 | Up | Daylight at the top of the well; the mast's top over its rim |
| 15 | The uplink | The console at the mast's foot, lit |
| 15 | The Crow | Jan's line as the uplink dies; it comes in over the trees while the last squad comes up the stair |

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
| 1 | The river and the sandbar | river 96..240, ~252..282; sandbar round 172, 268 | water -1, banks -0.5, sandbar -0.25 / 16 | The drop-off. A broad slow river running east, open to the sky. Start (172, 270) facing north; the Crow rises off the sandbar and goes east down the river. The bank north of it (around 172, 250) opens onto the trail. Nothing to fight. |
| 2 | The trail | 164..182, 207..252 | 0 to 0.5 / 16 | The scouts' trail, winding north between two Massassi trees (158, 230 and 188, 220), a pocket round the first. Two troopers at the bend (one from skill 2). Secret 1: a tunnel west (140..152, 240..242), a bush over its mouth, to a nook (134..141, 236..245): an energy pack. |
| 3 | The ravine | 100..228, ~187..211 | rims 0.5, bed -4 / 16 | A stream in a gully 2 m deep across the way, running east. Rims to walk along only near the crossing (140..200). The fallen trunk (168..172: a slab of bark at 0.5 over the water). Or down the south bank's roots (182..188, 197..210), wade, and up the north bank's fallen blocks (146..152, 184..199). A rock face closes its west end; a cave behind it (92..102, 195..202, secret 2: a shield unit). A probe droid over the water, a trooper on the far rim from skill 3. |
| 4 | The survey camp | round 180, 168 (26 by 15) | 0.5 / 16 | The clearing they cut, the burned ring where their shuttle set down (190, 172). Two prefab shelters (166..180, 152..162, with a doorway and a room; 196..206, 154..162, shut). Their gear: a terminal (the datapad, read on entering the shelter), a field comm set, a generator, crates, bedrolls, a work lamp. An officer and two to four troopers. Their path west (160, 162 to 138, 152) to the shrine. |

### Act 2: the temples

| # | Area | Box | Floor / sky | Notes |
|---|------|-----|-------------|-------|
| 5 | The shrine's apron | 44..138, 140..160 | 0.25 / 16 | Paving and moss, its south edge ragged into the jungle, a tree up through it (66, 148). The patrol holds the shrine's door; a trooper on the apron from skill 2, three or four on the terrace above. |
| 5a | The shrine's chamber | 80..100, 124..138 | 0.25 / 8 | In by a doorway from the apron (88..92). Dark, one lamp's worth of light. The sergeant and two troopers (stand-ins: `rebel-sergeant`, `rebel-trooper` in `npcs/rebels.js`), a med kit. The inner stair up its west wall (81..84, 126..138) to a landing and an arch (81..84, 122..124) out onto the terrace's north side. The shrine itself is a block of weathered faces 5 m high (78..102, 122..140) on the terrace. |
| 6 | The terrace | 52..128, 112..140 | 4.25 / 16 | Its south face 2 m of blocks over the apron. Up the broad stair (58..70, west), the fallen east corner's blocks (114..124, 130..140), or the shrine's inner stair. From its north edge: the causeway and the old temple. |
| 7 | The causeway | 84..92, 88..112 | 4.25 / 16 | A stone road 4 m wide over the swamp: piers (solid) at 90, 96 and 106, spans (slabs, the water under them) between. The span at 100..103 has fallen: a 1.5 m gap to jump, a block of it in the water below. A probe droid alongside, troopers at the far end. |
| 7a | The swamp | round 100, 100 (70 by 12), and 40..168, 88..92 | -1, water and mud islands / 16 | Under and either side of the causeway, dark (120 to 128). Off the causeway at the gap or by falling; west to the buttress stair (60..64, 88..95) up to the forecourt. Two Massassi trees stand in it. |
| 8 | The forecourt | 24..176, 72..88; east 152..176, 50..72 | 4.25 / 60 | Paving in full sun along the temple's south face. The great door (84..92, 68..72) is a sealed recess (entering it says so). Crates along it east; round the corner the cutting rig (a generator, a cable reel) at the breach. Four to six troopers. |

### Act 3: inside the old temple

The temple is 24..152, 8..72: a ziggurat whose outer tier is 16 high and
6 tiles deep, the second tier 28, the summit (72..132, 8..44) 34.25 with
a parapet a unit higher round the light well's mouth. None of it is
reachable from outside. Inside, rooms are the lower storey of a slab
whose top is the tier over them; columns are raised floor up to the
tier (not walls: see Engine notes). Dark stone (light 88 to 128), lit
by the Imperials' work lamps on stands (light sources, 13 of them) and
the slits' light along the gallery and the hall.

| # | Area | Box | Floor / ceiling | Notes |
|---|------|-----|-----------------|-------|
| 9 | The breach | 140..152, 57..63 | 4.25 / 8 | The cut through the east flank, a few blocks fallen in it. |
| 10 | The lower gallery | 104..140, 56..64 | 4.25 / 10 | West, columns along its north side, two alcoves off its south (112..118, 126..132; 64..68) with troopers waiting in them (`ambush`). |
| 11 | The great hall | 52..104, 40..64 | 4.25 / 24 | Two rows of columns (y 50 and 58), the dais at the north end (68..88, 40..45, at 6.25, four steps up), the fallen stair's rubble on it. The Imperials' base: crates, bedrolls. An officer on the dais and four to six troopers, a probe droid from skill 4. |
| 12 | The undercroft | 28..52, 14..60 | -1.75, water / 2.75 | Down the stair from the hall's west wall (40..52, 52..58, twelve steps). Low halls, columns every 3.5 m, roots hanging from the roof, light 88. Secret 3: a niche in the west wall (25..28, 30..34): the repeater. The passage east (52..104, 28..32, same heights) to the well's foot. |
| 13 | The light well | 104..128, 12..36 | -1.75, water / sky (60) | Open to the sky, light 192 to 224. Three flights of twelve steps (0.75 each) round its walls: south (108..120, rising east) to a landing at 7.25 (120..128, 28..36), east (124..128, 16..28, rising north) to one at 16.25 (116..128, 12..16), north (104..116, rising west) to 25.25 at the generator room. Vines down its walls. A probe droid in it, troopers on the landings. |
| 14 | The generator room | 80..104, 12..24 | 25.25 / 31.25 | Open to the top flight; a parapet (a unit high) along the well. The generator, the operator's terminal, two troopers. The stair up its north side (82..94, 12..16, rising west), open to the sky, to the summit. |
| 15 | The summit | 72..132, 8..44, round the well's mouth | 34.25 / sky | Yavin overhead. The relay (`sensor-mast` and `sensor-dish`, 96, 38) and its beacon blinking red; the uplink console (92..94, 36..38), a block whose face you use. Using it wipes the log, kills the beacon, sends three troopers up the stair (`squad`, spawned in the generator room) and calls the Crow: it comes in from the south-east and sets down at 80, 37 in about 16 s; the level ends when Kyle walks into it (74..86, 32..42). |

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
  daylight inside, the beacon blinking (`setLight` or a flickering lamp).
- **Sound and music:** jungle birds and insects, the waterfall, a
  jungle track (original), the temple's hush.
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
spray with gaps, for bushes; `leaves-fence` is the same as a fence),
`canopy` (one ragged mass of lit leaves, 256 square), `thicket` (leaves
packed solid, the jungle's walls), `fern` (a clump of arching fronds).

**Models** (`models/jungle.js`): ferns in three sizes and bushes in two
(crossed quads you walk through); a Massassi tree's buttress roots (two
sizes); `canopy-a`/`-b`, spreads of leaves laid nearly flat 6 to 7 m up;
`crown`/`crown-big`, upright leaves round a trunk's top, so where it ends
(at the sky's height) never shows; a fallen trunk (solid). And the `vine`
hanging: down from the canopy, or slung between trees.

**How the jungle is built:**

- Everything is **thicket** until an area is cut into it: raised floor 2
  to 3 m high with thicket walls, its top uneven, and always 2 m over any
  ground near it, so it can't be stood on.
- **Trunks** stand up out of it every few metres (1 to 1.5 m across; the
  big trees 3 to 4 m, octagons), each with a crown. The sky is 8 m
  (`SKY` 16), where they end.
- **Bushes along the thicket's top** where it faces open ground break its
  outline, which otherwise reads as a hedge.
- **Ferns and bushes** along the foot of every open place.
- **Past the map**, the backdrop is jungle hills (`canyonBackdrop` in
  thicket, `low`, so it doesn't rise over the trunks).
- **Light and air:** shade 144 under the canopy, pools of 168 to 184 where
  the sky gets through; a green-grey haze, 15 m to half.

## Engine notes and risks

- **Frame time.** The full level: 22.6 ms a frame on average, 57 at
  worst, at 640 x 400 on one thread (the slice: 25; Mission 5: 19 and
  43). Models are 6.2 ms of it: the foliage. Trunks and their crowns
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
the gallery, the hall, the undercroft, the well (foot and first
landing), the generator room and the summit. Not played in a browser.
