import { defineNpc } from '../../engine/defs.js';

// Small wildlife: shy friendlies that potter about and dart off when Kyle
// comes near, then settle where they stop. Not solid (you walk over them)
// and they can't be shot, so your aim never locks on to them. The sheets are
// generated (tools/art/sprites/critters.js) at twice the texel size and
// drawn at 0.75 (the lizard about 50 cm nose to tail, the scurrier 30 cm, so
// they read at a few metres): the walk from five sides, four frames each (front 0-3, front
// three-quarter 4-7, side 8-11, back three-quarter 12-15, back 16-19), then
// standing from the five sides (20-24).
const walkViews = { frontSide: [4, 5, 6, 7], side: [8, 9, 10, 11], backSide: [12, 13, 14, 15], back: [16, 17, 18, 19] };
const standViews = { frontSide: [21], side: [22], backSide: [23], back: [24] };

function critter({ id, name, frameWidth, frameHeight, height, speed, fleeSpeed, shy, fleeDistance, idleTime, walkFps, runFps, startle }) {
  return defineNpc({
    id,
    name,
    sheet: { src: `assets/sprites/npcs/${id}.png`, frameWidth, frameHeight },
    scale: 0.75,
    solid: false,
    radius: 0.25,
    height,
    wander: 3,
    speed,
    idleTime,
    shy,
    fleeSpeed,
    fleeDistance,
    mass: 5,
    anims: {
      idle: { frames: [20], fps: 1, loop: true, views: standViews },
      walk: { frames: [0, 1, 2, 3], fps: walkFps, views: walkViews },
      flee: { frames: [0, 1, 2, 3], fps: runFps, views: walkViews },
    },
    sounds: { startle },
  });
}

export default [
  // Basks still for long spells, then a short dash; bolts fast and far.
  critter({
    id: 'lizard', name: 'LIZARD', frameWidth: 48, frameHeight: 24, height: 0.3,
    speed: 1.5, idleTime: [4, 10], walkFps: 10, runFps: 20,
    shy: 5, fleeSpeed: 8, fleeDistance: 11, startle: 'critter-scuttle',
  }),
  // Busier: snuffles about, short trots, a squeak when it runs.
  critter({
    id: 'scurrier', name: 'SCURRIER', frameWidth: 40, frameHeight: 28, height: 0.4,
    speed: 1.8, idleTime: [1.5, 4], walkFps: 9, runFps: 16,
    shy: 4, fleeSpeed: 7, fleeDistance: 10, startle: 'critter-squeak',
  }),
];
