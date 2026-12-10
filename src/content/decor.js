import { defineDecoration } from '../engine/defs.js';
import { DOMES, BROKEN_DOMES } from './models/dome.js';
import { ARCH_MODELS } from './models/arch.js';
import { LIP_WALLS, LIP_FEET } from './models/door-jamb.js';
import { BUTTRESS_MODELS } from './models/buttress.js';
import { AWNING_MODELS, AWNING_POLES, poleId } from './models/awning.js';
import { TIN_MODELS } from './models/tin.js';
import { PIPE_MODELS } from './models/pipes.js';
import { CLUTTER } from './models/clutter.js';
import { JUNK_PILES, pileHeight } from './models/junk-pile.js';
import { FURNACE } from './models/furnace.js';
import { SKIFF } from './models/skiff.js';
import { CRAWLER } from './models/sandcrawler.js';
import { DROIDS } from './models/droids.js';
import { RACK, RACKS } from './models/rack.js';
import { BAY_WALL, DERELICT_WALL, BAY_HOSES } from './models/bay.js';
import { SCAFFOLDS, scaffoldHeight } from './models/scaffold.js';
import { BALCONY_FRAME } from './models/balcony.js';
import { WIRES, CONSOLE } from './models/hold.js';
import { CRANE_WAY, BERTH_RIB, KEEL_BLOCK, STACK, YARD_HOIST } from './models/yard5.js';
import { LAMP_POST, BOLLARD, PLATE_STACK, TORCH, VENT } from './models/breakers.js';
import { CABLES as STATION_CABLES, STEAM_PIPE, BEAM_RING } from './models/station.js';
import { SERVICE, WELD, CART, HOLO, LOCKERS, PIPE_RUNS, BENCH as DS_BENCH, BUNK as CELL_BUNK } from './models/station-crew.js';
import { TOWER_HEIGHT } from './models/market.js';
import { BAR, TAPS, CORNER } from './models/cantina.js';
import { POD } from './models/pod.js';
import { POST } from './models/ring.js';
import { STAINS } from './models/stains.js';
import { ENGINE, HOIST, BENCH, PIT_DROID } from './models/garage.js';
import { BUNK, BUNKS } from './models/hostel.js';
import { FIRE_DRUM } from './models/quarter.js';
import { STALL, STABLE_POST, FEED } from './models/stable.js';
import { VAPORATORS } from './models/vaporator.js';
import { FARM_MODELS, PUMP, CONSOLE as GARAGE_CONSOLE, GARAGE_RING, COUNTER, APPLIANCES, SKYHOPPER } from './models/farm.js';
import { GROW_BED, GARDEN_TANK } from './models/garden.js';
import { RES_PILLAR, FLOOR_CABLES } from './models/reservoir.js';
import { CAVE_IN } from './models/workshop.js';
import { GENERATOR } from './models/yard.js';
import { JUNGLE } from './models/jungle.js';

// Scenery. Solid ones block movement; ones with health can be shot (and
// `explode`).
const S = (name, w, h) => ({ src: `assets/sprites/decor/${name}.png`, frameWidth: w, frameHeight: h });

export default [
  defineDecoration({ id: 'supply-crate', glyph: 'x', sheet: S('supply-crate', 40, 40), solid: true, radius: 0.64, height: 1.2 }),
  defineDecoration({
    id: 'console',
    glyph: 'k',
    sheet: S('console', 32, 40),
    anims: { idle: { frames: [0, 1, 2], fps: 3, loop: true, fullbright: false } },
    solid: true,
    radius: 0.6,
  }),
  // A dewback, standing about with its saddle on (cut from Mark's sheet by
  // assets/custom/dewback/cut.py). Frames 0-4 stand, seen from the front,
  // front three-quarter, side, back three-quarter and back; 5-9, 10-14 and 15-19
  // the same views a third, two thirds and all the way to head raised and tail
  // lowered. It holds each end pose four seconds, moving between them in 0.9.
  // It faces its placed angle and never moves.
  defineDecoration({
    id: 'dewback',
    glyph: 'D',
    sheet: S('dewback', 224, 81),
    scale: 0.85,
    solid: true,
    radius: 1,
    height: 1.9,
    anims: {
      idle: {
        frames: [0, 5, 10, 15, 10, 5],
        durations: [4, 0.3, 0.3, 4, 0.3, 0.3],
        loop: true,
        views: {
          frontSide: [1, 6, 11, 16, 11, 6],
          side: [2, 7, 12, 17, 12, 7],
          backSide: [3, 8, 13, 18, 13, 8],
          back: [4, 9, 14, 19, 14, 9],
        },
      },
    },
  }),
  // 3D models (src/content/models).
  // The dewback in 3D (models/dewback.js), wearing Mark's sheet: a try
  // beside the sprite. It stands still, and collides as its outline.
  defineDecoration({ id: 'dewback-model', glyph: 'ɖ', model: 'dewback', solid: true, radius: 1, height: 1.9 }),
  defineDecoration({ id: 'terminal', model: 'terminal', solid: true, radius: 0.55, height: 1.1 }),
  defineDecoration({ id: 'reactor-ring', model: 'reactor-ring', spin: 0.5 }),
  defineDecoration({ id: 'coolant-tank', model: 'coolant-tank', solid: true, radius: 1, height: 3.6 }),
  // One that's running: the pump room's hum comes from it.
  defineDecoration({ id: 'coolant-tank-running', model: 'coolant-tank', solid: true, radius: 1, height: 3.6, emit: [{ every: 3.9, sound: 'pump-hum' }] }),
  defineDecoration({ id: 'shuttle', model: 'shuttle', solid: true, height: 3.5 }),
  // The battle station (m4): models/station.js.
  defineDecoration({ id: 'tie-fighter', model: 'tie-fighter', solid: true, fixed: true, height: 14.4 }),
  defineDecoration({ id: 'tie-rack', model: 'tie-rack', fixed: true }),
  defineDecoration({ id: 'lambda-shuttle', model: 'lambda-shuttle', solid: true, fixed: true, height: 19.1 }),
  defineDecoration({ id: 'ds-console', model: 'ds-console', solid: true, fixed: true, radius: 0.9, height: 1.1 }),
  defineDecoration({ id: 'ds-console-wall', model: 'ds-console-wall', solid: true, fixed: true, radius: 0.9, height: 2.2 }),
  defineDecoration({ id: 'ds-desk', model: 'ds-desk', solid: true, fixed: true, height: 1.1 }),
  defineDecoration({ id: 'ds-table', model: 'ds-table', solid: true, radius: 3.2, height: 0.8 }),
  defineDecoration({ id: 'ds-chair', model: 'ds-chair', solid: true, radius: 0.4, height: 1.5 }),
  defineDecoration({ id: 'ds-crate', model: 'ds-crate', solid: true, fixed: true, radius: 0.8, height: 1.5 }),
  defineDecoration({ id: 'ds-crate-tall', model: 'ds-crate-tall', solid: true, fixed: true, radius: 0.8, height: 2.6 }),
  defineDecoration({ id: 'ds-container', model: 'ds-container', solid: true, fixed: true, height: 2.2 }),
  defineDecoration({ id: 'ds-doorframe', model: 'ds-doorframe', fixed: true }),
  defineDecoration({ id: 'tractor-terminal', model: 'tractor-terminal', fixed: true }),
  defineDecoration({ id: 'ds-girder-post', model: 'ds-girder-post', solid: true, fixed: true, radius: 0.3, height: 6 }),
  defineDecoration({ id: 'ds-girder-beam', model: 'ds-girder-beam', fixed: true }),
  defineDecoration({ id: 'ds-panel-stack', model: 'ds-panel-stack', solid: true, radius: 1, height: 0.8 }),
  defineDecoration({ id: 'ds-cable-reel', model: 'ds-cable-reel', solid: true, radius: 0.6, height: 0.8 }),
  defineDecoration({ id: 'work-lamp', model: 'work-lamp', solid: true, radius: 0.3, height: 2.2 }),
  // Cut cables out of the unfinished ceilings; the live one's end spits
  // sparks, a spray now and then and a crackle between.
  ...Object.entries(STATION_CABLES).map(([id, spark]) => defineDecoration({
    id,
    model: id,
    fixed: true,
    ...(spark && { emit: [
      { type: 'spark', count: 14, every: [1.2, 4], at: spark, radius: 0.05, dir: [0, 0, -1], spread: 0.9, speed: [1, 3.5], sound: 'spark-crackle' },
      { type: 'spark', count: 3, every: [0.2, 0.9], at: spark, radius: 0.05, dir: [0, 0, -1], spread: 0.8, speed: [0.5, 1.5] },
    ] }),
  })),
  // A pipe up a wall, its joint leaking: a thin steady plume and a hiss now and then.
  defineDecoration({
    id: 'ds-steam-pipe',
    model: 'ds-steam-pipe',
    fixed: true,
    emit: [
      { type: 'steam', count: 3, every: [0.15, 0.35], at: STEAM_PIPE.leak, radius: 0.05, dir: [1, 0, 0.5], spread: 0.25, speed: [0.6, 1.4] },
      { type: 'steam', count: 14, every: [4, 9], at: STEAM_PIPE.leak, radius: 0.08, dir: [1, 0, 0.3], spread: 0.35, speed: [1.5, 3], sound: 'steam-hiss' },
    ],
  }),
  // The crews' gear (models/station-crew.js): a service stand at a TIE (the
  // welding one spits sparks at the cockpit's frame, a spray now and then
  // and a trickle between), fuel points, the mouth's beacons, a tool cart.
  defineDecoration({ id: 'ds-service-stand', model: 'ds-service-stand', solid: true, fixed: true, height: SERVICE.deck + 1 }),
  defineDecoration({
    id: 'ds-service-stand-welding',
    model: 'ds-service-stand',
    solid: true,
    fixed: true,
    height: SERVICE.deck + 1,
    emit: [
      { type: 'spark', count: 3, every: [0.05, 0.15], at: WELD, radius: 0.05, dir: [-0.3, 0, -1], spread: 0.9, speed: [0.5, 2.5] },
      { type: 'spark', count: 16, every: [1.5, 4], at: WELD, radius: 0.08, dir: [-0.4, 0, -0.6], spread: 1.1, speed: [1.5, 4], sound: 'weld-arc' },
    ],
  }),
  defineDecoration({ id: 'ds-fuel-socket', model: 'ds-fuel-socket', fixed: true }),
  defineDecoration({ id: 'ds-beacon', model: 'ds-beacon', fixed: true }),
  defineDecoration({ id: 'ds-alert-lamp', model: 'ds-alert-lamp', fixed: true }),
  // One by a field across an opening to space: the field's hum comes from it.
  defineDecoration({ id: 'ds-beacon-field', model: 'ds-beacon', fixed: true, emit: [{ every: 3.7, sound: 'field-hum' }] }),
  // The troop bay's lockers and benches.
  defineDecoration({ id: 'ds-locker-bank', model: 'ds-locker-bank', solid: true, fixed: true, height: LOCKERS.tall }),
  defineDecoration({ id: 'ds-bench', model: 'ds-bench', solid: true, radius: 0.5, height: DS_BENCH.top }),
  defineDecoration({ id: 'ds-tool-cart', model: 'ds-tool-cart', solid: true, radius: 0.5, height: CART.top }),
  // The control room's plotting table and the ship turning over it; a cell's bunk.
  defineDecoration({ id: 'ds-holo-table', model: 'ds-holo-table', solid: true, radius: HOLO.r, height: HOLO.top }),
  defineDecoration({ id: 'ds-holo-ship', model: 'ds-holo-ship', fixed: true, spin: 0.5, bob: { height: 0.04, period: 3 } }),
  defineDecoration({ id: 'ds-holo-station', model: 'ds-holo-station', fixed: true, spin: 0.25 }),
  defineDecoration({ id: 'ds-door-panel', model: 'ds-door-panel', fixed: true }),
  ...PIPE_RUNS.map((l) => defineDecoration({ id: `ds-pipe-run-${l}`, model: `ds-pipe-run-${l}`, fixed: true })),
  defineDecoration({ id: 'ds-panel-hoisted', model: 'ds-panel-hoisted', fixed: true }),
  defineDecoration({ id: 'ds-bunk', model: 'ds-bunk', fixed: true, height: CELL_BUNK.top }),
  // A lit ring round the tractor beam's column.
  defineDecoration({ id: 'ds-beam-ring', model: 'ds-beam-ring', fixed: true }),
  // One carrying the beam's power: crackling round its rim, the coupling
  // humming, until the beam is switched off (Mission 4's `beam-off`).
  defineDecoration({
    id: 'ds-beam-ring-live',
    model: 'ds-beam-ring',
    fixed: true,
    emit: [
      ...[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k * Math.PI) / 3;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return { type: 'beam-arc', count: 6, every: [0.4, 1.6], at: [c * (BEAM_RING.r + 1), s * (BEAM_RING.r + 1), BEAM_RING.h / 2], radius: 0.15, dir: [c, s, 0], spread: 1, speed: [1, 3], unless: 'beam-off' };
      }),
      { every: 3.4, sound: 'beam-hum', unless: 'beam-off' },
    ],
  }),
  // Mission 3's generator: a still containment ring round its column's
  // foot (the turning ones' model: dark steel, a cyan glow; the station's
  // broad white band glared in the dark), quiet until the overload (the
  // level's `overload` flag), then arcing and crackling.
  defineDecoration({
    id: 'gen-ring',
    model: 'reactor-ring',
    fixed: true,
    emit: [
      ...[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k * Math.PI) / 3 + 0.5;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        return { type: 'beam-arc', count: 8, every: [0.3, 1.2], at: [c * (BEAM_RING.r + 1), s * (BEAM_RING.r + 1), BEAM_RING.h / 2], radius: 0.15, dir: [c, s, 0], spread: 1, speed: [1, 3], if: 'overload' };
      }),
      { every: 2.2, sound: 'spark-crackle', if: 'overload' },
    ],
  }),
  defineDecoration({ id: 'ds-camera', model: 'ds-camera', fixed: true }),
  defineDecoration({ id: 'ds-ceiling-lamp-bar', model: 'ds-ceiling-lamp-bar', fixed: true }),
  defineDecoration({ id: 'barricade', model: 'barricade', solid: true, height: 1.15 }),
  // Mos Eisley's, dusty and worn (models/barricade.js).
  defineDecoration({ id: 'barricade-worn', model: 'barricade-worn', solid: true, height: 1.15 }),
  // Yavin 4's jungle (models/jungle.js): ferns and bushes you push through,
  // a Massassi tree's roots round its trunk (the trunk is tiles), the
  // canopy high overhead, and a fallen trunk that blocks the way. The
  // leaves sway in the wind (Mark, 2026-12-05: foliage that moves like
  // the cloth): ferns quick and light, bushes stiffer, the crowns and the
  // canopy slow and wide.
  ...Object.keys(JUNGLE.ferns).map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.14, period: 2.6 } })),
  ...Object.keys(JUNGLE.bushes).map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.08, period: 3.2 } })),
  ...Object.keys(JUNGLE.broadleaves).map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.12, period: 3 } })),
  ...Object.keys(JUNGLE.saplings).map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.35, period: 4 } })),
  ...Object.keys(JUNGLE.reeds).map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.12, period: 2.2 } })),
  ...['crown', 'crown-big'].map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.3, period: 4.5 } })),
  ...['canopy-a', 'canopy-b'].map((id) => defineDecoration({ id, model: id, fixed: true, sway: { amount: 0.2, period: 5.5 } })),
  ...['tree-roots', 'tree-roots-big'].map((id) => defineDecoration({ id, model: id, fixed: true })),
  // The jungle's sounds, from unseen sources placed over Mission 0: the
  // steady ones repeated without a gap (sounds.js), birds, frogs and drips
  // now and then.
  defineDecoration({ id: 'amb-insects', unseen: true, fixed: true, emit: [{ every: 3.6, sound: 'jungle-insects' }] }),
  defineDecoration({ id: 'amb-river', unseen: true, fixed: true, emit: [{ every: 3.34, sound: 'river-flow' }] }),
  defineDecoration({ id: 'amb-wind', unseen: true, fixed: true, emit: [{ every: 4.86, sound: 'terrace-wind' }] }),
  // A flock in the canopy: calling now and then, and bursting out of the
  // trees at a shot or a blast within 14 tiles (14 birds out of the
  // undergrowth, 0.75 and 2 m over where it stands, scattering every way
  // and climbing to the canopy), then gone quiet for 40 to 70 s.
  defineDecoration({
    id: 'amb-birds', unseen: true, fixed: true,
    emit: [{ every: [7, 19], sound: 'bird-whistle' }, { every: [11, 27], sound: 'bird-trill' }, { every: [16, 38], sound: 'bird-hoot' }],
    startle: {
      radius: 14, rest: [40, 70], sound: 'birds-flush',
      bursts: [
        { type: 'bird', count: 8, at: [0, 0, 1.5], radius: 3, dir: [0, 0, 1], spread: 1, speed: [3, 5.5] },
        { type: 'bird', count: 6, at: [0, 0, 4], radius: 4, dir: [0, 0, 1], spread: 1, speed: [2.5, 4.5] },
      ],
    },
  }),
  defineDecoration({ id: 'amb-frogs', unseen: true, fixed: true, emit: [{ every: [2.5, 7], sound: 'frog-croak' }] }),
  defineDecoration({ id: 'amb-drips', unseen: true, fixed: true, emit: [{ every: [0.9, 3.2], sound: 'cave-drip' }] }),
  // Daylight into the old temple: a slit high in a wall, and the dust in
  // its beam (an unseen emitter on the floor under it; the level's light
  // source is the beam's pool).
  defineDecoration({ id: 'light-slit', model: 'light-slit', fixed: true }),
  defineDecoration({ id: 'shaft-dust', unseen: true, fixed: true, emit: [
    { type: 'shaft-dust', count: 1, every: [0.15, 0.3], at: [0, 0, 0.6], radius: 0.9, speed: [0, 0.05] },
    { type: 'shaft-dust', count: 1, every: [0.15, 0.3], at: [0, 0, 2.2], radius: 0.9, speed: [0, 0.05] },
    { type: 'shaft-dust', count: 1, every: [0.2, 0.4], at: [0, 0, 4], radius: 0.8, speed: [0, 0.05] },
  ] }),
  defineDecoration({ id: 'log', model: 'log', solid: true, height: JUNGLE.log.radius * 1.85, fixed: true }),
  // Mission 0's detail: fallen leaves on the floor, stumps the survey
  // team left clearing their camp, shelf fungus on the big trunks (placed
  // against a face, standing out along its angle), the Massassi's fallen
  // stones and column drums, mossy rocks.
  defineDecoration({ id: 'leaf-litter', model: 'leaf-litter', fixed: true }),
  ...Object.entries(JUNGLE.stumps).map(([id, [r, h]]) => defineDecoration({ id, model: id, solid: true, radius: r, height: h, fixed: true })),
  defineDecoration({ id: 'fungus', model: 'fungus', fixed: true }),
  ...Object.entries(JUNGLE.stones).map(([id, [, , h, t]]) => defineDecoration({ id, model: id, solid: true, height: h + Math.max(0, t), fixed: true })),
  defineDecoration({ id: 'massassi-drum', model: 'massassi-drum', solid: true, height: JUNGLE.drum.radius * 1.8, fixed: true }),
  defineDecoration({ id: 'mossy-rock', model: 'mossy-rock', solid: true, height: 1.4, fixed: true }),
  defineDecoration({ id: 'mossy-rock-small', model: 'mossy-rock-small', solid: true, height: 0.6, fixed: true }),
  defineDecoration({ id: 'boulder-large', model: 'boulder-large', solid: true, height: 1.8 }),
  defineDecoration({ id: 'boulder-small', model: 'boulder-small', solid: true, height: 0.8 }),
  defineDecoration({ id: 'floodlight-tower', model: 'floodlight-tower', solid: true, radius: 0.5, height: 7 }),
  defineDecoration({ id: 'floodlight-tower-worn', model: 'floodlight-tower-worn', solid: true, radius: 0.5, height: 7 }), // Mos Eisley's
  defineDecoration({ id: 'sensor-mast', model: 'sensor-mast', solid: true, radius: 0.45, height: 8.1 }),
  defineDecoration({ id: 'sensor-dish', model: 'sensor-dish', spin: 0.9 }),
  // Mission 3's comm mast (the landmark, on the mesa in the bowl) and the
  // beacons set in the canyon's rock (models/canyon.js).
  defineDecoration({ id: 'comm-mast', model: 'comm-mast', solid: true, radius: 1.5, height: 24, fixed: true }),
  defineDecoration({ id: 'rock-beacon', model: 'rock-beacon', fixed: true }),
  // The prototype's cradle in the test bay, empty.
  defineDecoration({ id: 'test-cradle', model: 'test-cradle', solid: true, fixed: true, height: 7.5 }),
  // The burned Tusken camp: huts burned to their frames, and ash heaps
  // still smouldering, embers lifting off them on the breeze.
  defineDecoration({ id: 'tent-frame-burnt', model: 'tent-frame-burnt', fixed: true }),
  defineDecoration({
    id: 'ash-heap',
    model: 'ash-heap',
    fixed: true,
    emit: [
      { type: 'ember', count: 1, every: [0.3, 0.8], at: [0, 0, 0.22], radius: 0.4, dir: [0, 0, 1], spread: 0.5, speed: [0.4, 1] },
      { type: 'smoulder', count: 1, every: [0.6, 1.2], at: [0, 0, 0.3], radius: 0.3, dir: [0.1, 0, 1], spread: 0.3, speed: [0.2, 0.4] },
    ],
  }),
  // Mos Eisley's domes, on roofs and over round buildings.
  ...DOMES.map((d) => defineDecoration({ id: d.id, model: d.id, solid: true, radius: d.radius, height: d.height })),
  // Fallen in, in the old quarter.
  ...BROKEN_DOMES.map((d) => defineDecoration({ id: d.id, model: d.id, solid: true, radius: d.radius, height: d.height })),
  // The tiled jamb of a Mos Eisley doorway (inside the wall's recess, so it needn't be solid).
  defineDecoration({ id: 'door-jamb', model: 'door-jamb' }),
  // Its bevelled corners on the wall's face, in the wall's plaster (on the wall, so `fixed`).
  ...[...Object.keys(LIP_WALLS).map((s) => `door-lips${s}`), ...Object.keys(LIP_FEET).map((s) => `door-lips-foot${s}`)].map((id) => defineDecoration({ id, model: id, fixed: true })),
  // Round-topped arches: hoods standing out round doors (their legs collide)
  // and the rounded tops of openings, overhead.
  ...ARCH_MODELS.map((d) => defineDecoration({ id: d.id, model: d.id, solid: d.kind === 'hood', fixed: true })),
  // Sloping buttresses against walls (they collide as their footprints).
  ...BUTTRESS_MODELS.map((d) => defineDecoration({ id: d.id, model: d.id, solid: true, fixed: true })),
  // The town kit's models stay where it puts them (`fixed`): against and on
  // walls their radius reaches the roof, which they'd otherwise climb onto.
  // Mos Eisley's cloth awnings: their tops and ends over the kit's slab, and the poles under their fronts.
  ...AWNING_MODELS.map((id) => defineDecoration({ id, model: id, fixed: true })),
  ...AWNING_POLES.map((h) => defineDecoration({ id: poleId(h), model: poleId(h), solid: true, radius: 0.12, height: h, fixed: true })),
  // Tin roofs on Mos Eisley's lean-tos (on the roofs, out of reach).
  ...TIN_MODELS.map((id) => defineDecoration({ id, model: id, fixed: true })),
  // Pipes, conduits, a tank and a box unit on Mos Eisley's walls (against the wall, so not solid).
  ...PIPE_MODELS.map((id) => defineDecoration({ id, model: id, fixed: true })),
  // Under the homestead (models/farm.js): the water pipe's pieces, a floor
  // hatch, the garage's round wall (colliding along its curve, as its
  // lines) and its opening's frame, and the pump, colliding as its plinth, as high as its top.
  ...FARM_MODELS.map((id) => defineDecoration({ id, model: id, fixed: true, ...(id === 'garage-ring' && { solid: true, height: GARAGE_RING.h }) })),
  defineDecoration({ id: 'water-pump', model: 'water-pump', solid: true, height: PUMP.top, fixed: true }),
  // The garage's console, colliding as its desk, as high as its back panel.
  defineDecoration({ id: 'garage-console', model: 'garage-console', solid: true, height: GARAGE_CONSOLE.top, fixed: true }),
  // The kitchen's counters and appliances, colliding as their outlines, the
  // counters as high as their worktops (shots go over them).
  ...COUNTER.lengths.map((l) => defineDecoration({ id: `kitchen-counter-${l}`, model: `kitchen-counter-${l}`, solid: true, height: COUNTER.top, fixed: true })),
  defineDecoration({ id: 'skyhopper', model: 'skyhopper', solid: true, height: SKYHOPPER.height, fixed: true }),
  // The garden's (models/garden.js): grow beds under their lamps,
  // colliding as their troughs (shots go over), and the water tank.
  ...GROW_BED.lengths.map((l) => defineDecoration({ id: `grow-bed-${l}`, model: `grow-bed-${l}`, solid: true, height: GROW_BED.top, fixed: true })),
  defineDecoration({ id: 'garden-tank', model: 'garden-tank', solid: true, height: GARDEN_TANK.top, fixed: true }),
  // The reservoir's (models/reservoir.js): its round pillars; the grates at
  // the light wells' feet, sand trickling through and dust catching the
  // light under them; the Imperials' cables on the floor; and a joint of the
  // water pipe that leaks, dripping onto the walkway.
  defineDecoration({ id: 'res-pillar', model: 'res-pillar', solid: true, radius: RES_PILLAR.r + 0.1, height: RES_PILLAR.h, fixed: true }),
  defineDecoration({
    id: 'well-grate',
    model: 'well-grate',
    fixed: true,
    emit: [
      { type: 'sand-fall', count: 1, every: [0.15, 0.5], at: [0, 0, -0.1], radius: 0.8, dir: [0, 0, -1], spread: 0.2, speed: [0.1, 0.4] },
      { type: 'glint', count: 1, every: [0.1, 0.25], at: [0, 0, -4], radius: 0.9, dir: [0, 0, -1], spread: 1, speed: [0, 0.1] },
    ],
  }),
  ...FLOOR_CABLES.map((l) => defineDecoration({ id: `floor-cable-${l}`, model: `floor-cable-${l}`, fixed: true })),
  defineDecoration({
    id: 'water-pipe-joint-leak',
    model: 'water-pipe-joint',
    fixed: true,
    emit: [{ type: 'drip', count: 1, every: [0.4, 1.1], at: [0, 0.05, -0.22], radius: 0.05, dir: [0, 0, -1], spread: 0.05, speed: [0, 0.1] }],
  }),
  // The workshop pit's (models/workshop.js): the family's speeder, stripped
  // and burnt, still burning in its cockpit and under its hull (small
  // flames, embers, a dark smoke); the tunnel's cave-in, sand trickling
  // from the hole in the ceiling over it.
  defineDecoration({
    id: 'speeder-wreck',
    model: 'speeder-wreck',
    solid: true,
    height: 1.22,
    fixed: true,
    emit: [
      { type: 'flame', count: 1, every: [0.06, 0.14], at: [-0.25, 0, 0.75], radius: 0.35, dir: [0, 0, 1], spread: 0.3, speed: [0.2, 0.6] },
      { type: 'flame', count: 1, every: [0.15, 0.35], at: [-0.95, 0, 0.9], radius: 0.2, dir: [0, 0, 1], spread: 0.3, speed: [0.2, 0.5] },
      { type: 'ember', count: 1, every: [0.15, 0.4], at: [-0.4, 0, 1], radius: 0.4, dir: [0, 0, 1], spread: 0.5, speed: [0.5, 1.2] },
      { type: 'smoulder', count: 1, every: [0.35, 0.6], at: [-0.4, 0, 1.4], radius: 0.3, dir: [0.1, 0, 1], spread: 0.3, speed: [0.3, 0.5] },
    ],
  }),
  defineDecoration({
    id: 'cave-in',
    model: 'cave-in',
    solid: true,
    height: CAVE_IN.h,
    fixed: true,
    emit: [{ type: 'sand-fall', count: 1, every: [0.2, 0.6], at: [-0.6, 0, CAVE_IN.h - 0.1], radius: 0.5, dir: [0, 0, -1], spread: 0.2, speed: [0.1, 0.3] }],
  }),
  // The work yard's (models/yard.js): the farm's generator in the shed
  // (colliding as its skid), the Imperials' lock on the gate's jamb, the
  // staging point's comm unit on its crate.
  defineDecoration({ id: 'farm-generator', model: 'farm-generator', solid: true, height: GENERATOR.skid + 2 * GENERATOR.r, fixed: true }),
  defineDecoration({ id: 'imp-lock', model: 'imp-lock', fixed: true }),
  defineDecoration({ id: 'comm-unit', model: 'comm-unit', fixed: true }),
  // The great dome's porch and hall: its lamps, one shot out, and its door lying where it fell.
  defineDecoration({ id: 'wall-globe', model: 'wall-globe', fixed: true }),
  defineDecoration({ id: 'wall-globe-dead', model: 'wall-globe-dead', fixed: true }),
  defineDecoration({ id: 'door-fallen', model: 'door-fallen', fixed: true }),
  defineDecoration({ id: 'kitchen-appliances', model: 'kitchen-appliances', solid: true, height: APPLIANCES.top, fixed: true }),
  // Things on Mos Eisley's streets: crates, drums, canisters, junk, rubble, scrap, a vaporator.
  ...Object.entries(CLUTTER).map(([id, c]) => defineDecoration({ id, model: id, solid: !!c.solid, radius: c.radius, height: c.height, fixed: true })),
  // The Homestead's vaporators (models/vaporator.js): the courtyard's cluster,
  // its caps, the tall ones on the farm's ground and their humidity sensors,
  // turning in the wind on top of their masts.
  ...Object.entries(VAPORATORS).map(([id, v]) => defineDecoration({ id, model: id, solid: !!v.solid, radius: v.radius, height: v.height, fixed: true })),
  defineDecoration({ id: 'vaporator-sensor', model: 'vaporator-sensor', spin: 0.6, fixed: true }),
  // The courtyard's condenser panel on its wall (solid by its outline).
  defineDecoration({ id: 'condenser-panel', model: 'condenser-panel', solid: true, fixed: true }),
  // An X-34 landspeeder parked on the street, hovering (models/speeder.js),
  // bobbing gently: it collides as its outline, as high as its windscreen.
  defineDecoration({ id: 'landspeeder', model: 'landspeeder', solid: true, height: 1.22, fixed: true, bob: { height: 0.02, period: 3.2 } }),
  // One of its engines, pulled and laid on trestles in the garage's yard (models/garage.js).
  defineDecoration({ id: 'speeder-engine', model: 'speeder-engine', solid: true, radius: ENGINE.r, height: ENGINE.top, fixed: true }),
  // The garage in J (models/garage.js): the speeder the engine came out of,
  // on blocks (still, no bob), the swoop on its hoist, the bench, a pit
  // droid, and the shutter rolled up over the door.
  defineDecoration({ id: 'landspeeder-blocks', model: 'landspeeder-blocks', solid: true, height: 1.22, fixed: true }),
  defineDecoration({ id: 'swoop-hoist', model: 'swoop-hoist', solid: true, height: HOIST.top, fixed: true }),
  defineDecoration({ id: 'workbench', model: 'workbench', solid: true, height: BENCH.top, fixed: true }),
  defineDecoration({ id: 'pit-droid', model: 'pit-droid', solid: true, radius: PIT_DROID.r, height: PIT_DROID.top, fixed: true }),
  defineDecoration({ id: 'shutter-rolled', model: 'shutter-rolled', fixed: true }),
  // Bunks in the spacers' hostel (models/hostel.js), colliding as their outlines.
  ...Object.keys(BUNKS).map((id) => defineDecoration({ id, model: id, solid: true, height: BUNK.top, fixed: true })),
  // The old quarter's: the hermit's candles (models/quarter.js) and a squatter's bedroll.
  defineDecoration({ id: 'candles', model: 'candles', fixed: true }),
  defineDecoration({ id: 'bedroll', model: 'bedroll', fixed: true }),
  // The dewback stable's (models/stable.js): rails between its stalls (colliding as
  // their outline), the posts along its open front, a feed trough, the patrol's
  // saddles on a rack (on a wall, so not solid).
  defineDecoration({ id: 'stall-rails', model: 'stall-rails', solid: true, height: STALL.top, fixed: true }),
  defineDecoration({ id: 'stable-post', model: 'stable-post', solid: true, radius: STABLE_POST.w + 0.03, height: STABLE_POST.h, fixed: true }),
  defineDecoration({ id: 'feed-trough', model: 'feed-trough', solid: true, height: FEED.top, fixed: true }),
  defineDecoration({ id: 'saddle-rack', model: 'saddle-rack', fixed: true }),
  // The squatters' fire in a drum: embers and a thin smoke off it (its flames are the model's).
  defineDecoration({
    id: 'fire-drum',
    model: 'fire-drum',
    solid: true,
    radius: FIRE_DRUM.r + 0.02,
    height: FIRE_DRUM.h,
    fixed: true,
    emit: [
      { type: 'ember', count: 1, every: [0.2, 0.5], at: [0, 0, FIRE_DRUM.h], radius: 0.18, dir: [0, 0, 1], spread: 0.4, speed: [0.4, 1] },
      { type: 'smoke-wisp', count: 1, every: [0.6, 1.2], at: [0, 0, FIRE_DRUM.h + 0.3], radius: 0.1, dir: [0, 0, 1], spread: 0.3, speed: [0.2, 0.4] },
    ],
  }),
  // Docking Bay 87's fittings (models/bay.js): ribs up its wall and pumps (colliding as
  // their outlines), fuel lines down to the pumps, lamps on its rim.
  defineDecoration({ id: 'bay-rib', model: 'bay-rib', solid: true, height: BAY_WALL, fixed: true }),
  defineDecoration({ id: 'bay-fuel-line', model: 'bay-fuel-line', fixed: true }),
  defineDecoration({ id: 'bay-fuel-pump', model: 'bay-fuel-pump', solid: true, height: 1.7, fixed: true }),
  defineDecoration({ id: 'bay-rim-lamp', model: 'bay-rim-lamp', fixed: true }),
  // The derelict bay's: its ribs a tile taller (its pit is deeper), its lamps dead.
  defineDecoration({ id: 'derelict-rib', model: 'derelict-rib', solid: true, height: DERELICT_WALL, fixed: true }),
  defineDecoration({ id: 'bay-rim-lamp-dead', model: 'bay-rim-lamp-dead', fixed: true }),
  // Scaffolding left against its wall and the freighter (models/scaffold.js),
  // colliding as its footprint, as high as its poles.
  ...Object.keys(SCAFFOLDS).map((id) => defineDecoration({ id, model: id, solid: true, height: scaffoldHeight(id), fixed: true })),
  // The freighter's hold (models/hold.js): ribs, panels fallen off the
  // walls and wires hanging from the ceiling's holes, all out of the way;
  // a dead console, solid. The live wires spit sparks.
  ...['hold-rib', 'hold-panel-leaning', 'hold-panel-down'].map((id) => defineDecoration({ id, model: id, fixed: true })),
  ...Object.entries(WIRES).map(([id, w]) => defineDecoration({
    id,
    model: id,
    fixed: true,
    ...(w.spark && { emit: [{ type: 'spark', count: 8, every: [0.8, 3], at: w.spark, radius: 0.05, dir: [0, 0, -1], spread: 0.9, speed: [0.5, 2.5] }] }),
  })),
  defineDecoration({ id: 'hold-console', model: 'hold-console', solid: true, height: CONSOLE.height, fixed: true }),
  // The steelwork under the derelict bay's balcony (models/balcony.js), colliding as its posts' base plates.
  // A junction box on it shorts out now and then, and its cut cable spits sparks.
  defineDecoration({
    id: 'balcony-frame',
    model: 'balcony-frame',
    solid: true,
    height: BALCONY_FRAME.height,
    fixed: true,
    emit: [
      { type: 'spark', count: 16, every: [1, 3.5], at: BALCONY_FRAME.sparks[0], radius: 0.15, dir: [0, 1, 0.3], spread: 0.6, speed: [1.5, 3.5] },
      { type: 'spark', count: 4, every: [0.3, 1.2], at: BALCONY_FRAME.sparks[1], radius: 0.05, dir: [0, 0, -1], spread: 0.9, speed: [0.5, 2] },
    ],
  }),
  // On its floor: big crates (they stack: place one 2 up on another),
  // colliding as their outlines; hoses out from the pumps, underfoot.
  defineDecoration({ id: 'bay-crate-grey', model: 'bay-crate-grey', solid: true, height: 2, fixed: true }),
  defineDecoration({ id: 'bay-crate-tan', model: 'bay-crate-tan', solid: true, height: 2, fixed: true }),
  defineDecoration({ id: 'bay-crate-rust-long', model: 'bay-crate-rust-long', solid: true, height: 1.6, fixed: true }),
  // Bay 86's, prised open by customs (no top: seen from the gate, above), their lids off.
  defineDecoration({ id: 'bay-crate-open-grey', model: 'bay-crate-open-grey', solid: true, height: 2, fixed: true }),
  defineDecoration({ id: 'bay-crate-open-tan', model: 'bay-crate-open-tan', solid: true, height: 2, fixed: true }),
  defineDecoration({ id: 'bay-crate-open-long', model: 'bay-crate-open-long', solid: true, height: 1.6, fixed: true }),
  ...BAY_HOSES.map(({ id }) => defineDecoration({ id, model: id, fixed: true })),
  // Mos Eisley's market (models/market.js): a stall's counter and rack
  // (colliding, as high as the rack), the condenser tower over the water
  // plaza (as its plinth) and the dewback trough.
  defineDecoration({ id: 'market-stall', model: 'market-stall', solid: true, height: 1.45, fixed: true }),
  defineDecoration({ id: 'condenser-tower', model: 'condenser-tower', solid: true, height: TOWER_HEIGHT, fixed: true }),
  defineDecoration({ id: 'water-trough', model: 'water-trough', solid: true, height: 0.75, fixed: true }),
  // Chalmun's cantina (models/cantina.js): the bar (colliding as its
  // counter's lines, only as high as the counter, so shots go over it), the
  // taps' column inside it (as tall as its pipes), stools round it, the
  // booths (colliding round their benches and tables, as high as their
  // backs), the cut front corners' panels, the back-bar's shelves, and the
  // canopy ring round the well over the bar, hanging from the ceiling.
  defineDecoration({ id: 'cantina-bar', model: 'cantina-bar', solid: true, height: BAR.top, fixed: true }),
  defineDecoration({ id: 'cantina-taps', model: 'cantina-taps', solid: true, radius: TAPS.r + 0.05, height: TAPS.pipes, fixed: true }),
  defineDecoration({ id: 'cantina-stool', model: 'cantina-stool', solid: true, radius: 0.26, height: 0.7, fixed: true }),
  defineDecoration({ id: 'cantina-booth', model: 'cantina-booth', solid: true, height: 1.1, fixed: true }),
  defineDecoration({ id: 'cantina-corner', model: 'cantina-corner', solid: true, height: CORNER.h, fixed: true }),
  defineDecoration({ id: 'cantina-shelves', model: 'cantina-shelves', solid: true, height: 2.2, fixed: true }),
  defineDecoration({ id: 'cantina-canopy', model: 'cantina-canopy', fixed: true }),
  // The vestibule's droid detector on its wall, the lit sign over the
  // doorway and the timber frame round it, and bare bulbs hung from ceilings.
  defineDecoration({ id: 'cantina-detector', model: 'cantina-detector', fixed: true }),
  defineDecoration({ id: 'cantina-sign', model: 'cantina-sign', fixed: true }),
  defineDecoration({ id: 'cantina-doorframe', model: 'cantina-doorframe', fixed: true }),
  defineDecoration({ id: 'cantina-lamp', model: 'cantina-lamp', fixed: true }),
  defineDecoration({ id: 'cantina-datapad', model: 'cantina-datapad', fixed: true }),
  // On Mos Eisley's walls and streets after Mark's film stills: a hitching
  // ring and the post the cantina's hangs on (models/ring.js), and the
  // white dome pod by the cantina (models/pod.js), colliding as their
  // cylinders.
  defineDecoration({ id: 'hitching-ring', model: 'hitching-ring', fixed: true }),
  defineDecoration({ id: 'ring-post', model: 'ring-post', solid: true, radius: POST.r, height: POST.h, fixed: true }),
  defineDecoration({ id: 'dome-pod', model: 'dome-pod', solid: true, radius: POD.r, height: POD.h, fixed: true }),
  // Stains lying on floors (models/stains.js): grime, darkening the floor.
  ...STAINS.map(([id]) => defineDecoration({ id, model: id, fixed: true })),
  // The Moldy Crow, hovering (models/crow.js), bobbing gently, drawn at 0.8 of
  // canon size: only its gun pod is low enough to collide (as its outline);
  // you walk under the rest.
  defineDecoration({ id: 'moldy-crow', model: 'moldy-crow', solid: true, height: 8.2, scale: 0.8, fixed: true, bob: { height: 0.04, period: 4, roll: 0.6 } }),
  // The Crow coming in to pick Kyle up: her engines sound from her until she's down (the level's `crow-down`).
  defineDecoration({ id: 'moldy-crow-inbound', model: 'moldy-crow', solid: true, height: 8.2, scale: 0.8, fixed: true, bob: { height: 0.04, period: 4, roll: 0.6 }, emit: [{ every: 1.3, sound: 'crow-engine', unless: 'crow-down' }] }),
  // Ships passing over Corellia's yard (a level's `traffic`): nothing to
  // walk into, and each heard while it's near.
  defineDecoration({ id: 'tie-patrol', model: 'tie-fighter-flying', fixed: true, emit: [{ every: 1.1, sound: 'tie-pass' }] }),
  defineDecoration({ id: 'skyhopper-passing', model: 'skyhopper', fixed: true, emit: [{ every: 1.1, sound: 'hopper-pass' }] }),
  defineDecoration({ id: 'cargo-skiff-passing', model: 'cargo-skiff', fixed: true, bob: { height: 0.05, period: 2.8, roll: 1.5 }, emit: [{ every: 1.5, sound: 'skiff-hum' }] }),
  defineDecoration({ id: 'freighter-passing', model: 'freighter', fixed: true, bob: { height: 0.15, period: 7, roll: 1 }, emit: [{ every: 2.4, sound: 'freighter-drone' }] }),
  // The gutted freighter in the derelict bay (models/freighter.js): the
  // level's tiles are its hold and collide; the model is its outside.
  defineDecoration({ id: 'freighter', model: 'freighter', fixed: true }),
  // The great gantry crane over Mission 5's dry dock (models/crane.js): the
  // level's tiles are its legs; the model is the girders, boom and hook,
  // all overhead.
  // The yard's horn sounds from it now and then, heard along the row.
  defineDecoration({ id: 'great-crane', model: 'great-crane', fixed: true, emit: [{ every: [18, 40], sound: 'yard-horn' }, { every: 4.1, sound: 'crane-motor' }] }),
  // The yard's big pieces (models/yard5.js). The crane way's trestles
  // collide at their feet, under the deck; its spans are overhead.
  defineDecoration({ id: 'crane-way-trestle', model: 'crane-way-trestle', solid: true, height: CRANE_WAY.top - CRANE_WAY.deck - 0.1, fixed: true }),
  ...Object.keys(CRANE_WAY.spans).map((id) => defineDecoration({ id, model: id, fixed: true })),
  // Berth 3's frames collide at their uprights; keel blocks all round.
  ...Object.keys(BERTH_RIB.kinds).map((id) => defineDecoration({ id, model: id, solid: true, height: BERTH_RIB.height, fixed: true })),
  // The rest of Berth 3's ship: the longerons between two rings (overhead
  // or along the chine: not solid), the skin left on a side, the engines.
  ...['berth-stringers', 'berth-stringers-low'].map((id) => defineDecoration({ id, model: id, fixed: true })),
  defineDecoration({ id: 'berth-plating', model: 'berth-plating', solid: true, height: BERTH_RIB.height, fixed: true }),
  defineDecoration({ id: 'berth-engines', model: 'berth-engines', solid: true, height: BERTH_RIB.height, fixed: true }),
  defineDecoration({ id: 'keel-block', model: 'keel-block', solid: true, height: KEEL_BLOCK.height, fixed: true }),
  // A works chimney, smoke rolling off its mouth downwind (east).
  defineDecoration({
    id: 'smokestack',
    model: 'smokestack',
    solid: true,
    height: STACK.height,
    fixed: true,
    emit: [{ type: 'smoke-cloud', count: 1, every: [0.25, 0.5], at: [0, 0, STACK.height + 0.5], radius: STACK.mouth * 0.6, dir: [0.5, 0, 1], spread: 0.3, speed: [1.2, 2.2] }, { every: 4.4, sound: 'works-rumble' }],
  }),
  defineDecoration({ id: 'yard-hoist', model: 'yard-hoist', solid: true, height: YARD_HOIST.top, fixed: true }),
  // The yard's small pieces (models/breakers.js, models/hold.js). The
  // torch is left burning: a spray of sparks off its plasma and the arc's
  // crackle; the flue smokes.
  ...['lamp-post', 'lamp-post-dead'].map((id) => defineDecoration({ id, model: id, solid: true, radius: 0.34, height: LAMP_POST.height, fixed: true })),
  defineDecoration({ id: 'bollard', model: 'bollard', solid: true, radius: BOLLARD.radius, height: BOLLARD.height, fixed: true }),
  defineDecoration({ id: 'plate-stack', model: 'plate-stack', solid: true, height: PLATE_STACK.height, fixed: true }),
  defineDecoration({
    id: 'cutting-torch',
    model: 'cutting-torch',
    solid: true,
    radius: TORCH.radius,
    height: TORCH.height,
    fixed: true,
    emit: [
      { type: 'spark', count: 3, every: [0.05, 0.15], at: TORCH.tip, radius: 0.04, dir: [0.6, 0, -0.5], spread: 0.9, speed: [1, 3] },
      { type: 'spark', count: 18, every: [1.5, 4], at: TORCH.tip, radius: 0.06, dir: [0.5, 0, 0.2], spread: 1.2, speed: [2, 4.5], sound: 'weld-arc' },
    ],
  }),
  ...['hold-rib-wide', 'hold-wires-run', 'deck-edge', 'shack-sign'].map((id) => defineDecoration({ id, model: id, fixed: true })),
  defineDecoration({
    id: 'vent-stack',
    model: 'vent-stack',
    fixed: true,
    emit: [{ type: 'smoke-wisp', count: 1, every: [0.3, 0.7], at: VENT.mouth, radius: 0.1, dir: [0.3, 0, 1], spread: 0.3, speed: [0.3, 0.7] }],
  }),
  // The Jawas' sandcrawler (models/sandcrawler.js): the level's tiles are its
  // hold and collide; the model is its outside. Steam wisps from the vents
  // either side of its door, and every few seconds one hisses out a jet.
  defineDecoration({
    id: 'sandcrawler',
    model: 'sandcrawler',
    fixed: true,
    emit: CRAWLER.vents.flatMap(([x, z]) => {
      const at = [x, CRAWLER.half + 0.2, z];
      return [
        { type: 'steam', count: 3, every: [0.12, 0.25], at, radius: 0.15, dir: [0, 1, 0.5], spread: 0.4, speed: [0.4, 0.8] },
        { type: 'steam', count: 28, every: [3, 8], at, radius: 0.1, dir: [0, 1, 0.15], spread: 0.35, speed: [2, 3.5] },
      ];
    }),
  }),
  // The junk yard's heaps (models/junk-pile.js), colliding as their
  // outlines, as high as their crests, too tall to climb; the yard's
  // smoulder, thin smoke rising off them here and there.
  ...Object.entries(JUNK_PILES).map(([id, p]) =>
    defineDecoration({
      id,
      model: id,
      solid: true,
      height: pileHeight(p),
      fixed: true,
      ...(p.vents.length && { emit: p.vents.map((at) => ({ type: 'smoulder', count: 1, every: [0.3, 0.5], at, radius: 0.3, dir: [0.2, 0, 1], spread: 0.3, speed: [0.2, 0.4] })) }),
    }),
  ),
  // The junk yard's smelter (models/furnace.js), colliding as its outline,
  // as high as its rim: embers off its melt, sparks spitting now and then,
  // and embers where the trickle meets the mould (Mark, 2026-10-31: no
  // flames or smoke, too much).
  defineDecoration({
    id: 'furnace',
    model: 'furnace',
    solid: true,
    height: FURNACE.rim,
    fixed: true,
    emit: [
      ...[-1.1, 0.4].map((x) => ({ type: 'ember', count: 2, every: [0.1, 0.25], at: [x, 0, FURNACE.melt + 0.1], radius: 0.6, dir: [0, 0, 1], spread: 0.5, speed: [0.4, 1.2] })),
      { type: 'spark', count: 6, every: [1.5, 4], at: [0, 0, FURNACE.melt + 0.1], radius: 0.8, dir: [0, 0, 1], spread: 0.7, speed: [1.5, 3] },
      { type: 'ember', count: 1, every: [0.2, 0.5], at: [FURNACE.spout[0], 0, 0.25], radius: 0.1, dir: [0, 0, 1], spread: 0.8, speed: [0.3, 0.8] },
      { every: 3.6, sound: 'furnace-roar' },
    ],
  }),
  // The Jawas' cargo skiff parked in the court (models/skiff.js), hovering
  // and bobbing like the landspeeder: it collides as its hull, as high as its rail.
  defineDecoration({ id: 'cargo-skiff', model: 'cargo-skiff', solid: true, height: SKIFF.rail, fixed: true, bob: { height: 0.03, period: 3.6 } }),
  // The Jawas' droids for sale (models/droids.js), switched off, solid.
  ...Object.entries(DROIDS).map(([id, d]) => defineDecoration({ id, model: id, solid: true, radius: d.radius, height: d.height, fixed: true })),
  // Racks of shelves loaded with wares in the sandcrawler's hold (models/rack.js), colliding as their outlines.
  ...RACKS.map((id) => defineDecoration({ id, model: id, solid: true, radius: 0.8, height: RACK.height, fixed: true })),
  defineDecoration({ id: 'ceiling-lamp', glyph: 'l', sheet: S('ceiling-lamp', 48, 16), hanging: true, fullbright: true }),
  defineDecoration({
    id: 'fuel-barrel',
    glyph: 'f',
    sheet: S('fuel-barrel', 24, 32),
    anims: { idle: { frames: [0] }, death: { frames: [1, 2, 3, 4, 5], fps: 10, fullbright: [0, 1, 2, 3] } },
    solid: true,
    radius: 0.44,
    health: 20,
    bleeds: false,
    explode: { radius: 5.2, damage: 128, sound: 'explode' },
    sounds: { death: 'explode' },
  }),
];
