import { type Game, saved, ticksLeft } from './core/game.ts';
import type { Job } from './core/pebble.ts';
import { TICKS_PER_SECOND } from './core/rules.ts';

export const JOBS: readonly { job: Job; label: string; key: string; tip: string }[] = [
  { job: 'blocker', label: 'Blocker', key: '1', tip: 'Stands still and turns others round' },
  { job: 'digger', label: 'Digger', key: '2', tip: 'Digs straight down through earth' },
  { job: 'builder', label: 'Builder', key: '3', tip: 'Lays a rising bridge of 12 bricks' },
];

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export const clock = (g: Game): string => {
  const s = Math.ceil(ticksLeft(g) / TICKS_PER_SECOND);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Updates the counters and buttons; cheap enough to run every frame. */
export const updateHud = (g: Game, selected: Job, paused: boolean, fast: boolean): void => {
  const out = g.pebbles.filter(
    (p) => p.state !== 'home' && p.state !== 'lost' && p.state !== 'splatted',
  ).length;
  el('stat-out').textContent = String(out);
  el('stat-home').textContent = `${saved(g)} (need ${g.level.needed})`;
  el('stat-left').textContent = String(g.level.count - g.released);
  el('stat-time').textContent = clock(g);
  for (const { job } of JOBS) {
    const button = el<HTMLButtonElement>(`job-${job}`);
    button.setAttribute('aria-pressed', String(job === selected));
    button.disabled = g.jobs[job] <= 0;
    (button.querySelector('.count') as HTMLElement).textContent = String(g.jobs[job]);
  }
  el('pause').setAttribute('aria-pressed', String(paused));
  el('pause').textContent = paused ? 'Resume' : 'Pause';
  el('fast').setAttribute('aria-pressed', String(fast));
};

export const showPanel = (title: string, body: string, action: string): void => {
  el('panel-title').textContent = title;
  el('panel-body').textContent = body;
  el('panel-action').textContent = action;
  el('panel').hidden = false;
  el<HTMLButtonElement>('panel-action').focus();
};

export const hidePanel = (): void => {
  el('panel').hidden = true;
};
