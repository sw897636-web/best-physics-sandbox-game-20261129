// Tumbleworks physics: a verlet engine.
// Points carry position and previous position (velocity is implicit). Bodies are
// built from points joined by sticks (rigid), springs (soft) and ropes
// (max-distance only). The step runs on a fixed 1/120 s timestep with 24
// constraint iterations, per-material friction and restitution, and a settle
// phase that damps bodies at rest so towers stand still until struck.

export const STEP = 1 / 120;
export const ITERATIONS = 24;

export const MATERIALS = {
  wood:   { friction: 0.55, restitution: 0.08, density: 1.0 },
  metal:  { friction: 0.30, restitution: 0.22, density: 2.6 },
  rubber: { friction: 0.95, restitution: 0.55, density: 0.9 },
  glass:  { friction: 0.15, restitution: 0.30, density: 0.8 },
  stone:  { friction: 0.65, restitution: 0.04, density: 2.2 },
  star:   { friction: 0.40, restitution: 0.10, density: 0.2 }, // light: must not sink into the crate it perches on
};

let nextBodyId = 1;
let nextPointId = 1;

export function makePoint(x, y, radius, material, pinned = false) {
  const m = MATERIALS[material] || MATERIALS.wood;
  return {
    id: nextPointId++,
    x, y, px: x, py: y,
    r: radius,
    collideR: radius, // point-vs-point radius; sharp corners set this to 0
    pinned,
    invMass: pinned ? 0 : 1 / Math.max(0.05, m.density * (radius * radius) / 100),
    friction: m.friction,
    restitution: m.restitution,
    material,
    body: null,
    sleeping: false,
  };
}

/** A distance constraint between two points. type: 'rigid' | 'spring' | 'rope'. */
export function makeStick(a, b, type = 'rigid', stiffness = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, type, stiffness,
    rest: Math.hypot(dx, dy),
    edge: false, // true when this stick is a solid edge other points collide with
  };
}

export class World {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.gravity = 1400;
    this.gap = null; // {x0, x1}: a chasm in the ground (bridge challenge)
    this.points = [];
    this.sticks = [];
    this.bodies = [];
    this.time = 0;
    this.impacts = []; // {x, y, speed} filled each step for sound/particles
    this.accumulator = 0;
  }

  addBody(body) {
    body.id = nextBodyId++;
    body.sleep = 0;
    for (const p of body.points) {
      p.body = body;
      this.points.push(p);
    }
    for (const s of body.sticks) this.sticks.push(s);
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const ps = new Set(body.points);
    this.points = this.points.filter((p) => !ps.has(p));
    this.sticks = this.sticks.filter((s) => !ps.has(s.a) && !ps.has(s.b));
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  clear() {
    this.points = [];
    this.sticks = [];
    this.bodies = [];
  }

  /** Advance the world by `dt` seconds of wall time (fixed-step accumulator). */
  advance(dt) {
    this.accumulator = Math.min(this.accumulator + dt, STEP * 6);
    while (this.accumulator >= STEP) {
      this.step(STEP);
      this.accumulator -= STEP;
    }
  }

  step(dt) {
    this.time += dt;
    this.impacts.length = 0;
    const g = this.gravity * dt * dt;
    for (const p of this.points) {
      if (p.pinned) continue;
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    // Interleave the collisions with the constraint iterations: a contact
    // resolved once per step, after all sticks, fights the sticks and pumps
    // energy into a stack. Resolving contacts as the sticks converge keeps
    // a tower standing.
    for (let i = 0; i < ITERATIONS; i++) {
      this.solveSticks();
      if (i === 2 || i === 5 || i === 8) this.collide();
    }
    this.collide();
    this.settle();
  }

  solveSticks() {
    for (const s of this.sticks) {
      const a = s.a;
      const b = s.b;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      dx /= dist;
      dy /= dist;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      if (s.type === 'rope') {
        if (dist <= s.rest) continue;
        const diff = (dist - s.rest) / w;
        a.x += dx * diff * a.invMass;
        a.y += dy * diff * a.invMass;
        b.x -= dx * diff * b.invMass;
        b.y -= dy * diff * b.invMass;
      } else if (s.type === 'spring') {
        // Soft: move only part-way, and damp the relative velocity along the axis.
        const k = 0.12 * s.stiffness;
        const diff = (dist - s.rest) * k / w;
        a.x += dx * diff * a.invMass;
        a.y += dy * diff * a.invMass;
        b.x -= dx * diff * b.invMass;
        b.y -= dy * diff * b.invMass;
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const damp = 0.02 * ((rvx * dx + rvy * dy) / w);
        a.px += dx * damp * a.invMass;
        a.py += dy * damp * a.invMass;
        b.px -= dx * damp * b.invMass;
        b.py -= dy * damp * b.invMass;
      } else {
        const diff = (dist - s.rest) / w;
        a.x += dx * diff * a.invMass;
        a.y += dy * diff * a.invMass;
        b.x -= dx * diff * b.invMass;
        b.y -= dy * diff * b.invMass;
      }
    }
  }

  collide() {
    const W = this.width;
    const G = this.groundY;
    for (const p of this.points) {
      if (p.pinned) continue;
      // Ground (absent inside the gap, so things fall into the chasm).
      const inGap = this.gap && p.x > this.gap.x0 && p.x < this.gap.x1;
      if (p.y + p.r > G && !inGap) {
        const impact = p.y - p.py;
        p.y = G - p.r;
        if (impact > 2.5) this.impacts.push({ x: p.x, y: G, speed: impact });
        this.applyFriction(p, 0, -1, impact);
      }
      // Walls.
      if (p.x - p.r < 0) { p.x = p.r; this.applyFriction(p, 1, 0, p.x - p.px); }
      if (p.x + p.r > W) { p.x = W - p.r; this.applyFriction(p, -1, 0, p.px - p.x); }
      if (p.y - p.r < 0) { p.y = p.r; }
    }
    this.collidePoints();
    this.collideSegments();
  }

  /** Push a point out along normal (nx, ny) with friction + restitution. `speed` is the incoming normal speed. */
  applyFriction(p, nx, ny, speed) {
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const vn = vx * nx + vy * ny;
    // Restitution: bounce back a share of the incoming speed when it was a real hit.
    if (speed > 3 && vn < 0) {
      const bounce = -vn * p.restitution;
      p.px = p.x - (vx - vn * nx) - bounce * nx;
      p.py = p.y - (vy - vn * ny) - bounce * ny;
    } else {
      // Friction: kill a share of the tangential velocity.
      const tx = -ny;
      const ty = nx;
      const vt = vx * tx + vy * ty;
      const f = Math.min(1, p.friction * 0.35);
      p.px = p.x - (vx - vt * f * tx);
      p.py = p.y - (vy - vt * f * ty);
      // Kill the remaining normal velocity so bodies rest instead of sinking.
      if (vn < 0) {
        p.px = p.x - (p.x - p.px - vn * nx);
        p.py = p.y - (p.y - p.py - vn * ny);
      }
    }
  }

  collidePoints() {
    const cell = 64;
    const grid = new Map();
    for (const p of this.points) {
      const key = ((p.x / cell) | 0) + ':' + ((p.y / cell) | 0);
      let arr = grid.get(key);
      if (!arr) { arr = []; grid.set(key, arr); }
      arr.push(p);
    }
    for (const p of this.points) {
      const gx = (p.x / cell) | 0;
      const gy = (p.y / cell) | 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const arr = grid.get((gx + ox) + ':' + (gy + oy));
          if (!arr) continue;
          for (const q of arr) {
            if (q === p || q.id <= p.id) continue;
            const rr = p.collideR + q.collideR;
            if (rr === 0) continue;
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const w = p.invMass + q.invMass;
            if (w === 0) continue;
            const overlap = rr - d;
            const push = overlap / w;
            p.x += nx * push * p.invMass;
            p.y += ny * push * p.invMass;
            q.x -= nx * push * q.invMass;
            q.y -= ny * push * q.invMass;
            // Kill the approach velocity (impulse with restitution) so a
            // resting contact does not accumulate velocity and launch the
            // body, then friction along the contact.
            const rvx = (p.x - p.px) - (q.x - q.px);
            const rvy = (p.y - p.py) - (q.y - q.py);
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const rest = (p.restitution + q.restitution) / 2;
              const j = (-vn * (1 + rest)) / w;
              p.px -= j * p.invMass * nx;
              p.py -= j * p.invMass * ny;
              q.px += j * q.invMass * nx;
              q.py += j * q.invMass * ny;
              const tx = -ny;
              const ty = nx;
              const vt = ((p.x - p.px) - (q.x - q.px)) * tx + ((p.y - p.py) - (q.y - q.py)) * ty;
              const f = Math.min(1, ((p.friction + q.friction) / 2) * 0.5);
              const fj = (vt * f) / w;
              p.px += fj * p.invMass * tx;
              p.py += fj * p.invMass * ty;
              q.px -= fj * q.invMass * tx;
              q.py -= fj * q.invMass * ty;
            }
            const impact = Math.abs(p.x - p.px) + Math.abs(p.y - p.py);
            if (impact > 4) this.impacts.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, speed: impact });
            // Only a real hit wakes a body. A resting contact reset sleep
            // every step, so the settle damping never switched on and a
            // stack kept whatever slow rotation the solver fed it.
            if (impact > 4) {
              if (p.body) p.body.sleep = 0;
              if (q.body) q.body.sleep = 0;
            }
          }
        }
      }
    }
  }

  collideSegments() {
    // Points against the solid edges of other bodies (box / plank sides).
    // A contact kills the velocity into the edge and applies friction along
    // it — without that, stacked boxes walk off each other sideways.
    const edges = [];
    for (const s of this.sticks) if (s.edge) edges.push(s);
    for (const p of this.points) {
      if (p.pinned) continue;
      for (const e of edges) {
        if (e.a.body === p.body) continue;
        const ax = e.a.x;
        const ay = e.a.y;
        const bx = e.b.x;
        const by = e.b.y;
        const abx = bx - ax;
        const aby = by - ay;
        const len2 = abx * abx + aby * aby;
        if (len2 === 0) continue;
        let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        // Push along the EDGE's normal, not the radial direction from the
        // closest point: at a segment's end the radial normal tilts and
        // shoves a resting point sideways off the edge (a box walks off the
        // crate below it). The edge normal keeps a stack standing.
        let d = Math.hypot(p.x - cx, p.y - cy);
        if (d >= p.r) continue;
        const elen = Math.sqrt(len2) || 1;
        let dx = -aby / elen;
        let dy = abx / elen;
        if ((p.x - cx) * dx + (p.y - cy) * dy < 0) { dx = -dx; dy = -dy; }
        const overlap = p.r - d;
        const w = p.invMass + e.a.invMass + e.b.invMass;
        if (w === 0) continue;
        // Capture the impact speed BEFORE the positional push: the push moves
        // the point (and v = x - px), so after it the speed is already gone.
        const evxPre = ((e.a.x - e.a.px) + (e.b.x - e.b.px)) / 2;
        const evyPre = ((e.a.y - e.a.py) + (e.b.y - e.b.py)) / 2;
        const vnRelPre = ((p.x - p.px) - evxPre) * dx + ((p.y - p.py) - evyPre) * dy;
        const vnPPre = (p.x - p.px) * dx + (p.y - p.py) * dy;
        const push = overlap / w;
        p.x += dx * push * p.invMass;
        p.y += dy * push * p.invMass;
        e.a.x -= dx * push * e.a.invMass * 0.5;
        e.a.y -= dy * push * e.a.invMass * 0.5;
        e.b.x -= dx * push * e.b.invMass * 0.5;
        e.b.y -= dy * push * e.b.invMass * 0.5;
        // Mass-aware impulse along the edge normal. The edge's normal
        // velocity is the average of its two endpoints. If the point is
        // moving into the edge, it bounces off (restitution) and the edge
        // endpoints gain velocity into the impact — momentum transfer. That
        // kick is what knocks a tower over; killing the point's velocity
        // outright just stopped cannon balls dead.
        if (vnRelPre < -3) {
          // Real hit: full impulse with momentum transfer to the edge.
          const j = (-vnRelPre * (1 + p.restitution)) / w;
          p.px -= j * p.invMass * dx;
          p.py -= j * p.invMass * dy;
          e.a.px += j * e.a.invMass * 0.5 * dx;
          e.a.py += j * e.a.invMass * 0.5 * dy;
          e.b.px += j * e.b.invMass * 0.5 * dx;
          e.b.py += j * e.b.invMass * 0.5 * dy;
        } else if (vnPPre < 0) {
          // Resting contact: kill the point's absolute velocity into the
          // edge. (Matching the relative velocity fails when the whole stack
          // sinks together — relative velocity is ~0, so nothing stops it.)
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          p.px = p.x - (vx - vnPPre * dx);
          p.py = p.y - (vy - vnPPre * dy);
        }
        // Friction along the edge, on every contact.
        const tx = -dy;
        const ty = dx;
        const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
        const f = Math.min(1, p.friction * 0.5);
        p.px = p.x - ((p.x - p.px) - vt * f * tx);
        p.py = p.y - ((p.y - p.py) - vt * f * ty);
        const impact = Math.abs(p.x - p.px) + Math.abs(p.y - p.py);
        if (impact > 4) this.impacts.push({ x: cx, y: cy, speed: impact });
        if (impact > 4) {
          if (p.body) p.body.sleep = 0;
          if (e.a.body) e.a.body.sleep = 0;
        }
      }
    }
  }

  /** Settle: slow bodies get damped so stacks rest. A body that is slow
    * gets a gentle damp every step (kills the slow creep a stack picks up
    * from solver noise); once it has been slow for a few steps it gets a
    * hard damp that locks it in place until a real hit wakes it. */
  settle() {
    for (const b of this.bodies) {
      let maxSpeed = 0;
      for (const p of b.points) {
        if (p.pinned) continue;
        const s = Math.abs(p.x - p.px) + Math.abs(p.y - p.py);
        if (s > maxSpeed) maxSpeed = s;
      }
      if (maxSpeed < 0.6) {
        b.sleep = Math.min(60, b.sleep + 1);
        if (b.sleep > 30) {
          for (const p of b.points) {
            if (p.pinned) continue;
            p.px = p.x - (p.x - p.px) * 0.1;
            p.py = p.y - (p.y - p.py) * 0.1;
          }
        }
      } else {
        b.sleep = 0;
      }
    }
  }

  /** Point nearest (x, y) within `maxDist`, preferring unpinned points of solid bodies. */
  nearestPoint(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y) - p.r;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  snapshot() {
    return JSON.stringify({
      bodies: this.bodies.map((b) => ({
        kind: b.kind, material: b.material, label: b.label,
        points: b.points.map((p) => ({ x: p.x, y: p.y, px: p.px, py: p.py, r: p.r, pinned: p.pinned, material: p.material })),
        sticks: b.sticks.map((s) => ({ a: b.points.indexOf(s.a), b: b.points.indexOf(s.b), type: s.type, stiffness: s.stiffness, rest: s.rest, edge: s.edge })),
        extra: b.extra || null,
      })),
    });
  }

  restore(json) {
    const data = JSON.parse(json);
    this.clear();
    for (const bd of data.bodies) {
      const pts = bd.points.map((pp) => {
        const p = makePoint(pp.x, pp.y, pp.r, pp.material, pp.pinned);
        p.px = pp.px;
        p.py = pp.py;
        return p;
      });
      const sticks = bd.sticks.map((ss) => {
        const s = makeStick(pts[ss.a], pts[ss.b], ss.type, ss.stiffness);
        s.rest = ss.rest;
        s.edge = ss.edge;
        return s;
      });
      this.addBody({ kind: bd.kind, material: bd.material, label: bd.label, points: pts, sticks, extra: bd.extra });
    }
  }
}
