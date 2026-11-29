// Tumbleworks challenges: goals beyond free play, with a fail and retry loop.
// Topple: knock the golden star off its tower with 3 cannon shots.
// Bridge: span the chasm, then roll the cart across.

import { makeBall, makeBox, makeTower, makeBridge, makeCar } from './bodies.js';

export const MODES = [
  { id: 'sandbox', name: 'Sandbox', hint: 'Free play — build anything' },
  { id: 'topple', name: 'Topple Challenge', hint: 'Knock the star down in 3 shots' },
  { id: 'bridge', name: 'Bridge Challenge', hint: 'Span the gap, then roll across' },
];

export class Challenge {
  constructor(world, hooks) {
    this.world = world;
    this.hooks = hooks; // { onWin(score), onLose(), onEvent(text) }
    this.mode = 'sandbox';
    this.state = 'idle'; // idle | playing | won | lost
    this.shotsLeft = 3;
    this.score = 0;
    this.blocksToppled = 0;
    this.star = null;
    this.starStartY = 0;
    this.towerBodies = [];
    this.gap = null; // {x0, x1} for bridge mode
    this.car = null;
    this.carStartX = 0;
    this.message = '';
    this.lastShotTime = 0; // world.time of the most recent cannon shot (for the loss grace period)
  }

  setMode(mode) {
    this.mode = mode;
    this.state = 'idle';
    this.score = 0;
    this.blocksToppled = 0;
    this.message = '';
    this.gap = null;
    this.car = null;
    this.star = null;
    this.towerBodies = [];
    const world = this.world;
    world.gap = null;
    world.clear();
    if (mode === 'topple') this.setupTopple();
    else if (mode === 'bridge') this.setupBridge();
    else this.setupSandbox();
    this.state = 'playing';
  }

  setupSandbox() {
    // A starter scene: a small tower, a bridge over a pond dip, a cart, some balls.
    const world = this.world;
    const G = world.groundY;
    this.towerBodies = makeTower(world, 1020, G, 5);
    makeBridge(world, 380, 620, G - 60, 6);
    world.addBody(makeCar(120, G - 28));
    world.addBody(makeBall(200, 200, 18, 'rubber'));
    world.addBody(makeBall(280, 120, 14, 'rubber'));
    world.addBody(makeBox(700, 300, 46, 46, 'wood'));
    world.addBody(makeBox(760, 200, 46, 46, 'stone'));
  }

  setupTopple() {
    const world = this.world;
    const G = world.groundY;
    this.shotsLeft = 3;
    this.towerBodies = makeTower(world, 980, G, 5);
    this.star = this.towerBodies[this.towerBodies.length - 1];
    this.starStartY = this.star.points[0].y;
    this.message = 'Knock the golden star off the tower — 3 cannon shots!';
    // A cannon on the left.
    this.cannon = { x: 90, y: G - 30 };
  }

  setupBridge() {
    const world = this.world;
    const G = world.groundY;
    this.gap = { x0: 560, x1: 760 };
    world.gap = this.gap; // the ground has a chasm here: fall in and you lose
    this.message = 'Build a bridge across the gap, then press Roll!';
    this.car = null;
  }

  /** Fire a cannon ball from the cannon toward (x, y). Returns false when out of shots. */
  fireCannon(x, y) {
    if (this.mode !== 'topple' || this.state !== 'playing' || this.shotsLeft <= 0) return false;
    const c = this.cannon;
    const dx = x - c.x;
    const dy = y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = 2000; // drop over the 890 px to the tower is ~136 px: aim a touch above the star
    const ball = makeBall(c.x + (dx / d) * 40, c.y + (dy / d) * 40, 20, 'rubber');
    ball.points[0].px = ball.points[0].x - (dx / d) * speed * (1 / 120);
    ball.points[0].py = ball.points[0].y - (dy / d) * speed * (1 / 120);
    this.world.addBody(ball);
    this.lastShotTime = this.world.time;
    this.shotsLeft -= 1;
    this.hooks.onEvent && this.hooks.onEvent(this.shotsLeft > 0 ? `${this.shotsLeft} shots left` : 'Last shot!');
    return true;
  }

  /** Roll the cart across the gap in bridge mode. */
  rollCar() {
    if (this.mode !== 'bridge' || this.state !== 'playing') return false;
    const world = this.world;
    const G = world.groundY;
    this.car = makeCar(480, G - 28); // wheels resting on the ground
    // Give it a push to the right.
    for (const p of this.car.points) {
      p.px = p.x - 4;
    }
    this.carStartX = 480;
    world.addBody(this.car);
    this.message = 'Rolling! Get the cart to the far side.';
    return true;
  }

  update() {
    if (this.state !== 'playing') return;
    if (this.mode === 'topple') this.updateTopple();
    else if (this.mode === 'bridge') this.updateBridge();
  }

  updateTopple() {
    // Count tower blocks that have fallen well below their start.
    let toppled = 0;
    for (const b of this.towerBodies) {
      if (b.kind === 'star') continue;
      const cy = b.points.reduce((s, p) => s + p.y, 0) / b.points.length;
      if (cy > this.world.groundY - 60) toppled++;
    }
    this.blocksToppled = toppled;
    const star = this.star;
    if (!star) return;
    const sy = star.points[0].y;
    // The star has fallen: it dropped a long way from its perch.
    if (sy > this.starStartY + 120) {
      this.state = 'won';
      this.score = 100 + this.shotsLeft * 50 + toppled * 10;
      this.hooks.onWin && this.hooks.onWin(this.score);
      this.message = `Star down! Score ${this.score} — ${this.shotsLeft} shots to spare.`;
      return;
    }
    if (this.shotsLeft <= 0 && this.world.time - this.lastShotTime > 1.5) {
      // The last ball needs ~0.45 s of flight before the loss can be judged;
      // without the grace period the challenge was lost one frame after the 3rd shot.
      this.shotsLeft = -1; // only count the loss once
      this.state = 'lost';
      this.hooks.onLose && this.hooks.onLose();
      this.message = 'Out of shots — the star still stands. Try again!';
    }
  }

  updateBridge() {
    if (!this.car) return;
    const pts = this.car.points;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    if (cx > this.gap.x1 + 60 && cy < this.world.groundY - 10) {
      this.state = 'won';
      this.score = 100;
      this.hooks.onWin && this.hooks.onWin(this.score);
      this.message = 'Across! The bridge held. Score 100.';
    } else if (cy > this.world.groundY + 40 || cx < this.carStartX - 80) {
      this.state = 'lost';
      this.hooks.onLose && this.hooks.onLose();
      this.message = 'The cart fell in the gap. Rebuild and try again!';
    }
  }

  /** After Input.undo() restores a snapshot, world.restore() rebuilds brand-new
    * body/point objects, so Challenge's cached references go stale. Re-find them
    * from the rebuilt world. Call after every successful input.undo(). */
  resyncAfterUndo() {
    if (this.mode === 'topple' || this.mode === 'sandbox') {
      this.towerBodies = this.world.bodies.filter((b) => b.kind === 'box' || b.kind === 'star');
      this.star = this.world.bodies.find((b) => b.kind === 'star') || null;
    } else if (this.mode === 'bridge') {
      this.car = this.world.bodies.find((b) => b.kind === 'car') || null;
    }
  }

  retry() {
    this.setMode(this.mode);
  }
}
