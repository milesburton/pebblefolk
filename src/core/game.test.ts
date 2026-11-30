import { describe, expect, it } from 'vitest';
import { assign, type Game, newGame, pebbleAt, saved, step, ticksLeft } from './game.ts';
import { firstSteps, type Level } from './level.ts';
import type { Job } from './pebble.ts';

type Plan = readonly { when: (g: Game) => number | undefined; job: Job }[];

/** Plays a level to the end, giving each planned job to the first pebble that fits it. */
const play = (level: Level, plan: Plan): Game => {
  let g = newGame(level);
  const pending = [...plan];
  while (g.outcome === 'playing') {
    const next = pending[0];
    const id = next?.when(g);
    if (next && id !== undefined) {
      g = assign(g, id, next.job);
      pending.shift();
    }
    g = step(g);
  }
  return g;
};

const firstWalkerPast = (x: number) => (g: Game) =>
  g.pebbles.find((p) => p.state === 'walking' && p.dir === 1 && p.x >= x && p.y < 245)?.id;

const solution: Plan = [
  { when: firstWalkerPast(404), job: 'builder' },
  {
    when: (g) => g.pebbles.find((p) => p.state === 'walking' && p.x >= 520 && p.y < 245)?.id,
    job: 'digger',
  },
];

describe('First Steps', () => {
  it('is won by bridging the gap and digging down', () => {
    const g = play(firstSteps, solution);
    expect(g.outcome).toBe('won');
    expect(saved(g)).toBeGreaterThanOrEqual(firstSteps.needed);
    expect(g.jobs).toEqual({ blocker: 2, digger: 1, builder: 1 });
  });

  it('is lost when nobody is given a job', () => {
    const g = play(firstSteps, []);
    expect(g.outcome).toBe('lost');
    expect(saved(g)).toBe(0);
    expect(g.released).toBe(firstSteps.count);
  });

  it('replays exactly the same from the same inputs', () => {
    const a = play(firstSteps, solution);
    const b = play(firstSteps, solution);
    expect(b.tick).toBe(a.tick);
    expect(b.pebbles).toEqual(a.pebbles);
    expect(Array.from(b.terrain.cells)).toEqual(Array.from(a.terrain.cells));
  });
});

describe('game rules', () => {
  const tiny: Level = { ...firstSteps, count: 2, releaseEvery: 10, timeLimitSeconds: 1 };

  it('drops pebbles in one at a time', () => {
    let g = newGame(tiny);
    for (let i = 0; i < 30; i++) g = step(g);
    expect(g.released).toBe(1);
    for (let i = 0; i < 10; i++) g = step(g);
    expect(g.released).toBe(2);
  });

  it('ends when time runs out, and then stops changing', () => {
    let g = newGame(tiny);
    while (g.outcome === 'playing') g = step(g);
    expect(g.outcome).toBe('lost');
    expect(ticksLeft(g)).toBe(0);
    expect(step(g)).toBe(g);
  });

  it('hands out jobs only while some are left, and only to walkers', () => {
    let g = newGame({ ...firstSteps, jobs: { blocker: 1, digger: 0, builder: 0 } });
    while (!g.pebbles.some((p) => p.state === 'walking')) g = step(g);
    const id = g.pebbles[0].id;
    expect(assign(g, id, 'digger')).toBe(g);
    expect(assign(g, 99, 'blocker')).toBe(g);
    const b = assign(g, id, 'blocker');
    expect(b.jobs.blocker).toBe(0);
    expect(b.pebbles[0].state).toBe('blocker');
    expect(assign(b, id, 'blocker')).toBe(b);
  });

  it('picks the pebble nearest a click', () => {
    let g = newGame(firstSteps);
    while (!g.pebbles.some((p) => p.state === 'walking')) g = step(g);
    const p = g.pebbles[0];
    expect(pebbleAt(g, p.x + 3, p.y - 6)?.id).toBe(p.id);
    expect(pebbleAt(g, p.x + 40, p.y)).toBeUndefined();
    expect(pebbleAt(g, p.x + 40, p.y - 6, 50)?.id).toBe(p.id);
  });
});
