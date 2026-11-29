import { rng } from '../game/daily';
import * as S from './sprites';

/**
 * Layered pixel-art ocean renderer.
 * Everything is drawn at a low logical resolution and scaled up by an integer factor
 * with nearest-neighbour sampling. Decorative only: it never affects game state.
 *
 * World units: logical pixels. 1,000 m of earned depth = one screen height (H).
 */

type Canvas = HTMLCanvasElement;
type RGB = [number, number, number];

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((r) => r.map((v) => (v + 0.5) / 16));

const WATER_KEYS: [number, string][] = [
  [0, '#5fd4e6'],
  [500, '#2fb2cf'],
  [1500, '#1f8fbd'],
  [2500, '#1a64a8'],
  [3000, '#1a4b8f'],
  [4000, '#152f6a'],
  [4800, '#0f1c48'],
  [5500, '#0b1233'],
  [6000, '#080b24'],
  [7000, '#05061a'],
  [8000, '#030310'],
];
// [depth, base, edge highlight, dark]
const WALL_KEYS: [number, string, string, string][] = [
  [400, '#2d6a73', '#6fc4b4', '#1d4a55'],
  [2400, '#2a5f73', '#5fae9f', '#1a4250'],
  [2800, '#24456b', '#4a74a3', '#16304f'],
  [4400, '#1f3a60', '#3f6596', '#132a48'],
  [4800, '#1a2238', '#3a4774', '#0f1426'],
  [5400, '#171d33', '#36406a', '#0d1122'],
  [5900, '#121427', '#3d3166', '#08091a'],
  [8000, '#0d0e1e', '#352a5e', '#05050f'],
];
const WALL_WIDTH_KEYS: [number, number][] = [
  [0, 0],
  [250, 0],
  [700, 0.075],
  [2500, 0.09],
  [4500, 0.11],
  [5500, 0.14],
  [6500, 0.19],
  [8000, 0.22],
];

type DecorZone = 'reef' | 'twilight' | 'deep' | 'abyss';
function decorZone(depth: number): DecorZone | null {
  if (depth < 450) return null;
  if (depth < 2550) return 'reef';
  if (depth < 4500) return 'twilight';
  if (depth < 5500) return 'deep';
  return 'abyss';
}

// ── colour helpers ──
const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const WATER_RGB = WATER_KEYS.map(([d, h]) => [d, hexRgb(h)] as const);
function waterAt(depth: number): RGB {
  if (depth <= WATER_RGB[0][0]) return WATER_RGB[0][1];
  for (let i = 1; i < WATER_RGB.length; i++) {
    const [d1, c1] = WATER_RGB[i];
    const [d0, c0] = WATER_RGB[i - 1];
    if (depth <= d1) return mix(c0, c1, (depth - d0) / (d1 - d0));
  }
  return WATER_RGB[WATER_RGB.length - 1][1];
}
const WALL_RGB = WALL_KEYS.map(([d, a, b, c]) => [d, hexRgb(a), hexRgb(b), hexRgb(c)] as const);
function wallAt(depth: number): [RGB, RGB, RGB] {
  if (depth <= WALL_RGB[0][0]) return [WALL_RGB[0][1], WALL_RGB[0][2], WALL_RGB[0][3]];
  for (let i = 1; i < WALL_RGB.length; i++) {
    const k1 = WALL_RGB[i];
    const k0 = WALL_RGB[i - 1];
    if (depth <= k1[0]) {
      const t = smooth((depth - k0[0]) / (k1[0] - k0[0]));
      return [mix(k0[1], k1[1], t), mix(k0[2], k1[2], t), mix(k0[3], k1[3], t)];
    }
  }
  const l = WALL_RGB[WALL_RGB.length - 1];
  return [l[1], l[2], l[3]];
}
function interp(keys: [number, number][], x: number): number {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) {
      const [x0, y0] = keys[i - 1];
      const [x1, y1] = keys[i];
      return y0 + (y1 - y0) * smooth((x - x0) / (x1 - x0));
    }
  }
  return keys[keys.length - 1][1];
}

function valueNoise(seed: number): (x: number) => number {
  const r = rng(seed);
  const v = Array.from({ length: 1024 }, () => r());
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = v[i & 1023];
    const b = v[(i + 1) & 1023];
    return a + (b - a) * smooth(f);
  };
}
const hash2 = (x: number, y: number) => (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 1000) / 1000;

function makeCanvas(w: number, h: number): Canvas {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}
function ctx2d(c: Canvas): CanvasRenderingContext2D {
  const x = c.getContext('2d');
  if (!x) throw new Error('2D canvas unavailable');
  x.imageSmoothingEnabled = false;
  return x;
}

const spriteCache = new Map<S.SpriteDef, { normal: Canvas; flipped: Canvas }>();
function sprite(def: S.SpriteDef, flipped = false): Canvas {
  let entry = spriteCache.get(def);
  if (!entry) {
    const w = def.rows[0].length;
    const h = def.rows.length;
    const normal = makeCanvas(w, h);
    const flip = makeCanvas(w, h);
    const a = ctx2d(normal);
    const b = ctx2d(flip);
    def.rows.forEach((row, y) => {
      if (row.length !== w) throw new Error(`Sprite row ${y} has width ${row.length}, expected ${w}`);
      for (let x = 0; x < w; x++) {
        const col = def.pal[row[x]];
        if (!col) continue;
        a.fillStyle = col;
        a.fillRect(x, y, 1, 1);
        b.fillStyle = col;
        b.fillRect(w - 1 - x, y, 1, 1);
      }
    });
    entry = { normal, flipped: flip };
    spriteCache.set(def, entry);
  }
  return flipped ? entry.flipped : entry.normal;
}

const glowCache = new Map<string, Canvas>();
/** Dithered, stepped radial glow: crisp pixels, no smooth gradient. */
function glow(radius: number, color: string): Canvas {
  const key = `${radius}:${color}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const size = radius * 2 + 1;
  const c = makeCanvas(size, size);
  const g = ctx2d(c);
  const rgb = hexRgb(color);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - radius, y - radius) / radius;
      if (d > 1) continue;
      const i = Math.pow(1 - d, 1.4);
      let a = 0;
      if (i > 0.6) a = 0.75;
      else if (i > 0.3) a = 0.4;
      else if (BAYER[y & 3][x & 3] < i * 3) a = 0.2;
      if (a > 0) {
        g.fillStyle = css(rgb, a);
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  glowCache.set(key, c);
  return c;
}

// ── entity types ──
interface School { y: number; dir: 1 | -1; speed: number; def: S.SpriteDef; count: number; phase: number }
interface Drifter { x: number; y: number; phase: number; speed: number; dir: 1 | -1 }
interface Kelp { x: number; y: number; h: number; phase: number }
interface Emitter { x: number; y: number; acc: number }
interface Twinkle { x: number; y: number; phase: number; color: string }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'bubble' | 'smoke' | 'spark' }
interface Mote { x: number; y: number; speed: number; seed: number }

export interface SceneLayout {
  anchorX: number;
  anchorY: number;
}

export class OceanScene {
  private canvas: Canvas;
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private scale = 1;
  private OY = 0;
  private OYF = 0;
  private wide = false;
  private water: Canvas | null = null;
  private far: Canvas | null = null;
  private near: Canvas | null = null;
  private vignette: Canvas | null = null;
  private schools: School[] = [];
  private jellies: Drifter[] = [];
  private lanterns: Drifter[] = [];
  private squids: Drifter[] = [];
  private anglers: Drifter[] = [];
  private turtle: Drifter | null = null;
  private kelp: Kelp[] = [];
  private vents: Emitter[] = [];
  private twinkles: Twinkle[] = [];
  private motes: Mote[] = [];
  private particles: Particle[] = [];
  private floorY = 0;

  private layout: SceneLayout = { anchorX: 0.5, anchorY: 0.45 };
  private cam = 0;
  private camFrom = 0;
  private camTo = 0;
  private camStart = 0;
  private camDur = 700;
  private reduceMotion = false;
  private raf = 0;
  private last = 0;
  private t = 0;
  private bubbleAcc = 0;
  private pulseKind: 'correct' | 'wrong' | null = null;
  private pulseAt = -1e9;
  private dirty = true;
  private resizeTimer = 0;
  private onResize = () => {
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.build(), 120);
  };

  constructor(canvas: Canvas) {
    this.canvas = canvas;
    this.ctx = ctx2d(canvas);
    this.build();
    window.addEventListener('resize', this.onResize);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.clearTimeout(this.resizeTimer);
  }

  setLayout(l: SceneLayout) {
    if (l.anchorX === this.layout.anchorX && l.anchorY === this.layout.anchorY) return;
    this.layout = l;
    this.dirty = true;
  }

  setReduceMotion(v: boolean) {
    this.reduceMotion = v;
    if (v) {
      this.particles = [];
      this.cam = this.camTo;
    }
    this.dirty = true;
  }

  /** Move the camera to an earned depth (metres). */
  setDepth(depth: number, durationMs: number) {
    if (depth === this.camTo && this.cam === depth) return;
    if (this.reduceMotion || durationMs <= 0) {
      this.cam = this.camFrom = this.camTo = depth;
    } else {
      this.camFrom = this.cam;
      this.camTo = depth;
      this.camStart = performance.now();
      this.camDur = durationMs;
    }
    this.dirty = true;
  }

  pulse(kind: 'correct' | 'wrong') {
    this.pulseKind = kind;
    this.pulseAt = performance.now();
    this.dirty = true;
    if (this.reduceMotion) return;
    const { dx, dy } = this.diverScreen();
    const wy = dy + this.camPx() - this.layout.anchorY * this.H;
    if (kind === 'correct') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const sp = 18 + (i % 3) * 8;
        this.particles.push({ x: dx + 8, y: wy + 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.7, kind: 'spark' });
      }
    } else {
      for (let i = 0; i < 6; i++) {
        this.particles.push({ x: dx + 12 + (i % 2), y: wy + 4, vx: (i - 3) * 2, vy: -14 - i * 3, life: 0, max: 2.2, kind: 'bubble' });
      }
    }
  }

  // ───────────────────────── build ─────────────────────────
  private build() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.wide = vw >= 900;
    // Integer upscaling: keep at least ~160 logical px each way.
    this.scale = Math.max(2, Math.floor(Math.min(vw / 240, vh / 250)));
    this.W = Math.ceil(vw / this.scale);
    this.H = Math.ceil(vh / this.scale);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.canvas.style.width = `${this.W * this.scale}px`;
    this.canvas.style.height = `${this.H * this.scale}px`;
    this.ctx = ctx2d(this.canvas);
    this.OY = Math.ceil(this.H * 0.7);
    this.OYF = Math.ceil(this.H * 0.7);
    this.floorY = 7 * this.H + 22;
    this.buildWater();
    this.buildNear();
    this.buildFar();
    this.buildVignette();
    this.buildEntities();
    this.dirty = true;
  }

  private depthOfWorldY(y: number) {
    return (y / this.H) * 1000;
  }

  private buildWater() {
    const { W, H, OY } = this;
    const rows = OY + Math.ceil(8.3 * H);
    const c = makeCanvas(W, rows);
    const g = ctx2d(c);
    const img = g.createImageData(W, rows);
    const d = img.data;
    const skyTop = hexRgb('#3d7fd6');
    const skyLow = hexRgb('#9fdcf2');
    const band = Math.max(6, Math.round(H / 5));
    for (let r = 0; r < rows; r++) {
      const wy = r - OY;
      let c0: RGB;
      let c1: RGB;
      let f: number;
      if (wy < 0) {
        const t = clamp01(1 + wy / OY);
        const b = Math.floor((t * OY) / band);
        const fr = (t * OY) / band - b;
        c0 = mix(skyTop, skyLow, clamp01((b * band) / OY));
        c1 = mix(skyTop, skyLow, clamp01(((b + 1) * band) / OY));
        f = fr;
      } else {
        const b = Math.floor(wy / band);
        f = wy / band - b;
        c0 = waterAt(this.depthOfWorldY(b * band));
        c1 = waterAt(this.depthOfWorldY((b + 1) * band));
      }
      // Flat band, dithered only in its lower 45%.
      const df = clamp01((f - 0.55) / 0.45);
      for (let x = 0; x < W; x++) {
        const col = BAYER[r & 3][x & 3] < df ? c1 : c0;
        const i = (r * W + x) * 4;
        d[i] = col[0];
        d[i + 1] = col[1];
        d[i + 2] = col[2];
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // Sun and clouds in the sky.
    const sunX = this.wide ? Math.round(W * 0.12) : Math.round(W * 0.8);
    const sunY = OY - Math.round(H * 0.32);
    g.drawImage(glow(16, '#fff6c8'), sunX - 16, sunY - 16);
    g.fillStyle = '#fff3b8';
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) g.fillRect(sunX + x, sunY + y, 1, 1);
    g.fillStyle = '#ffffff';
    const r = rng(7);
    for (let i = 0; i < 5; i++) {
      const cx = Math.round(r() * W);
      const cy = OY - Math.round(H * (0.12 + r() * 0.45));
      const w = 10 + Math.round(r() * 18);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(cx, cy, w, 3);
      g.fillRect(cx + 2, cy - 2, w - 6, 2);
      g.fillRect(cx + 5, cy - 4, Math.max(3, w - 14), 2);
      g.fillStyle = 'rgba(200,232,248,0.9)';
      g.fillRect(cx + 1, cy + 3, w - 2, 1);
    }
    this.water = c;
  }

  /** Wall widths per world row. */
  private wallProfile(seedL: number, seedR: number, extra: number) {
    const { W, H, OY } = this;
    const rows = OY + Math.ceil(8.3 * H);
    const nL = valueNoise(seedL);
    const nR = valueNoise(seedR);
    const capL = Math.floor((this.wide ? 0.25 : 0.5) * W - 14);
    const capR = Math.floor((this.wide ? 0.5 : 0.5) * W - 14);
    const L = new Int16Array(rows);
    const R = new Int16Array(rows);
    for (let r = 0; r < rows; r++) {
      const wy = r - OY;
      if (wy < 0) continue;
      const depth = this.depthOfWorldY(wy);
      const base = interp(WALL_WIDTH_KEYS, depth) + (depth > 450 ? extra : 0);
      if (base <= 0) continue;
      const zone = decorZone(depth);
      const period = zone === 'abyss' ? 9 : zone === 'deep' ? 22 : zone === 'twilight' ? 40 : 30;
      const amp = zone === 'abyss' ? 0.045 : zone === 'deep' ? 0.035 : 0.028;
      const fadeIn = clamp01((depth - 250) / 450);
      let l = (base + (nL(wy / period) - 0.5) * 2 * amp + (nL(wy / 7 + 300) - 0.5) * 0.01) * W * fadeIn;
      let rr = (base + (nR(wy / period) - 0.5) * 2 * amp + (nR(wy / 7 + 300) - 0.5) * 0.01) * W * fadeIn;
      if (zone === 'abyss') {
        l = Math.round(l / 2) * 2;
        rr = Math.round(rr / 2) * 2;
      }
      L[r] = Math.max(0, Math.min(capL, Math.round(l)));
      R[r] = Math.max(0, Math.min(capR, Math.round(rr)));
    }
    return { L, R, rows, capL, capR };
  }

  private buildNear() {
    const { W, H, OY } = this;
    const { L, R, rows, capL, capR } = this.wallProfile(11, 23, 0);
    const r = rng(99);
    // Ledges: flat shelves that hold decorations.
    const ledges: { side: 'L' | 'R'; row: number; x: number }[] = [];
    let row = OY + Math.round(H * 0.6);
    let side: 'L' | 'R' = 'R';
    while (row < OY + this.floorY - 30) {
      const depth = this.depthOfWorldY(row - OY);
      if (decorZone(depth)) {
        const out = 7 + Math.round(r() * 7);
        const arr = side === 'L' ? L : R;
        const cap = side === 'L' ? capL : capR;
        const top = Math.min(cap, arr[row] + out);
        for (let k = 0; k < 14 && row + k < rows; k++) {
          const taper = k < 4 ? top : Math.round(top - (k - 3) * (out / 10));
          arr[row + k] = Math.max(arr[row + k], Math.min(cap, taper));
        }
        ledges.push({ side, row, x: side === 'L' ? Math.round(top / 2 + 2) : W - Math.round(top / 2 + 2) });
      }
      row += Math.round(H * (0.18 + r() * 0.16));
      side = r() < 0.65 ? (side === 'L' ? 'R' : 'L') : side;
    }

    const c = makeCanvas(W, rows);
    const g = ctx2d(c);
    const img = g.createImageData(W, rows);
    const d = img.data;
    const put = (x: number, y: number, col: RGB) => {
      const i = (y * W + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = 255;
    };
    const floorRow = OY + this.floorY;
    const nF = valueNoise(5);
    for (let y = 0; y < rows; y++) {
      const wy = y - OY;
      if (wy < 0) continue;
      const depth = this.depthOfWorldY(wy);
      const [base, edge, dark] = wallAt(depth);
      const l = L[y];
      const rr = R[y];
      for (let x = 0; x < l; x++) {
        const fromEdge = l - 1 - x;
        let col = base;
        if (fromEdge === 0) col = edge;
        else if (fromEdge === 1 && L[y - 1] < l) col = edge;
        else if (hash2(x, y) < 0.07) col = dark;
        else if (fromEdge > 6 && BAYER[y & 3][x & 3] < 0.35) col = dark;
        put(x, y, col);
      }
      for (let x = W - rr; x < W; x++) {
        const fromEdge = x - (W - rr);
        let col = base;
        if (fromEdge === 0) col = dark;
        else if (fromEdge === 1) col = mix(base, dark, 0.5);
        else if (hash2(x, y) < 0.07) col = dark;
        else if (fromEdge > 6 && BAYER[y & 3][x & 3] < 0.35) col = dark;
        // Top lip of a ledge catches light.
        if (y > 0 && R[y - 1] < rr && x < W - R[y - 1]) col = edge;
        put(x, y, col);
      }
      // Abyss floor.
      if (y >= floorRow - 3) {
        for (let x = 0; x < W; x++) {
          const fy = floorRow + Math.round((nF(x / 9) - 0.5) * 6);
          if (y < fy) continue;
          const col = y === fy ? hexRgb('#4a3c7a') : hash2(x, y) < 0.1 ? hexRgb('#08070f') : hexRgb('#171328');
          put(x, y, col);
        }
      }
    }
    g.putImageData(img, 0, 0);

    // Decorations on ledges.
    this.kelp = [];
    this.vents = [];
    this.twinkles = [];
    for (const lg of ledges) {
      const depth = this.depthOfWorldY(lg.row - OY);
      const zone = decorZone(depth)!;
      const pick = r();
      let def: S.SpriteDef | null = null;
      if (zone === 'reef') {
        if (pick < 0.3) this.kelp.push({ x: lg.x, y: lg.row - OY, h: 14 + Math.round(r() * 14), phase: r() * 6 });
        else def = [S.CORAL_BRANCH, S.CORAL_BRAIN, S.SPONGE_TUBE, S.ANEMONE][Math.floor(r() * 4)];
        if (pick > 0.75) this.kelp.push({ x: lg.x + (lg.side === 'L' ? -4 : 4), y: lg.row - OY, h: 10 + Math.round(r() * 8), phase: r() * 6 });
      } else if (zone === 'twilight') {
        def = [S.SEA_FAN, S.SEA_FAN, S.STARFISH, S.SPONGE_TUBE][Math.floor(r() * 4)];
      } else if (zone === 'deep') {
        def = pick < 0.55 ? S.VENT : S.TUBE_WORMS;
      } else {
        def = S.CRYSTAL;
      }
      if (def) {
        const sp = sprite(def, lg.side === 'R');
        const x = Math.round(lg.x - sp.width / 2);
        const y = lg.row - sp.height;
        g.drawImage(sp, x, y);
        if (def === S.VENT) this.vents.push({ x: lg.x, y: lg.row - OY - sp.height, acc: r() });
        if (def === S.CRYSTAL) {
          this.twinkles.push({ x: lg.x, y: lg.row - OY - 5, phase: r() * 6, color: r() < 0.5 ? '#7a6cff' : '#44e0d0' });
          if (r() < 0.6) {
            const sp2 = sprite(S.CRYSTAL, lg.side === 'L');
            g.drawImage(sp2, x + (lg.side === 'L' ? 5 : -5), lg.row - sp2.height + 2);
          }
        }
      }
    }
    this.near = c;
  }

  private buildFar() {
    const { W, H, OYF } = this;
    const k = 0.55;
    const rows = OYF + Math.ceil(8.3 * H * k) + H;
    const c = makeCanvas(W, rows);
    const g = ctx2d(c);
    const img = g.createImageData(W, rows);
    const d = img.data;
    const nL = valueNoise(301);
    const nR = valueNoise(302);
    const nP = valueNoise(303);
    const rs = rng(304);
    const spires = Array.from({ length: 7 }, () => ({
      cx: Math.round(W * (0.12 + rs() * 0.76)),
      top: Math.round(((2600 + rs() * 1500) / 1000) * H * k),
      len: Math.round(H * k * (0.5 + rs() * 0.7)),
      w: 3 + rs() * 5,
    }));
    for (let y = 0; y < rows; y++) {
      const fy = y - OYF;
      if (fy < 0) continue;
      const depth = (fy / k / H) * 1000;
      const base = interp(WALL_WIDTH_KEYS, depth);
      if (base <= 0) continue;
      const fade = clamp01((depth - 200) / 500);
      const water = waterAt(depth);
      const [, , dark] = wallAt(depth);
      const col = mix(water, dark, 0.38);
      const col2 = mix(water, dark, 0.22);
      const lw = Math.round((base + 0.07 + (nL(fy / 26) - 0.5) * 0.08) * W * fade);
      const rw = Math.round((base + 0.07 + (nR(fy / 26) - 0.5) * 0.08) * W * fade);
      const zone = decorZone(depth);
      for (let x = 0; x < W; x++) {
        let on: RGB | null = null;
        if (x < lw || x >= W - rw) on = col;
        // Free-standing tapered spires in the middle distance (twilight only).
        if (zone === 'twilight' && !on) {
          for (const sp of spires) {
            const tt = (fy - sp.top) / sp.len;
            if (tt < 0 || tt > 1) continue;
            const half = Math.max(0.5, sp.w * Math.pow(tt, 0.7) + (nP(fy / 3 + sp.cx) - 0.5) * 2);
            if (Math.abs(x - sp.cx) <= half) on = col2;
          }
        }
        if (on) {
          const i = (y * W + x) * 4;
          d[i] = on[0];
          d[i + 1] = on[1];
          d[i + 2] = on[2];
          d[i + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    this.far = c;
  }

  private buildVignette() {
    const { W, H } = this;
    const c = makeCanvas(W * 2, H * 2);
    const g = ctx2d(c);
    const img = g.createImageData(W * 2, H * 2);
    const d = img.data;
    const r0 = Math.min(W, H) * 0.16;
    const r1 = Math.max(W, H) * 0.75;
    for (let y = 0; y < H * 2; y++) {
      for (let x = 0; x < W * 2; x++) {
        const dist = Math.hypot(x - W, (y - H) * 1.1);
        const t = clamp01((dist - r0) / (r1 - r0));
        const steps = 5;
        const q = t * steps;
        const lo = Math.floor(q);
        const a = (BAYER[y & 3][x & 3] < q - lo ? lo + 1 : lo) / steps;
        const i = (y * W * 2 + x) * 4;
        d[i] = 1;
        d[i + 1] = 2;
        d[i + 2] = 8;
        d[i + 3] = Math.round(Math.min(1, a) * 255);
      }
    }
    g.putImageData(img, 0, 0);
    this.vignette = c;
  }

  private buildEntities() {
    const { W, H } = this;
    const r = rng(2024);
    const wy = (m: number) => (m / 1000) * H;
    const pickDir = (): 1 | -1 => (r() < 0.5 ? 1 : -1);
    this.schools = Array.from({ length: 8 }, () => ({
      y: wy(500 + r() * 2000),
      dir: pickDir(),
      speed: 5 + r() * 9,
      def: [S.FISH_A, S.FISH_B, S.FISH_C][Math.floor(r() * 3)],
      count: 3 + Math.floor(r() * 4),
      phase: r() * (W + 80),
    }));
    this.turtle = { x: r() * W, y: wy(1750), phase: 0, speed: 3, dir: 1 };
    this.jellies = Array.from({ length: 8 }, () => ({ x: r() * W, y: wy(2600 + r() * 1900), phase: r() * 6, speed: 1.5, dir: pickDir() }));
    this.lanterns = Array.from({ length: 6 }, () => ({ x: r() * W, y: wy(3000 + r() * 2300), phase: r() * 6, speed: 8 + r() * 6, dir: pickDir() }));
    this.squids = Array.from({ length: 3 }, () => ({ x: r() * W, y: wy(4400 + r() * 1300), phase: r() * 6, speed: 2, dir: pickDir() }));
    this.anglers = Array.from({ length: 3 }, (_, i) => ({ x: r() * W, y: wy(5700 + i * 500 + r() * 300), phase: r() * 6, speed: 2.5, dir: pickDir() }));
    this.motes = Array.from({ length: Math.round((W * H) / 900) }, () => ({ x: r() * W, y: r() * H, speed: 2 + r() * 4, seed: r() }));
    this.particles = [];
  }

  // ───────────────────────── frame ─────────────────────────
  private camPx() {
    return Math.round((this.cam / 1000) * this.H);
  }
  private diverScreen() {
    return { dx: Math.round(this.layout.anchorX * this.W - 8), dy: Math.round(this.layout.anchorY * this.H - 10) };
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    const descending = this.cam !== this.camTo;
    if (descending) {
      const p = clamp01((now - this.camStart) / this.camDur);
      this.cam = p >= 1 ? this.camTo : this.camFrom + (this.camTo - this.camFrom) * easeInOut(p);
      this.dirty = true;
    }
    if (this.reduceMotion) {
      // Static scene: redraw only when something changed. The pulse glow shows briefly.
      const pulseLive = now - this.pulseAt < 1000;
      if (!this.dirty && !pulseLive) return;
      this.dirty = false;
      this.draw(now, 0, false);
      return;
    }
    this.t += dt;
    this.step(dt, descending);
    this.draw(now, this.t, descending);
  };

  private step(dt: number, descending: boolean) {
    const { dx, dy } = this.diverScreen();
    const camWorldTop = this.camPx() - this.layout.anchorY * this.H;
    const diverWY = dy + camWorldTop;
    // Diver breathing bubbles.
    this.bubbleAcc += dt * (descending ? 9 : 0.9);
    while (this.bubbleAcc >= 1) {
      this.bubbleAcc -= 1;
      if (this.cam < 40 && !descending) continue; // at the surface, no exhale bubbles
      this.particles.push({ x: dx + 13 + Math.round(Math.random() * 2), y: diverWY + 3, vx: 0, vy: -10 - Math.random() * 8, life: 0, max: 3 + Math.random() * 1.5, kind: 'bubble' });
    }
    // Vent smoke.
    for (const v of this.vents) {
      const sy = v.y - camWorldTop;
      if (sy < -40 || sy > this.H + 10) continue;
      v.acc += dt * 3;
      while (v.acc >= 1) {
        v.acc -= 1;
        this.particles.push({ x: v.x + (Math.random() - 0.5) * 3, y: v.y, vx: (Math.random() - 0.5) * 2, vy: -6 - Math.random() * 4, life: 0, max: 3, kind: 'smoke' });
      }
    }
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt + (p.kind === 'bubble' ? Math.sin(p.life * 6 + p.max * 9) * 0.15 : 0);
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
      if (p.kind === 'bubble' && p.y < 0) p.life = p.max; // pop at the surface
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  private draw(now: number, t: number, descending: boolean) {
    const { ctx: g, W, H, OY, OYF } = this;
    if (!this.water || !this.near || !this.far || !this.vignette) return;
    const camPx = this.camPx();
    const camTop = Math.round(camPx - this.layout.anchorY * H); // world y at screen top
    const depth = this.cam;
    const { dx, dy } = this.diverScreen();

    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(this.water, 0, camTop + OY, W, H, 0, 0, W, H);

    const farTop = Math.round(camPx * 0.55 - this.layout.anchorY * H) + OYF;
    g.drawImage(this.far, 0, farTop, W, H, 0, 0, W, H);

    // God rays near the surface.
    const rayA = 0.11 * (1 - clamp01(depth / 2300));
    if (rayA > 0.005) {
      const surfaceY = Math.max(0, -camTop);
      g.fillStyle = `rgba(230,255,255,${rayA})`;
      for (let i = 0; i < 4; i++) {
        const x0 = Math.round(((i * 0.29 + 0.08) * W + Math.sin(t * 0.25 + i * 1.7) * 8) % (W + 40));
        const w = 6 + (i % 2) * 5;
        for (let s = 0; s < 3; s++) {
          g.globalAlpha = 1 - s * 0.33;
          const y0 = surfaceY + s * Math.round(H * 0.25);
          const y1 = y0 + Math.round(H * 0.25);
          const sh0 = Math.round((y0 - surfaceY) * 0.35);
          const sh1 = Math.round((y1 - surfaceY) * 0.35);
          g.beginPath();
          g.moveTo(x0 - sh0, y0);
          g.lineTo(x0 - sh0 + w, y0);
          g.lineTo(x0 - sh1 + w + 4, y1);
          g.lineTo(x0 - sh1 - 2, y1);
          g.closePath();
          g.fill();
        }
      }
      g.globalAlpha = 1;
    }

    g.drawImage(this.near, 0, camTop + OY, W, H, 0, 0, W, H);
    const toScreen = (wy: number) => Math.round(wy - camTop);

    // Waterline, boat.
    const surf = toScreen(0);
    if (surf > -12 && surf < H + 12) {
      for (let x = 0; x < W; x++) {
        const o = Math.round(Math.sin(x * 0.22 + t * 1.8) * 1.2);
        g.fillStyle = '#e4fbff';
        g.fillRect(x, surf + o - 1, 1, 1);
        g.fillStyle = 'rgba(160,236,250,0.7)';
        g.fillRect(x, surf + o, 1, 2);
      }
      const boat = sprite(S.BOAT);
      const bx = Math.round(Math.min(W - boat.width - 2, dx + 22));
      const bob = Math.round(Math.sin(t * 1.3) * 1);
      g.drawImage(boat, bx, surf - S.BOAT_WATERLINE + bob);
    }

    // Kelp.
    for (const k of this.kelp) {
      const by = toScreen(k.y);
      if (by < -40 || by - k.h > H) continue;
      for (let s = 0; s < k.h; s++) {
        const sway = Math.round(Math.sin(t * 1.2 + k.phase + s * 0.25) * (s / k.h) * 3);
        g.fillStyle = s % 4 === 0 ? '#7fd36a' : '#3fae5a';
        g.fillRect(k.x + sway, by - s, 1, 1);
        if (s % 4 === 2) {
          g.fillStyle = '#2a7d44';
          g.fillRect(k.x + sway + (s % 8 === 2 ? 1 : -1), by - s, 1, 1);
        }
      }
    }

    // Creatures (bodies, before darkness).
    const wrapX = (x: number, pad = 30) => ((((x + pad) % (W + pad * 2)) + (W + pad * 2)) % (W + pad * 2)) - pad;
    for (const s of this.schools) {
      const sy = toScreen(s.y);
      if (sy < -20 || sy > H + 20) continue;
      const sp = sprite(s.def, s.dir < 0);
      for (let i = 0; i < s.count; i++) {
        const x = Math.round(wrapX(s.phase + s.dir * s.speed * t - s.dir * i * 9 + Math.sin(i * 2.1) * 3));
        const y = sy + Math.round(Math.sin(i * 1.7) * 5 + Math.sin(t * 2 + i) * 1);
        g.drawImage(sp, x, y);
      }
    }
    if (this.turtle) {
      const ty = toScreen(this.turtle.y);
      if (ty > -20 && ty < H + 20) {
        const x = Math.round(wrapX(this.turtle.x + this.turtle.speed * t, 20));
        g.drawImage(sprite(S.TURTLE), x, ty + Math.round(Math.sin(t * 0.8) * 2));
      }
    }
    const jellyPos = this.jellies.map((j) => {
      const frame = Math.floor((t * 1.4 + j.phase) % 2);
      const x = Math.round(wrapX(j.x + j.dir * j.speed * t, 12));
      const y = toScreen(j.y) + Math.round(Math.sin(t * 0.7 + j.phase) * 6);
      return { x, y, frame };
    });
    for (const j of jellyPos) {
      if (j.y < -20 || j.y > H + 20) continue;
      g.globalAlpha = 0.85;
      g.drawImage(sprite(S.JELLY_FRAMES[j.frame]), j.x, j.y);
      g.globalAlpha = 1;
    }
    const lanternPos = this.lanterns.map((l) => ({
      x: Math.round(wrapX(l.x + l.dir * l.speed * t)),
      y: toScreen(l.y) + Math.round(Math.sin(t + l.phase) * 2),
      dir: l.dir,
    }));
    for (const l of lanternPos) {
      if (l.y < -10 || l.y > H + 10) continue;
      for (let i = 0; i < 3; i++) g.drawImage(sprite(S.LANTERNFISH, l.dir < 0), l.x - l.dir * i * 8, l.y + ((i * 5) % 7) - 3);
    }
    const squidPos = this.squids.map((s) => ({
      x: Math.round(wrapX(s.x + s.dir * s.speed * t)),
      y: toScreen(s.y) + Math.round(Math.sin(t * 0.9 + s.phase) * 8),
    }));
    for (const s of squidPos) if (s.y > -20 && s.y < H + 20) g.drawImage(sprite(S.SQUID), s.x, s.y);
    const anglerPos = this.anglers.map((a) => ({
      x: Math.round(wrapX(a.x + a.dir * a.speed * t, 20)),
      y: toScreen(a.y) + Math.round(Math.sin(t * 0.5 + a.phase) * 3),
      dir: a.dir,
      phase: a.phase,
    }));
    for (const a of anglerPos) if (a.y > -20 && a.y < H + 20) g.drawImage(sprite(S.ANGLER, a.dir < 0), a.x, a.y);

    // Chest on the abyss floor.
    const chest = sprite(S.CHEST);
    const floorS = toScreen(this.floorY);
    const chestX = Math.round(Math.min(W - chest.width - 4, dx + 26));
    if (floorS < H + 20) g.drawImage(chest, chestX, floorS - chest.height + 1);

    // Particles: smoke before darkness.
    for (const p of this.particles) {
      if (p.kind !== 'smoke') continue;
      const a = 0.5 * (1 - p.life / p.max);
      g.fillStyle = `rgba(70,76,105,${a})`;
      g.fillRect(Math.round(p.x), toScreen(p.y), 2, 2);
    }

    // Ambient motes: plankton up high, marine snow lower down.
    const snow = clamp01((depth - 2000) / 2500);
    for (const m of this.motes) {
      const fall = snow > 0 ? t * m.speed * snow : 0;
      const y = Math.round((((m.y + fall - camPx * 0.85) % H) + H) % H);
      const x = Math.round((m.x + Math.sin(t * 0.3 + m.seed * 9) * 2 + W) % W);
      if (snow > 0.2) {
        g.fillStyle = m.seed < 0.08 ? 'rgba(120,220,255,0.8)' : `rgba(220,226,240,${0.35 + 0.3 * snow})`;
      } else {
        g.fillStyle = 'rgba(210,255,240,0.35)';
      }
      g.fillRect(x, y, 1, 1);
    }

    // Darkness closes in with depth.
    const dark = interp([[2400, 0], [3500, 0.45], [5000, 0.72], [6000, 0.86], [7000, 0.93]], depth);
    if (dark > 0.01) {
      g.globalAlpha = dark;
      g.drawImage(this.vignette, Math.round(dx + 8 - W), Math.round(dy + 10 - H));
      g.globalAlpha = 1;
    }

    // Bioluminescence (after darkness, so it shines through).
    const lum = clamp01((depth - 1800) / 1500);
    if (lum > 0) {
      g.globalAlpha = lum;
      for (const j of jellyPos) {
        if (j.y < -20 || j.y > H + 20) continue;
        const gl = glow(9, '#d59bff');
        g.drawImage(gl, j.x + 4 - 9, j.y + 3 - 9);
        g.globalAlpha = lum * 0.7;
        g.drawImage(sprite(S.JELLY_FRAMES[j.frame]), j.x, j.y);
        g.globalAlpha = lum;
      }
      for (const l of lanternPos) {
        if (l.y < -10 || l.y > H + 10) continue;
        g.fillStyle = '#7ff7ff';
        for (let i = 0; i < 3; i++) {
          const fx = l.x - l.dir * i * 8 + (l.dir < 0 ? 3 : 2);
          g.fillRect(fx, l.y + ((i * 5) % 7) - 2, 1, 1);
          g.fillRect(fx + 2 * (l.dir < 0 ? -1 : 1), l.y + ((i * 5) % 7) - 2, 1, 1);
        }
      }
      for (const s of squidPos) {
        if (s.y < -20 || s.y > H + 20) continue;
        const on = Math.sin(t * 2 + s.x) > -0.3;
        if (!on) continue;
        g.fillStyle = '#7ff7ff';
        g.fillRect(s.x + 2, s.y + 2, 1, 1);
        g.fillRect(s.x + 3, s.y + 4, 1, 1);
        g.fillRect(s.x + 2, s.y + 6, 1, 1);
      }
      for (const a of anglerPos) {
        if (a.y < -20 || a.y > H + 20) continue;
        const lx = a.dir < 0 ? a.x + (S.ANGLER.rows[0].length - 1 - S.ANGLER_LURE.x) : a.x + S.ANGLER_LURE.x;
        const pulse = 0.75 + Math.sin(t * 3 + a.phase) * 0.25;
        g.globalAlpha = lum * pulse;
        g.drawImage(glow(7, '#ffe27a'), lx - 7, a.y - 7);
        g.globalAlpha = lum;
        g.fillStyle = '#fff6c0';
        g.fillRect(lx, a.y, 1, 1);
        g.fillStyle = '#ffcc4d';
        const ex = a.dir < 0 ? a.x + 3 : a.x + 10;
        g.fillRect(ex, a.y + 4, 1, 1);
      }
      for (const tw of this.twinkles) {
        const sy = toScreen(tw.y);
        if (sy < -10 || sy > H + 10) continue;
        g.globalAlpha = lum * (0.55 + Math.sin(t * 1.7 + tw.phase) * 0.35);
        g.drawImage(glow(6, tw.color), tw.x - 6, sy - 6);
      }
      for (const v of this.vents) {
        const sy = toScreen(v.y);
        if (sy < -10 || sy > H + 10) continue;
        g.globalAlpha = lum * (0.7 + Math.sin(t * 4 + v.x) * 0.15);
        g.drawImage(glow(5, '#ff8a3a'), v.x - 5, sy - 4);
      }
      g.globalAlpha = 1;
    }
    if (floorS < H + 20) {
      g.globalAlpha = 0.6 + Math.sin(t * 2) * 0.2;
      g.drawImage(glow(14, '#ffd66b'), chestX + 6 - 14, floorS - 6 - 14);
      g.globalAlpha = 1;
      g.drawImage(chest, chestX, floorS - chest.height + 1);
    }

    // Diver.
    const bob = this.reduceMotion ? 0 : Math.round(Math.sin(t * 1.6) * (depth < 40 ? 1.4 : 1));
    const kickRate = descending ? 9 : 2.2;
    const frame = this.reduceMotion ? 0 : Math.floor(t * kickRate) % 2;
    const diver = sprite(S.DIVER_FRAMES[frame]);
    g.drawImage(diver, dx, dy + bob);
    if (depth < 40) {
      // Re-draw the waterline over the diver's lower half so they look half-submerged.
      g.fillStyle = 'rgba(95,212,230,0.55)';
      g.fillRect(dx - 1, surf + 1, diver.width + 2, Math.max(0, dy + bob + diver.height - surf));
    }

    // Headlamp cone, stronger in the dark.
    const lamp = clamp01((depth - 2200) / 2600);
    if (lamp > 0) {
      const lx = dx + S.DIVER_LAMP.x;
      const ly = dy + bob + S.DIVER_LAMP.y;
      const len = Math.round(Math.min(W * 0.5, 120));
      g.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 3; s++) {
        g.fillStyle = `rgba(255,236,160,${0.06 * lamp})`;
        const spread = 0.16 + s * 0.08;
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx + len, ly + len * (0.35 - spread));
        g.lineTo(lx + len, ly + len * (0.35 + spread));
        g.closePath();
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#fff3a0';
      g.fillRect(lx, ly, 1, 1);
      g.globalAlpha = lamp;
      g.drawImage(glow(4, '#fff3a0'), lx - 4, ly - 4);
      g.globalAlpha = 1;
    }

    // Bubbles and sparks.
    for (const p of this.particles) {
      if (p.kind === 'smoke') continue;
      const sx = Math.round(p.x);
      const sy = toScreen(p.y);
      if (sy < -4 || sy > H + 4) continue;
      if (p.kind === 'bubble') {
        const big = p.life > 1.2;
        g.fillStyle = 'rgba(220,250,255,0.85)';
        if (big) {
          g.fillRect(sx, sy - 1, 1, 1);
          g.fillRect(sx - 1, sy, 1, 1);
          g.fillRect(sx + 1, sy, 1, 1);
          g.fillRect(sx, sy + 1, 1, 1);
        } else g.fillRect(sx, sy, 1, 1);
      } else {
        const a = 1 - p.life / p.max;
        g.fillStyle = `rgba(255,214,90,${a})`;
        g.fillRect(sx, sy, 1, 1);
        if (a > 0.5) {
          g.fillStyle = `rgba(255,250,210,${a})`;
          g.fillRect(sx, sy - 1, 1, 1);
        }
      }
    }

    // Pulse halo around the diver.
    const since = now - this.pulseAt;
    if (this.pulseKind === 'correct' && since < 900) {
      g.globalAlpha = 1 - since / 900;
      g.drawImage(glow(16, '#ffd66b'), dx + 8 - 16, dy + 10 - 16);
      g.globalAlpha = 1;
    }
  }
}
