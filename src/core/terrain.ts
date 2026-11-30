// The world is a grid of single-pixel cells. Earth can be dug and built; steel cannot be dug.
// Cells are mutated in place for speed (a level is about half a million cells); everything
// else in the core is immutable. `version` changes on every edit so the renderer can redraw.

export const EMPTY = 0;
export const EARTH = 1;
export const STEEL = 2;
export type Material = typeof EMPTY | typeof EARTH | typeof STEEL;

export type Terrain = {
  readonly width: number;
  readonly height: number;
  readonly cells: Uint8Array;
  version: number;
};

export type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; material: Material }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; material: Material };

export const createTerrain = (width: number, height: number): Terrain => ({
  width,
  height,
  cells: new Uint8Array(width * height),
  version: 0,
});

/** Off the sides is steel (a wall), above the top and below the bottom is open air. */
export const materialAt = (t: Terrain, x: number, y: number): Material => {
  if (x < 0 || x >= t.width) return STEEL;
  if (y < 0 || y >= t.height) return EMPTY;
  return t.cells[y * t.width + x] as Material;
};

export const isSolid = (t: Terrain, x: number, y: number): boolean => materialAt(t, x, y) !== EMPTY;

const setCell = (t: Terrain, x: number, y: number, m: Material): void => {
  if (x < 0 || x >= t.width || y < 0 || y >= t.height) return;
  t.cells[y * t.width + x] = m;
};

export const fillRect = (
  t: Terrain,
  x: number,
  y: number,
  w: number,
  h: number,
  m: Material,
): void => {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setCell(t, xx, yy, m);
  t.version++;
};

/** Adds earth only where there is air, so building never overwrites steel or other earth. */
export const addEarth = (t: Terrain, x: number, y: number, w: number, h: number): void => {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (materialAt(t, xx, yy) === EMPTY) setCell(t, xx, yy, EARTH);
  t.version++;
};

/** Removes earth (never steel) from a rectangle and returns how many cells were removed. */
export const removeEarth = (t: Terrain, x: number, y: number, w: number, h: number): number => {
  let removed = 0;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (materialAt(t, xx, yy) === EARTH && yy >= 0 && yy < t.height) {
        setCell(t, xx, yy, EMPTY);
        removed++;
      }
  t.version++;
  return removed;
};

const paintShape = (t: Terrain, s: Shape): void => {
  if (s.kind === 'rect') {
    fillRect(t, s.x, s.y, s.w, s.h, s.material);
    return;
  }
  for (let y = Math.floor(s.cy - s.ry); y <= Math.ceil(s.cy + s.ry); y++)
    for (let x = Math.floor(s.cx - s.rx); x <= Math.ceil(s.cx + s.rx); x++) {
      const dx = (x - s.cx) / s.rx;
      const dy = (y - s.cy) / s.ry;
      if (dx * dx + dy * dy <= 1) setCell(t, x, y, s.material);
    }
  t.version++;
};

export const terrainFromShapes = (
  width: number,
  height: number,
  shapes: readonly Shape[],
): Terrain => {
  const t = createTerrain(width, height);
  for (const s of shapes) paintShape(t, s);
  return t;
};
