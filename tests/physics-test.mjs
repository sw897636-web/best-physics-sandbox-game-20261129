// Dev-only physics checks (not part of the submitted game).
import { World, STEP } from '../game/js/physics.js';
import { makeTower, makeBall, makeWheel, makeBridge, makeCar } from '../game/js/bodies.js';
function step(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) world.step(STEP);
}
// Test 1: tower stands still for 10 s (max drift of any point, NaN = fail).
{
  const w = new World(1280, 720, 640);
  makeTower(w, 980, 640, 5);
  const start = w.points.map(p => [p.x, p.y]);
  step(w, 10);
  let maxDrift = 0, nan = false;
  w.points.forEach((p, i) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) nan = true;
    const d = Math.hypot(p.x - start[i][0], p.y - start[i][1]);
    if (d > maxDrift) maxDrift = d;
  });
  console.log('TEST tower-stands-10s:', nan ? 'NaN FAIL' : 'max drift = ' + maxDrift.toFixed(2) + ' px ' + (maxDrift < 25 ? 'PASS' : 'FAIL'));
}
// Test 2: a cannon ball fired at the STAR knocks it off (the challenge goal).
{
  const w = new World(1280, 720, 640);
  const tower = makeTower(w, 980, 640, 5);
  const star = tower[tower.length - 1];
  const starStart = star.points.map(p => [p.x, p.y]);
  // Fire from close range, aimed slightly above the star to beat gravity drop.
  const ball = makeBall(700, 330, 20, 'rubber');
  const dx = 980 - 700, dy = 340 - 330, d = Math.hypot(dx, dy);
  ball.points[0].px = ball.points[0].x - (dx / d) * 900 * STEP;
  ball.points[0].py = ball.points[0].y - (dy / d) * 900 * STEP;
  w.addBody(ball);
  step(w, 2);
  let moved = 0;
  star.points.forEach((p, i) => {
    if (Math.hypot(p.x - starStart[i][0], p.y - starStart[i][1]) > 30) moved++;
  });
  console.log('TEST cannon-knocks-star-off: star points moved >30px =', moved, moved >= 3 ? 'PASS' : 'FAIL');
}
// Test 3: wheel rolls right and stays on the ground.
{
  const w = new World(1280, 720, 640);
  const wheel = makeWheel(300, 640 - 26, 26);
  for (const p of wheel.points) p.px = p.x - 5;
  w.addBody(wheel);
  step(w, 2);
  const cx = wheel.points.reduce((s, p) => s + p.x, 0) / wheel.points.length;
  const cy = wheel.points.reduce((s, p) => s + p.y, 0) / wheel.points.length;
  console.log('TEST wheel-rolls: centre x =', cx.toFixed(0), '(started 300), y =', cy.toFixed(0), '(ground 614)', cx > 500 && cy > 590 && cy < 640 ? 'PASS' : 'FAIL');
}
// Test 4: bridge holds a car (car stays above the gap, does not fall through).
{
  const w = new World(1280, 720, 640);
  makeBridge(w, 560, 760, 640 - 6, 7);
  step(w, 1.5);
  const car = makeCar(480, 640 - 28);
  for (const p of car.points) p.px = p.x - 4;
  w.addBody(car);
  step(w, 2.5);
  const cx = car.points.reduce((s, p) => s + p.x, 0) / car.points.length;
  const cy = car.points.reduce((s, p) => s + p.y, 0) / car.points.length;
  console.log('TEST bridge-holds-car: car centre x =', cx.toFixed(0), 'y =', cy.toFixed(0), '(gap 560-760, ground 640)', cx > 600 && cy < 660 ? 'PASS' : 'FAIL');
}
// Test 5: ball bounces and comes to rest on the ground.
{
  const w = new World(1280, 720, 640);
  const ball = makeBall(400, 200, 18, 'rubber');
  w.addBody(ball);
  step(w, 3);
  const p = ball.points[0];
  const speed = Math.hypot(p.x - p.px, p.y - p.py) / STEP;
  console.log('TEST ball-rests: y =', p.y.toFixed(1), '(ground 622), speed =', speed.toFixed(1), 'px/s', Math.abs(p.y - 622) < 3 && speed < 60 ? 'PASS' : 'FAIL');
}
// Test 6: the 3rd cannon shot gets its flight time — no instant loss.
// Drives the real Challenge (fireCannon + updateTopple), not just World.step:
// the old Test 2 only stepped the world, which is why it never caught the
// one-frame loss after the 3rd shot.
{
  const { Challenge } = await import('../game/js/challenge.js');
  const w = new World(1280, 720, 640);
  const ch = new Challenge(w, {});
  ch.setMode('topple');
  // Fire all 3 shots straight up: a clean miss of the tower, so the star
  // stays and the only way to lose is the shotsLeft clock.
  for (let i = 0; i < 3; i++) ch.fireCannon(90, 100);
  const stepCh = (seconds) => {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i++) { w.step(STEP); ch.update(); }
  };
  stepCh(0.5); // the last ball is still flying: must NOT be lost yet
  const early = ch.state;
  stepCh(2.0); // grace (1.5 s) expired, star still stands: now lost
  console.log('TEST third-shot-grace: state after 0.5s =', early, ', after 2.5s =', ch.state, early === 'playing' && ch.state === 'lost' ? 'PASS' : 'FAIL');
}
