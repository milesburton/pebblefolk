import {
  BLOCK_REACH,
  BODY_HEIGHT,
  BRICK_ADVANCE,
  BRICK_HEIGHT,
  BRICK_WIDTH,
  BRICKS,
  BUILD_EVERY,
  DIG_EVERY,
  DIG_WIDTH,
  FALL_SPEED,
  MAX_STEP_DOWN,
  MAX_STEP_UP,
  SAFE_FALL,
  WALK_EVERY,
} from './rules.ts';
import {
  addEarth,
  EARTH,
  EMPTY,
  isSolid,
  materialAt,
  removeEarth,
  type Terrain,
} from './terrain.ts';

// A pebble stands at (x, y): cell (x, y) is air and the cell below it, (x, y + 1), is ground.

export type Job = 'blocker' | 'digger' | 'builder';
export type State = 'falling' | 'walking' | Job | 'home' | 'splatted' | 'lost';
export type Dir = 1 | -1;

export type Pebble = {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly dir: Dir;
  readonly state: State;
  /** Pixels fallen so far in the current fall. */
  readonly fell: number;
  /** Ticks spent in the current state, for pacing jobs and walking. */
  readonly timer: number;
  readonly bricksLeft: number;
};

export const spawn = (id: number, x: number, y: number): Pebble => ({
  id,
  x,
  y,
  dir: 1,
  state: 'falling',
  fell: 0,
  timer: 0,
  bricksLeft: 0,
});

export const isActive = (p: Pebble): boolean =>
  p.state !== 'home' && p.state !== 'splatted' && p.state !== 'lost';

export type Surroundings = {
  readonly terrain: Terrain;
  /** Where the blockers stand, so walkers can turn at them. */
  readonly blockers: readonly { x: number; y: number }[];
};

const walkOn = (p: Pebble, timer = 0): Pebble => ({ ...p, state: 'walking', timer, fell: 0 });
const startFalling = (p: Pebble): Pebble => ({ ...p, state: 'falling', fell: 0, timer: 0 });
const turn = (p: Pebble): Pebble => ({ ...p, dir: p.dir === 1 ? -1 : 1 });

const blockedByBlocker = (p: Pebble, nx: number, around: Surroundings): boolean =>
  around.blockers.some(
    (b) =>
      Math.abs(b.y - p.y) <= BODY_HEIGHT &&
      Math.abs(b.x - nx) <= BLOCK_REACH &&
      Math.sign(b.x - p.x) === p.dir,
  );

const headClear = (t: Terrain, x: number, y: number): boolean => {
  for (let h = 1; h < BODY_HEIGHT; h++) if (isSolid(t, x, y - h)) return false;
  return true;
};

const walk = (p: Pebble, around: Surroundings): Pebble => {
  const timer = p.timer + 1;
  if (timer % WALK_EVERY !== 0) return { ...p, timer };
  const t = around.terrain;
  const nx = p.x + p.dir;
  if (blockedByBlocker(p, nx, around)) return { ...turn(p), timer };

  if (isSolid(t, nx, p.y)) {
    for (let up = 1; up <= MAX_STEP_UP; up++)
      if (!isSolid(t, nx, p.y - up))
        return headClear(t, nx, p.y - up)
          ? { ...p, x: nx, y: p.y - up, timer }
          : { ...turn(p), timer };
    return { ...turn(p), timer };
  }
  if (!headClear(t, nx, p.y)) return { ...turn(p), timer };
  for (let down = 0; down <= MAX_STEP_DOWN; down++)
    if (isSolid(t, nx, p.y + down + 1)) return { ...p, x: nx, y: p.y + down, timer };
  return startFalling({ ...p, x: nx });
};

const fall = (p: Pebble, t: Terrain): Pebble => {
  let { y, fell } = p;
  for (let i = 0; i < FALL_SPEED; i++) {
    if (isSolid(t, p.x, y + 1)) {
      return fell > SAFE_FALL ? { ...p, y, fell, state: 'splatted' } : walkOn({ ...p, y });
    }
    y++;
    fell++;
    if (y >= t.height) return { ...p, y, fell, state: 'lost' };
  }
  return { ...p, y, fell };
};

const dig = (p: Pebble, t: Terrain): Pebble => {
  const timer = p.timer + 1;
  if (timer % DIG_EVERY !== 0) return { ...p, timer };
  const below = materialAt(t, p.x, p.y + 1);
  if (below === EMPTY) return startFalling(p);
  if (below !== EARTH) return walkOn(p);
  removeEarth(t, p.x - Math.floor(DIG_WIDTH / 2), p.y + 1, DIG_WIDTH, 1);
  const y = p.y + 1;
  return isSolid(t, p.x, y + 1) ? { ...p, y, timer } : startFalling({ ...p, y });
};

const build = (p: Pebble, t: Terrain): Pebble => {
  const timer = p.timer + 1;
  if (timer % BUILD_EVERY !== 0) return { ...p, timer };
  const left = p.dir === 1 ? p.x : p.x - BRICK_WIDTH + 1;
  addEarth(t, left, p.y - BRICK_HEIGHT + 1, BRICK_WIDTH, BRICK_HEIGHT);
  const nx = p.x + p.dir * BRICK_ADVANCE;
  const ny = p.y - BRICK_HEIGHT;
  const bricksLeft = p.bricksLeft - 1;
  // Stop at a wall or a low ceiling; otherwise climb onto the new brick.
  for (let step = 1; step <= BRICK_ADVANCE; step++)
    if (isSolid(t, p.x + p.dir * step, ny) || !headClear(t, p.x + p.dir * step, ny))
      return walkOn(turn({ ...p, y: ny }));
  const moved = { ...p, x: nx, y: ny, timer, bricksLeft };
  return bricksLeft <= 0 ? walkOn(moved) : moved;
};

/** One tick for one pebble. Diggers and builders change the terrain in place. */
export const stepPebble = (p: Pebble, around: Surroundings): Pebble => {
  switch (p.state) {
    case 'falling':
      return fall(p, around.terrain);
    case 'walking':
      return walk(p, around);
    case 'digger':
      return dig(p, around.terrain);
    case 'builder':
      return build(p, around.terrain);
    case 'blocker':
      // A blocker whose ground is dug away falls like anyone else.
      return isSolid(around.terrain, p.x, p.y + 1) ? p : startFalling(p);
    default:
      return p;
  }
};

/** Whether a job can be given to this pebble right now. */
export const canTake = (p: Pebble): boolean => p.state === 'walking';

export const takeJob = (p: Pebble, job: Job): Pebble => ({
  ...p,
  state: job,
  timer: 0,
  bricksLeft: job === 'builder' ? BRICKS : 0,
});
