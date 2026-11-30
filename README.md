# Pebblefolk

> **Work in progress. This is a toy project**, built for fun and to experiment. Expect missing features, rough edges and breaking changes. Not production software.

A browser puzzle game. Little round pebblefolk drop out of a hatch and walk blindly forward. Hand out
a few jobs to get enough of them home through the glowing door:

- **Blocker** (1): stands still and turns everyone else round.
- **Digger** (2): digs straight down through earth (not steel).
- **Builder** (3): lays a rising bridge of 12 bricks.

Click a pebble to give it the selected job. **P** or Space pauses, **F** fast-forwards, **R** restarts.

Play it: <https://milesburton.github.io/pebblefolk/>

An original game in the genre of the early-90s "lead the walkers" puzzlers. The name, characters,
art and levels are all our own.

## How it works

- `src/core/` is pure and deterministic: a fixed 60 ticks per second, no randomness, no I/O. The same
  clicks on the same ticks always give the same result, so levels are proven solvable by tests that
  play them.
- The world is a grid of single-pixel cells (air, earth, steel). Diggers and builders edit it in place;
  everything else is immutable.
- All tuning numbers are in `src/core/rules.ts`. Levels are data in `src/core/level.ts`, built from
  rectangles and ellipses.
- `src/render.ts` draws smooth 2D on a canvas: the terrain is shaded per pixel into an offscreen image
  (with a baked shadow) only when it changes; pebbles, doors and the sky are vector shapes.

```
npm ci
npm run dev        # develop
npm test           # pure core tests, including a full play of every level
npm run build      # dist/index.html (single file, works from file://)
```

## Standards

Same as ski-run: Conventional Commits enforced by a `commit-msg` hook, a `pre-commit` hook running
format, lint (no `any`, no `Math.random`), types, Markdown lint and tests. CI runs all of those plus
coverage thresholds, the build, `npm audit` (high), a clean-tree check and a gitleaks secret scan;
deploy to GitHub Pages needs every one.
