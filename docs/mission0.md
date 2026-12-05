# Mission 0: Yavin 4 (design)

A jungle level on Yavin 4 (Mark, 2026-12-04): the Massassi trees, a
stream, mist, the temple's stone, and the gas giant Yavin in the sky.
It's the game's first green, wet, living place; every other mission is
desert, rock or metal. Painted in code as Missions 3 to 5 are
(`src/content/levels/m0.js`, `lib/painter.js`), playable at `?map=m0`.
It isn't in the episode.

**Now: a slice** (Mark: work out the Yavin kit before mapping the whole
flow). 48 x 40 m, about a minute's walk. The story, the flow and the
fights come after Mark has seen the kit.

## Story (a proposal, not decided)

The Alliance's base is in the Massassi temple before *A New Hope*, so the
timeline holds. The Imperial tracer is already part of the plot (the fob,
Mission 1): say a second one rode out on the Crow, or on Rusk, and an
Imperial scout team with a probe droid follows them to Yavin. Kyle hunts
the team through the jungle before it reports the base. It explains why
the base stays hidden until the film. Rebel troopers fighting beside Kyle
would be new. Where it sits in the episode is Mark's call.

## The slice (x, y in tiles; heights in units)

South to north, one way through:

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
