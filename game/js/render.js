// Tumbleworks rendering: canvas 2D, one draw per body kind, with materials that
// read as wood, metal, rubber and glass, plus dust, impact rings and trails.

export const VIEW_W = 1280;
export const VIEW_H = 720;

const WOOD = '#b07a3e';
const WOOD_DARK = '#8a5f2c';
const WOOD_LIGHT = '#d09a58';
const METAL = '#9aa4ae';
const METAL_DARK = '#6d7780';
const RUBBER = '#2f3540';
const GLASS = 'rgba(150, 210, 235, 0.55)';
const STAR = '#ffc93c';
const STAR_DARK = '#e8a91c';

export class Particles {
  constructor() {
    this.list = [];
  }
  dust(x, y, n, color = 'rgba(190, 170, 140, 0.8)') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 20 + Math.random() * 70;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.5 + Math.random() * 0.4, max: 0.9, r: 3 + Math.random() * 5, color, ring: false });
    }
  }
  ring(x, y) {
    this.list.push({ x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, r: 6, color: 'rgba(255, 255, 255, 0.7)', ring: true });
  }
  sparkle(x, y, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 120;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6 + Math.random() * 0.5, max: 1.1, r: 2 + Math.random() * 3, color: STAR, ring: false });
    }
  }
  step(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      if (p.ring) p.r += 260 * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.ring) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.7})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawWoodBox(ctx, pts, w, h) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Grain: a line across the middle, and a cross brace.
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((pts[0].x + pts[2].x) / 2, (pts[0].y + pts[2].y) / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = WOOD_DARK;
  ctx.fill();
}

function drawStoneBox(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = '#8d97a3';
  ctx.fill();
  ctx.strokeStyle = '#5f6873';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.strokeStyle = 'rgba(70, 78, 88, 0.5)';
  ctx.stroke();
}

function drawPlank(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * 5;
  const ny = (dx / len) * 5;
  ctx.beginPath();
  ctx.moveTo(a.x + nx, a.y + ny);
  ctx.lineTo(b.x + nx, b.y + ny);
  ctx.lineTo(b.x - nx, b.y - ny);
  ctx.lineTo(a.x - nx, a.y - ny);
  ctx.closePath();
  ctx.fillStyle = WOOD_LIGHT;
  ctx.fill();
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWheel(ctx, body) {
  const hub = body.points[0];
  const rim = body.points.slice(1);
  const r = body.extra.r;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r, 0, Math.PI * 2);
  ctx.fillStyle = RUBBER;
  ctx.fill();
  ctx.strokeStyle = '#1d2126';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = METAL;
  ctx.fill();
  ctx.strokeStyle = METAL_DARK;
  ctx.stroke();
  for (const p of rim) {
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(220, 225, 230, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
}

function drawBall(ctx, body, trail) {
  const p = body.points[0];
  const r = body.extra.r;
  if (trail && trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const t of trail) ctx.lineTo(t.x, t.y);
    ctx.strokeStyle = 'rgba(255, 120, 90, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
  if (body.material === 'metal') {
    g.addColorStop(0, '#e8edf1');
    g.addColorStop(0.6, METAL);
    g.addColorStop(1, METAL_DARK);
  } else {
    g.addColorStop(0, '#ff8a70');
    g.addColorStop(0.6, '#e8502f');
    g.addColorStop(1, '#a92c14');
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
}

function drawStar(ctx, body) {
  const pts = body.points.slice(1);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = STAR;
  ctx.fill();
  ctx.strokeStyle = STAR_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  const c = body.points[0];
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3c4';
  ctx.fill();
}

function drawRope(ctx, body) {
  const pts = body.points;
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#5d4322';
    ctx.fill();
  }
}

function drawPin(ctx, body) {
  const p = body.points[0];
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
  ctx.fillStyle = METAL;
  ctx.fill();
  ctx.strokeStyle = METAL_DARK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#3a4148';
  ctx.fill();
}

function drawCar(ctx, body) {
  // Wheels first, then the chassis plank on top.
  const wheelR = body.extra.wheelR;
  const wheels = [body.points.slice(0, 9), body.points.slice(9, 18)];
  for (const w of wheels) {
    const hub = w[0];
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = RUBBER;
    ctx.fill();
    ctx.strokeStyle = '#1d2126';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, wheelR * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = METAL;
    ctx.fill();
    ctx.stroke();
  }
  const a = body.points[18];
  const b = body.points[19];
  drawPlank(ctx, a, b);
  // A little cabin block on the chassis.
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  ctx.save();
  ctx.translate(mx, my - 16);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  ctx.fillStyle = '#4a7fb5';
  ctx.fillRect(-16, -14, 32, 14);
  ctx.strokeStyle = '#2c4f73';
  ctx.lineWidth = 2;
  ctx.strokeRect(-16, -14, 32, 14);
  ctx.fillStyle = GLASS;
  ctx.fillRect(-10, -11, 20, 8);
  ctx.restore();
}

export function drawWorld(ctx, world, particles, trails, groundY, gap) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.6, '#bfe3f7');
  sky.addColorStop(1, '#e8f4e2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun + clouds.
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3b0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1120, 90, 58, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 243, 176, 0.25)';
  ctx.fill();
  drawCloud(ctx, 220, 110, 1);
  drawCloud(ctx, 620, 70, 0.7);
  drawCloud(ctx, 950, 170, 0.85);
  // Distant hills.
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(320, groundY - 110, 640, groundY - 20);
  ctx.quadraticCurveTo(960, groundY - 130, VIEW_W, groundY - 40);
  ctx.lineTo(VIEW_W, groundY);
  ctx.closePath();
  ctx.fillStyle = '#a8d18d';
  ctx.fill();
  // Ground (with the gap when the bridge challenge runs).
  ctx.fillStyle = '#8a6b45';
  if (gap) {
    ctx.fillRect(0, groundY, gap.x0, VIEW_H - groundY);
    ctx.fillRect(gap.x1, groundY, VIEW_W - gap.x1, VIEW_H - groundY);
  } else {
    ctx.fillRect(0, groundY, VIEW_W, VIEW_H - groundY);
  }
  ctx.fillStyle = '#6faf4e';
  if (gap) {
    ctx.fillRect(0, groundY, gap.x0, 10);
    ctx.fillRect(gap.x1, groundY, VIEW_W - gap.x1, 10);
  } else {
    ctx.fillRect(0, groundY, VIEW_W, 10);
  }
  // Bodies.
  for (const body of world.bodies) {
    switch (body.kind) {
      case 'ball':
      case 'wrecker':
        drawBall(ctx, body, trails.get(body.id));
        break;
      case 'box':
        if (body.material === 'stone') drawStoneBox(ctx, body.points);
        else drawWoodBox(ctx, body.points, body.extra.w, body.extra.h);
        break;
      case 'plank':
        drawPlank(ctx, body.points[0], body.points[1]);
        break;
      case 'wheel':
        drawWheel(ctx, body);
        break;
      case 'rope':
        drawRope(ctx, body);
        break;
      case 'bridge': {
        // A bridge stores two point chains (left rope + right rope) in one
        // array; drawing one continuous polyline through both zigzags across
        // the gap. Draw the two chains separately.
        const half = body.points.length / 2;
        drawRope(ctx, { points: body.points.slice(0, half) });
        drawRope(ctx, { points: body.points.slice(half) });
        break;
      }
      case 'pin':
        drawPin(ctx, body);
        break;
      case 'star':
        drawStar(ctx, body);
        break;
      case 'car':
        drawCar(ctx, body);
        break;
      default:
        break;
    }
  }
  particles.draw(ctx);
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.fill();
}
