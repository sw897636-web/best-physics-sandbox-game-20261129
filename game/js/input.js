// Tumbleworks input: mouse tools, dragging, spawning and undo.
// One tool is active at a time; the toolbar sets it. Every mutating action
// pushes an undo snapshot first, so Ctrl+Z / Undo rebuilds the last build.

import { makeBall, makeBox, makePlank, makeWheel, makeRope, makePin, makeSpring, makeHeavyBall, makeCar } from './bodies.js';
import { makePoint, makeStick } from './physics.js';

export const TOOLS = [
  { id: 'grab', name: 'Grab', hint: 'Drag parts around' },
  { id: 'ball', name: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'box', name: 'Crate', hint: 'Click to drop a wooden crate' },
  { id: 'plank', name: 'Plank', hint: 'Drag to lay a plank' },
  { id: 'wheel', name: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', name: 'Rope', hint: 'Drag down to hang a rope' },
  { id: 'spring', name: 'Spring', hint: 'Click two parts to spring them together' },
  { id: 'pin', name: 'Pin', hint: 'Click a part to pin it in place' },
  { id: 'wrecker', name: 'Wrecker', hint: 'Click to hang a swinging wrecking ball' },
  { id: 'car', name: 'Cart', hint: 'Click to drop a little cart' },
  { id: 'erase', name: 'Erase', hint: 'Click a part to remove it' },
];

export class Input {
  constructor(canvas, world, hooks) {
    this.canvas = canvas;
    this.world = world;
    this.hooks = hooks; // { onMutate(), onGrab(), onRelease(), onSpawn(kind) }
    this.tool = 'grab';
    this.mouse = { x: 0, y: 0, down: false, seen: false };
    this.dragPoint = null;
    this.dragAnchor = null; // {x, y} where a drag started (plank / rope)
    this.springFirst = null;
    this.undoStack = [];
    this.setupEvents();
  }

  pushUndo() {
    this.undoStack.push(this.world.snapshot());
    if (this.undoStack.length > 25) this.undoStack.shift();
  }

  undo() {
    const snap = this.undoStack.pop();
    if (!snap) return false;
    this.world.restore(snap);
    return true;
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  setupEvents() {
    const c = this.canvas;
    c.addEventListener('mousedown', (e) => this.onDown(e));
    c.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  onDown(e) {
    const p = this.toWorld(e);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    this.mouse.down = true;
    const tool = this.tool;
    if (tool === 'grab') {
      const pt = this.world.nearestPoint(p.x, p.y, 60);
      if (pt) {
        this.dragPoint = pt;
        if (pt.body) pt.body.sleep = 0;
        this.hooks.onGrab && this.hooks.onGrab();
      }
      return;
    }
    if (tool === 'plank' || tool === 'rope') {
      this.dragAnchor = { x: p.x, y: p.y };
      return;
    }
    if (tool === 'spring') {
      const pt = this.world.nearestPoint(p.x, p.y, 60);
      if (!pt) return;
      if (!this.springFirst) {
        this.springFirst = pt;
        this.hooks.onSpringPick && this.hooks.onSpringPick(pt);
      } else if (pt !== this.springFirst) {
        this.pushUndo();
        this.world.sticks.push(makeSpring(this.springFirst, pt));
        this.springFirst = null;
        this.hooks.onMutate && this.hooks.onMutate();
      }
      return;
    }
    this.spawnAt(tool, p.x, p.y);
  }

  onMove(e) {
    const p = this.toWorld(e);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    this.mouse.seen = true;
    if (this.dragPoint) {
      // Drag with a soft spring: the point chases the mouse.
      const pt = this.dragPoint;
      pt.x += (p.x - pt.x) * 0.35;
      pt.y += (p.y - pt.y) * 0.35;
      pt.px = pt.x;
      pt.py = pt.y;
    }
  }

  onUp(e) {
    const p = this.toWorld(e);
    this.mouse.down = false;
    if (this.dragPoint) {
      this.dragPoint = null;
      this.hooks.onRelease && this.hooks.onRelease();
      return;
    }
    if (this.dragAnchor) {
      const a = this.dragAnchor;
      this.dragAnchor = null;
      const dx = p.x - a.x;
      const dy = p.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 12) return;
      this.pushUndo();
      if (this.tool === 'plank') {
        const angle = Math.atan2(dy, dx);
        const mx = (a.x + p.x) / 2;
        const my = (a.y + p.y) / 2;
        this.world.addBody(makePlank(mx, my, Math.min(260, len), angle));
      } else if (this.tool === 'rope') {
        const segments = Math.max(3, Math.min(14, Math.round(len / 16)));
        this.world.addBody(makeRope(a.x, a.y, segments, len / segments));
      }
      this.hooks.onMutate && this.hooks.onMutate();
    }
  }

  spawnAt(tool, x, y) {
    const world = this.world;
    if (tool === 'erase') {
      const pt = world.nearestPoint(x, y, 70);
      if (pt && pt.body) {
        this.pushUndo();
        world.removeBody(pt.body);
        this.hooks.onMutate && this.hooks.onMutate();
      }
      return;
    }
    if (tool === 'pin') {
      const pt = world.nearestPoint(x, y, 40);
      if (pt) {
        this.pushUndo();
        pt.pinned = !pt.pinned;
        if (pt.pinned) { pt.savedInvMass = pt.invMass; pt.invMass = 0; }
        else { pt.invMass = pt.savedInvMass ?? pt.invMass; }
        this.hooks.onMutate && this.hooks.onMutate();
      } else {
        this.pushUndo();
        world.addBody(makePin(x, y));
        this.hooks.onMutate && this.hooks.onMutate();
      }
      return;
    }
    this.pushUndo();
    let body = null;
    if (tool === 'ball') body = makeBall(x, y, 18, 'rubber');
    else if (tool === 'box') body = makeBox(x, y, 46, 46, 'wood');
    else if (tool === 'wheel') body = makeWheel(x, y, 26);
    else if (tool === 'car') body = makeCar(x, y);
    else if (tool === 'wrecker') {
      // A heavy ball hung from a rope anchored where you clicked.
      const anchor = makePin(x, y);
      world.addBody(anchor);
      const ball = makeHeavyBall(x, y + 150, 26);
      world.addBody(ball);
      const ropePts = [];
      const sticks = [];
      let prev = anchor.points[0];
      for (let i = 1; i <= 8; i++) {
        const rp = makePoint(x, y + (150 / 8) * i, 3, 'wood');
        ropePts.push(rp);
        sticks.push(makeStick(prev, rp, 'rope'));
        prev = rp;
      }
      sticks.push(makeStick(prev, ball.points[0], 'rope'));
      world.addBody({ kind: 'rope', material: 'wood', label: 'Rope', points: ropePts, sticks, extra: {} });
      this.hooks.onMutate && this.hooks.onMutate();
      this.hooks.onSpawn && this.hooks.onSpawn('wrecker');
      return;
    }
    if (body) {
      world.addBody(body);
      this.hooks.onMutate && this.hooks.onMutate();
      this.hooks.onSpawn && this.hooks.onSpawn(tool);
    } else {
      this.undoStack.pop(); // nothing spawned: drop the snapshot
    }
  }
}
