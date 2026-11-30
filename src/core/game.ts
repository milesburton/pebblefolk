import type { Level } from './level.ts';
import { canTake, isActive, type Job, type Pebble, spawn, stepPebble, takeJob } from './pebble.ts';
import { EXIT_HEIGHT, EXIT_REACH, PICK_RADIUS, TICKS_PER_SECOND } from './rules.ts';
import { terrainFromShapes, type Terrain } from './terrain.ts';

export type Outcome = 'playing' | 'won' | 'lost';

export type Game = {
  readonly level: Level;
  /** Mutated in place by diggers and builders; see terrain.ts. */
  readonly terrain: Terrain;
  readonly tick: number;
  readonly released: number;
  readonly pebbles: readonly Pebble[];
  readonly jobs: Readonly<Record<Job, number>>;
  readonly outcome: Outcome;
};

/** Ticks before the first pebble drops in. */
const FIRST_DROP = 30;

export const newGame = (level: Level): Game => ({
  level,
  terrain: terrainFromShapes(level.width, level.height, level.shapes),
  tick: 0,
  released: 0,
  pebbles: [],
  jobs: { ...level.jobs },
  outcome: 'playing',
});

export const count = (g: Game, state: Pebble['state']): number =>
  g.pebbles.filter((p) => p.state === state).length;

export const saved = (g: Game): number => count(g, 'home');

export const ticksLeft = (g: Game): number =>
  Math.max(0, g.level.timeLimitSeconds * TICKS_PER_SECOND - g.tick);

const reachedExit = (g: Game, p: Pebble): boolean =>
  isActive(p) &&
  p.state !== 'blocker' &&
  Math.abs(p.x - g.level.exit.x) <= EXIT_REACH &&
  p.y <= g.level.exit.y &&
  p.y >= g.level.exit.y - EXIT_HEIGHT;

const decide = (g: Game, pebbles: readonly Pebble[], released: number, tick: number): Outcome => {
  const outOfTime = tick >= g.level.timeLimitSeconds * TICKS_PER_SECOND;
  const allDone = released >= g.level.count && !pebbles.some(isActive);
  const homeCount = pebbles.filter((p) => p.state === 'home').length;
  if (!outOfTime && !allDone) return 'playing';
  return homeCount >= g.level.needed ? 'won' : 'lost';
};

/** Advances the whole game by one tick. */
export const step = (g: Game): Game => {
  if (g.outcome !== 'playing') return g;
  const tick = g.tick + 1;
  const dropNow =
    g.released < g.level.count &&
    tick >= FIRST_DROP &&
    (tick - FIRST_DROP) % g.level.releaseEvery === 0;
  const arrivals = dropNow ? [spawn(g.released, g.level.entrance.x, g.level.entrance.y)] : [];
  const blockers = g.pebbles.filter((p) => p.state === 'blocker').map(({ x, y }) => ({ x, y }));
  const around = { terrain: g.terrain, blockers };
  const pebbles = [...g.pebbles, ...arrivals].map((p) => {
    const next = stepPebble(p, around);
    return reachedExit(g, next) ? { ...next, state: 'home' as const } : next;
  });
  const released = g.released + arrivals.length;
  return { ...g, tick, released, pebbles, outcome: decide(g, pebbles, released, tick) };
};

/** The pebble nearest a point (in world pixels), if one is close enough to pick. */
export const pebbleAt = (
  g: Game,
  x: number,
  y: number,
  radius = PICK_RADIUS,
): Pebble | undefined => {
  let best: Pebble | undefined;
  let bestDistance = radius;
  for (const p of g.pebbles) {
    if (!isActive(p)) continue;
    // Aim at the middle of the body, not the feet.
    const d = Math.hypot(p.x - x, p.y - 6 - y);
    if (d <= bestDistance) {
      best = p;
      bestDistance = d;
    }
  }
  return best;
};

/** Gives a job to a pebble if any of that job are left and the pebble can take it. */
export const assign = (g: Game, id: number, job: Job): Game => {
  const target = g.pebbles.find((p) => p.id === id);
  if (!target || g.jobs[job] <= 0 || !canTake(target) || g.outcome !== 'playing') return g;
  return {
    ...g,
    jobs: { ...g.jobs, [job]: g.jobs[job] - 1 },
    pebbles: g.pebbles.map((p) => (p.id === id ? takeJob(p, job) : p)),
  };
};
