import { describe, expect, it } from 'vitest';
import { type Pebble, spawn, stepPebble, takeJob, canTake, isActive } from './pebble.ts';
import { BRICKS, SAFE_FALL } from './rules.ts';
import { createTerrain, EARTH, fillRect, isSolid, STEEL, type Terrain } from './terrain.ts';

const ground = (t: Terrain, y = 100): Terrain => {
  fillRect(t, 0, y, t.width, 20, EARTH);
  return t;
};

const walker = (x: number, y = 99, dir: 1 | -1 = 1): Pebble => ({
  ...spawn(0, x, y),
  state: 'walking',
  dir,
});

const run = (p: Pebble, t: Terrain, ticks: number, blockers: { x: number; y: number }[] = []) => {
  let q = p;
  for (let i = 0; i < ticks; i++) q = stepPebble(q, { terrain: t, blockers });
  return q;
};

describe('walking', () => {
  it('walks a pixel every two ticks on flat ground', () => {
    const t = ground(createTerrain(200, 200));
    expect(run(walker(50), t, 20)).toMatchObject({ x: 60, y: 99, state: 'walking' });
  });

  it('climbs small steps and follows small dips', () => {
    const t = ground(createTerrain(200, 200));
    fillRect(t, 60, 96, 20, 4, EARTH);
    const up = run(walker(50), t, 22);
    expect(up).toMatchObject({ x: 61, y: 95 });
    const down = run(up, t, 40);
    expect(down.y).toBe(99);
  });

  it('turns round at a tall wall', () => {
    const t = ground(createTerrain(200, 200));
    fillRect(t, 60, 60, 10, 40, STEEL);
    const p = run(walker(50), t, 40);
    expect(p.dir).toBe(-1);
    expect(p.x).toBeLessThan(60);
  });

  it('turns round under a low ceiling', () => {
    const t = ground(createTerrain(200, 200));
    fillRect(t, 60, 90, 30, 2, STEEL);
    expect(run(walker(50), t, 40).dir).toBe(-1);
  });

  it('turns round at a blocker in front, but not one behind', () => {
    const t = ground(createTerrain(200, 200));
    expect(run(walker(50), t, 40, [{ x: 60, y: 99 }]).dir).toBe(-1);
    expect(run(walker(50), t, 40, [{ x: 40, y: 99 }]).dir).toBe(1);
  });
});

describe('falling', () => {
  it('lands safely from a short fall', () => {
    const t = ground(createTerrain(200, 300));
    const p = run(spawn(0, 50, 40), t, 40);
    expect(p).toMatchObject({ state: 'walking', y: 99 });
  });

  it('splats after a long fall', () => {
    const t = ground(createTerrain(200, 300), 250);
    const p = run(spawn(0, 50, 249 - SAFE_FALL - 10), t, 100);
    expect(p.state).toBe('splatted');
    expect(isActive(p)).toBe(false);
  });

  it('walks off an edge and is lost below the world', () => {
    const t = createTerrain(200, 200);
    fillRect(t, 0, 100, 60, 10, EARTH);
    const p = run(walker(55), t, 200);
    expect(p.state).toBe('lost');
  });
});

describe('jobs', () => {
  it('only walkers take jobs', () => {
    expect(canTake(walker(10))).toBe(true);
    expect(canTake(spawn(0, 10, 10))).toBe(false);
  });

  it('a blocker stays put until the ground goes, then falls', () => {
    const t = ground(createTerrain(200, 200));
    const b = run(takeJob(walker(50), 'blocker'), t, 30);
    expect(b).toMatchObject({ state: 'blocker', x: 50 });
    fillRect(t, 0, 100, 200, 20, 0);
    expect(stepPebble(b, { terrain: t, blockers: [] }).state).toBe('falling');
  });

  it('a digger digs down through earth and falls out the bottom', () => {
    const t = ground(createTerrain(200, 200));
    const p = run(takeJob(walker(50), 'digger'), t, 6 * 21);
    expect(p.state).toBe('falling');
    expect(p.y).toBeGreaterThanOrEqual(119);
    expect(isSolid(t, 50, 110)).toBe(false);
  });

  it('a digger stops at steel and walks on', () => {
    const t = ground(createTerrain(200, 200));
    fillRect(t, 0, 104, 200, 4, STEEL);
    const p = run(takeJob(walker(50), 'digger'), t, 6 * 5);
    expect(p).toMatchObject({ state: 'walking', y: 103, x: 50 });
  });

  it('a builder lays all its bricks as a rising stair, then walks on', () => {
    const t = ground(createTerrain(300, 200));
    const p = run(takeJob(walker(50), 'builder'), t, 8 * BRICKS);
    expect(p.state).toBe('walking');
    expect(p.y).toBe(99 - 2 * BRICKS);
    expect(p.x).toBe(50 + 4 * BRICKS);
    expect(isSolid(t, 60, 98)).toBe(true);
  });

  it('a builder stops at a wall and turns back', () => {
    const t = ground(createTerrain(300, 200));
    fillRect(t, 62, 40, 10, 60, STEEL);
    const p = run(takeJob(walker(50), 'builder'), t, 8 * BRICKS);
    expect(p.state).toBe('walking');
    expect(p.dir).toBe(-1);
  });

  it('finished pebbles stay as they are', () => {
    const t = ground(createTerrain(200, 200));
    const home: Pebble = { ...walker(50), state: 'home' };
    expect(stepPebble(home, { terrain: t, blockers: [] })).toBe(home);
  });
});
