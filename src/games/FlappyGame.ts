import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined } from '../core/ui';

// Station 2 – Schloss Orth: Dolores (fat red cat) flaps between castle towers.
// Manual physics (no arcade bodies) so the "heavy but fair" feel is easy to tune.

const GROUND_Y = 980;
const CEIL_Y = 78;
const DX = 170; // Dolores' fixed x
const TOWER_HALF = 42;
const CAP_HALF = 52;

interface Pair {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  gapTop: number;
  gapBottom: number;
  scored: boolean;
  fish?: Phaser.GameObjects.Container;
}

interface Flake {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
}

const DEATH_LINES = [
  'Autsch! Dolores ist zu rund für diese Lücke.',
  'Bumm! Der Turm stand im Weg.',
  'Zu viele Weihnachtskekse für diesen Spalt!',
  'Dolores hat den Turm unterschätzt.',
];
const GROUND_LINES = ['Plumps! Die Schwerkraft gewinnt.', 'Zu schwer zum Fliegen, Dolores!'];
const CEIL_LINES = ['Kopf an der Decke! Autsch.', 'So hoch hinaus darf sie nicht.'];

export class FlappyGame extends BaseGame {
  private target = 15;
  private score = 0;
  private started = false;
  private dead = false;
  private vy = 0;
  private py = 520;
  private tilt = 0;
  private pairs: Pair[] = [];
  private distSince = 0;
  private lastCenter = 520;
  private flakes: Flake[] = [];
  private dolores!: Phaser.GameObjects.Container;
  private head!: Phaser.GameObjects.Image;
  private wingTweens: Phaser.Tweens.Tween[] = [];
  private wingSpeed = 1;
  private hills1!: Phaser.GameObjects.TileSprite;
  private hills2!: Phaser.GameObjects.TileSprite;
  private groundTs!: Phaser.GameObjects.TileSprite;
  private castle!: Phaser.GameObjects.Graphics;
  private startText?: Phaser.GameObjects.Text;

  constructor() {
    super('G_Flappy');
  }

  create() {
    this.score = 0;
    this.started = false;
    this.dead = false;
    this.vy = 0;
    this.py = 520;
    this.tilt = 0;
    this.pairs = [];
    this.distSince = 0;
    this.lastCenter = 520;
    this.flakes = [];
    this.wingTweens = [];
    this.wingSpeed = 1;
    this.target = this.easy ? 8 : 15;

    this.cameras.main.setBackgroundColor(0x1f2f5c);
    this.makeTextures();
    this.drawBackground();
    this.addHud(`0 / ${this.target}`);
    this.makeDolores();

    this.startText = this.add
      .text(this.W / 2, 330, 'Tippe zum Starten', outlined(40, COLORS.yellow))
      .setOrigin(0.5)
      .setDepth(300);
    this.tweens.add({ targets: this.startText, scale: 1.08, duration: 500, yoyo: true, repeat: -1 });

    this.input.on('pointerdown', () => this.tap());
    this.input.keyboard?.on('keydown-SPACE', () => this.tap());
    this.input.keyboard?.on('keydown-UP', () => this.tap());
  }

  // ---------- setup ----------

  private makeTextures() {
    const mk = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    const hills = (g: Phaser.GameObjects.Graphics, color: number, base: number, amp: number, k: number, h: number) => {
      const pts: Phaser.Math.Vector2[] = [];
      for (let x = 0; x <= this.W; x += 10) {
        pts.push(new Phaser.Math.Vector2(x, base + Math.sin(((x / this.W) * k + 0.3) * Math.PI * 2) * amp));
      }
      pts.push(new Phaser.Math.Vector2(this.W, h), new Phaser.Math.Vector2(0, h));
      g.fillStyle(color).fillPoints(pts, true);
    };
    mk('fl_hills1', this.W, 260, (g) => hills(g, 0x40608f, 80, 40, 2, 260));
    mk('fl_hills2', this.W, 200, (g) => {
      hills(g, 0x34507d, 60, 28, 3, 200);
      g.fillStyle(0xdde8f5, 0.55);
      for (let x = 20; x < this.W; x += 90) g.fillEllipse(x, 62 + Math.sin(((x / this.W) * 3 + 0.3) * Math.PI * 2) * 28, 40, 8);
    });
    mk('fl_ground', 80, 100, (g) => {
      g.fillStyle(0x5d4a52).fillRect(0, 0, 80, 100);
      g.fillStyle(0x4a3a42);
      for (let i = -1; i < 4; i++) g.fillTriangle(i * 40, 100, i * 40 + 40, 14, i * 40 + 60, 14);
      g.fillStyle(0xf4f8ff).fillRect(0, 0, 80, 16);
      g.fillStyle(0xcfdcec).fillRect(0, 16, 80, 5);
    });
  }

  private drawBackground() {
    // dusk sky gradient
    const sky = this.add.graphics().setDepth(0);
    const c1 = Phaser.Display.Color.ValueToColor(0x1f2f5c);
    const c2 = Phaser.Display.Color.ValueToColor(0x8fb0d8);
    const bands = 24;
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(c1, c2, bands - 1, i);
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(BLEED.x, i === 0 ? BLEED.y : (i * GROUND_Y) / bands, BLEED.w, GROUND_Y / bands + 2 + (i === 0 ? -BLEED.y : 0));
    }
    // stars + moon
    const st = this.add.graphics().setDepth(1);
    st.fillStyle(0xffffff, 0.8);
    for (let i = 0; i < 26; i++) st.fillCircle(Phaser.Math.Between(10, this.W - 10), Phaser.Math.Between(90, 420), Phaser.Math.FloatBetween(0.8, 2));
    st.fillStyle(0xfff3c4).fillCircle(90, 190, 34);
    st.fillStyle(0x23376a).fillCircle(104, 182, 30);
    st.fillStyle(0xfff3c4, 0.25).fillCircle(90, 190, 52);

    // Schloss Orth silhouette
    const cg = this.add.graphics().setDepth(2);
    const col = 0x2a3c66;
    cg.fillStyle(col);
    cg.fillRect(-90, -130, 180, 130); // main block
    for (const sx of [-1, 1]) {
      const tx = sx * 96;
      cg.fillRect(tx - 24, -190, 48, 190); // corner tower
      cg.fillTriangle(tx - 32, -190, tx + 32, -190, tx, -250); // roof
    }
    cg.fillTriangle(-96, -130, 96, -130, 0, -170); // main roof hint
    cg.fillStyle(0xffd98a, 0.85);
    for (let r = 0; r < 2; r++) for (let c = -2; c <= 2; c++) cg.fillRect(c * 30 - 5, -110 + r * 40, 10, 16);
    for (const sx of [-1, 1]) cg.fillRect(sx * 96 - 4, -165, 8, 16);
    cg.setPosition(380, 790);
    this.castle = cg;

    this.hills1 = this.add.tileSprite(BLEED.x, 740, BLEED.w, 260, 'fl_hills1').setOrigin(0, 0).setDepth(3);
    this.hills2 = this.add.tileSprite(BLEED.x, 810, BLEED.w, 200, 'fl_hills2').setOrigin(0, 0).setDepth(4);
    this.groundTs = this.add.tileSprite(BLEED.x, GROUND_Y, BLEED.w, 320, 'fl_ground').setOrigin(0, 0).setDepth(20);

    for (let i = 0; i < 34; i++) {
      const img = this.add
        .image(Phaser.Math.Between(0, this.W), Phaser.Math.Between(0, GROUND_Y), 'dot')
        .setScale(Phaser.Math.FloatBetween(0.18, 0.45))
        .setAlpha(Phaser.Math.FloatBetween(0.5, 0.95))
        .setDepth(40);
      this.flakes.push({ img, vx: Phaser.Math.FloatBetween(-30, -8), vy: Phaser.Math.FloatBetween(22, 60) });
    }
  }

  private makeDolores() {
    this.dolores = createPet(this, 'dolores', DX, this.py, { size: 100 }).setDepth(30);
    this.head = this.dolores.getData('head') as Phaser.GameObjects.Image;
    for (const side of [-1, 1]) {
      const w = this.add.graphics();
      w.fillStyle(0xf7b79c).fillEllipse(side * 22, 0, 46, 20);
      w.lineStyle(3, 0xb5503c).strokeEllipse(side * 22, 0, 46, 20);
      w.setPosition(side * 32, 36);
      this.dolores.addAt(w, 1);
      this.wingTweens.push(
        this.tweens.add({ targets: w, angle: { from: side * -20, to: side * 45 }, duration: 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      );
    }
  }

  // ---------- input / flow ----------

  private tap() {
    if (this.ended || this.dead) return;
    if (!this.started) {
      this.started = true;
      this.startText?.destroy();
      this.startText = undefined;
      this.distSince = 9999; // spawn first pair right away
    }
    this.flap();
  }

  private flap() {
    this.vy = this.easy ? -500 : -520;
    sfx('flap');
    this.wingSpeed = 2.6;
    this.tweens.killTweensOf(this.dolores);
    this.dolores.setScale(1.18, 0.82);
    this.tweens.add({ targets: this.dolores, scaleX: 1, scaleY: 1, duration: 230, ease: 'Back.easeOut' });
  }

  private spawnPair() {
    const gapBase = this.easy ? 330 : 260;
    const gapMin = this.easy ? 300 : 230;
    const gap = Math.max(gapMin, gapBase - this.score * (this.easy ? 4 : 3));
    const lo = 150 + gap / 2;
    const hi = GROUND_Y - 70 - gap / 2;
    const center = Phaser.Math.Clamp(this.lastCenter + Phaser.Math.Between(-220, 220), lo, hi);
    this.lastCenter = center;
    const gapTop = center - gap / 2;
    const gapBottom = center + gap / 2;
    const g = this.add.graphics().setDepth(10);
    this.drawTowers(g, gapTop, gapBottom);
    g.x = this.W + 70;
    const pair: Pair = { gfx: g, x: g.x, gapTop, gapBottom, scored: false };
    if (this.score >= 1 && Math.random() < 0.3) pair.fish = this.makeFish(pair.x, center);
    this.pairs.push(pair);
  }

  private drawTowers(g: Phaser.GameObjects.Graphics, gapTop: number, gapBottom: number) {
    const stone = 0x9ba3ae;
    const shade = 0x7d8693;
    const line = 0x6b7380;
    // --- top (hanging) tower ---
    const bodyEnd = gapTop - 34;
    g.fillStyle(stone).fillRect(-TOWER_HALF, -10, TOWER_HALF * 2, bodyEnd + 10);
    g.fillStyle(shade).fillRect(TOWER_HALF - 16, -10, 16, bodyEnd + 10);
    g.lineStyle(2, line, 0.8);
    for (let y = 20, i = 0; y < bodyEnd; y += 30, i++) {
      g.lineBetween(-TOWER_HALF, y, TOWER_HALF, y);
      for (let x = -TOWER_HALF + (i % 2 ? 20 : 40); x < TOWER_HALF; x += 40) g.lineBetween(x, y, x, y + 30);
    }
    g.fillStyle(0x2f3744).fillRoundedRect(-6, bodyEnd - 90, 12, 34, 5);
    g.fillStyle(stone).fillRect(-CAP_HALF, gapTop - 34, CAP_HALF * 2, 20);
    g.fillStyle(shade).fillRect(CAP_HALF - 14, gapTop - 34, 14, 20);
    for (const tx of [-CAP_HALF, -12, CAP_HALF - 24]) g.fillStyle(stone).fillRect(tx, gapTop - 14, 24, 14);
    g.lineStyle(3, 0x56606e).strokeRect(-CAP_HALF, gapTop - 34, CAP_HALF * 2, 20);

    // --- bottom (standing) tower with red cone roof ---
    const roofH = 74;
    g.fillStyle(stone).fillRect(-TOWER_HALF, gapBottom + roofH + 22, TOWER_HALF * 2, GROUND_Y - gapBottom - roofH - 22);
    g.fillStyle(shade).fillRect(TOWER_HALF - 16, gapBottom + roofH + 22, 16, GROUND_Y - gapBottom - roofH - 22);
    g.lineStyle(2, line, 0.8);
    for (let y = gapBottom + roofH + 50, i = 0; y < GROUND_Y; y += 30, i++) {
      g.lineBetween(-TOWER_HALF, y, TOWER_HALF, y);
      for (let x = -TOWER_HALF + (i % 2 ? 20 : 40); x < TOWER_HALF; x += 40) g.lineBetween(x, y, x, y + 30);
    }
    g.fillStyle(0x2f3744).fillRoundedRect(-6, gapBottom + roofH + 60, 12, 34, 5);
    // crenellated gallery under the roof
    g.fillStyle(stone).fillRect(-CAP_HALF, gapBottom + roofH, CAP_HALF * 2, 22);
    g.fillStyle(shade).fillRect(CAP_HALF - 14, gapBottom + roofH, 14, 22);
    g.fillStyle(0x56606e);
    for (const nx of [-30, 0, 30]) g.fillRect(nx - 7, gapBottom + roofH + 6, 14, 16);
    g.lineStyle(3, 0x56606e).strokeRect(-CAP_HALF, gapBottom + roofH, CAP_HALF * 2, 22);
    // cone roof
    g.fillStyle(COLORS.red).fillTriangle(-CAP_HALF - 4, gapBottom + roofH, CAP_HALF + 4, gapBottom + roofH, 0, gapBottom);
    g.fillStyle(0xb02a35).fillTriangle(6, gapBottom + 6, CAP_HALF + 4, gapBottom + roofH, 8, gapBottom + roofH);
    g.fillStyle(COLORS.yellow).fillCircle(0, gapBottom - 2, 5);
  }

  private makeFish(x: number, y: number) {
    const g = this.add.graphics();
    g.fillStyle(0xffa94d).fillEllipse(0, 0, 44, 24);
    g.fillTriangle(18, 0, 34, -12, 34, 12);
    g.fillStyle(0xffffff).fillCircle(-10, -3, 5);
    g.fillStyle(0x222222).fillCircle(-11, -3, 2.5);
    g.fillStyle(0xe27d1f).fillTriangle(-2, -11, 8, -11, 2, -3);
    const c = this.add.container(x, y, [g]).setDepth(12);
    this.tweens.add({ targets: c, scale: 1.15, duration: 400, yoyo: true, repeat: -1 });
    return c;
  }

  // ---------- update ----------

  update(time: number, delta: number) {
    const dt = Math.min(delta, 33) / 1000;
    const speed = this.easy ? 160 : Math.min(235, 190 + this.score * 3);

    // wing speed decays back to normal flutter
    this.wingSpeed = Math.max(1, this.wingSpeed - dt * 4);
    for (const t of this.wingTweens) t.timeScale = this.dead ? 0.2 : this.wingSpeed;

    // snow always drifts
    for (const f of this.flakes) {
      f.img.x += f.vx * dt;
      f.img.y += f.vy * dt;
      if (f.img.y > GROUND_Y) {
        f.img.y = -5;
        f.img.x = Phaser.Math.Between(0, this.W + 40);
      }
      if (f.img.x < -5) f.img.x = this.W + 5;
    }

    if (this.dead) {
      // tumble to the ground after a hit
      this.vy = Math.min(this.vy + 1800 * dt, 900);
      this.py = Math.min(this.py + this.vy * dt, GROUND_Y - 70);
      this.dolores.y = this.py;
      return;
    }
    if (this.ended) return;

    const scroll = this.started ? speed : 40;
    this.hills1.tilePositionX += scroll * 0.12 * dt;
    this.hills2.tilePositionX += scroll * 0.3 * dt;
    this.groundTs.tilePositionX += scroll * dt;
    this.castle.x -= scroll * 0.05 * dt;
    if (this.castle.x < -200) this.castle.x = this.W + 200;
    this.head.angle = Math.sin(time * 0.009) * 4;

    if (!this.started) {
      this.py = 520 + Math.sin(time / 260) * 12;
      this.dolores.y = this.py;
      this.dolores.angle = Math.sin(time / 400) * 4;
      return;
    }

    // heavy, slightly wobbly physics
    const g = this.easy ? 1500 : 1700;
    this.vy = Math.min(this.vy + g * dt, 800);
    this.py += this.vy * dt;
    const targetTilt = Phaser.Math.Clamp(this.vy * 0.08, -26, 70);
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 9);
    this.dolores.y = this.py;
    this.dolores.angle = this.tilt + Math.sin(time * 0.012) * 2.5;

    // towers
    this.distSince += speed * dt;
    const spacing = this.easy ? 390 : 340;
    if (this.distSince >= spacing) {
      this.distSince = 0;
      this.spawnPair();
    }
    for (let i = this.pairs.length - 1; i >= 0; i--) {
      const p = this.pairs[i];
      p.x -= speed * dt;
      p.gfx.x = p.x;
      if (p.fish) p.fish.x = p.x;
      if (!p.scored && p.x + TOWER_HALF < DX - 30) {
        p.scored = true;
        this.score++;
        this.setStatus(`${this.score} / ${this.target}`);
        sfx('coin');
        if (this.score >= this.target) {
          this.winGame('Dolores ist am Schloss!');
          return;
        }
      }
      if (p.fish && Math.hypot(p.fish.x - DX, p.fish.y - this.py) < 56) {
        sfx('good');
        floatText(this, DX + 40, this.py - 50, 'Mjam!', COLORS.yellow, 40);
        p.fish.destroy();
        p.fish = undefined;
      }
      if (p.x < -90) {
        p.gfx.destroy();
        p.fish?.destroy();
        this.pairs.splice(i, 1);
        continue;
      }
      if (Math.abs(p.x - DX) < CAP_HALF + 80 && this.hitsPair(p)) {
        this.die(DEATH_LINES);
        return;
      }
    }

    if (this.py > GROUND_Y - 36) {
      this.py = GROUND_Y - 36;
      this.die(GROUND_LINES);
    } else if (this.py < CEIL_Y + 40) {
      this.die(CEIL_LINES);
    }
  }

  private circleRect(cx: number, cy: number, r: number, l: number, t: number, rr: number, b: number) {
    const nx = Phaser.Math.Clamp(cx, l, rr);
    const ny = Phaser.Math.Clamp(cy, t, b);
    return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
  }

  private hitsPair(p: Pair) {
    const circles: [number, number, number][] = [
      [DX, this.py, 36],
      [DX, this.py + 48, 28],
    ];
    for (const [cx, cy, r] of circles) {
      // top tower body + cap
      if (this.circleRect(cx, cy, r, p.x - TOWER_HALF, -20, p.x + TOWER_HALF, p.gapTop - 34)) return true;
      if (this.circleRect(cx, cy, r, p.x - CAP_HALF, p.gapTop - 34, p.x + CAP_HALF, p.gapTop - 2)) return true;
      // bottom: cone (forgiving), gallery + body
      if (this.circleRect(cx, cy, r, p.x - 30, p.gapBottom + 26, p.x + 30, p.gapBottom + 74)) return true;
      if (this.circleRect(cx, cy, r, p.x - CAP_HALF, p.gapBottom + 74, p.x + CAP_HALF, GROUND_Y)) return true;
    }
    return false;
  }

  private die(lines: string[]) {
    if (this.dead || this.ended) return;
    this.dead = true;
    this.vy = -250;
    sfx('hit');
    this.cameras.main.shake(150, 0.01);
    this.tweens.killTweensOf(this.dolores);
    this.tweens.add({ targets: this.dolores, angle: 100, duration: 500 });
    floatText(this, DX + 20, this.py - 60, 'Autsch!', COLORS.red, 44);
    this.loseGame(Phaser.Utils.Array.GetRandom(lines));
  }
}
