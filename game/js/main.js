// Tumbleworks boot: the game loop, the toolbar, the HUD and the modes.
// Served from game/ by any static server; ?shot=cover|collapse|bridge|challenge
// stages a screenshot scene instead of starting live play.

import { World, STEP } from './physics.js';
import { drawWorld, Particles, VIEW_W, VIEW_H } from './render.js';
import { Input, TOOLS } from './input.js';
import { Challenge, MODES } from './challenge.js';
import { SoundFX } from './audio.js';
import { stageShot } from './shots.js';

const GROUND_Y = 640;

const world = new World(VIEW_W, VIEW_H, GROUND_Y);
const particles = new Particles();
const sound = new SoundFX();
const challenge = new Challenge(world, {
  onWin: (score) => { sound.chime(); showBanner(`You did it! Score ${score}`, true); },
  onLose: () => { showBanner('So close — press Retry to go again', false); },
  onEvent: (text) => { setStatus(text); },
});

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const trails = new Map();
let paused = false;
let slowmo = false;
let shotMode = false;
let fps = 0;
let frames = 0;
let fpsTime = 0;
let lastTime = performance.now();

const input = new Input(canvas, world, {
  onMutate: () => { sound.click(); },
  onGrab: () => { sound.click(); },
  onSpawn: (kind) => { setStatus(`Placed a ${kind}`); },
  onSpringPick: () => { setStatus('Spring: now click a second part'); },
});

const game = {
  world,
  challenge,
  particles,
  spawnDustFromImpacts() {
    for (const hit of world.impacts) {
      if (hit.speed > 4) {
        particles.dust(hit.x, hit.y, 4);
        particles.ring(hit.x, hit.y);
        sound.thud(hit.speed);
      }
    }
  },
};

function showBanner(text, good) {
  const el = document.getElementById('banner');
  el.textContent = text;
  el.className = good ? 'show good' : 'show bad';
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { el.className = ''; }, 4000);
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.tool = tool.id;
    btn.textContent = tool.name;
    btn.title = tool.hint;
    btn.addEventListener('click', () => {
      input.tool = tool.id;
      input.springFirst = null;
      document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b === btn));
      setStatus(tool.hint);
      sound.click();
    });
    bar.appendChild(btn);
  }
  document.querySelector('.tool[data-tool="grab"]').classList.add('active');
}

function buildModes() {
  const bar = document.getElementById('modes');
  for (const mode of MODES) {
    const btn = document.createElement('button');
    btn.className = 'mode';
    btn.dataset.mode = mode.id;
    btn.textContent = mode.name;
    btn.title = mode.hint;
    btn.addEventListener('click', () => {
      challenge.setMode(mode.id);
      document.querySelectorAll('.mode').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('challenge-panel').style.display = mode.id === 'sandbox' ? 'none' : 'flex';
      document.getElementById('roll-btn').style.display = mode.id === 'bridge' ? 'inline-block' : 'none';
      document.getElementById('cannon-hint').style.display = mode.id === 'topple' ? 'inline-block' : 'none';
      setStatus(mode.hint);
      sound.click();
    });
    bar.appendChild(btn);
  }
  document.querySelector('.mode[data-mode="sandbox"]').classList.add('active');
}

function updateHud() {
  document.getElementById('bodies').textContent = `Parts: ${world.bodies.length}`;
  document.getElementById('fps').textContent = `FPS: ${fps}`;
  const panel = document.getElementById('challenge-panel');
  if (challenge.mode === 'topple') {
    document.getElementById('challenge-text').textContent =
      challenge.state === 'playing'
        ? `Topple the star! Shots left: ${Math.max(0, challenge.shotsLeft)} — blocks down: ${challenge.blocksToppled}`
        : challenge.message;
  } else if (challenge.mode === 'bridge') {
    document.getElementById('challenge-text').textContent =
      challenge.state === 'playing' ? (challenge.message || 'Build a bridge, then press Roll!') : challenge.message;
  }
  panel.style.display = challenge.mode === 'sandbox' ? 'none' : 'flex';
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  frames++;
  if (now - fpsTime > 500) {
    fps = Math.round((frames * 1000) / (now - fpsTime));
    frames = 0;
    fpsTime = now;
    updateHud();
  }
  if (!paused && !shotMode) {
    world.advance(dt * (slowmo ? 0.3 : 1));
    challenge.update();
    // Trails for fast balls.
    for (const body of world.bodies) {
      if (body.kind !== 'ball' && body.kind !== 'wrecker') continue;
      const p = body.points[0];
      const speed = Math.hypot(p.x - p.px, p.y - p.py);
      let trail = trails.get(body.id);
      if (!trail) { trail = []; trails.set(body.id, trail); }
      if (speed > 6) {
        trail.push({ x: p.x, y: p.y });
        if (trail.length > 14) trail.shift();
      } else if (trail.length > 0) {
        trail.shift();
      }
    }
    // Dust + sound from this step's impacts.
    for (const hit of world.impacts) {
      if (hit.speed > 4) {
        particles.dust(hit.x, hit.y, 3);
        if (hit.speed > 8) particles.ring(hit.x, hit.y);
        sound.thud(hit.speed);
      }
    }
    particles.step(dt);
  }
  const gap = challenge.mode === 'bridge' ? challenge.gap : null;
  drawWorld(ctx, world, particles, trails, GROUND_Y, gap);
  // Cannon in topple mode.
  if (challenge.mode === 'topple' && challenge.cannon) {
    const c = challenge.cannon;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = '#3a4148';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d7780';
    ctx.fillRect(-6, -34, 12, 34);
    ctx.beginPath();
    ctx.arc(0, -34, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3136';
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#3a4148';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Click anywhere to fire', c.x + 30, c.y + 5);
  }
  // Trajectory preview in topple mode: a dotted parabola from the cannon
  // toward the mouse, using the exact math fireCannon() uses (same 40 px
  // spawn offset, 2000 px/s speed, world gravity and verlet damping), so the
  // aim shown is the aim the ball takes. Live play only — never in a staged
  // screenshot scene (shotMode) or before the mouse has moved.
  if (!shotMode && challenge.mode === 'topple' && challenge.cannon && input.tool === 'grab' && challenge.state === 'playing' && input.mouse.seen) {
    const c = challenge.cannon;
    const dx = input.mouse.x - c.x;
    const dy = input.mouse.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    let x = c.x + ux * 40, y = c.y + uy * 40;
    let sx = ux * 2000 * STEP, sy = uy * 2000 * STEP;
    const g = world.gravity * STEP * STEP;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 150; i++) {
      sx *= 0.999; sy *= 0.999;
      x += sx; y += sy + g;
      ctx.lineTo(x, y);
      if (y >= GROUND_Y - 2 || x < 0 || x > VIEW_W) break;
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // Drag preview for plank / rope.
  if (input.dragAnchor && (input.tool === 'plank' || input.tool === 'rope')) {
    ctx.beginPath();
    ctx.moveTo(input.dragAnchor.x, input.dragAnchor.y);
    ctx.lineTo(input.mouse.x, input.mouse.y);
    ctx.strokeStyle = input.tool === 'plank' ? 'rgba(176, 122, 62, 0.9)' : 'rgba(122, 90, 52, 0.9)';
    ctx.lineWidth = input.tool === 'plank' ? 10 : 3;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Spring first-point marker.
  if (input.springFirst) {
    const p = input.springFirst;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8502f';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function bindControls() {
  document.getElementById('pause-btn').addEventListener('click', (e) => {
    paused = !paused;
    e.target.textContent = paused ? 'Resume' : 'Pause';
    setStatus(paused ? 'Paused' : 'Playing');
  });
  document.getElementById('slow-btn').addEventListener('click', (e) => {
    slowmo = !slowmo;
    e.target.classList.toggle('active', slowmo);
    setStatus(slowmo ? 'Slow motion on' : 'Slow motion off');
  });
  document.getElementById('undo-btn').addEventListener('click', () => {
    if (input.undo()) {
      challenge.resyncAfterUndo();
      setStatus('Undid the last build');
    } else setStatus('Nothing to undo');
  });
  document.getElementById('clear-btn').addEventListener('click', () => {
    input.pushUndo();
    world.clear();
    challenge.setMode(challenge.mode);
    setStatus('Cleared — fresh start');
  });
  document.getElementById('sound-btn').addEventListener('click', (e) => {
    sound.enabled = !sound.enabled;
    e.target.textContent = sound.enabled ? 'Sound: On' : 'Sound: Off';
  });
  document.getElementById('gravity').addEventListener('input', (e) => {
    world.gravity = Number(e.target.value);
    document.getElementById('gravity-val').textContent = `${Math.round(world.gravity)}`;
  });
  document.getElementById('retry-btn').addEventListener('click', () => {
    challenge.retry();
    setStatus('Challenge reset — go again!');
    sound.click();
  });
  document.getElementById('roll-btn').addEventListener('click', () => {
    if (challenge.rollCar()) setStatus('Cart rolling!');
    else setStatus('Build the bridge first, then roll!');
  });
  canvas.addEventListener('mousedown', (e) => {
    if (challenge.mode === 'topple' && challenge.state === 'playing' && input.tool === 'grab') {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      // Clicking empty sky fires the cannon; clicking a part grabs it.
      if (!world.nearestPoint(x, y, 40)) {
        challenge.fireCannon(x, y);
        sound.thud(6);
      }
    }
  });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (input.undo()) {
        challenge.resyncAfterUndo();
        setStatus('Undid the last build');
      }
    }
    if (e.key === ' ') {
      e.preventDefault();
      paused = !paused;
      document.getElementById('pause-btn').textContent = paused ? 'Resume' : 'Pause';
    }
  });
}

function boot() {
  buildToolbar();
  buildModes();
  bindControls();
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    challenge.setMode('sandbox');
    const staged = stageShot(shot, game);
    shotMode = true;
    paused = true;
    setStatus(`Tumbleworks — ${staged.note}`);
  } else {
    challenge.setMode('sandbox');
    setStatus('Welcome to Tumbleworks — pick a tool and build!');
  }
  updateHud();
  requestAnimationFrame(frame);
}

boot();
