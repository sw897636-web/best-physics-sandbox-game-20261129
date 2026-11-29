// Tumbleworks body factories: every buildable part is points joined by sticks.
// A body is { kind, material, label, points, sticks, extra } and the World owns it.

import { makePoint, makeStick } from './physics.js';

function boxSticks(pts) {
  // 4 corners + 2 diagonals: a box that keeps its shape under load.
  const [a, b, c, d] = pts;
  const sticks = [
    makeStick(a, b, 'rigid'), makeStick(b, c, 'rigid'),
    makeStick(c, d, 'rigid'), makeStick(d, a, 'rigid'),
    makeStick(a, c, 'rigid'), makeStick(b, d, 'rigid'),
  ];
  for (let i = 0; i < 4; i++) sticks[i].edge = true;
  return sticks;
}

export function makeBall(x, y, r = 18, material = 'rubber') {
  const p = makePoint(x, y, r, material);
  return { kind: 'ball', material, label: 'Ball', points: [p], sticks: [], extra: { r } };
}

export function makeHeavyBall(x, y, r = 26) {
  const p = makePoint(x, y, r, 'metal');
  p.invMass = p.invMass / 4; // four times the heft of its size
  return { kind: 'wrecker', material: 'metal', label: 'Wrecking Ball', points: [p], sticks: [], extra: { r } };
}

export function makeBox(x, y, w = 46, h = 46, material = 'wood') {
  const hw = w / 2;
  const hh = h / 2;
  const r = 2; // corner points sit on the edges: a small radius keeps stacks flush
  const pts = [
    makePoint(x - hw, y - hh, r, material),
    makePoint(x + hw, y - hh, r, material),
    makePoint(x + hw, y + hh, r, material),
    makePoint(x - hw, y + hh, r, material),
  ];
  for (const pt of pts) pt.collideR = 0; // sharp corners: points, not circles
  return { kind: 'box', material, label: 'Crate', points: pts, sticks: boxSticks(pts), extra: { w, h } };
}

export function makePlank(x, y, len = 150, angle = 0, material = 'wood') {
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const a = makePoint(x - dx, y - dy, 2, material);
  const b = makePoint(x + dx, y + dy, 2, material);
  a.collideR = 0; // sharp ends: collide as points, not circles
  b.collideR = 0;
  const stick = makeStick(a, b, 'rigid');
  stick.edge = true;
  return { kind: 'plank', material, label: 'Plank', points: [a, b], sticks: [stick], extra: { len } };
}

export function makeWheel(x, y, r = 26) {
  const hub = makePoint(x, y, 6, 'metal');
  hub.collideR = 0; // internal hub: only the rim collides
  const rim = [];
  const sticks = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = makePoint(x + Math.cos(a) * r, y + Math.sin(a) * r, 7, 'rubber');
    rim.push(p);
    sticks.push(makeStick(hub, p, 'rigid'));
  }
  for (let i = 0; i < n; i++) {
    const s = makeStick(rim[i], rim[(i + 1) % n], 'rigid');
    s.edge = true;
    sticks.push(s);
  }
  return { kind: 'wheel', material: 'rubber', label: 'Wheel', points: [hub, ...rim], sticks, extra: { r } };
}

export function makeRope(x, y, segments = 8, segLen = 16, anchor = null) {
  const points = [];
  const sticks = [];
  let prev = anchor;
  for (let i = 0; i < segments; i++) {
    const p = makePoint(x, y + i * segLen, 3, 'wood');
    points.push(p);
    if (prev) {
      const s = makeStick(prev, p, 'rope');
      sticks.push(s);
    }
    prev = p;
  }
  return { kind: 'rope', material: 'wood', label: 'Rope', points, sticks, extra: { segments } };
}

export function makePin(x, y) {
  const p = makePoint(x, y, 4, 'metal', true);
  return { kind: 'pin', material: 'metal', label: 'Pin', points: [p], sticks: [], extra: {} };
}

export function makeSpring(a, b) {
  const s = makeStick(a, b, 'spring', 1);
  return s;
}

/** A little car: a plank chassis on two wheels. Returns one body. */
export function makeCar(x, y) {
  const wheelR = 20;
  const body = makeWheel(x - 34, y + 8, wheelR);
  const wheel2 = makeWheel(x + 34, y + 8, wheelR);
  const chassis = makePlank(x, y - 14, 110, 0, 'metal');
  const pts = [...body.points, ...wheel2.points, ...chassis.points];
  const sticks = [
    ...body.sticks, ...wheel2.sticks, ...chassis.sticks,
    makeStick(chassis.points[0], body.points[0], 'rigid'),
    makeStick(chassis.points[1], wheel2.points[0], 'rigid'),
    makeStick(chassis.points[0], wheel2.points[0], 'rigid'),
    makeStick(chassis.points[1], body.points[0], 'rigid'),
  ];
  return { kind: 'car', material: 'metal', label: 'Cart', points: pts, sticks, extra: { wheelR } };
}

/** A golden star: 5 points in a star, held by sticks, on top of a tower. */
export function makeStar(x, y, r = 22) {
  const pts = [];
  const sticks = [];
  const centre = makePoint(x, y, 6, 'star');
  centre.collideR = 0;
  pts.push(centre);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    const p = makePoint(x + Math.cos(a) * r, y + Math.sin(a) * r, 5, 'star');
    p.collideR = 0;
    pts.push(p);
    sticks.push(makeStick(centre, p, 'rigid'));
  }
  for (let i = 1; i <= 5; i++) {
    const s = makeStick(pts[i], pts[(i % 5) + 1], 'rigid');
    s.edge = true;
    sticks.push(s);
  }
  return { kind: 'star', material: 'star', label: 'Golden Star', points: pts, sticks, extra: { r } };
}

/** A tower of crates, `rows` high, centred at x, standing on groundY. */
export function makeTower(world, x, groundY, rows = 5) {
  const bodies = [];
  const w = 46;
  const spacing = 48; // box height + the 2 px a resting corner point stands off
  for (let row = 0; row < rows; row++) {
    const y = groundY - 23 - row * spacing;
    const b = makeBox(x, y, w, 46, 'wood'); // all wood: stone's extra density sinks into the crate below
    bodies.push(world.addBody(b));
  }
  const topY = groundY - 46 - (rows - 1) * spacing; // top edge of the top crate
  const star = makeStar(x, topY - 5 - 22); // star tip rests 5 px above the crate
  bodies.push(world.addBody(star));
  return bodies;
}

/** A rope bridge across a gap: two ropes with planks hung between them. */
export function makeBridge(world, x0, x1, y, planks = 7) {
  const bodies = [];
  const step = (x1 - x0) / planks;
  let prevLeft = null;
  let prevRight = null;
  const leftPts = [];
  const rightPts = [];
  for (let i = 0; i <= planks; i++) {
    const x = x0 + i * step;
    const sag = Math.sin((i / planks) * Math.PI) * 26;
    const lp = makePoint(x, y + sag, 3, 'wood');
    const rp = makePoint(x, y + sag, 3, 'wood');
    leftPts.push(lp);
    rightPts.push(rp);
    if (prevLeft) {
      const s1 = makeStick(prevLeft, lp, 'rope');
      const s2 = makeStick(prevRight, rp, 'rope');
      bodies.push({ kind: 'rope-seg', material: 'wood', label: 'Bridge Rope', points: [], sticks: [s1, s2], extra: {} });
    }
    prevLeft = lp;
    prevRight = rp;
  }
  // Anchor the ends to the cliffs.
  leftPts[0].pinned = true; leftPts[0].invMass = 0;
  rightPts[0].pinned = true; rightPts[0].invMass = 0;
  leftPts[planks].pinned = true; leftPts[planks].invMass = 0;
  rightPts[planks].pinned = true; rightPts[planks].invMass = 0;
  // Planks laid across the two ropes.
  const plankBodies = [];
  for (let i = 0; i < planks; i++) {
    const mx = (leftPts[i].x + leftPts[i + 1].x) / 2;
    const my = (leftPts[i].y + leftPts[i + 1].y) / 2;
    const p = makePlank(mx, my, step + 14, 0, 'wood');
    // Tie each plank end to the rope points beside it.
    p.sticks.push(makeStick(p.points[0], leftPts[i], 'rigid'));
    p.sticks.push(makeStick(p.points[1], rightPts[i + 1], 'rigid'));
    plankBodies.push(p);
  }
  const ropeBody = { kind: 'bridge', material: 'wood', label: 'Bridge', points: [...leftPts, ...rightPts], sticks: bodies.flatMap((b) => b.sticks), extra: {} };
  world.addBody(ropeBody);
  for (const p of plankBodies) world.addBody(p);
  return { ropeBody, plankBodies };
}
