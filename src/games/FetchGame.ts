import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined, txt } from '../core/ui';

// Station "Donaustrand beim Uferhaus" – Abby faengt Baelle und Wuerstchen, weicht Eimer und Staubsauger aus.

type Kind = 'ball' | 'sausage' | 'gold' | 'bucket' | 'vacuum';

interface Item {
  img: Phaser.GameObjects.Image;
  kind: Kind;
  vy: number;
  spin: number;
}

const POINTS: Record<string, number> = { ball: 1, sausage: 1, gold: 3 };

export class FetchGame extends BaseGame {
  private items: Item[] = [];
  private dog!: Phaser.GameObjects.Container;
  private dogHead!: Phaser.GameObjects.Image;
  private targetX = 270;
  private score = 0;
  private target = 40;
  private lives = 3;
  private maxLives = 3;
  private started = false;
  private elapsed = 0;
  private spawnT = 0;
  private hearts: Phaser.GameObjects.Text[] = [];
  private dogY = 0;
  private hurting = false;

  constructor() {
    super('G_Fetch');
  }

  create() {
    this.items = [];
    this.hurting = false;
    this.score = 0;
    this.started = false;
    this.elapsed = 0;
    this.spawnT = 0.8;
    this.hearts = [];
    this.target = this.easy ? 25 : 40;
    this.maxLives = this.easy ? 5 : 3;
    this.lives = this.maxLives;
    this.targetX = this.W / 2;
    this.dogY = this.H - 270;

    this.makeTextures();
    this.cameras.main.setBackgroundColor(0x8fd3f4);
    this.drawBackground();

    this.dog = createPet(this, 'abby', this.W / 2, this.dogY, { size: 130, body: true }).setDepth(20);
    this.dogHead = this.dog.getData('head') as Phaser.GameObjects.Image;

    this.addHud(`0 / ${this.target}`);
    this.drawHearts();

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.targetX = p.worldX;
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.targetX = p.worldX;
    });

    const prompt = this.add
      .text(this.W / 2, 520, 'Tippe zum Starten\n\nZiehe Abby hin und her.\nBälle & Würstchen: ja!\nEimer & Staubsauger: nein!', outlined(30, COLORS.white, COLORS.navy))
      .setOrigin(0.5)
      .setAlign('center')
      .setDepth(600);
    this.tweens.add({ targets: prompt, scale: 1.05, duration: 600, yoyo: true, repeat: -1 });
    this.input.once('pointerup', () => {
      prompt.destroy();
      this.countdown();
    });
  }

  private countdown() {
    let n = 3;
    const t = this.add.text(this.W / 2, 500, '3', outlined(120, COLORS.yellow)).setOrigin(0.5).setDepth(600);
    this.time.addEvent({
      delay: 600,
      repeat: 2,
      callback: () => {
        n--;
        sfx('pop');
        if (n > 0) t.setText(String(n));
        else {
          t.setText('Los!');
          this.started = true;
          this.tweens.add({ targets: t, alpha: 0, duration: 500, onComplete: () => t.destroy() });
        }
      },
    });
  }

  private drawHearts() {
    for (const h of this.hearts) h.destroy();
    this.hearts = [];
    for (let i = 0; i < this.maxLives; i++) {
      const alive = i < this.lives;
      const h = this.add
        .text(24 + i * 44, 130, '♥', outlined(44, alive ? COLORS.red : 0x777777))
        .setOrigin(0, 0.5)
        .setDepth(501)
        .setAlpha(alive ? 1 : 0.5);
      this.hearts.push(h);
    }
  }

  // ---------- textures ----------
  private makeTextures() {
    const mk = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({}, false);
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    mk('f-ball', 48, 48, (g) => {
      g.fillStyle(0xc9e03a).fillCircle(24, 24, 22);
      g.lineStyle(3, 0xffffff).beginPath().arc(2, 24, 22, -0.9, 0.9).strokePath();
      g.beginPath().arc(46, 24, 22, Math.PI - 0.9, Math.PI + 0.9).strokePath();
      g.lineStyle(2, 0x7c8f1a).strokeCircle(24, 24, 22);
    });
    mk('f-sausage', 72, 36, (g) => {
      g.fillStyle(0xb5503a).fillRoundedRect(3, 5, 66, 26, 13);
      g.fillStyle(0xd9735a).fillRoundedRect(10, 9, 50, 7, 3);
      g.lineStyle(2, 0x7d2f20).strokeRoundedRect(3, 5, 66, 26, 13);
    });
    mk('f-gold', 60, 60, (g) => {
      g.fillStyle(0xffe066, 0.35).fillCircle(30, 30, 29);
      g.fillStyle(0xffc300).fillCircle(30, 30, 22);
      g.fillStyle(0xfff3a6).fillCircle(23, 22, 7);
      g.lineStyle(3, 0xc98a00).strokeCircle(30, 30, 22);
    });
    mk('f-bucket', 64, 70, (g) => {
      g.lineStyle(4, 0x555555).beginPath().arc(32, 14, 18, Math.PI, 0).strokePath();
      g.fillStyle(0x4aa3df).fillTriangle(6, 18, 58, 18, 50, 66);
      g.fillTriangle(6, 18, 14, 66, 50, 66);
      g.fillStyle(0x9be4ff).fillEllipse(32, 18, 52, 12);
      g.fillStyle(0xffffff, 0.35).fillRect(14, 28, 6, 28);
    });
    mk('f-vacuum', 84, 66, (g) => {
      g.lineStyle(7, 0x333333).beginPath().moveTo(60, 20).lineTo(76, 6).strokePath();
      g.fillStyle(0xd62839).fillRoundedRect(4, 18, 66, 34, 14);
      g.fillStyle(0xff6b78).fillRoundedRect(12, 22, 36, 8, 4);
      g.fillStyle(0x222222).fillCircle(20, 56, 9).fillCircle(54, 56, 9);
      g.fillStyle(0xbbbbbb).fillCircle(20, 56, 4).fillCircle(54, 56, 4);
      g.fillStyle(0x333333).fillRect(66, 28, 14, 10);
    });
  }

  // ---------- background ----------
  private drawBackground() {
    const W = this.W;
    const H = this.H;
    const g = this.add.graphics().setDepth(0);
    const bands = 10;
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(
        new Phaser.Display.Color(110, 190, 240),
        new Phaser.Display.Color(200, 235, 252),
        bands,
        i,
      );
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(BLEED.x, i === 0 ? BLEED.y : i * 40, BLEED.w, 41 + (i === 0 ? -BLEED.y : 0));
    }
    g.fillStyle(0xffe27a, 0.35).fillCircle(90, 190, 62);
    g.fillStyle(0xffd23f).fillCircle(90, 190, 40);
    // river
    g.fillStyle(0x3b8fc4).fillRect(BLEED.x, 400, BLEED.w, 250);
    g.fillStyle(0x56a8d8).fillRect(BLEED.x, 400, BLEED.w, 60);
    g.fillStyle(0x2f7fb3).fillRect(BLEED.x, 560, BLEED.w, 90);
    // far bank
    g.fillStyle(0x6fae5a).fillRect(BLEED.x, 372, BLEED.w, 30);
    g.fillStyle(0x4f8f45);
    for (let x = 10; x < W; x += 54) g.fillCircle(x, 378, 22);
    // beach
    g.fillStyle(0xe9d8a6).fillRect(BLEED.x, 640, BLEED.w, H - 640 + 400);
    g.fillStyle(0xd9c58a).fillEllipse(W / 2, 645, W + 80, 30);
    const pebbles = [0xbdb29a, 0xa89f8b, 0xd6cdb8, 0x9c917c];
    for (let i = 0; i < 90; i++) {
      g.fillStyle(pebbles[i % 4]).fillEllipse(
        Phaser.Math.Between(0, W),
        Phaser.Math.Between(660, H),
        Phaser.Math.Between(8, 20),
        Phaser.Math.Between(5, 11),
      );
    }

    // clouds
    for (let i = 0; i < 3; i++) {
      const cg = this.add.graphics().setDepth(1);
      cg.fillStyle(0xffffff, 0.9).fillEllipse(0, 0, 120, 40).fillEllipse(-30, -14, 60, 40).fillEllipse(28, -10, 70, 44);
      cg.setPosition(80 + i * 200, 170 + i * 55);
      this.tweens.add({ targets: cg, x: cg.x + 90, duration: 14000 + i * 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // animated waves
    for (let r = 0; r < 4; r++) {
      const wg = this.add.graphics().setDepth(2);
      wg.lineStyle(4, 0xffffff, 0.55);
      for (let x = -60; x < W + 120; x += 90) {
        wg.beginPath().arc(x, 0, 18, Math.PI * 1.1, Math.PI * 1.9).strokePath();
      }
      wg.setPosition(0, 440 + r * 52);
      this.tweens.add({ targets: wg, x: r % 2 ? 40 : -40, duration: 2200 + r * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // boat
    const boat = this.add.container(-120, 500).setDepth(3);
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff).fillRoundedRect(-50, -14, 100, 26, 8);
    bg.fillStyle(0xe63946).fillRect(-50, 4, 100, 8);
    bg.fillStyle(0xdfeaf2).fillRect(-26, -34, 52, 22);
    bg.fillStyle(0x4aa3df).fillRect(-20, -29, 12, 10).fillRect(-3, -29, 12, 10).fillRect(14, -29, 8, 10);
    bg.fillStyle(0x1d3557).fillRect(-4, -48, 10, 14);
    boat.add(bg);
    this.tweens.add({ targets: boat, x: W + 140, duration: 26000, repeat: -1, repeatDelay: 3000 });
    this.tweens.add({ targets: boat, y: 504, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // restaurant hut
    const hx = 410;
    const hy = 700;
    const hut = this.add.graphics().setDepth(4);
    hut.fillStyle(0x000000, 0.15).fillEllipse(hx, hy + 78, 230, 22);
    hut.fillStyle(0xb8793f).fillRect(hx - 90, hy - 40, 180, 116);
    hut.lineStyle(2, 0x8a5629);
    for (let x = hx - 90; x <= hx + 90; x += 20) hut.lineBetween(x, hy - 40, x, hy + 76);
    hut.fillStyle(0xc0392b).fillTriangle(hx - 112, hy - 38, hx + 112, hy - 38, hx, hy - 110);
    hut.fillStyle(0x8f2a1f).fillRect(hx - 112, hy - 42, 224, 8);
    hut.fillStyle(0x7ac7ea).fillRect(hx - 70, hy - 4, 52, 40);
    hut.lineStyle(4, 0x6b4423).strokeRect(hx - 70, hy - 4, 52, 40);
    hut.fillStyle(0x6b4423).fillRoundedRect(hx + 14, hy + 8, 44, 68, 6);
    for (let i = 0; i < 6; i++) hut.fillStyle(i % 2 ? 0xffffff : 0xe63946).fillRect(hx - 76 + i * 10, hy - 14, 10, 12);
    const sign = this.add.container(hx, hy - 62).setDepth(5);
    const sg = this.add.graphics();
    sg.fillStyle(0xf6e3b4).fillRoundedRect(-62, -16, 124, 32, 8).lineStyle(3, 0x6b4423).strokeRoundedRect(-62, -16, 124, 32, 8);
    sign.add(sg);
    sign.add(this.add.text(0, 0, 'Uferhaus', txt(22, 0x6b4423)).setOrigin(0.5));
    // parasol
    const pg = this.add.graphics().setDepth(4);
    pg.lineStyle(5, 0x8a8a8a).lineBetween(70, 860, 70, 960);
    pg.fillStyle(0xffd166).fillTriangle(10, 860, 130, 860, 70, 810);
    pg.fillStyle(0xe63946).fillTriangle(10, 860, 40, 860, 70, 810);
    pg.fillStyle(0xe63946).fillTriangle(100, 860, 130, 860, 70, 810);
  }

  // ---------- gameplay ----------
  private spawn() {
    const t = this.elapsed;
    const hazardChance = this.easy ? 0.12 + Math.min(0.06, t * 0.0008) : 0.22 + Math.min(0.1, t * 0.0012);
    let kind: Kind;
    if (Math.random() < hazardChance) kind = Math.random() < 0.5 ? 'bucket' : 'vacuum';
    else if (Math.random() < 0.1) kind = 'gold';
    else kind = Math.random() < 0.55 ? 'ball' : 'sausage';
    const speedMul = this.easy ? 0.78 : 1;
    const base = (270 + Math.min(220, t * 3.2)) * speedMul;
    const vy = base * Phaser.Math.FloatBetween(0.9, 1.15) * (kind === 'gold' ? 1.1 : 1);
    const x = Phaser.Math.Between(50, this.W - 50);
    const img = this.add.image(x, 70, 'f-' + kind).setDepth(10);
    this.items.push({ img, kind, vy, spin: kind === 'bucket' || kind === 'vacuum' ? 0 : Phaser.Math.FloatBetween(-4, 4) });
  }

  update(_t: number, delta: number) {
    if (this.ended) return;
    const dt = delta / 1000;
    const tx = Phaser.Math.Clamp(this.targetX, 60, this.W - 60);
    const prev = this.dog.x;
    this.dog.x += (tx - this.dog.x) * (1 - Math.exp(-delta / 55));
    if (!this.hurting) this.dog.rotation = Phaser.Math.Clamp((this.dog.x - prev) * 0.02, -0.18, 0.18);

    if (!this.started) return;
    this.elapsed += dt;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawn();
      const iv = Math.max(0.42, 1.05 - this.elapsed * 0.009) * (this.easy ? 1.35 : 1);
      this.spawnT = iv * Phaser.Math.FloatBetween(0.8, 1.2);
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.img.y += it.vy * dt;
      it.img.rotation += it.spin * dt;
      const dx = Math.abs(it.img.x - this.dog.x);
      const dy = it.img.y - (this.dogY - 10);
      if (dx < 70 && dy > -55 && dy < 55) {
        this.items.splice(i, 1);
        this.catchItem(it);
        if (this.ended) return;
      } else if (it.img.y > this.H + 60) {
        it.img.destroy();
        this.items.splice(i, 1);
      }
    }
  }

  private catchItem(it: Item) {
    const x = it.img.x;
    const y = it.img.y;
    it.img.destroy();
    if (it.kind === 'bucket' || it.kind === 'vacuum') {
      this.hurt(it.kind, x);
      return;
    }
    const pts = POINTS[it.kind];
    this.score += pts;
    this.setStatus(`${Math.min(this.score, this.target)} / ${this.target}`);
    sfx(it.kind === 'gold' ? 'good' : 'coin');
    this.tweens.killTweensOf(this.dogHead);
    this.dogHead.y = 0;
    this.tweens.add({ targets: this.dogHead, y: 14, duration: 90, yoyo: true });
    floatText(this, this.dog.x, y - 40, `+${pts}`, it.kind === 'gold' ? COLORS.yellow : COLORS.white, it.kind === 'gold' ? 52 : 38);
    if (this.score >= this.target) {
      this.started = false;
      this.winGame('Gut gefangen!');
    }
  }

  private hurt(kind: Kind, x: number) {
    this.lives--;
    sfx('bad');
    this.cameras.main.shake(180, 0.012);
    this.drawHearts();
    const msg = kind === 'bucket' ? 'Platsch! Eiskalt!' : 'Hilfe, der Sauger!';
    floatText(this, Phaser.Math.Clamp(x, 130, this.W - 130), this.dogY - 90, msg, COLORS.red, 30);
    this.hurting = true;
    this.dogHead.setTint(kind === 'bucket' ? 0x8fc8ff : 0xffb0b0);
    this.tweens.add({
      targets: this.dog,
      angle: { from: -14, to: 14 },
      duration: 70,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.dog.angle = 0;
        this.hurting = false;
        this.dogHead.clearTint();
      },
    });
    if (kind === 'bucket') {
      for (let i = 0; i < 8; i++) {
        const d = this.add.image(this.dog.x, this.dogY - 20, 'dot').setTint(0x7ac7ea).setScale(0.6).setDepth(25);
        this.tweens.add({
          targets: d,
          x: d.x + Phaser.Math.Between(-90, 90),
          y: d.y + Phaser.Math.Between(-80, 30),
          alpha: 0,
          duration: 500,
          onComplete: () => d.destroy(),
        });
      }
    }
    if (this.lives <= 0) {
      this.started = false;
      this.loseGame('Abby ist nass und müde!');
    }
  }
}
