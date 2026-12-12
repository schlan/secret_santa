import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined } from '../core/ui';

// Station 5 – Hochwasserschutzdamm: the Aussie runs along the dam crest (endless runner).
// Manual physics; distance in metres is the score.

const GROUND_Y = 800;
const PX_PER_M = 80;
const PX = 150; // player x
const STAND_Y = GROUND_Y - 82; // container y when standing (head centre)

type Kind = 'log' | 'bike' | 'ducks' | 'branch' | 'goose';

interface Obstacle {
  kind: Kind;
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  l: number;
  r: number;
  t: number; // relative to GROUND_Y (negative = up)
  b: number;
  hit: boolean;
}

interface Pickup {
  c: Phaser.GameObjects.Container;
  x: number;
  y: number;
}

const HOLE_LINES = [
  'Aus die Maus! Timmy braucht eine Pause.',
  'Alle Pfoten verbraucht, mate!',
  'Dingo-Pech! Der Damm war zu gefährlich.',
];

export class RunGame extends BaseGame {
  private target = 1000;
  private maxLives = 3;
  private lives = 3;
  private started = false;
  private distPx = 0;
  private speed = 330;
  private vy = 0;
  private py = STAND_Y;
  private onGround = true;
  private jumps = 0;
  private flip = { a: 0 };
  private invuln = 0;
  private phase = 0;
  private dustT = 0;
  private spawnDist = 0;
  private nextGap = 400;
  private lastKind: Kind | '' = '';
  private obstacles: Obstacle[] = [];
  private pickups: Pickup[] = [];
  private paws: Phaser.GameObjects.Image[] = [];
  private dog!: Phaser.GameObjects.Container;
  private trees1!: Phaser.GameObjects.TileSprite;
  private trees2!: Phaser.GameObjects.TileSprite;
  private river!: Phaser.GameObjects.TileSprite;
  private groundTs!: Phaser.GameObjects.TileSprite;
  private clouds: Phaser.GameObjects.Graphics[] = [];
  private startText?: Phaser.GameObjects.Text;

  constructor() {
    super('G_Run');
  }

  create() {
    this.target = this.easy ? 600 : 1000;
    this.maxLives = this.easy ? 5 : 3;
    this.lives = this.maxLives;
    this.started = false;
    this.distPx = 0;
    this.speed = this.v0();
    this.vy = 0;
    this.py = STAND_Y;
    this.onGround = true;
    this.jumps = 0;
    this.flip = { a: 0 };
    this.invuln = 0;
    this.phase = 0;
    this.dustT = 0;
    this.spawnDist = 0;
    this.nextGap = 0;
    this.lastKind = '';
    this.obstacles = [];
    this.pickups = [];
    this.paws = [];
    this.clouds = [];

    this.cameras.main.setBackgroundColor(0x7ec8ee);
    this.makeTextures();
    this.drawBackground();
    this.addHud(`0 / ${this.target} m`);
    this.makePaws();

    this.dog = createPet(this, 'aussie', PX, this.py, { size: 100 }).setDepth(30);
    this.startText = this.add
      .text(this.W / 2, 420, 'Tippe zum Starten', outlined(40, COLORS.yellow))
      .setOrigin(0.5)
      .setDepth(300);
    this.tweens.add({ targets: this.startText, scale: 1.08, duration: 500, yoyo: true, repeat: -1 });

    this.input.on('pointerdown', () => this.tap());
    this.input.keyboard?.on('keydown-SPACE', () => this.tap());
    this.input.keyboard?.on('keydown-UP', () => this.tap());
  }

  private v0() {
    return this.easy ? 270 : 330;
  }
  private vMax() {
    return this.easy ? 400 : 540;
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
    const blobs = (g: Phaser.GameObjects.Graphics, color: number, trunk: number, h: number, n: number, rmin: number, rmax: number, seed: number) => {
      let s = seed;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n; i++) {
        const x = rnd() * this.W;
        const r = rmin + rnd() * (rmax - rmin);
        const y = h - r - rnd() * 14;
        for (const dx of [-this.W, 0, this.W]) {
          g.fillStyle(trunk).fillRect(x + dx - 4, y, 8, h - y);
          g.fillStyle(color).fillCircle(x + dx, y, r).fillCircle(x + dx - r * 0.6, y + r * 0.35, r * 0.7).fillCircle(x + dx + r * 0.6, y + r * 0.35, r * 0.7);
        }
      }
    };
    mk('run_trees1', this.W, 170, (g) => blobs(g, 0x4b8f5f, 0x5b4636, 170, 22, 26, 44, 7));
    mk('run_trees2', this.W, 80, (g) => blobs(g, 0x2f6e43, 0x4a3828, 80, 18, 22, 36, 11));
    mk('run_ground', 80, 100, (g) => {
      g.fillStyle(0x3f8a3c).fillRect(0, 0, 80, 100);
      g.fillStyle(0x4e9a45).fillRect(0, 24, 80, 40);
      g.fillStyle(0x3d7d3a).fillRect(0, 64, 80, 36);
      g.fillStyle(0x7ccf5a).fillRect(0, 0, 80, 18);
      g.fillStyle(0x8fe06a);
      for (let x = 4; x < 80; x += 20) g.fillTriangle(x, 18, x + 5, 4, x + 10, 18);
      g.fillStyle(0xffffff, 0.2).fillRect(0, 18, 80, 4);
    });
    mk('run_river', 120, 110, (g) => {
      g.fillStyle(0x3f8fc4).fillRect(0, 0, 120, 110);
      g.fillStyle(0x6fb4dd, 0.8);
      for (const [x, y] of [[10, 20], [64, 46], [30, 78], [88, 94], [96, 14]]) g.fillRoundedRect(x, y, 28, 5, 2);
    });
  }

  private drawBackground() {
    const sky = this.add.graphics().setDepth(0);
    const c1 = Phaser.Display.Color.ValueToColor(0x6fc0ec);
    const c2 = Phaser.Display.Color.ValueToColor(0xe4f5f8);
    const bands = 20;
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(c1, c2, bands - 1, i);
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(BLEED.x, i === 0 ? BLEED.y : (i * 700) / bands, BLEED.w, 700 / bands + 2 + (i === 0 ? -BLEED.y : 0));
    }
    sky.fillStyle(0xfff2b0, 0.5).fillCircle(420, 220, 64);
    sky.fillStyle(0xfff7cc).fillCircle(420, 220, 44);

    for (let i = 0; i < 5; i++) {
      const g = this.add.graphics().setDepth(1);
      g.fillStyle(0xffffff, 0.92);
      g.fillCircle(0, 0, 28).fillCircle(32, -10, 34).fillCircle(66, 0, 26).fillRect(0, 0, 66, 26);
      g.setPosition(i * 120 + Phaser.Math.Between(0, 60), Phaser.Math.Between(140, 480));
      g.setScale(Phaser.Math.FloatBetween(0.7, 1.3));
      this.clouds.push(g);
    }

    this.trees1 = this.add.tileSprite(BLEED.x, 640, BLEED.w, 170, 'run_trees1').setOrigin(0, 0).setDepth(2);
    this.groundTs = this.add.tileSprite(BLEED.x, GROUND_Y, BLEED.w, 320, 'run_ground').setOrigin(0, 0).setDepth(5);
    this.river = this.add.tileSprite(BLEED.x, 900, BLEED.w, 110, 'run_river').setOrigin(0, 0).setDepth(3);
    this.add.rectangle(this.W / 2, 900, this.W, 6, 0xffffff, 0.35).setOrigin(0.5, 0).setDepth(4);
    this.trees2 = this.add.tileSprite(BLEED.x, 1000, BLEED.w, 80, 'run_trees2').setOrigin(0, 0).setDepth(6);
    this.add.text(14, 1030, 'Donau & Au', outlined(18)).setDepth(7).setAlpha(0.8);
  }

  private makePaws() {
    for (let i = 0; i < this.maxLives; i++) {
      const p = this.add
        .image(34 + i * 46, 132, 'paw')
        .setScale(0.85)
        .setTint(0xffd166)
        .setDepth(502)
        .setScrollFactor(0);
      this.paws.push(p);
    }
  }

  // ---------- input ----------

  private tap() {
    if (this.ended) return;
    if (!this.started) {
      this.started = true;
      this.startText?.destroy();
      this.startText = undefined;
      return;
    }
    if (this.onGround) {
      this.vy = -980;
      this.onGround = false;
      this.jumps = 1;
      sfx('jump');
      this.dog.setScale(0.85, 1.2);
      this.tweens.add({ targets: this.dog, scaleX: 1, scaleY: 1, duration: 250, ease: 'Back.easeOut' });
    } else if (this.jumps < 2) {
      this.jumps = 2;
      this.vy = -900;
      sfx('jump');
      this.flip.a = 0;
      this.tweens.add({ targets: this.flip, a: -360, duration: 420, ease: 'Sine.easeOut' });
      floatText(this, PX, this.py - 70, 'Hopp!', COLORS.white, 28);
    }
  }

  // ---------- spawning ----------

  private spawnObstacle() {
    const goosesOk = this.distPx / PX_PER_M > (this.easy ? 100 : 150);
    const table: [Kind, number][] = [
      ['log', 3],
      ['branch', 2],
      ['bike', 2],
      ['ducks', 2],
    ];
    if (goosesOk && this.lastKind !== 'goose') table.push(['goose', 1.6]);
    const total = table.reduce((a, [, w]) => a + w, 0);
    let roll = Math.random() * total;
    let kind: Kind = 'log';
    for (const [k, w] of table) {
      roll -= w;
      if (roll <= 0) {
        kind = k;
        break;
      }
    }
    this.lastKind = kind;
    const g = this.add.graphics().setDepth(10);
    const x = this.W + 90;
    let l = -40, r = 40, t = -44, b = 0;
    switch (kind) {
      case 'log':
        this.drawLog(g);
        break;
      case 'bike':
        this.drawBike(g);
        l = -42; r = 42; t = -62;
        break;
      case 'ducks':
        this.drawDucks(g);
        l = -54; r = 54; t = -40;
        break;
      case 'branch':
        this.drawBranch(g);
        l = -58; r = 58; t = -26;
        break;
      case 'goose':
        this.drawGoose(g);
        l = -32; r = 32; t = -184; b = -134;
        g.y = GROUND_Y - 160;
        break;
    }
    if (kind !== 'goose') g.y = GROUND_Y;
    g.x = x;
    this.obstacles.push({ kind, gfx: g, x, l, r, t, b, hit: false });

    // next gap in px, based on speed so it stays jumpable
    this.nextGap = this.speed * Phaser.Math.FloatBetween(1.0, 1.75) + 60;
    this.spawnDist = 0;

    // pickups in the middle of the coming gap
    if (Math.random() < 0.55) {
      const high = Math.random() < 0.4;
      const cx = x + this.nextGap / 2;
      const bone = Math.random() < 0.5;
      for (let i = -1; i <= 1; i++) {
        const y = high ? GROUND_Y - 240 + (i === 0 ? -14 : 0) : GROUND_Y - 62;
        const c = this.makePickup(bone);
        c.setPosition(cx + i * 54, y);
        this.pickups.push({ c, x: cx + i * 54, y });
      }
    }
  }

  private makePickup(bone: boolean) {
    const g = this.add.graphics();
    if (bone) {
      g.fillStyle(0xfff3dc).fillRoundedRect(-16, -5, 32, 10, 4);
      g.fillCircle(-17, -6, 6).fillCircle(-17, 6, 6).fillCircle(17, -6, 6).fillCircle(17, 6, 6);
      g.lineStyle(2, 0xc9b68d).strokeRoundedRect(-16, -5, 32, 10, 4);
    } else {
      g.fillStyle(0xc4583a).fillRoundedRect(-18, -8, 36, 16, 8);
      g.fillStyle(0xe27a56).fillRoundedRect(-14, -6, 20, 5, 3);
      g.fillStyle(0xf4d35e).fillRect(-5, -14, 4, 6).fillRect(6, -14, 4, 6);
    }
    return this.add.container(0, 0, [g]).setDepth(11).setAngle(bone ? -20 : 15);
  }

  private drawLog(g: Phaser.GameObjects.Graphics) {
    g.fillStyle(0x7a4e2b).fillRoundedRect(-44, -46, 88, 46, 14);
    g.fillStyle(0x93653a).fillRoundedRect(-44, -46, 88, 14, 10);
    g.lineStyle(2, 0x5a3a20, 0.8);
    g.lineBetween(-24, -30, 10, -30).lineBetween(-10, -16, 30, -16).lineBetween(-30, -6, -6, -6);
    g.fillStyle(0xd7b07a).fillEllipse(44, -23, 18, 46);
    g.lineStyle(2, 0x9a7240).strokeEllipse(44, -23, 10, 30).strokeEllipse(44, -23, 4, 14);
  }

  private drawBike(g: Phaser.GameObjects.Graphics) {
    g.lineStyle(6, 0x222a36);
    g.strokeCircle(-30, -26, 24).strokeCircle(32, -26, 24);
    g.lineStyle(5, COLORS.red);
    g.lineBetween(-30, -26, -6, -50).lineBetween(-6, -50, 24, -50).lineBetween(24, -50, 32, -26).lineBetween(-6, -50, 8, -26).lineBetween(8, -26, -30, -26);
    g.lineStyle(5, 0x222a36).lineBetween(24, -50, 20, -64).lineBetween(14, -64, 28, -64);
    g.fillStyle(0x222a36).fillRoundedRect(-18, -60, 22, 8, 4);
    g.fillStyle(0xffd166).fillCircle(32, -26, 4).fillCircle(-30, -26, 4);
  }

  private drawDucks(g: Phaser.GameObjects.Graphics) {
    const duck = (x: number, s: number, white: boolean) => {
      g.fillStyle(white ? 0xffffff : 0xffe066).fillEllipse(x, -18 * s, 40 * s, 28 * s);
      g.fillCircle(x + 14 * s, -34 * s, 11 * s);
      g.fillStyle(0xf28c28).fillTriangle(x + 22 * s, -35 * s, x + 32 * s, -31 * s, x + 22 * s, -29 * s);
      g.fillStyle(0x222222).fillCircle(x + 17 * s, -37 * s, 2 * s);
      if (white) g.fillStyle(0x3b8f4a).fillRect(x + 4, -43, 12, 4);
    };
    duck(-26, 1.25, true);
    duck(18, 0.7, false);
    duck(40, 0.6, false);
    duck(-4, 0.62, false);
  }

  private drawBranch(g: Phaser.GameObjects.Graphics) {
    g.lineStyle(10, 0x6b4a2b);
    g.lineBetween(-60, -8, 58, -14);
    g.lineStyle(6, 0x6b4a2b);
    g.lineBetween(-22, -10, -34, -28).lineBetween(14, -12, 22, -30).lineBetween(40, -13, 52, -24);
    g.fillStyle(0x5aa447);
    g.fillEllipse(-34, -30, 14, 8).fillEllipse(23, -32, 14, 8).fillEllipse(53, -26, 12, 7);
  }

  private drawGoose(g: Phaser.GameObjects.Graphics) {
    // faces left, origin = body centre
    g.fillStyle(0xe9e4da).fillEllipse(0, 6, 64, 32);
    g.fillTriangle(24, 6, 44, 0, 28, 16);
    g.fillStyle(0xd3ccbd).fillEllipse(-4, 8, 40, 16);
    g.lineStyle(9, 0xe9e4da).lineBetween(-22, 0, -30, -22);
    g.fillStyle(0xe9e4da).fillCircle(-32, -26, 10);
    g.fillStyle(0xf28c28).fillTriangle(-40, -28, -54, -24, -40, -22);
    g.fillStyle(0x222222).fillCircle(-34, -28, 2.5);
    g.fillStyle(0xffffff).fillEllipse(2, -10, 44, 12);
  }

  // ---------- update ----------

  update(time: number, delta: number) {
    if (this.ended) return;
    const dt = Math.min(delta, 33) / 1000;

    // clouds drift always
    for (const c of this.clouds) {
      c.x -= (12 + c.scale * 6) * dt;
      if (c.x < -140) c.x = this.W + 80;
    }

    if (!this.started) {
      this.dog.y = STAND_Y + Math.sin(time / 300) * 3;
      return;
    }

    // speed ramp with distance
    const prog = Math.min(1, this.distPx / (this.target * PX_PER_M));
    this.speed = this.v0() + (this.vMax() - this.v0()) * prog;
    this.distPx += this.speed * dt;
    const metres = Math.min(this.target, Math.floor(this.distPx / PX_PER_M));
    this.setStatus(`${metres} / ${this.target} m`);
    if (this.distPx >= this.target * PX_PER_M) {
      this.winGame('Geschafft! Der Damm gehört dir.');
      return;
    }

    this.trees1.tilePositionX += this.speed * 0.12 * dt;
    this.groundTs.tilePositionX += this.speed * dt;
    this.river.tilePositionX += this.speed * 0.3 * dt;
    this.trees2.tilePositionX += this.speed * 0.5 * dt;

    // player physics
    if (!this.onGround) {
      this.vy += 2600 * dt;
      this.py += this.vy * dt;
      if (this.py >= STAND_Y) {
        this.py = STAND_Y;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 0;
        this.flip.a = 0;
        this.dog.setScale(1.15, 0.85);
        this.tweens.add({ targets: this.dog, scaleX: 1, scaleY: 1, duration: 160, ease: 'Back.easeOut' });
      }
    }
    // running animation: bob + rock
    this.phase += dt * (10 + this.speed * 0.012);
    if (this.onGround) {
      this.dog.y = this.py - Math.abs(Math.sin(this.phase)) * 8;
      this.dog.angle = Math.sin(this.phase) * 3.5;
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = 0.14;
        this.puff();
      }
    } else {
      this.dog.y = this.py;
      this.dog.angle = Phaser.Math.Clamp(this.vy * 0.015, -12, 14) + this.flip.a;
    }

    // invulnerability blink
    if (this.invuln > 0) {
      this.invuln -= dt;
      this.dog.setAlpha(Math.floor(time / 90) % 2 ? 0.35 : 1);
      if (this.invuln <= 0) this.dog.setAlpha(1);
    }

    // spawn
    this.spawnDist += this.speed * dt;
    if (this.obstacles.length === 0 && this.spawnDist > 500 && this.nextGap === 0) this.nextGap = 1;
    if (this.nextGap === 0) this.nextGap = 520;
    if (this.spawnDist >= this.nextGap) this.spawnObstacle();

    // player box
    const pl = PX - 32;
    const pr = PX + 32;
    const pt = this.py - 40;
    const pb = this.py + 80;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.x -= (o.kind === 'goose' ? this.speed + 130 : this.speed) * dt;
      o.gfx.x = o.x;
      if (o.kind === 'goose') o.gfx.scaleY = 1 + Math.sin(time * 0.02) * 0.08;
      if (o.x < -120) {
        o.gfx.destroy();
        this.obstacles.splice(i, 1);
        continue;
      }
      if (o.hit || this.invuln > 0) continue;
      const ol = o.x + o.l;
      const or = o.x + o.r;
      if (pr > ol && pl < or && pb > GROUND_Y + o.t && pt < GROUND_Y + o.b) {
        o.hit = true;
        this.hurt();
        if (this.ended) return;
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.x -= this.speed * dt;
      p.c.x = p.x;
      if (p.x < -60) {
        p.c.destroy();
        this.pickups.splice(i, 1);
        continue;
      }
      if (Math.abs(p.x - PX) < 48 && Math.abs(p.y - (this.py + 20)) < 70) {
        sfx('coin');
        floatText(this, PX + 30, this.py - 50, Math.random() < 0.5 ? 'Mjam!' : 'Lecker!', COLORS.yellow, 34);
        p.c.destroy();
        this.pickups.splice(i, 1);
      }
    }
  }

  private puff() {
    const d = this.add.image(PX - 30, GROUND_Y - 4, 'dot').setTint(0xe8dcc0).setAlpha(0.7).setScale(0.5).setDepth(9);
    this.tweens.add({
      targets: d,
      x: d.x - 40,
      y: d.y - 14,
      scale: 1.1,
      alpha: 0,
      duration: 380,
      onComplete: () => d.destroy(),
    });
  }

  private hurt() {
    this.lives--;
    sfx('hit');
    this.cameras.main.shake(180, 0.012);
    const p = this.paws[this.lives];
    if (p) {
      p.setTint(0x555555).setAlpha(0.45);
      this.tweens.add({ targets: p, scale: 1.3, duration: 120, yoyo: true });
    }
    floatText(this, PX + 20, this.py - 60, 'Autsch!', COLORS.red, 40);
    if (this.lives <= 0) {
      this.tweens.add({ targets: this.dog, angle: 90, duration: 300 });
      this.loseGame(Phaser.Utils.Array.GetRandom(HOLE_LINES));
      return;
    }
    this.invuln = 1.6;
    this.vy = Math.min(this.vy, -420);
    this.onGround = false;
    this.jumps = Math.max(this.jumps, 1);
  }
}
