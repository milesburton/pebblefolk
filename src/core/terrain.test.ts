import { describe, expect, it } from 'vitest';
import {
  addEarth,
  createTerrain,
  EARTH,
  EMPTY,
  fillRect,
  isSolid,
  materialAt,
  removeEarth,
  STEEL,
  terrainFromShapes,
} from './terrain.ts';

describe('terrain', () => {
  it('treats the sides as walls and the top and bottom as open air', () => {
    const t = createTerrain(10, 10);
    expect(materialAt(t, -1, 5)).toBe(STEEL);
    expect(materialAt(t, 10, 5)).toBe(STEEL);
    expect(materialAt(t, 5, -1)).toBe(EMPTY);
    expect(materialAt(t, 5, 10)).toBe(EMPTY);
  });

  it('digs earth but never steel, and counts what it removed', () => {
    const t = createTerrain(10, 10);
    fillRect(t, 0, 0, 5, 1, EARTH);
    fillRect(t, 5, 0, 5, 1, STEEL);
    expect(removeEarth(t, 0, 0, 10, 1)).toBe(5);
    expect(isSolid(t, 2, 0)).toBe(false);
    expect(materialAt(t, 7, 0)).toBe(STEEL);
  });

  it('builds earth only into air', () => {
    const t = createTerrain(10, 10);
    fillRect(t, 0, 0, 1, 1, STEEL);
    addEarth(t, 0, 0, 3, 1);
    expect(materialAt(t, 0, 0)).toBe(STEEL);
    expect(materialAt(t, 2, 0)).toBe(EARTH);
  });

  it('ignores edits outside the world and bumps the version on every edit', () => {
    const t = createTerrain(4, 4);
    const before = t.version;
    fillRect(t, -2, -2, 8, 8, EARTH);
    expect(removeEarth(t, -2, -2, 8, 8)).toBe(16);
    expect(t.version).toBe(before + 2);
  });

  it('paints rectangles and ellipses from level shapes', () => {
    const t = terrainFromShapes(40, 40, [
      { kind: 'rect', x: 0, y: 30, w: 40, h: 10, material: EARTH },
      { kind: 'ellipse', cx: 20, cy: 10, rx: 5, ry: 3, material: STEEL },
    ]);
    expect(materialAt(t, 0, 35)).toBe(EARTH);
    expect(materialAt(t, 20, 10)).toBe(STEEL);
    expect(materialAt(t, 25, 13)).toBe(EMPTY);
  });
});
