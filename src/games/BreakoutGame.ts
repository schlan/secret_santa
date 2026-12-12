import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined } from '../core/ui';

// FINAL station "Neusiedlzeile 62" – Dolores-Breakout: yarn ball vs. Christmas-tree baubles.
// Manual (substepped) collision. Ball can't get stuck: min vertical and min horizontal speed share enforced.

const WALL_L = 14;
const WALL_R = 540 - 14;
const WALL_T = 86;
const BALL_R = 14;
const HALF = 19; // brick half size
const PADDLE_TOP = 905;
const PALETTE = [0xe63946, 0x4895ef, 0xffd166, 0x9b5de5, 0x2ec4b6, 0xf4a261, 0xff6fb5];

interface Brick {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  hp: number;
  star: boolean;
}

type State = 'ready' | 'play' | 'banner';

export class BreakoutGame extends BaseGame {
  private level = 1;
  private lives = 3;
  private bricks: Brick[] = [];
  private state: State = 'banner';
  private paddleW = 150;
  private paddleX = 270;
  private targetX = 270;
  private pet!: Phaser.GameObjects.Container;
  private scarf!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Container;
  private bx = 0;
  private by = 0;
  private vx = 0;
  private vy = 0;
  private elapsed = 0;
  private trail: { x: number; y: number }[] = [];
  private trailG!: Phaser.GameObjects.Graphics;
  private treeG!: Phaser.GameObjects.Graphics;
  private levelObjs: Phaser.GameObjects.GameObject[] = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private tip?: Phaser.GameObjects.Text;
  private starLocked = false;

  constructor() {
    super('G_Breakout');
  }

  create() {
    this.level = 1;
    this.lives = this.easy ? 5 : 3;
    this.bricks = [];
    this.state = 'banner';
    this.paddleW = this.easy ? 210 : 150;
    this.paddleX = this.targetX = this.W / 2;
    this.elapsed = 0;
    this.trail = [];
    this.levelObjs = [];
    this.tip = undefined;
    this.starLocked = false;

    this.makeTextures();
    this.cameras.main.setBackgroundColor(0x1b1423);
    this.drawRoom();
    this.treeG = this.add.graphics().setDepth(-5);
    this.trailG = this.add.graphics().setDepth(3);

    // Dolores as paddle
    this.pet = createPet(this, 'dolores', this.paddleX, PADDLE_TOP + 52, { size: 92, body: true }).setDepth(4);
    this.scarf = this.add.graphics().setDepth(5);
    this.drawScarf();

    // yarn ball
    this.ball = this.add.container(0, 0, [this.makeYarn()]).setDepth(6);

    this.addHud('');
    this.refreshHud();

    this.cursors = this.input.keyboard?.createCursorKeys();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => (this.targetX = p.worldX));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => (this.targetX = p.worldX));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.targetX = p.worldX;
      this.launch();
    });
    this.input.keyboard?.on('keydown-SPACE', () => this.launch());

    this.startLevel(1);
  }

  // ---------- art ----------

  private makeTextures() {
    for (const c of PALETTE.concat([0xffc83d])) {
      const key = 'bb_' + c.toString(16);
      if (this.textures.exists(key)) continue;
      const g = this.make.graphics({}, false);
      const gold = c === 0xffc83d;
      g.fillStyle(0xd8d8d8).fillRect(15, 0, 10, 8);
      g.lineStyle(2, 0xb0b0b0).strokeRect(15, 0, 10, 8);
      g.fillStyle(c).fillCircle(20, 26, 18);
      g.fillStyle(0x000000, 0.12).fillCircle(24, 31, 14);
      g.fillStyle(c).fillCircle(20, 26, 15);
      g.lineStyle(3, 0xffffff, 0.45).beginPath().arc(20, 26, 10, Math.PI * 0.9, Math.PI * 1.45).strokePath();
      g.fillStyle(0xffffff, 0.85).fillCircle(13, 18, 3.5);
      if (gold) {
        g.lineStyle(2, 0xb27a00).strokeCircle(20, 26, 17);
        g.fillStyle(0xfff3b0).fillRect(5, 24, 30, 4);
      } else {
        g.fillStyle(0xffffff, 0.35).fillRect(5, 24, 30, 4);
      }
      g.generateTexture(key, 40, 46);
      g.destroy();
    }
  }

  private makeYarn() {
    const g = this.add.graphics();
    g.fillStyle(0xd62839).fillCircle(0, 0, BALL_R);
    g.fillStyle(0xff6b7a, 0.7).fillCircle(-4, -5, 6);
    g.lineStyle(2, 0x8d1426, 0.9);
    g.beginPath().arc(0, 0, BALL_R - 3, 0.3, 2.2).strokePath();
    g.beginPath().arc(-6, 2, BALL_R, -0.9, 0.9).strokePath();
    g.beginPath().arc(6, -2, BALL_R, 2.3, 4.0).strokePath();
    g.lineStyle(2, 0xffffff, 0.35).beginPath().arc(0, 0, BALL_R - 1, 3.6, 5.0).strokePath();
    return g;
  }

  private drawScarf() {
    const g = this.scarf;
    g.clear();
    const w = this.paddleW;
    g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2, 5, w, 16, 8);
    g.fillStyle(0xe63946).fillRoundedRect(-w / 2, 0, w, 16, 8);
    g.fillStyle(0xffffff, 0.9);
    for (let x = -w / 2 + 12; x < w / 2 - 10; x += 28) g.fillRect(x, 1, 10, 14);
    g.fillStyle(0xffffff, 0.3).fillRoundedRect(-w / 2 + 6, 2, w - 12, 4, 2);
    g.setPosition(this.paddleX, PADDLE_TOP - 2);
  }

  private drawRoom() {
    const g = this.add.graphics().setDepth(-20);
    // wall
    g.fillStyle(0x6a3f4a).fillRect(BLEED.x, BLEED.y, BLEED.w, 760 - BLEED.y);
    g.fillStyle(0x5a3440);
    for (let x = 0; x < this.W; x += 54) g.fillRect(x, 0, 24, 760);
    g.fillStyle(0x3b2220).fillRect(BLEED.x, 740, BLEED.w, 24);
    // wooden floor
    g.fillStyle(0x8a5a35).fillRect(BLEED.x, 764, BLEED.w, this.H - 764 + 400);
    g.lineStyle(3, 0x6b4223);
    for (let y = 764; y < this.H; y += 52) g.lineBetween(0, y, this.W, y);
    for (let y = 764, r = 0; y < this.H; y += 52, r++) for (let x = (r % 2) * 70; x < this.W; x += 140) g.lineBetween(x, y, x, y + 52);
    // window with snowy night
    g.fillStyle(0x4a2c1d).fillRoundedRect(18, 136, 154, 214, 8);
    g.fillStyle(0x14213d).fillRect(28, 146, 134, 194);
    g.fillStyle(0x1f3560).fillRect(28, 146, 134, 70);
    g.fillStyle(0xfff3c4).fillCircle(130, 180, 14);
    g.fillStyle(0x14213d).fillCircle(136, 176, 12);
    g.fillStyle(0xe8f1ff).fillRect(28, 316, 134, 24);
    g.fillStyle(0xe8f1ff).fillEllipse(70, 316, 70, 22).fillEllipse(130, 318, 60, 18);
    g.fillStyle(0x4a2c1d).fillRect(92, 146, 6, 194).fillRect(28, 240, 134, 6);
    g.fillStyle(0xf6f0e6).fillRoundedRect(8, 346, 174, 12, 5);
    // snowflakes
    for (let i = 0; i < 14; i++) {
      const f = this.add.image(36 + (i % 7) * 20 + Phaser.Math.Between(0, 8), 150, 'dot').setScale(0.25).setAlpha(0.9).setDepth(-19);
      this.tweens.add({
        targets: f,
        y: 330,
        x: f.x + Phaser.Math.Between(-12, 12),
        duration: Phaser.Math.Between(2800, 5000),
        delay: Phaser.Math.Between(0, 3000),
        repeat: -1,
      });
    }
    // fireplace (right)
    g.fillStyle(0x7a4b3a).fillRect(398, 540, 142, 224);
    g.fillStyle(0x93604b).fillRect(386, 526, 154, 20);
    g.fillStyle(0x1a0f0c).fillRoundedRect(418, 604, 102, 160, { tl: 40, tr: 40, bl: 0, br: 0 });
    g.fillStyle(0xe85d04).fillTriangle(436, 764, 470, 650, 504, 764);
    g.fillStyle(0xffba08).fillTriangle(452, 764, 472, 690, 492, 764);
    const glow = this.add.circle(470, 700, 150, 0xff8c42, 0.16).setDepth(-18);
    this.tweens.add({ targets: glow, alpha: 0.28, scale: 1.08, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // stockings
    for (const [x, c] of [[430, 0xe63946], [470, 0x2a9d8f], [510, 0xffd166]] as const) {
      g.fillStyle(c).fillRoundedRect(x - 8, 532, 16, 30, 6);
      g.fillStyle(0xffffff).fillRect(x - 9, 528, 18, 8);
    }
    // sofa (left)
    g.fillStyle(0x3d5a80).fillRoundedRect(8, 640, 250, 120, 24);
    g.fillStyle(0x4a6a94).fillRoundedRect(0, 668, 46, 94, 18).fillRoundedRect(220, 668, 46, 94, 18);
    g.fillStyle(0x56789f).fillRoundedRect(44, 690, 176, 70, 14);
    g.fillStyle(0xe63946).fillRoundedRect(58, 664, 44, 44, 10);
    // garlands across top
    g.lineStyle(5, 0x2d6a4f);
    g.beginPath();
    g.moveTo(0, 96);
    for (let x = 0; x <= this.W; x += 10) g.lineTo(x, 100 + Math.abs(Math.sin((x / 135) * Math.PI)) * 28);
    g.strokePath();
    for (let i = 0; i < 14; i++) {
      const x = 20 + i * 38;
      const y = 100 + Math.abs(Math.sin((x / 135) * Math.PI)) * 28 + 6;
      const l = this.add.circle(x, y, 5, PALETTE[i % PALETTE.length]).setDepth(-19);
      this.tweens.add({ targets: l, alpha: 0.35, duration: 500 + (i % 4) * 150, yoyo: true, repeat: -1, delay: i * 80 });
    }
    this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x000000, 0.22).setDepth(-15);
  }

  // ---------- levels ----------

  private startLevel(level: number) {
    this.level = level;
    this.state = 'banner';
    this.elapsed = 0;
    this.trail.length = 0;
    this.trailG.clear();
    this.clearLevel();
    this.buildTree(level);
    this.refreshHud();
    this.placeBall();
    const msg = level === 1 ? 'Level 1: Der kleine Baum' : 'Level 2: Der große Baum!';
    const b = this.add.text(this.W / 2, 560, msg, outlined(44, COLORS.yellow, 0x7a1f2b)).setOrigin(0.5).setDepth(800).setScale(0);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: b,
      alpha: 0,
      y: 520,
      delay: 1600,
      duration: 400,
      onComplete: () => {
        b.destroy();
        this.state = 'ready';
        this.showTip();
      },
    });
  }

  private clearLevel() {
    for (const o of this.levelObjs) o.destroy();
    this.levelObjs = [];
    for (const b of this.bricks) b.img.destroy();
    this.bricks = [];
    this.treeG.clear();
  }

  private buildTree(level: number) {
    const rows = level === 1 ? 6 : 8;
    const px = level === 1 ? 62 : 50;
    const py = level === 1 ? 54 : 46;
    const topY = level === 1 ? 270 : 250;
    const cx = this.W / 2;
    const yApex = topY - 78;
    const yBase = topY + (rows - 1) * py + 36;
    const H = yBase - yApex;
    const baseHalf = ((rows - 1) * px) / 2 + 52;
    const g = this.treeG;
    g.fillStyle(0x5b3a1f).fillRect(cx - 18, yBase - 4, 36, 34);
    const greens = [0x1e6b3a, 0x25804a, 0x2e9a58];
    for (let i = 0; i < 3; i++) {
      const top = yApex + H * i * 0.22;
      const bot = yApex + H * (0.58 + 0.2 * i);
      const hw = (baseHalf * (bot - yApex)) / H;
      g.fillStyle(greens[i]).fillTriangle(cx, top, cx - hw, bot, cx + hw, bot);
    }
    // tree star (decorative until it becomes the last brick in level 2)
    const starY = topY - 50;
    const goldIdx = new Set<number>();
    const total = (rows * (rows + 1)) / 2;
    if (level === 2) while (goldIdx.size < 8) goldIdx.add(Phaser.Math.Between(2, total - 1));
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const n = r + 1;
      for (let i = 0; i < n; i++, idx++) {
        const x = cx + (i - (n - 1) / 2) * px;
        const y = topY + r * py;
        const gold = goldIdx.has(idx);
        const col = gold ? 0xffc83d : PALETTE[(idx * 3 + r) % PALETTE.length];
        const img = this.add.image(x, y - 400, 'bb_' + col.toString(16)).setDepth(2).setAlpha(0);
        this.tweens.add({ targets: img, y, alpha: 1, duration: 400, delay: r * 70 + i * 20, ease: 'Bounce.easeOut' });
        this.bricks.push({ img, x, y, hp: gold ? 2 : 1, star: false });
      }
    }
    const star = this.add.image(cx, starY, 'star').setTint(0xffd23f).setScale(2.1).setDepth(2);
    this.tweens.add({ targets: star, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (level === 2) {
      this.bricks.push({ img: star, x: cx, y: starY, hp: 1, star: true });
      this.starLocked = true;
    } else {
      this.levelObjs.push(star);
      this.starLocked = false;
    }
  }

  private refreshHud() {
    this.setStatus(`Level ${this.level}  ${'♥'.repeat(this.lives)}`);
  }

  private showTip() {
    this.tip?.destroy();
    this.tip = this.add
      .text(this.W / 2, 800, 'Tippen zum Starten – Dolores ziehen', outlined(26))
      .setOrigin(0.5)
      .setDepth(800);
    this.tweens.add({ targets: this.tip, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
  }

  // ---------- ball ----------

  private baseSpeed() {
    const b = this.easy ? 330 : 400;
    return b + (this.level - 1) * 30 + Math.min(this.easy ? 80 : 150, this.elapsed * 2.2);
  }

  private placeBall() {
    this.vx = this.vy = 0;
    this.bx = this.paddleX;
    this.by = PADDLE_TOP - BALL_R - 2;
    this.ball.setPosition(this.bx, this.by);
    this.trail.length = 0;
    this.trailG.clear();
  }

  private launch() {
    if (this.ended || this.state !== 'ready') return;
    this.state = 'play';
    this.tip?.destroy();
    this.tip = undefined;
    const a = Phaser.Math.DegToRad(Phaser.Math.Between(-25, 25));
    const s = this.baseSpeed();
    this.vx = Math.sin(a) * s;
    this.vy = -Math.cos(a) * s;
    sfx('whoosh');
  }

  /** Keep speed exact and prevent near-horizontal / near-vertical loops. */
  private normalizeVelocity() {
    const s = this.baseSpeed();
    let ang = Math.atan2(this.vy, this.vx);
    // angle from horizontal: keep |vy| >= 0.34 s and |vx| >= 0.12 s
    const minV = Math.asin(0.34);
    const minH = Math.asin(0.12);
    let sy = Math.sign(this.vy) || -1;
    let sx = Math.sign(this.vx) || (Math.random() < 0.5 ? -1 : 1);
    let a = Math.abs(Math.atan2(Math.abs(this.vy), Math.abs(this.vx))); // 0..PI/2 from horizontal
    a = Phaser.Math.Clamp(a, minV, Math.PI / 2 - minH);
    ang = a;
    this.vx = sx * Math.cos(ang) * s;
    this.vy = sy * Math.sin(ang) * s;
  }

  private loseBall() {
    sfx('bad');
    this.cameras.main.shake(180, 0.01);
    this.lives--;
    this.refreshHud();
    if (this.lives <= 0) {
      this.ball.setVisible(false);
      this.state = 'banner';
      this.loseGame('Das Wollknäuel ist weg!');
      return;
    }
    floatText(this, this.ball.x, PADDLE_TOP - 40, 'Wollknäuel weg!', COLORS.red, 34);
    this.state = 'ready';
    this.placeBall();
    this.showTip();
  }

  // ---------- update ----------

  update(_t: number, delta: number) {
    if (this.ended) return;
    const dt = Math.min(delta, 33) / 1000;

    if (this.cursors) {
      if (this.cursors.left.isDown) this.targetX -= 600 * dt;
      else if (this.cursors.right.isDown) this.targetX += 600 * dt;
    }
    const half = this.paddleW / 2;
    this.targetX = Phaser.Math.Clamp(this.targetX, WALL_L + half, WALL_R - half);
    const prev = this.paddleX;
    this.paddleX += (this.targetX - this.paddleX) * Math.min(1, dt * 22);
    this.pet.x = this.paddleX;
    this.pet.angle = Phaser.Math.Clamp((this.paddleX - prev) * 0.6, -8, 8);
    this.scarf.x = this.paddleX;

    if (this.state === 'ready' || (this.state === 'banner' && this.vy === 0)) {
      this.bx = this.paddleX;
      this.by = PADDLE_TOP - BALL_R - 2;
      this.ball.setPosition(this.bx, this.by);
      return;
    }
    if (this.state !== 'play') return;

    this.elapsed += dt;
    const speed = this.baseSpeed();
    const cur = Math.hypot(this.vx, this.vy) || 1;
    this.vx = (this.vx / cur) * speed;
    this.vy = (this.vy / cur) * speed;

    const steps = Math.max(1, Math.ceil((speed * dt) / 6));
    const sdt = dt / steps;
    for (let i = 0; i < steps && this.state === 'play'; i++) this.stepBall(sdt);
    if (this.state !== 'play') return;

    this.ball.setPosition(this.bx, this.by);
    this.ball.rotation += (this.vx / 60) * dt * 6;
    this.drawTrail();
  }

  private stepBall(dt: number) {
    this.bx += this.vx * dt;
    this.by += this.vy * dt;
    let bounced = false;

    if (this.bx < WALL_L + BALL_R) {
      this.bx = WALL_L + BALL_R;
      this.vx = Math.abs(this.vx);
      bounced = true;
    } else if (this.bx > WALL_R - BALL_R) {
      this.bx = WALL_R - BALL_R;
      this.vx = -Math.abs(this.vx);
      bounced = true;
    }
    if (this.by < WALL_T + BALL_R) {
      this.by = WALL_T + BALL_R;
      this.vy = Math.abs(this.vy);
      bounced = true;
    }

    // paddle (top line at PADDLE_TOP, only when falling)
    if (this.vy > 0 && this.by + BALL_R >= PADDLE_TOP && this.by + BALL_R <= PADDLE_TOP + 30) {
      const half = this.paddleW / 2 + BALL_R * 0.6;
      if (Math.abs(this.bx - this.paddleX) <= half) {
        const off = Phaser.Math.Clamp((this.bx - this.paddleX) / (this.paddleW / 2), -1, 1);
        const a = off * Phaser.Math.DegToRad(62);
        const s = this.baseSpeed();
        this.vx = Math.sin(a) * s;
        this.vy = -Math.cos(a) * s;
        this.by = PADDLE_TOP - BALL_R;
        sfx('hit');
        this.tweens.add({ targets: this.pet, scaleY: 0.9, scaleX: 1.06, duration: 70, yoyo: true });
        bounced = true;
      }
    }

    if (this.by > PADDLE_TOP + 90) {
      this.loseBall();
      return;
    }

    // bricks
    for (let i = 0; i < this.bricks.length; i++) {
      const b = this.bricks[i];
      const dx = this.bx - b.x;
      const dy = this.by - b.y;
      const ox = HALF + BALL_R - Math.abs(dx);
      const oy = HALF + BALL_R - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      // rounded corner check
      const qx = Math.max(Math.abs(dx) - HALF, 0);
      const qy = Math.max(Math.abs(dy) - HALF, 0);
      if (qx * qx + qy * qy > BALL_R * BALL_R) continue;
      if (ox < oy) {
        this.vx = Math.abs(this.vx) * (dx >= 0 ? 1 : -1);
        this.bx += dx >= 0 ? ox : -ox;
      } else {
        this.vy = Math.abs(this.vy) * (dy >= 0 ? 1 : -1);
        this.by += dy >= 0 ? oy : -oy;
      }
      bounced = true;
      this.hitBrick(b, i);
      break;
    }

    if (bounced && this.state === 'play') this.normalizeVelocity();
  }

  private hitBrick(b: Brick, index: number) {
    if (b.star && this.bricks.length > 1) {
      sfx('hit');
      this.tweens.add({ targets: b.img, scale: 2.5, duration: 80, yoyo: true });
      if (this.starLocked) {
        this.starLocked = false;
        floatText(this, b.x, b.y + 50, 'Erst die Kugeln!', COLORS.yellow, 26);
        this.time.delayedCall(1500, () => (this.starLocked = true));
      }
      return;
    }
    b.hp--;
    if (b.hp > 0) {
      sfx('hit');
      b.img.setTint(0xffe9a0);
      this.tweens.add({ targets: b.img, scale: 1.25, duration: 80, yoyo: true });
      return;
    }
    sfx('pop');
    this.bricks.splice(index, 1);
    this.popEffect(b);
    if (this.bricks.length === 1 && this.bricks[0].star) {
      floatText(this, this.W / 2, this.bricks[0].y + 60, 'Der Stern!', COLORS.yellow, 44);
      this.tweens.add({ targets: this.bricks[0].img, scale: 2.6, duration: 300, yoyo: true, repeat: 3 });
    }
    this.setStatus(`Level ${this.level}  ${'♥'.repeat(this.lives)}`);
    if (this.bricks.length === 0) this.levelDone(b);
  }

  private popEffect(b: Brick) {
    const colors = [0xffffff, 0xffd166, b.star ? 0xffd23f : 0xff8fa3];
    for (let i = 0; i < 6; i++) {
      const p = this.add.image(b.x, b.y, 'dot').setScale(0.4).setTint(colors[i % 3]).setDepth(7);
      const a = (i / 6) * Math.PI * 2;
      this.tweens.add({
        targets: p,
        x: b.x + Math.cos(a) * 36,
        y: b.y + Math.sin(a) * 36,
        alpha: 0,
        scale: 0.1,
        duration: 320,
        onComplete: () => p.destroy(),
      });
    }
    this.tweens.add({
      targets: b.img,
      y: b.y + 460,
      angle: Phaser.Math.Between(-200, 200),
      alpha: 0.2,
      duration: 650,
      ease: 'Quad.easeIn',
      onComplete: () => b.img.destroy(),
    });
  }

  private levelDone(last: Brick) {
    this.state = 'banner';
    this.ball.setVisible(true);
    this.trailG.clear();
    this.vx = this.vy = 0;
    if (this.level >= 2) {
      this.cameras.main.shake(300, 0.012);
      this.time.delayedCall(700, () => this.winGame('Christbaum abgeräumt!'));
      return;
    }
    sfx('good');
    floatText(this, last.x, last.y, 'Leiwand!', COLORS.yellow, 44);
    this.time.delayedCall(1200, () => {
      if (this.ended) return;
      this.treeG.clear();
      this.startLevel(2);
    });
  }

  private drawTrail() {
    this.trail.push({ x: this.bx, y: this.by });
    if (this.trail.length > 18) this.trail.shift();
    const g = this.trailG;
    g.clear();
    const t = this.trail;
    for (let i = 1; i < t.length; i++) {
      const k = i / t.length;
      g.lineStyle(1 + 2.5 * k, 0xe0414f, 0.15 + 0.6 * k);
      const wob = Math.sin(i * 0.9 + this.elapsed * 12) * 3 * (1 - k);
      g.lineBetween(t[i - 1].x + wob, t[i - 1].y, t[i].x + wob * 0.9, t[i].y);
    }
  }
}
