import type { Game } from './core/game.ts';
import type { Pebble } from './core/pebble.ts';
import { EARTH, STEEL, type Terrain } from './core/terrain.ts';

// Smooth 2D drawing on a canvas. The terrain is shaded per pixel into an offscreen image whenever
// it changes; everything else is drawn as vector shapes every frame.

type Layers = {
  sky: HTMLCanvasElement;
  ground: HTMLCanvasElement;
  groundVersion: number;
};

const offscreen = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/** Cheap repeatable noise for texture (the core forbids Math.random; so does this file). */
const grain = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) & 255) / 255;
};

const paintSky = (w: number, h: number): HTMLCanvasElement => {
  const c = offscreen(w, h);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#16233f');
  sky.addColorStop(0.55, '#3c4f7a');
  sky.addColorStop(1, '#e8a77c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x = grain(i, 7) * w;
    const y = grain(i, 19) * h * 0.45;
    g.globalAlpha = 0.3 + grain(i, 3) * 0.6;
    g.fillStyle = '#fdf6e3';
    g.beginPath();
    g.arc(x, y, 0.6 + grain(i, 11), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const hills = [
    { y: h * 0.72, amp: 40, colour: '#4a5f8a', step: 0.006 },
    { y: h * 0.82, amp: 30, colour: '#3a4c70', step: 0.009 },
  ];
  for (const hill of hills) {
    g.fillStyle = hill.colour;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8)
      g.lineTo(
        x,
        hill.y -
          Math.sin(x * hill.step) * hill.amp -
          Math.sin(x * hill.step * 2.7) * hill.amp * 0.4,
      );
    g.lineTo(w, h);
    g.fill();
  }
  return c;
};

/** Shades the terrain, then bakes a soft drop shadow under it into the target layer. */
const paintGround = (t: Terrain, target: HTMLCanvasElement): void => {
  const flat = offscreen(t.width, t.height);
  const g = flat.getContext('2d') as CanvasRenderingContext2D;
  const img = g.createImageData(t.width, t.height);
  const px = img.data;
  // Depth below the nearest air above, per column, for moss on top and darker soil below.
  for (let x = 0; x < t.width; x++) {
    let depth = 0;
    for (let y = 0; y < t.height; y++) {
      const m = t.cells[y * t.width + x];
      const i = (y * t.width + x) * 4;
      if (m === 0) {
        depth = 0;
        continue;
      }
      depth++;
      const n = grain(x >> 1, y >> 1) * 18 - 9;
      let r: number;
      let gr: number;
      let b: number;
      if (m === EARTH) {
        if (depth <= 3) [r, gr, b] = [112 + n, 186 + n, 104 + n];
        else if (depth <= 5) [r, gr, b] = [86 + n, 140 + n, 82 + n];
        else {
          const dark = Math.min(depth, 60) * 0.6;
          [r, gr, b] = [176 - dark + n, 122 - dark + n, 84 - dark * 0.6 + n];
        }
      } else if (m === STEEL) {
        const seam = x % 30 === 0 || y % 30 === 0 ? -22 : 0;
        const top = depth <= 2 ? 30 : 0;
        [r, gr, b] = [
          120 + seam + top + n * 0.4,
          134 + seam + top + n * 0.4,
          156 + seam + top + n * 0.4,
        ];
      } else [r, gr, b] = [0, 0, 0];
      px[i] = r;
      px[i + 1] = gr;
      px[i + 2] = b;
      px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const out = target.getContext('2d') as CanvasRenderingContext2D;
  out.clearRect(0, 0, t.width, t.height);
  out.shadowColor = 'rgba(8, 12, 24, 0.55)';
  out.shadowBlur = 10;
  out.shadowOffsetY = 3;
  out.drawImage(flat, 0, 0);
};

export const createLayers = (t: Terrain): Layers => ({
  sky: paintSky(t.width, t.height),
  ground: offscreen(t.width, t.height),
  groundVersion: -1,
});

const drawDoorway = (g: CanvasRenderingContext2D, x: number, y: number, tick: number) => {
  const glow = g.createRadialGradient(x, y - 14, 2, x, y - 14, 40);
  const pulse = 0.55 + Math.sin(tick / 20) * 0.1;
  glow.addColorStop(0, `rgba(255, 214, 140, ${pulse})`);
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  g.fillStyle = glow;
  g.fillRect(x - 40, y - 54, 80, 70);
  g.fillStyle = '#5b3a29';
  g.beginPath();
  g.moveTo(x - 14, y + 1);
  g.lineTo(x - 14, y - 16);
  g.arc(x, y - 16, 14, Math.PI, 0);
  g.lineTo(x + 14, y + 1);
  g.fill();
  g.fillStyle = '#ffd98a';
  g.beginPath();
  g.moveTo(x - 9, y + 1);
  g.lineTo(x - 9, y - 15);
  g.arc(x, y - 15, 9, Math.PI, 0);
  g.lineTo(x + 9, y + 1);
  g.fill();
};

const drawHatch = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(x, y + 4, 26, 6, 0, 0, Math.PI * 2);
  g.fill();
  const wood = g.createLinearGradient(x, y - 14, x, y + 2);
  wood.addColorStop(0, '#a8774f');
  wood.addColorStop(1, '#6e4a31');
  g.fillStyle = wood;
  g.beginPath();
  g.roundRect(x - 24, y - 14, 48, 16, 8);
  g.fill();
  g.fillStyle = '#2a1c14';
  g.beginPath();
  g.roundRect(x - 14, y - 2, 28, 6, 3);
  g.fill();
};

const bodyColours: Record<string, [string, string]> = {
  walking: ['#e3e8ef', '#97a6bb'],
  falling: ['#e3e8ef', '#97a6bb'],
  blocker: ['#ffd2a8', '#d9824a'],
  digger: ['#f4e3a1', '#b89a3d'],
  builder: ['#c9e2ff', '#5f8fd0'],
};

const drawPebble = (g: CanvasRenderingContext2D, p: Pebble, hovered: boolean) => {
  const cx = p.x;
  const cy = p.y - 7;
  const [light, dark] = bodyColours[p.state] ?? bodyColours.walking;
  const stride = p.state === 'walking' ? Math.sin(p.x * 0.8) * 1.6 : 0;

  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(cx, p.y + 1, 6, 1.6, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#3b3f4a';
  g.beginPath();
  g.ellipse(cx - 3 + stride, p.y, 2.4, 1.4, 0, 0, Math.PI * 2);
  g.ellipse(cx + 3 - stride, p.y, 2.4, 1.4, 0, 0, Math.PI * 2);
  g.fill();

  if (p.state === 'blocker') {
    g.strokeStyle = dark;
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - 6, cy);
    g.lineTo(cx - 11, cy - 4);
    g.moveTo(cx + 6, cy);
    g.lineTo(cx + 11, cy - 4);
    g.stroke();
  }

  const body = g.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, 8);
  body.addColorStop(0, light);
  body.addColorStop(1, dark);
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(cx, cy, 6.2, 7, 0, 0, Math.PI * 2);
  g.fill();

  const look = p.state === 'blocker' ? 0 : p.dir * 1.6;
  const wide = p.state === 'falling' && p.fell > 20 ? 1.6 : 1.2;
  for (const ex of [-2.2, 2.2]) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(cx + ex + look, cy - 2, 1.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1d2433';
    g.beginPath();
    g.arc(cx + ex + look * 1.3, cy - 2, wide * 0.7, 0, Math.PI * 2);
    g.fill();
  }

  if (p.state === 'digger') {
    g.fillStyle = '#f2c230';
    g.beginPath();
    g.ellipse(cx, cy - 5.5, 6, 3, 0, Math.PI, 0);
    g.fill();
  }
  if (p.state === 'builder') {
    g.fillStyle = '#b7643a';
    g.fillRect(cx + p.dir * 4 - 3, cy + 1, 6, 3);
  }
  if (hovered) {
    g.strokeStyle = 'rgba(255, 236, 180, 0.9)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(cx, cy, 11, 0, Math.PI * 2);
    g.stroke();
  }
};

export type View = { scale: number; offsetX: number; offsetY: number };

/** Fits the world into the canvas, centred, keeping its shape. */
export const fit = (canvas: HTMLCanvasElement, world: { width: number; height: number }): View => {
  const scale = Math.min(canvas.width / world.width, canvas.height / world.height);
  return {
    scale,
    offsetX: (canvas.width - world.width * scale) / 2,
    offsetY: (canvas.height - world.height * scale) / 2,
  };
};

export const draw = (
  canvas: HTMLCanvasElement,
  layers: Layers,
  game: Game,
  hoveredId: number | undefined,
): void => {
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const t = game.terrain;
  if (layers.groundVersion !== t.version) {
    paintGround(t, layers.ground);
    layers.groundVersion = t.version;
  }
  const v = fit(canvas, t);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0e1626';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(v.scale, 0, 0, v.scale, v.offsetX, v.offsetY);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(layers.sky, 0, 0);
  drawDoorway(g, game.level.exit.x, game.level.exit.y, game.tick);
  g.drawImage(layers.ground, 0, 0);
  drawHatch(g, game.level.entrance.x, game.level.entrance.y);
  for (const p of game.pebbles)
    if (p.state !== 'home' && p.state !== 'lost' && p.state !== 'splatted')
      drawPebble(g, p, p.id === hoveredId);
};
