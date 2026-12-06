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

Where it stands: the slice (below, built 2026-12-04) worked out the
kit. This is the plan for the whole level: story, flow and layout.
Details (fights by skill, pickups, dressing, sound) are to-dos in
PLAN.md, item 15.

## Story (a proposal: Mark decides)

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

> COMMANDER (radio): Your pilot vouches for you, Katarn. There's an
> Imperial survey team at the old temple west of here, and a relay on
> its summit. If they report what they've seen, we lose this moon.
>
> KYLE: And you can't spare the troops.
>
> COMMANDER: I sent a patrol. They stopped answering an hour ago.
>
> JAN: I'll put you down on the river. The canopy's too thick anywhere
> closer.

At the end:

> JAN: That's their relay down. I'm coming in.
>
> COMMANDER: Good work, Katarn. Come and see me. I may have something
> on Tatooine.

**To decide (Mark):** a prologue before Mission 1 (as above) or a
mission later in the story; whether the commander has a name (Dodonna
commanded the base in the film and in Legends); Kyle's rate as a joke
or left out.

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
| 15 | The Crow | Jan's line once the last squad is down; it comes in over the trees |

## Areas (x, y in tiles; heights in units)

The map is 240 x 288 (120 x 144 m), south to north; north is up (y 0).
Everything not painted is thicket (outside) or the temples' stone. Boxes
are x0..x1, y0..y1, a starting point for the blockout, not final. The
jungle's sky is 16 (where the trunks end, as in the slice); over the old
temple it's 60, so the temple rises over the canopy as Mos Eisley's comm
tower rises over the roofs.

### Act 1: the jungle

| # | Area | Box | Floor / sky | Notes |
|---|------|-----|-------------|-------|
| 1 | The river and the sandbar | river 100..240, 248..284; sandbar 160..184, 262..274 | water -1, sandbar -0.25 / 16 | The drop-off. A broad slow river running east, open to the sky: Yavin low in the east, mist on the water. Start (172, 268) facing north; the Crow hovers, Kyle drops, it goes east down the river. The mast's beacon north over the trees. Wade north to the mud bank (240..248). Nothing to fight. |
| 2 | The trail | 160..190, 208..240 | 0 to 0.5 / 16 | The scouts' trail, cut with vibro-axes: stumps, slashed fronds, between two Massassi trees (the slice's trail). Two speeder bikes parked at a bend (176, 222), two scouts near them: the first fight, short. Secret 1: the slice's bush over a tunnel west of the first big tree, to a nook (148..158, 226..232). |
| 3 | The ravine | 96..224, 186..208 | banks 0, bed -4 / 16 | A stream in a gully 2 m deep across the way, from a waterfall at its west end (96..104, 190..204) off a pool at +4, running east. A fallen Massassi trunk across it (168..172, a slab at 0, 11 m long). Or down the south bank's roots (180..188), wade, and up the north bank's rock steps (150..158). A probe droid over the water. Secret 2: behind the waterfall, a cave (88..96, 194..202). |
| 4 | The survey camp | 150..214, 152..186 | 0.5 / 16 | A clearing the team cut and burned: stumps, the scorched ring where their shuttle set down (it's gone; it comes back for them). Two prefab shelters (166..176, 158..166 and 188..198, 156..164), a sensor tripod, sample crates, a generator, a field comm set that can't reach orbit through the canopy (why the relay is on the temple). The officer and three or four scouts. The datapad in the north shelter: the relay, the window, "the causeway from the shrine". The way on: their path west (136..150, 150..158). |

### Act 2: the temples

| # | Area | Box | Floor / sky | Notes |
|---|------|-----|-------------|-------|
| 5 | The shrine's apron | 44..136, 140..160 | 0.25 / 16 | The slice's apron: paving, moss, a tree come up through it. The shrine stands on the north side, a small stepped temple (80..100, 124..140). The patrol (three Rebel troopers, one hurt) holds its door (88..92, 140); troopers on the terrace above fire down. Clear the apron; the sergeant: "Up top. They came over the causeway." |
| 5a | The shrine's chamber | 80..100, 128..138 | 0.25 / 8 | The first inside: dark, one shaft of light, carved faces. The patrol's medic and a med kit. An inner stair up its west wall to the terrace: the covered way up. |
| 6 | The terrace | 52..128, 120..140 | 4.25 / 16 | The slice's terrace. Up the broad stair (west, under fire), the scramble over the fallen east corner, or out of the shrine's inner stair. From its north edge: the causeway, the swamp, the old temple with the mast, all at once. |
| 7 | The causeway | 84..92, 88..120 | 4.25 / 16 | A raised stone road 4 m wide and 16 m long over the hollow, on piers. One span has fallen (102..106): a 2 m gap to jump. Exposed: troopers at the forecourt end, a probe droid alongside. |
| 7a | The swamp | 30..170, 88..120 | -1, water / 16 | The hollow under the causeway: black water, roots, the piers, mist; dark (light 120). Off the causeway at the gap, or by falling. West under the roots to a stair up a buttress (60..64, 86..92) to the forecourt. The slower, safer way, and the way back if you fall. |
| 8 | The forecourt | 24..184, 72..88 | 4.25 / 60 | The old temple's base. Its great door (84..92, 72) is sealed: Massassi stone, a thousand years shut. The Imperials' crates and a cable along the paving east to their cutting rig (160..176, 60..72) and the hole they cut in the temple's east flank. Troopers behind the crates. |

### Act 3: inside the old temple

The temple is 24..152, 8..72: a ziggurat whose outer tiers step up to
16, 28 and the summit at 36, none reachable from outside. Inside it's
dark stone (light 96 to 120), lit by the Imperials' work lamps (white,
on stands, a cable between them) and by slits and shafts of daylight.

| # | Area | Box | Floor / ceiling | Notes |
|---|------|-----|-----------------|-------|
| 9 | The breach | 140..152, 58..64 | 4.25 / 8 | The cut through the wall, rubble either side, the cutting rig's glow outside. |
| 10 | The lower gallery | 104..140, 56..66 | 4.25 / 10 | A long pillared passage west, light slits high in its south wall, the work lamps down the middle. Side alcoves: an ambush. |
| 11 | The great hall | 52..104, 40..68 | 4.25 / 24 | The temple's nave, 12 m high: two rows of columns, daylight from slits high up, the dais at the north end (68..88, 40..46, at 6.25). Familiar on purpose: the Great Temple's throne room in the film is this shape. The Imperials' base: crates, a portable generator, cots. The main fight. The dais's stair to the upper tiers has fallen (rubble); the cable goes down the west aisle. |
| 12 | The undercroft | 28..60, 12..40; passage 60..104, 14..20 | -2 / 3 | Down a stair in the west aisle (52..56, 50..64). Low halls, knee-deep water, roots through the roof, carved figures. Very dark; the cable's lamps further apart. Secret 3: a burial niche behind a loose face. The passage east under the hall to the well's foot. |
| 13 | The light well | 104..128, 12..36 | -2 / sky (60) | A square shaft 12 m across open to the sky, 19 m tall. Its foot is water. Stairs climb round its walls, flight by flight, to galleries at 12, 20 and 28; vines hang down it. Troopers on the galleries shoot down and across. One flight has fallen: across on a fallen block. The climb is the level's set piece, as the courtyard is Mission 2's. |
| 14 | The generator room | 76..104, 16..36 | 28 / 34 | Off the top gallery. The relay's generator and the operator's post. A stair north up to the summit. |
| 15 | The summit | 72..112, 12..44 | 36 / 60 | The temple's top under the open sky: the jungle all round below, Yavin huge overhead, the Great Temple on the horizon to the east (the Alliance's base). The mast in the middle, the dish, the uplink console at its foot. Using it wipes the report and kills the beacon; the last squad comes up the stair behind you. When they're down, Jan: "I'm coming in," and the Crow sets down on the pickup (80..96, 32..42); the level ends when Kyle reaches it. |

**Secrets:** the nook through the bush (an energy pack), the cave behind
the waterfall (a shield unit), the burial niche in the undercroft (a
better weapon early). Pickups in detail are a to-do.

**Who's there.** Imperials only, with the Rebel patrol as friendlies:
stormtroopers (scout troopers once there's a sheet), an officer at the
camp and in the hall, probe droids over the open places. About as many
as Mission 3; the placement by skill is a to-do (a table, as
`docs/mission3.md` has).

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
- **The opening and ending:** the Crow's drop-off over the river, the
  pickup on the summit (`fly`, `cutscene`, as Missions 1 to 5).
- **The episode:** Mission 0 before Mission 1, its briefing, its spot on
  the intermission picture (Yavin in space), the finale's line.
- **Fights and pickups:** placement by skill, par checked by a play.

## The slice (built 2026-12-04; x, y in tiles; heights in units)

The kit on a 96 x 80 map. Its trail, stream, apron and terrace grow into the full level's areas 2, 3, 5 and 6. South to north, one way through:

| # | Area | Where | What it's for |
|---|------|-------|---------------|
| 1 | The clearing | 35-61, 60-76, floor 0 | The start: sky over it, Yavin to the north-east |
| 2 | The trail | 42-56, 41-62, 0 to 0.25 | Winding between two Massassi trees; a pocket west round the big one |
| 3 | The stream | across, 31-44, bed -0.75 | Knee deep, mud banks; stepping stones; a fallen trunk |
| 4 | The apron | 12-84, 18-33, 0.25 | The temple's paving, moss over it, a tree come up through it |
| 5 | The terrace | 14-82, 4-18, 4.25 | Up a broad stair, or a scramble over the fallen east corner |
| 6 | The door | 44-52, 1-4 | Sealed, in the next tier (4.5 m of weathered faces). Walking in ends the slice |

Secret: a tunnel through the undergrowth west of the big tree, a bush over
its mouth (20-33, 58-60), to a nook with an energy pack.

Fights (to try fighting in it, not tuned): a probe droid over the stream,
two troopers on the apron (one from skill 2), one on the terrace.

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

- **Frame time.** 25 ms a frame on average, 44 at worst, at 640 x 400 on
  one thread (Mission 5: 19 and 46). Models are 6.8 ms of it (15 at
  worst): the foliage's big see-through faces. Before the full level:
  fewer, smaller canopy faces, or ferns as sprites.
- **The palette** has few greens: `olive` (khaki) and 4 `toxic`. Leaves
  come out in two or three greens, the olive mid-tones go grey-khaki, and
  the moss is muddy. A green ramp for the jungle would take colours from
  the fitted ones: that's a game-wide change, Mark's call.
- **Walls can't be see-through,** so the thicket's top edge is straight;
  the bushes on top hide it.
- `seal()` (lib/town.js) lowers the sky beside every solid wall, which
  cut the trunks off at the thicket's height; the slice seals only the
  map's edge itself.

## Checked (the slice, 2026-12-04)

Validates on every skill, the tests pass, snapshots looked at from the
clearing, the trail, the stream, the apron and the terrace (`--custom`).
Not played in a browser.
