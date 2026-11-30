import type { Job } from './pebble.ts';
import { EARTH, type Shape, STEEL } from './terrain.ts';

export type Level = {
  readonly id: string;
  readonly name: string;
  /** One line shown before the level starts. */
  readonly hint: string;
  readonly width: number;
  readonly height: number;
  readonly shapes: readonly Shape[];
  /** Where pebbles drop in (they appear here and fall). */
  readonly entrance: { readonly x: number; readonly y: number };
  /** The foot of the exit door: a pebble walking past within reach goes home. */
  readonly exit: { readonly x: number; readonly y: number };
  readonly count: number;
  readonly needed: number;
  /** Ticks between one pebble dropping in and the next. */
  readonly releaseEvery: number;
  readonly timeLimitSeconds: number;
  readonly jobs: Readonly<Record<Job, number>>;
};

const earth = (x: number, y: number, w: number, h: number): Shape => ({
  kind: 'rect',
  x,
  y,
  w,
  h,
  material: EARTH,
});
const steel = (x: number, y: number, w: number, h: number): Shape => ({
  kind: 'rect',
  x,
  y,
  w,
  h,
  material: STEEL,
});

/**
 * Level 1. The pebblefolk drop onto a ledge that ends at a gap. Across the gap is a floor with
 * the exit underneath it: bridge the gap, then dig down through the floor.
 */
export const firstSteps: Level = {
  id: 'first-steps',
  name: 'First Steps',
  hint: 'Bridge the gap, then dig down to the door below.',
  width: 960,
  height: 540,
  shapes: [
    steel(40, 140, 20, 180),
    earth(60, 240, 360, 70),
    { kind: 'ellipse', cx: 240, cy: 300, rx: 190, ry: 40, material: EARTH },
    earth(444, 240, 456, 36),
    steel(880, 120, 30, 160),
    steel(470, 276, 12, 90),
    earth(482, 340, 418, 40),
    { kind: 'ellipse', cx: 700, cy: 380, rx: 230, ry: 30, material: EARTH },
    steel(890, 276, 20, 70),
  ],
  entrance: { x: 120, y: 150 },
  exit: { x: 820, y: 339 },
  count: 20,
  needed: 15,
  releaseEvery: 90,
  timeLimitSeconds: 240,
  jobs: { blocker: 2, digger: 2, builder: 2 },
};

export const levels: readonly Level[] = [firstSteps];
