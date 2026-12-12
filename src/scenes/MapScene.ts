import Phaser from 'phaser';
import { VIEW } from '../config/settings';
import { MAP_W, MAP_H, STATIONS } from '../config/stations';
import { COLORS, button, confetti, floatText, outlined, txt } from '../core/ui';
import { Save } from '../core/save';
import ORTH from '../config/orthMap.json';

interface OrthMap {
  W: number; H: number;
  water: number[][]; islands: number[][]; woods: number[][]; fields: number[][]; meadows: number[][];
  streams: { w: number; p: number[] }[]; dams: number[][]; major: number[][]; minor: number[][];
  houses: number[]; trees: number[]; route: number[]; routeIdx: number[];
  stations: Record<string, { ax: number; ay: number; x: number; y: number }>;
  landmarks: Record<string, number[]>;
  labels: { t: string; x: number; y: number; a: number }[];
}
import { isMuted, setMuted, sfx } from '../core/sfx';

type SState = 'done' | 'current' | 'locked';

interface StationView {
  c: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  num: Phaser.GameObjects.Text;
  stamp: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Graphics;
  arrow: Phaser.GameObjects.Graphics;
  tweens: Phaser.Tweens.Tween[];
}

const BG_KEY = 'map-bg';
/** the baked map reaches this far beyond both sides, so wide phone screens are filled */
const PAD = 120;
const AVATAR_OFF_X = -26;
const AVATAR_OFF_Y = 6;

interface Rect { x0: number; y0: number; x1: number; y1: number }

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- drawing helpers (all draw into a Graphics, used for the baked map texture) ----------

function pine(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number) {
  g.fillStyle(0x000000, 0.12).fillEllipse(x + 4 * s, y + 2 * s, 34 * s, 10 * s);
  g.fillStyle(0x6d4c33, 1).fillRect(x - 3 * s, y - 10 * s, 6 * s, 12 * s);
  const cols = [0x2d6e4e, 0x347d58, 0x3d8c62];
  for (let i = 0; i < 3; i++) {
    const by = y - 8 * s - i * 17 * s;
    const w = (32 - i * 8) * s;
    const h = 26 * s;
    g.fillStyle(cols[i], 1).fillTriangle(x - w / 2, by, x + w / 2, by, x, by - h);
    g.fillStyle(0xffffff, 0.95).fillTriangle(x - w * 0.26, by - h * 0.55, x + w * 0.26, by - h * 0.55, x, by - h);
  }
}

function xmasTree(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, rnd: () => number) {
  pine(g, x, y, s);
  const cols = [COLORS.red, COLORS.yellow, COLORS.sky, COLORS.orange];
  for (let i = 0; i < 7; i++) {
    const yy = y - (12 + rnd() * 40) * s;
    const half = (14 - (y - yy) / s * 0.22) * s;
    g.fillStyle(cols[i % cols.length], 1).fillCircle(x + (rnd() * 2 - 1) * half * 0.8, yy, 2.4 * s);
  }
  g.fillStyle(0xffd166, 1).fillCircle(x, y - 62 * s, 4 * s);
}

function auTree(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, rnd: () => number) {
  g.fillStyle(0x000000, 0.1).fillEllipse(x + 3 * s, y + 2 * s, 30 * s, 9 * s);
  g.fillStyle(0x7a6a5a, 1).fillRect(x - 3 * s, y - 24 * s, 6 * s, 26 * s);
  const cols = [0x8fae9a, 0x9bb8a4, 0xa7c1ae];
  const spots = [[-9, -34, 14], [9, -34, 14], [0, -44, 15], [-5, -26, 12], [7, -27, 12]];
  for (const [dx, dy, r] of spots) {
    g.fillStyle(cols[Math.floor(rnd() * 3)], 1).fillCircle(x + dx * s, y + dy * s, r * s);
  }
  g.fillStyle(0xffffff, 0.9).fillEllipse(x, y - 52 * s, 20 * s, 8 * s).fillEllipse(x - 10 * s, y - 43 * s, 10 * s, 5 * s);
}

function house(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number,
  wall: number, roof: number, rnd: () => number, lights = true,
) {
  g.fillStyle(0x000000, 0.12).fillEllipse(x + 6, y + 2, w + 16, 12);
  g.fillStyle(wall, 1).fillRect(x - w / 2, y - h, w, h);
  g.fillStyle(0x000000, 0.06).fillRect(x + w * 0.2, y - h, w * 0.3, h);
  // chimney
  g.fillStyle(0x8d6e63, 1).fillRect(x + w * 0.2, y - h - h * 0.7, 9, h * 0.5);
  const ax = x;
  const ay = y - h - h * 0.7;
  const lx = x - w / 2 - 7;
  const rx = x + w / 2 + 7;
  const by = y - h;
  g.fillStyle(roof, 1).fillTriangle(lx, by, rx, by, ax, ay);
  const t = 0.55;
  g.fillStyle(0xffffff, 0.97).fillTriangle(ax, ay, lx + (ax - lx) * t, by + (ay - by) * t, rx + (ax - rx) * t, by + (ay - by) * t);
  g.fillStyle(0xffffff, 0.95).fillRect(x - w / 2 - 7, by - 3, w + 14, 5);
  // door + windows
  g.fillStyle(0x8b5a2b, 1).fillRoundedRect(x - 6, y - h * 0.55, 12, h * 0.55, 3);
  const wy = y - h * 0.72;
  g.fillStyle(0xffd166, 1).fillRect(x - w * 0.38, wy, w * 0.2, h * 0.28).fillRect(x + w * 0.18, wy, w * 0.2, h * 0.28);
  g.lineStyle(2, 0xffffff, 1).strokeRect(x - w * 0.38, wy, w * 0.2, h * 0.28).strokeRect(x + w * 0.18, wy, w * 0.2, h * 0.28);
  if (lights) {
    const cols = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.sky];
    const n = Math.max(4, Math.round(w / 9));
    for (let i = 0; i <= n; i++) {
      g.fillStyle(cols[Math.floor(rnd() * 4)], 1).fillCircle(x - w / 2 - 4 + ((w + 8) * i) / n, by + 3, 2.2);
    }
  }
}

function castle(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  const W = 120;
  const H = 66;
  g.fillStyle(0x000000, 0.14).fillEllipse(x + 8, y + 4, W + 50, 18);
  // back walls
  g.fillStyle(0xe6d9bd, 1).fillRect(x - W / 2, y - H, W, H);
  g.fillStyle(0xd6c7a4, 1).fillRect(x - W / 2, y - H, W, 8);
  // battlements
  for (let i = 0; i < 7; i++) g.fillStyle(0xe6d9bd, 1).fillRect(x - W / 2 + 6 + i * 17, y - H - 7, 10, 8);
  // gate
  g.fillStyle(0x5d4037, 1).fillRoundedRect(x - 12, y - 36, 24, 36, { tl: 12, tr: 12, bl: 0, br: 0 });
  g.fillStyle(0xffd166, 1).fillRect(x - 36, y - 46, 10, 14).fillRect(x + 26, y - 46, 10, 14);
  // 4 corner towers
  const tw = 26;
  const th = 96;
  for (const sx of [-1, 1]) {
    const tx = x + sx * (W / 2);
    g.fillStyle(0xd9cba9, 1).fillRect(tx - tw / 2, y - th, tw, th);
    g.fillStyle(0xcdbd98, 1).fillRect(tx - tw / 2, y - th, tw / 3, th);
    g.fillStyle(0xffd166, 1).fillRect(tx - 4, y - th + 22, 8, 12);
    g.fillStyle(0xc0392b, 1).fillTriangle(tx - tw / 2 - 4, y - th, tx + tw / 2 + 4, y - th, tx, y - th - 38);
    g.fillStyle(0xffffff, 0.97).fillTriangle(tx - 8, y - th - 17, tx + 8, y - th - 17, tx, y - th - 38);
    g.fillStyle(0xffffff, 1).fillRect(tx - tw / 2 - 4, y - th - 2, tw + 8, 4);
  }
  // front towers (shorter, in front) to make four corners readable
  for (const sx of [-1, 1]) {
    const tx = x + sx * (W / 2 - 4);
    g.fillStyle(0xe0d2b0, 1).fillRect(tx - 12, y - 66, 24, 66);
    g.fillStyle(0x2a6f97, 1).fillTriangle(tx - 16, y - 66, tx + 16, y - 66, tx, y - 98);
    g.fillStyle(0xffffff, 0.97).fillTriangle(tx - 7, y - 82, tx + 7, y - 82, tx, y - 98);
    g.fillStyle(0xffd166, 1).fillRect(tx - 3, y - 50, 6, 10);
  }
  // flag
  g.lineStyle(2, 0x444444, 1).beginPath().moveTo(x - W / 2, y - th - 38).lineTo(x - W / 2, y - th - 58).strokePath();
  g.fillStyle(COLORS.red, 1).fillTriangle(x - W / 2, y - th - 58, x - W / 2 + 16, y - th - 52, x - W / 2, y - th - 46);
}

function church(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(0x000000, 0.14).fillEllipse(x + 6, y + 3, 100, 14);
  // nave
  g.fillStyle(0xf0e6d2, 1).fillRect(x - 46, y - 52, 62, 52);
  g.fillStyle(0xa14a3a, 1).fillTriangle(x - 52, y - 52, x + 22, y - 52, x - 15, y - 82);
  g.fillStyle(0xffffff, 0.97).fillTriangle(x - 15, y - 82, x - 36, y - 62, x + 6, y - 62);
  g.fillStyle(0xffd166, 1).fillRoundedRect(x - 38, y - 40, 10, 20, { tl: 5, tr: 5, bl: 0, br: 0 });
  g.fillRoundedRect(x - 6, y - 40, 10, 20, { tl: 5, tr: 5, bl: 0, br: 0 });
  // tower
  g.fillStyle(0xe8dcc3, 1).fillRect(x + 16, y - 108, 32, 108);
  g.fillStyle(0xd3c5a6, 1).fillRect(x + 16, y - 108, 10, 108);
  g.fillStyle(0x5d4037, 1).fillRoundedRect(x + 25, y - 30, 14, 30, { tl: 7, tr: 7, bl: 0, br: 0 });
  g.fillStyle(0x333333, 1).fillRoundedRect(x + 26, y - 88, 12, 22, { tl: 6, tr: 6, bl: 0, br: 0 });
  g.fillStyle(0xffffff, 1).fillCircle(x + 32, y - 52, 6).lineStyle(2, 0x555555, 1).strokeCircle(x + 32, y - 52, 6);
  g.fillStyle(0x3b6b8a, 1).fillTriangle(x + 12, y - 108, x + 52, y - 108, x + 32, y - 158);
  g.fillStyle(0xffffff, 0.97).fillTriangle(x + 32, y - 158, x + 23, y - 130, x + 41, y - 130);
  g.lineStyle(3, 0xffd166, 1).beginPath().moveTo(x + 32, y - 158).lineTo(x + 32, y - 176).moveTo(x + 25, y - 169).lineTo(x + 39, y - 169).strokePath();
}

function shop(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  const W = 96;
  const H = 62;
  g.fillStyle(0x000000, 0.14).fillEllipse(x + 6, y + 2, W + 20, 12);
  g.fillStyle(0xf4e1b8, 1).fillRect(x - W / 2, y - H, W, H);
  g.fillStyle(0x8d4b2f, 1).fillTriangle(x - W / 2 - 6, y - H, x + W / 2 + 6, y - H, x, y - H - 32);
  g.fillStyle(0xffffff, 0.97).fillTriangle(x, y - H - 32, x - 28, y - H - 14, x + 28, y - H - 14);
  // sign board
  g.fillStyle(0x5d4037, 1).fillRoundedRect(x - 36, y - H + 2, 72, 18, 4);
  // striped awning
  for (let i = 0; i < 8; i++) {
    g.fillStyle(i % 2 ? 0xffffff : COLORS.red, 1).fillRect(x - W / 2 + (W / 8) * i, y - H + 24, W / 8, 12);
  }
  g.fillStyle(0xffffff, 0.9).fillRect(x - W / 2, y - H + 22, W, 3);
  // window + door
  g.fillStyle(0xffe9a8, 1).fillRect(x - W / 2 + 8, y - 26, 38, 22);
  g.lineStyle(2, 0x8d4b2f, 1).strokeRect(x - W / 2 + 8, y - 26, 38, 22);
  g.fillStyle(0x6d4c33, 1).fillRoundedRect(x + 14, y - 34, 20, 34, 3);
  // crates
  g.fillStyle(0xb98a52, 1).fillRect(x + W / 2 + 2, y - 14, 16, 14).fillStyle(0xe76f51, 1).fillCircle(x + W / 2 + 10, y - 17, 5);
}

function stall(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(0x000000, 0.12).fillEllipse(x, y + 2, 50, 8);
  g.fillStyle(0x8d6e63, 1).fillRect(x - 18, y - 22, 36, 22);
  g.fillStyle(COLORS.red, 1).fillTriangle(x - 24, y - 24, x + 24, y - 24, x, y - 44);
  g.fillStyle(0xffffff, 0.97).fillTriangle(x, y - 44, x - 10, y - 33, x + 10, y - 33);
  g.fillStyle(COLORS.yellow, 1).fillCircle(x - 8, y - 12, 3).fillCircle(x + 2, y - 12, 3).fillCircle(x + 11, y - 12, 3);
}

function homeHouse(g: Phaser.GameObjects.Graphics, x: number, y: number, rnd: () => number) {
  house(g, x, y, 132, 86, 0xf6e2b3, 0xb23a3a, rnd, true);
  // big door + wreath
  g.fillStyle(0x6d4c33, 1).fillRoundedRect(x - 22, y - 56, 44, 56, { tl: 22, tr: 22, bl: 0, br: 0 });
  g.fillStyle(0xffd166, 1).fillCircle(x + 13, y - 26, 2.5);
  g.lineStyle(9, 0x2e7d32, 1).strokeCircle(x, y - 40, 20);
  g.lineStyle(4, 0x43a047, 1).strokeCircle(x, y - 40, 20);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    g.fillStyle(COLORS.red, 1).fillCircle(x + Math.cos(a) * 20, y - 40 + Math.sin(a) * 20, 3.2);
  }
  g.fillStyle(COLORS.red, 1).fillTriangle(x, y - 20, x - 13, y - 10, x - 3, y - 18).fillTriangle(x, y - 20, x + 13, y - 10, x + 3, y - 18);
  g.fillTriangle(x - 8, y - 22, x - 14, y - 12, x - 2, y - 17).fillStyle(0xffd166, 1).fillCircle(x, y - 20, 3.5);
}

const WALLS = [0xfff1d6, 0xf7e0c8, 0xe8f0f7, 0xf6efe2, 0xf1dfe9];
const ROOFS = [0xc0503f, 0xb5523a, 0xa7473a, 0x9c5a3c, 0xc96a4a, 0x8f4a3a];

/** Tiny cartoon cottage, size ≈ width in px, (x, y) = centre of the real building. */
function cottage(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, wi: number, ri: number, rnd: () => number) {
  const w = s;
  const h = s * 0.55;
  const bottom = y + s * 0.3;
  const top = bottom - h;
  const peak = top - s * 0.5;
  g.fillStyle(0x000000, 0.12).fillEllipse(x + 1.5, bottom + 0.5, w * 1.3, s * 0.28);
  g.fillStyle(WALLS[wi % WALLS.length], 1).fillRect(x - w / 2, top, w, h);
  g.lineStyle(1, 0x6d4c33, 0.55).strokeRect(x - w / 2, top, w, h);
  g.fillStyle(ROOFS[ri % ROOFS.length], 1).fillTriangle(x - w / 2 - 1.5, top + 0.5, x + w / 2 + 1.5, top + 0.5, x, peak);
  g.lineStyle(1, 0x5d3a2a, 0.6).strokeTriangle(x - w / 2 - 1.5, top + 0.5, x + w / 2 + 1.5, top + 0.5, x, peak);
  // snow on the roof
  g.fillStyle(0xffffff, 0.95).fillTriangle(x - w * 0.27, top - (top - peak) * 0.52, x + w * 0.27, top - (top - peak) * 0.52, x, peak);
  if (s >= 10) {
    const lit = rnd() < 0.75;
    g.fillStyle(lit ? 0xffd166 : 0xb8c7d6, 1).fillRect(x - w * 0.3, top + h * 0.3, w * 0.2, h * 0.32).fillRect(x + w * 0.1, top + h * 0.3, w * 0.2, h * 0.32);
  }
  if (s >= 13) g.fillStyle(0x8b5a2b, 1).fillRect(x - w * 0.06, bottom - h * 0.45, w * 0.14, h * 0.45);
}

/** Little Danube paddle steamer, origin = waterline centre. */
function ship(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x000000, 0.12).fillEllipse(2, 4, 62, 8);
  g.fillStyle(0xffffff, 1).fillPoints([new Phaser.Math.Vector2(-30, -6), new Phaser.Math.Vector2(30, -6), new Phaser.Math.Vector2(24, 4), new Phaser.Math.Vector2(-26, 4)], true);
  g.fillStyle(COLORS.red, 1).fillRect(-27, -1, 54, 3);
  g.lineStyle(1.5, 0x2a4a6a, 1).strokePoints([new Phaser.Math.Vector2(-30, -6), new Phaser.Math.Vector2(30, -6), new Phaser.Math.Vector2(24, 4), new Phaser.Math.Vector2(-26, 4)], true);
  g.fillStyle(0xf1faee, 1).fillRect(-16, -16, 30, 10);
  g.lineStyle(1.2, 0x2a4a6a, 1).strokeRect(-16, -16, 30, 10);
  g.fillStyle(0x56a6db, 1).fillRect(-12, -13, 5, 4).fillRect(-4, -13, 5, 4).fillRect(4, -13, 5, 4);
  g.fillStyle(0x333333, 1).fillRect(16, -24, 6, 18);
  g.fillStyle(COLORS.red, 1).fillRect(16, -24, 6, 4);
  g.fillStyle(0xffffff, 0.7).fillCircle(22, -30, 4).fillCircle(27, -36, 3);
  g.lineStyle(1.5, 0x444444, 1).lineBetween(-24, -6, -24, -26);
  g.fillStyle(COLORS.red, 1).fillRect(-24, -26, 12, 3.5);
  g.fillStyle(0xffffff, 1).fillRect(-24, -22.5, 12, 3.5);
  g.fillStyle(COLORS.red, 1).fillRect(-24, -19, 12, 3.5);
}

// ---------------------------------------------------------------------------------------------

export class MapScene extends Phaser.Scene {
  private views: StationView[] = [];
  private dense: Phaser.Math.Vector2[] = [];
  private pathIdx: number[] = [];
  private cur = 0; // index of the current station (== STATIONS.length when all done)
  private avatar!: Phaser.GameObjects.Container;
  private avatarBody!: Phaser.GameObjects.Container;
  private progress!: Phaser.GameObjects.Graphics;
  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Graphics;
  private busy = false;
  // drag
  private dragging = false;
  private downX = 0;
  private downY = 0;
  private downT = 0;
  private lastY = 0;
  private lastMoveT = 0;
  private moved = 0;
  private scrollVel = 0;

  constructor() {
    super('Map');
  }

  create(data?: { justCompleted?: string }) {
    this.views = [];
    this.busy = false;
    this.dragging = false;
    this.scrollVel = 0;
    const cam = this.cameras.main;
    cam.setBackgroundColor(0xeaf3f4);
    cam.setBounds(-PAD, 0, MAP_W + 2 * PAD, MAP_H);
    cam.scrollX = -VIEW.offX;
    this.events.once('view-resize', () => this.scene.restart());

    this.buildPath();
    if (!this.textures.exists(BG_KEY)) this.bakeBackground();
    this.add.image(-PAD, 0, BG_KEY).setOrigin(0, 0).setDepth(0);
    this.addMapTexts();

    // state
    const idxs = STATIONS.map((s) => Save.isCompleted(s.id));
    let cur = idxs.findIndex((d) => !d);
    if (cur < 0) cur = STATIONS.length;
    this.cur = cur;
    const jc = data?.justCompleted ? STATIONS.findIndex((s) => s.id === data.justCompleted) : -1;
    const walkKey = `walked_${data?.justCompleted}`;
    const willWalk = jc >= 0 && jc + 1 === cur && cur < STATIONS.length && !this.registry.get(walkKey);
    this.progress = this.add.graphics().setDepth(2);

    // stations
    STATIONS.forEach((st, i) => {
      this.views.push(this.makeStation(i, st.mapX, st.mapY, st.name));
    });
    this.views.forEach((_, i) => this.applyState(i, willWalk ? (i <= jc ? 'done' : 'locked') : this.stateOf(i, cur)));
    this.drawProgress(willWalk ? jc : Math.min(cur, STATIONS.length - 1));

    // avatar
    const startIdx = willWalk ? jc : Math.min(cur, STATIONS.length - 1);
    const s0 = STATIONS[startIdx];
    const sp = this.standAt(startIdx);
    this.avatar = this.makeAvatar(sp.x, sp.y);

    cam.scrollY = Phaser.Math.Clamp(s0.mapY - VIEW.h * 0.55, 0, MAP_H - VIEW.h);
    cam.fadeIn(350);

    this.buildHud();
    this.setupInput();

    if (willWalk) {
      this.registry.set(walkKey, true);
      this.busy = true;
      this.time.delayedCall(700, () => this.walk(jc));
    } else if (cur >= STATIONS.length) {
      this.showGiftButton();
    }
  }

  // ------------------------------------------------------------------ path

  private buildPath() {
    const M = ORTH as unknown as OrthMap;
    this.dense = [];
    for (let i = 0; i < M.route.length; i += 2) this.dense.push(new Phaser.Math.Vector2(M.route[i], M.route[i + 1]));
    this.pathIdx = [...M.routeIdx];
  }

  /** where the avatar stands at station i (on the route, next to the badge) */
  private standAt(i: number) {
    const p = this.dense[this.pathIdx[i]];
    return { x: p.x + AVATAR_OFF_X, y: p.y + AVATAR_OFF_Y };
  }

  private distToPath(x: number, y: number) {
    let d = Infinity;
    for (const p of this.dense) {
      const dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (dd < d) d = dd;
    }
    return Math.sqrt(d);
  }

  // ------------------------------------------------------------------ static map texture

  private bakeBackground() {
    const M = ORTH as unknown as OrthMap;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const rnd = mulberry32(2024);
    const V = (p: number[]) => {
      const out: Phaser.Math.Vector2[] = [];
      for (let i = 0; i < p.length; i += 2) out.push(new Phaser.Math.Vector2(p[i], p[i + 1]));
      return out;
    };
    const shift = (pts: Phaser.Math.Vector2[], dx: number, dy: number) => pts.map((v) => new Phaser.Math.Vector2(v.x + dx, v.y + dy));
    /** thick rounded line: stroke + round joints/caps */
    const road = (p: number[], w: number, col: number, alpha = 1) => {
      const pts = V(p);
      if (pts.length < 2) return;
      g.lineStyle(w, col, alpha).strokePoints(pts, false, false);
      g.fillStyle(col, alpha);
      for (let i = 0; i < pts.length; i += 2) g.fillCircle(pts[i].x, pts[i].y, w / 2);
      g.fillCircle(pts[pts.length - 1].x, pts[pts.length - 1].y, w / 2);
    };
    const inside = (shapes: Phaser.Geom.Polygon[], x: number, y: number) => shapes.some((s) => Phaser.Geom.Polygon.Contains(s, x, y));

    // 1 · snowy ground
    g.translateCanvas(PAD, 0);
    g.fillStyle(0xf4f8f5, 1).fillRect(-PAD, 0, MAP_W + 2 * PAD, MAP_H);
    for (let i = 0; i < 120; i++) g.fillStyle(0xffffff, 0.7).fillEllipse((rnd() * (MAP_W + 2 * PAD) - PAD), rnd() * MAP_H, 30 + rnd() * 60, 10 + rnd() * 14);

    // 2 · fields with furrows
    const fieldCols = [0xe5eedd, 0xedf3e5, 0xe1ead8];
    M.fields.forEach((f, i) => {
      const pts = V(f);
      const shape = new Phaser.Geom.Polygon(pts);
      g.fillStyle(fieldCols[i % fieldCols.length], 1).fillPoints(pts, true);
      const b = Phaser.Geom.Polygon.GetAABB(shape);
      g.lineStyle(1.2, 0xd3e0cb, 1);
      for (let y = b.y + 5; y < b.bottom; y += 6) {
        for (let x = b.x; x < b.right; x += 12) {
          if (Phaser.Geom.Polygon.Contains(shape, x, y) && Phaser.Geom.Polygon.Contains(shape, x + 9, y)) g.lineBetween(x, y, x + 9, y);
        }
      }
      g.lineStyle(3, 0xffffff, 1).strokePoints(pts, true, true);
    });
    // 3 · meadows
    for (const f of M.meadows) {
      const pts = V(f);
      g.fillStyle(0xdcead4, 1).fillPoints(pts, true);
      g.lineStyle(2, 0xffffff, 0.9).strokePoints(pts, true, true);
    }

    // 4 · water: Danube + side arms (white bank, water, light rim)
    const waterShapes = M.water.map((p) => new Phaser.Geom.Polygon(V(p)));
    for (const p of M.water) g.lineStyle(8, 0xffffff, 1).strokePoints(V(p), true, true);
    for (const p of M.water) g.fillStyle(0x56a6db, 1).fillPoints(V(p), true);
    for (const p of M.water) g.lineStyle(3, 0x8fcbef, 1).strokePoints(V(p), true, true);
    // islands
    for (const p of M.islands) {
      const pts = V(p);
      g.lineStyle(5, 0xffffff, 1).strokePoints(pts, true, true);
      g.fillStyle(0xf4f8f5, 1).fillPoints(pts, true);
    }
    const islandShapes = M.islands.map((p) => new Phaser.Geom.Polygon(V(p)));
    // waves + ice floes
    for (let i = 0; i < 2500; i++) {
      const x = (rnd() * (MAP_W + 2 * PAD) - PAD);
      const y = MAP_H * 0.6 + rnd() * MAP_H * 0.4;
      if (!inside(waterShapes, x, y) || inside(islandShapes, x, y)) continue;
      if (rnd() < 0.85) {
        g.lineStyle(1.8, 0xffffff, 0.55).beginPath().moveTo(x - 7, y).lineTo(x - 3, y - 2.5).lineTo(x + 1, y).lineTo(x + 5, y - 2.5).strokePath();
      } else {
        g.fillStyle(0xffffff, 0.92).fillEllipse(x, y, 12 + rnd() * 10, 5 + rnd() * 3);
        g.fillStyle(0xd6ecf7, 1).fillEllipse(x + 1, y + 1.5, 8, 2);
      }
    }

    // 5 · forest floor (the Au)
    for (const p of M.woods) {
      const pts = V(p);
      g.fillStyle(0xcfe3c8, 1).fillPoints(pts, true);
      g.lineStyle(2.5, 0xbad5b2, 1).strokePoints(pts, true, true);
    }

    // 6 · streams (Fadenbach & co)
    for (const s of M.streams) road(s.p, s.w + 5, 0xffffff);
    for (const s of M.streams) road(s.p, s.w, 0x56a6db);

    // 7 · flood dam: grassy bank with a white crest path
    for (const p of M.dams) {
      const pts = V(p);
      g.lineStyle(18, 0x000000, 0.1).strokePoints(shift(pts, 2, 4), false, false);
      g.lineStyle(16, 0x8fb57d, 1).strokePoints(pts, false, false);
      g.lineStyle(12, 0xa9c999, 1).strokePoints(shift(pts, 0, -1), false, false);
      g.lineStyle(5, 0xffffff, 1).strokePoints(shift(pts, 0, -1), false, false);
    }

    // 8 · the trail of the route (visible where it leaves the roads)
    road(M.route, 8, 0xe3cfa3);
    road(M.route, 5, 0xf1e3c2);

    // 9 · roads: casing then fill
    for (const p of M.minor) road(p, 9, 0xcdb88f);
    for (const p of M.major) road(p, 13, 0xc9a66b);
    for (const p of M.minor) road(p, 6, 0xfff7e6);
    for (const p of M.major) road(p, 9.5, 0xffe7ad);

    // 10 · dotted route + little connectors from the route to offset badges
    const R = V(M.route);
    let acc = 0;
    for (let i = 1; i < R.length; i++) {
      acc += Phaser.Math.Distance.Between(R[i - 1].x, R[i - 1].y, R[i].x, R[i].y);
      if (acc >= 13) {
        acc = 0;
        g.fillStyle(0xffffff, 1).fillCircle(R[i].x, R[i].y, 3.6);
        g.fillStyle(COLORS.red, 1).fillCircle(R[i].x, R[i].y, 2.4);
      }
    }
    for (const st of STATIONS) {
      const a = M.stations[st.id];
      if (!a) continue;
      const d = Phaser.Math.Distance.Between(a.ax, a.ay, st.mapX, st.mapY);
      for (let t = 10; t < d - 20; t += 8) {
        const x = a.ax + ((st.mapX - a.ax) * t) / d;
        const y = a.ay + ((st.mapY - a.ay) * t) / d;
        g.fillStyle(0xffffff, 1).fillCircle(x, y, 2.6);
        g.fillStyle(0x9d1b28, 0.8).fillCircle(x, y, 1.5);
      }
    }

    // 11 · houses and trees, painted back to front
    const items: { y: number; draw: () => void }[] = [];
    const H = M.houses;
    for (let i = 0; i < H.length; i += 5) {
      const [x, y, s, wi, ri] = [H[i], H[i + 1], H[i + 2], H[i + 3], H[i + 4]];
      items.push({ y: y + s * 0.3, draw: () => cottage(g, x, y, s, wi, ri, rnd) });
    }
    const T = M.trees;
    for (let i = 0; i < T.length; i += 4) {
      const [x, y, s, k] = [T[i], T[i + 1], T[i + 2], T[i + 3]];
      items.push({ y, draw: () => (k === 1 ? pine(g, x, y, s) : auTree(g, x, y, s, rnd)) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();

    // 12 · sparkles
    for (let i = 0; i < 300; i++) g.fillStyle(0xffffff, 0.9).fillCircle((rnd() * (MAP_W + 2 * PAD) - PAD), rnd() * MAP_H, 0.7 + rnd() * 1.1);

    g.generateTexture(BG_KEY, MAP_W + 2 * PAD, MAP_H);
    g.destroy();
  }

  /** Landmarks, the ship, labels, compass and attribution on top of the baked map. */
  private addMapTexts() {
    const M = ORTH as unknown as OrthMap;
    const L = M.landmarks;
    const rnd = mulberry32(7);
    const icon = (pos: number[] | undefined, dy: number, s: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      if (!pos) return;
      const g = this.add.graphics({ x: pos[0], y: pos[1] + dy }).setDepth(3);
      draw(g);
      g.setScale(s);
    };
    icon(L.castle, 16, 0.32, (g) => castle(g, 0, 0));
    icon(L.church, 14, 0.3, (g) => church(g, 0, 0));
    icon(L.home, 12, 0.36, (g) => homeHouse(g, 0, 0, rnd));
    icon(L.shop, 10, 0.36, (g) => shop(g, 0, 0));
    icon(L.stall, 8, 0.55, (g) => stall(g, 0, 0));
    icon(L.uferhaus, 10, 0.42, (g) => house(g, 0, 0, 60, 34, 0xd9a066, 0x7a4b2a, rnd, true));
    icon(L.ship, 0, 1, (g) => ship(g));
    // little Christmas tree in front of home
    if (L.home) icon([L.home[0] + 30, L.home[1] + 14], 0, 0.42, (g) => xmasTree(g, 0, 0, 1, rnd));

    const sign = (x: number, y: number, s: string, size: number) => {
      const bg = this.add.graphics().setDepth(4);
      const t = this.add.text(x, y, s, txt(size, 0xffffff, { stroke: '#5d4037', strokeThickness: 3 })).setOrigin(0.5).setDepth(5);
      bg.fillStyle(0x7a5230, 1).fillRoundedRect(x - t.width / 2 - 7, y - t.height / 2 - 2, t.width + 14, t.height + 4, 7);
      bg.lineStyle(2, 0x4e342e, 1).strokeRoundedRect(x - t.width / 2 - 7, y - t.height / 2 - 2, t.width + 14, t.height + 4, 7);
    };
    if (L.home) sign(L.home[0] - 2, L.home[1] - 40, 'Nr. 62', 13);

    for (const l of M.labels) {
      this.add.text(l.x, l.y, l.t, txt(11, 0x7a6248, { stroke: '#ffffff', strokeThickness: 3 })).setOrigin(0.5).setAngle(l.a).setDepth(2);
    }
    const italic = (x: number, y: number, s: string, size: number, col: number, stroke: string, a = 0) =>
      this.add.text(x, y, s, txt(size, col, { fontStyle: 'italic bold', stroke, strokeThickness: Math.max(3, size / 5) })).setOrigin(0.5).setAngle(a).setDepth(2);
    italic(170, 1633, 'Donau', 30, 0xffffff, '#2a6f97', -21);
    italic(380, 1573, 'Donau', 22, 0xffffff, '#2a6f97', -21);
    italic(105, 1253, 'Nationalpark\nDonau-Auen', 15, 0x2e5d32, '#ffffff');
    italic(440, 773, 'Au', 18, 0x2e5d32, '#ffffff');

    // town banner
    const bx = 250;
    const by = 160;
    const banner = this.add.graphics().setDepth(4);
    banner.fillStyle(0x9d1b28, 1).fillTriangle(bx - 118, by - 4, bx - 100, by - 18, bx - 100, by + 10).fillTriangle(bx + 118, by - 4, bx + 100, by - 18, bx + 100, by + 10);
    banner.fillStyle(COLORS.red, 1).fillRoundedRect(bx - 104, by - 20, 208, 34, 8);
    banner.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(bx - 100, by - 16, 200, 26, 6);
    this.add.text(bx, by - 3, 'Orth an der Donau', txt(18, 0xffffff)).setOrigin(0.5).setDepth(5);

    // compass rose
    const cx = 490;
    const cy = 1743;
    const c = this.add.graphics().setDepth(4);
    c.fillStyle(0xffffff, 0.92).fillCircle(cx, cy, 24).lineStyle(2, 0x7a5230, 1).strokeCircle(cx, cy, 24);
    c.fillStyle(COLORS.red, 1).fillTriangle(cx, cy - 20, cx - 6, cy, cx + 6, cy);
    c.fillStyle(0x7a5230, 1).fillTriangle(cx, cy + 20, cx - 6, cy, cx + 6, cy);
    this.add.text(cx, cy - 33, 'N', txt(13, 0x7a5230)).setOrigin(0.5).setDepth(4);

    this.add.text(MAP_W / 2, MAP_H - 4, 'Kartendaten © OpenStreetMap-Mitwirkende', txt(10, 0x445566, { stroke: '#ffffff', strokeThickness: 2 })).setOrigin(0.5, 1).setDepth(4);
  }

  // ------------------------------------------------------------------ stations

  private stateOf(i: number, cur: number): SState {
    if (i < cur) return 'done';
    if (i === cur) return 'current';
    return 'locked';
  }

  private makeStation(i: number, x: number, y: number, name: string): StationView {
    const R = i === STATIONS.length - 1 ? 28 : 24;
    const glow = this.add.graphics();
    const gfx = this.add.graphics();
    const num = this.add.text(0, -1, String(i + 1), outlined(26, COLORS.white, 0x9d1b28)).setOrigin(0.5);
    const stamp = this.add.image(0, 1, 'paw').setTint(0x8a5a00).setDisplaySize(24, 24);
    const arrow = this.add.graphics();
    arrow.fillStyle(COLORS.red, 1).fillTriangle(-14, -R - 40, 14, -R - 40, 0, -R - 14);
    arrow.lineStyle(4, 0xffffff, 1).strokeTriangle(-14, -R - 40, 14, -R - 40, 0, -R - 14);
    const c = this.add.container(x, y, [glow, arrow, gfx, num, stamp]).setDepth(6);
    c.setData('R', R);
    const label = this.add
      .text(x, y + R + 3, name, outlined(15, COLORS.white, COLORS.navy))
      .setOrigin(0.5, 0)
      .setAlign('center')
      .setWordWrapWidth(130)
      .setDepth(6);
    c.setData('label', label);
    return { c, gfx, num, stamp, glow, arrow, tweens: [] };
  }

  private applyState(i: number, state: SState) {
    const v = this.views[i];
    for (const t of v.tweens) t.remove();
    v.tweens = [];
    v.c.setScale(1);
    v.arrow.setY(0).setVisible(false);
    v.glow.clear().setVisible(false);
    v.stamp.setVisible(false);
    v.num.setVisible(false);
    const R: number = v.c.getData('R');
    const g = v.gfx;
    g.clear();
    g.fillStyle(0x000000, 0.28).fillCircle(0, 5, R);
    if (state === 'done') {
      g.fillStyle(0xffc93c, 1).fillCircle(0, 0, R).lineStyle(5, 0xb8860b, 1).strokeCircle(0, 0, R);
      g.lineStyle(3, 0xffffff, 0.6).strokeCircle(0, 0, R - 7);
      v.stamp.setVisible(true);
    } else if (state === 'current') {
      g.fillStyle(COLORS.red, 1).fillCircle(0, 0, R).lineStyle(5, 0xffffff, 1).strokeCircle(0, 0, R);
      v.num.setVisible(true);
      v.glow.setVisible(true);
      v.glow.fillStyle(0xffd166, 0.45).fillCircle(0, 0, R + 16);
      v.arrow.setVisible(true);
      v.tweens.push(
        this.tweens.add({ targets: v.c, scale: 1.12, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        this.tweens.add({ targets: v.arrow, y: -10, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        this.tweens.add({ targets: v.glow, alpha: 0.2, duration: 600, yoyo: true, repeat: -1 }),
      );
    } else {
      g.fillStyle(0x9aa5ad, 1).fillCircle(0, 0, R).lineStyle(5, 0x6b7780, 1).strokeCircle(0, 0, R);
      g.fillStyle(0x4a545c, 1).fillRoundedRect(-10, -2, 20, 16, 3);
      g.lineStyle(4, 0x4a545c, 1).beginPath().arc(0, -3, 7, Math.PI, 0, false).strokePath();
      g.fillStyle(0x9aa5ad, 1).fillCircle(0, 6, 2.5);
    }
  }

  private drawProgress(uptoStation: number) {
    const g = this.progress;
    g.clear();
    if (uptoStation < 0) return;
    const end = this.pathIdx[Math.min(uptoStation, STATIONS.length - 1)];
    let acc = 0;
    g.fillStyle(0xffc93c, 1);
    for (let i = 1; i <= end; i++) {
      acc += Phaser.Math.Distance.Between(this.dense[i - 1].x, this.dense[i - 1].y, this.dense[i].x, this.dense[i].y);
      if (acc >= 20) {
        acc = 0;
        g.fillStyle(0xb8860b, 1).fillCircle(this.dense[i].x, this.dense[i].y, 5.4);
        g.fillStyle(0xffc93c, 1).fillCircle(this.dense[i].x, this.dense[i].y, 4);
      }
    }
  }

  // ------------------------------------------------------------------ avatar

  private makeAvatar(x: number, y: number) {
    const g = this.add.graphics();
    // shadow
    g.fillStyle(0x000000, 0.25).fillEllipse(0, 0, 30, 9);
    // backpack
    g.fillStyle(0xf4a261, 1).fillRoundedRect(-19, -36, 12, 20, 4);
    // legs
    g.fillStyle(0x34495e, 1).fillRoundedRect(-8, -14, 7, 14, 3).fillRoundedRect(2, -14, 7, 14, 3);
    // coat
    g.fillStyle(0x2a9d8f, 1).fillRoundedRect(-12, -38, 24, 28, 8);
    g.fillStyle(0xffffff, 1).fillRect(-12, -38, 24, 5);
    // head
    g.fillStyle(0x6b3f1f, 1).fillCircle(0, -48, 13);
    g.fillStyle(0xf2c9a0, 1).fillCircle(0, -46, 11);
    g.fillStyle(0x222222, 1).fillCircle(-4, -46, 1.6).fillCircle(4, -46, 1.6);
    g.fillStyle(0xe76f51, 1).fillCircle(0, -41, 1.8);
    // hat in Australia flag colours (blue crown, red band, white stars)
    g.fillStyle(0x00247d, 1).fillRoundedRect(-11, -66, 22, 14, { tl: 10, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xcf142b, 1).fillRect(-12, -54, 24, 4);
    g.fillStyle(0x00247d, 1).fillRoundedRect(-17, -51, 34, 4, 2);
    g.fillStyle(0xffffff, 1).fillCircle(-4, -61, 1.6).fillCircle(3, -60, 1.6).fillCircle(0, -64, 1.6);
    const body = this.add.container(0, 0, [g]);
    const c = this.add.container(x, y, [body]).setDepth(10);
    this.avatarBody = body;
    this.tweens.add({ targets: body, y: -3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return c;
  }

  // ------------------------------------------------------------------ walking animation

  private walk(from: number) {
    const a = this.pathIdx[from];
    const b = this.pathIdx[from + 1];
    const cam = this.cameras.main;
    const prog = { t: 0 };
    const hop = this.tweens.add({ targets: this.avatarBody, y: -9, duration: 140, yoyo: true, repeat: -1 });
    let stepT = 0;
    this.tweens.add({
      targets: prog,
      t: 1,
      duration: 2800,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = prog.t;
        const idx = Math.round(a + (b - a) * t);
        const p = this.dense[idx];
        const k = Math.min(1, Math.min(t, 1 - t) * 7);
        this.avatar.setPosition(p.x + AVATAR_OFF_X * (1 - k), p.y + AVATAR_OFF_Y * (1 - k));
        cam.scrollY = Phaser.Math.Clamp(this.avatar.y - VIEW.h * 0.55, 0, MAP_H - VIEW.h);
        if (t - stepT > 0.07) {
          stepT = t;
          sfx('tap');
        }
      },
      onComplete: () => {
        hop.remove();
        this.avatarBody.setY(0);
        const next = from + 1;
        this.drawProgress(next);
        // the station we left becomes gold, the new one is unlocked
        this.applyState(next, 'current');
        const v = this.views[next];
        v.c.setScale(0.2);
        this.tweens.add({
          targets: v.c, scale: 1.12, duration: 500, ease: 'Back.easeOut',
          onComplete: () => this.applyState(next, 'current'),
        });
        sfx('win');
        const s = STATIONS[next];
        confetti(this, s.mapX, s.mapY - 20, 30);
        floatText(this, s.mapX, s.mapY - 90, 'Neue Station!', COLORS.yellow, 34);
        this.updateProgressHud();
        this.time.delayedCall(900, () => (this.busy = false));
      },
    });
  }

  // ------------------------------------------------------------------ HUD

  private buildHud() {
    const bar = this.add.graphics().setScrollFactor(0).setDepth(100);
    bar.fillStyle(COLORS.navy, 0.92).fillRoundedRect(-20, -20, VIEW.w + 40, 132, 26);
    bar.lineStyle(4, 0xffffff, 0.35).beginPath().moveTo(14, 112).lineTo(VIEW.w - 14, 112).strokePath();
    this.add.text(20, 14, 'Heimweg nach Orth', outlined(30, COLORS.white, 0x0b1626)).setScrollFactor(0).setDepth(101);
    this.progressText = this.add.text(20, 58, '', txt(22, COLORS.yellow)).setScrollFactor(0).setDepth(101);
    this.progressBar = this.add.graphics().setScrollFactor(0).setDepth(101);
    this.updateProgressHud();

    // sound toggle
    const sx = VIEW.w - 44;
    const sy = 52;
    this.add.circle(sx, sy, 32, 0xffffff, 0.15).setStrokeStyle(3, 0xffffff, 0.6).setScrollFactor(0).setDepth(101);
    const icon = this.add.text(sx, sy, isMuted() ? '🔇' : '🔊', { fontSize: '34px' }).setOrigin(0.5).setScrollFactor(0).setDepth(102);
    const hit = this.add.zone(sx, sy, 76, 76).setScrollFactor(0).setDepth(103).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      setMuted(!isMuted());
      icon.setText(isMuted() ? '🔇' : '🔊');
      sfx('tap');
    });

    // light falling snow over the whole screen
    this.add
      .particles(0, 0, 'dot', {
        x: { min: 0, max: VIEW.w },
        y: -10,
        lifespan: 8000,
        speedY: { min: 40, max: 90 },
        speedX: { min: -20, max: 20 },
        scale: { min: 0.15, max: 0.45 },
        alpha: { min: 0.5, max: 0.9 },
        frequency: 220,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(60);
  }

  private updateProgressHud() {
    const done = STATIONS.filter((s) => Save.isCompleted(s.id)).length;
    // while the walk animation is running, show the count before the unlock
    this.progressText.setText(`${done} / ${STATIONS.length} Stationen`);
    const w = 190;
    const g = this.progressBar;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(240, 66, w, 14, 7);
    if (done > 0) g.fillStyle(0xffc93c, 1).fillRoundedRect(240, 66, Math.max(14, (w * done) / STATIONS.length), 14, 7);
  }

  private showGiftButton() {
    const b = button(this, VIEW.w / 2, VIEW.h - 90, Save.giftAccess ? 'Zum Geschenk 🎁' : 'Zum Finale 🎄', () => this.scene.start(Save.endScene), {
      width: 380,
      height: 88,
      fontSize: 36,
      color: COLORS.green,
    });
    b.setScrollFactor(0).setDepth(120);
    this.tweens.add({ targets: b, y: VIEW.h - 100, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ------------------------------------------------------------------ input

  private setupInput() {
    const cam = this.cameras.main;
    const maxScroll = MAP_H - VIEW.h;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: unknown[]) => {
      if (over.length > 0) return;
      this.dragging = true;
      this.downX = p.x;
      this.downY = p.y;
      this.downT = this.time.now;
      this.lastY = p.y;
      this.lastMoveT = this.time.now;
      this.moved = 0;
      this.scrollVel = 0;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dy = p.y - this.lastY;
      this.lastY = p.y;
      this.moved = Math.max(this.moved, Math.hypot(p.x - this.downX, p.y - this.downY));
      if (this.moved > 10 && !this.busy) {
        cam.scrollY = Phaser.Math.Clamp(cam.scrollY - dy, 0, maxScroll);
        this.scrollVel = this.scrollVel * 0.4 - dy * 0.6;
        this.lastMoveT = this.time.now;
      }
    });
    const up = (p: Phaser.Input.Pointer, over?: unknown[]) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.moved <= 10 && this.time.now - this.downT < 700) {
        if (!over || over.length === 0) this.onTap(p);
        return;
      }
      if (this.time.now - this.lastMoveT > 90) this.scrollVel = 0;
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
  }

  private onTap(p: Phaser.Input.Pointer) {
    if (this.busy) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const debug = !!this.registry.get('debug');
    for (let i = 0; i < STATIONS.length; i++) {
      const s = STATIONS[i];
      if (Phaser.Math.Distance.Between(w.x, w.y, s.mapX, s.mapY) > 46) continue;
      if (i <= this.cur || debug) {
        sfx('tap');
        this.scene.start('StationIntro', { stationId: s.id });
      } else {
        sfx('bad');
        floatText(this, s.mapX, s.mapY - 50, 'Noch gesperrt!', COLORS.white, 30);
      }
      return;
    }
  }

  update(_t: number, delta: number) {
    if (this.dragging || Math.abs(this.scrollVel) < 0.05 || this.busy) return;
    const f = delta / 16.67;
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + this.scrollVel * f, 0, MAP_H - VIEW.h);
    this.scrollVel *= Math.pow(0.94, f);
    if (cam.scrollY <= 0 || cam.scrollY >= MAP_H - VIEW.h) this.scrollVel = 0;
  }
}
