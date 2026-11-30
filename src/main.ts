import './style.css';
import { assign, type Game, newGame, pebbleAt, saved, step } from './core/game.ts';
import { firstSteps } from './core/level.ts';
import type { Job } from './core/pebble.ts';
import { PICK_RADIUS, TICKS_PER_SECOND } from './core/rules.ts';
import { hidePanel, JOBS, showPanel, updateHud } from './hud.ts';
import { createLayers, draw, fit } from './render.ts';

const canvas = document.getElementById('world') as HTMLCanvasElement;
const level = firstSteps;

let game: Game = newGame(level);
let layers = createLayers(game.terrain);
let selected: Job = 'digger';
let paused = false;
let fast = false;
let started = false;
let hovered: number | undefined;
let carry = 0;
let last = performance.now();

const resize = () => {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
};

const toWorld = (e: PointerEvent) => {
  const dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  const v = fit(canvas, game.terrain);
  return {
    x: ((e.clientX - r.left) * dpr - v.offsetX) / v.scale,
    y: ((e.clientY - r.top) * dpr - v.offsetY) / v.scale,
    // Never smaller than a finger-sized 22 screen pixels, however far the level is zoomed out.
    reach: Math.max(PICK_RADIUS, (22 * dpr) / v.scale),
  };
};

const restart = () => {
  game = newGame(level);
  layers = createLayers(game.terrain);
  paused = false;
  started = true;
  hidePanel();
};

const finish = () => {
  const home = saved(game);
  if (game.outcome === 'won')
    showPanel(
      'Home safe!',
      `${home} of ${level.count} pebblefolk made it home (you needed ${level.needed}).`,
      'Play again',
    );
  else
    showPanel(
      'Not this time',
      `${home} of ${level.count} made it home; you needed ${level.needed}.`,
      'Try again',
    );
};

const frame = (now: number) => {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (started && !paused && game.outcome === 'playing') {
    carry += dt * TICKS_PER_SECOND * (fast ? 3 : 1);
    while (carry >= 1) {
      game = step(game);
      carry -= 1;
    }
    if (game.outcome !== 'playing') finish();
  }
  draw(canvas, layers, game, hovered);
  updateHud(game, selected, paused, fast);
  requestAnimationFrame(frame);
};

canvas.addEventListener('pointermove', (e) => {
  const w = toWorld(e);
  hovered = pebbleAt(game, w.x, w.y, w.reach)?.id;
  canvas.style.cursor = hovered === undefined ? 'default' : 'pointer';
});
canvas.addEventListener('pointerdown', (e) => {
  const w = toWorld(e);
  const p = pebbleAt(game, w.x, w.y, w.reach);
  if (p) game = assign(game, p.id, selected);
});

const togglePause = () => {
  if (started && game.outcome === 'playing') paused = !paused;
};
const toggleFast = () => {
  fast = !fast;
};

for (const { job } of JOBS)
  document.getElementById(`job-${job}`)?.addEventListener('click', () => {
    selected = job;
  });
document.getElementById('pause')?.addEventListener('click', togglePause);
document.getElementById('fast')?.addEventListener('click', toggleFast);
document.getElementById('restart')?.addEventListener('click', restart);
document.getElementById('panel-action')?.addEventListener('click', restart);

window.addEventListener('keydown', (e) => {
  const job = JOBS.find((j) => j.key === e.key);
  if (job) selected = job.job;
  else if (e.key === 'p' || e.key === ' ') {
    e.preventDefault();
    togglePause();
  } else if (e.key === 'f') toggleFast();
  else if (e.key === 'r') restart();
});

window.addEventListener('resize', resize);
resize();
document.getElementById('level-name')!.textContent = level.name;
showPanel(level.name, `${level.hint} Get ${level.needed} of ${level.count} home.`, 'Start');
requestAnimationFrame(frame);
