// Tumbleworks screenshot scenes behind ?shot=cover|collapse|bridge|challenge.
// Each one builds a real scene from the game's own builders, then plays the
// physics forward a fixed number of 1/120 s steps, so the frame is what a
// short session really looks like and the same shot always gives the same frame.

import { STEP } from './physics.js';
import { makeHeavyBall, makeTower, makeBridge, makeCar } from './bodies.js';

function runSteps(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) world.step(STEP);
}

/**
 * Stage the named scene on `game` ({ world, challenge, particles }) and
 * return { paused: true } so the live loop holds the frame for the screenshot.
 */
export function stageShot(name, game) {
  const world = game.world;
  const challenge = game.challenge;
  if (name === 'collapse') {
    challenge.setMode('sandbox');
    world.clear();
    const G = world.groundY;
    makeTower(world, 980, G, 5);
    // A heavy ball dropped onto the tower from above, smashing down
    // through the crates.
    const ball = makeHeavyBall(980, G - 420, 26);
    world.addBody(ball);
    world.addBody(makeCar(150, G - 28)); // wheels on the ground
    runSteps(world, 1.15); // let the wrecker bite so the tower is visibly falling
    game.spawnDustFromImpacts();
    return { paused: true, note: 'tower mid-collapse' };
  }
  if (name === 'bridge') {
    challenge.setMode('bridge');
    makeBridge(world, 560, 760, world.groundY - 6, 7);
    challenge.rollCar();
    runSteps(world, 1.9);
    game.spawnDustFromImpacts();
    return { paused: true, note: 'cart crossing the sagging bridge' };
  }
  if (name === 'challenge') {
    challenge.setMode('topple');
    // Aim 136 px above the star to compensate the gravity drop over the
    // 890 px flight; 0.3 s of flight catches the ball clearly mid-air.
    challenge.fireCannon(980, world.groundY - 265 - 136);
    runSteps(world, 0.3); // ball mid-flight, closing on the tower
    game.spawnDustFromImpacts();
    return { paused: true, note: 'cannon ball in flight at the star tower' };
  }
  // cover (default): the full sandbox, played forward so everything is moving.
  challenge.setMode('sandbox');
  runSteps(world, 2.5);
  game.spawnDustFromImpacts();
  return { paused: true, note: 'sandbox in motion' };
}
