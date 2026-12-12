import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { CATS, DOGS } from '../config/pets';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined, txt } from '../core/ui';

// Station "Am Markt" – Katzen antippen, Hunde in Ruhe lassen, Dolores = Bonus.

type PetKind = 'cat' | 'dog' | 'dolores';
const enum Phase {
  Idle,
  Rise,
  Hold,
  Fall,
  Hit,
}

const HEAD = 110;
const ROUND_TIME = 60;
const DOG_LINES = ['Der will nur kuscheln!', 'Nicht stören, der schläft!', 'Brav! Aber falsch!', 'Wuff! Das war ein Freund!'];

interface Cell {
  x: number;
  rimY: number;
  phase: Phase;
  t: number;
  riseD: number;
  holdD: number;
  fallD: number;
  kind: PetKind;
  pet?: Phaser.GameObjects.Container;
}

export class WhackGame extends BaseGame {
  private cells: Cell[] = [];
  private score = 0;
  private target = 30;
  private timeLeft = ROUND_TIME;
  private started = false;
  private spawnT = 0;
  private doloresT = 0;
  private bar!: Phaser.GameObjects.Graphics;

  constructor() {
    super('G_Whack');
  }

  create() {
    this.cells = [];
    this.score = 0;
    this.target = this.easy ? 20 : 30;
    this.timeLeft = ROUND_TIME;
    this.started = false;
    this.spawnT = 1;
    this.doloresT = 10;

    this.cameras.main.setBackgroundColor(0xcfc6b4);
    this.drawBackground();
    this.addHud(`Punkte 0 / ${this.target}`);
    this.bar = this.add.graphics().setDepth(502);
    this.drawBar();

    const cols = [90, 270, 450];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) this.makeCell(cols[c], 440 + r * 215);
    }

    const prompt = this.add
      .text(this.W / 2, 330, 'Tippe zum Starten\nKatzen: antippen!\nHunde: in Ruhe lassen!', outlined(30))
      .setOrigin(0.5)
      .setAlign('center')
      .setDepth(600);
    this.tweens.add({ targets: prompt, scale: 1.05, duration: 600, yoyo: true, repeat: -1 });
    this.input.once('pointerup', () => {
      prompt.destroy();
      this.started = true;
    });
  }

  private drawBar() {
    const w = 460;
    const f = Phaser.Math.Clamp(this.timeLeft / ROUND_TIME, 0, 1);
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.35).fillRoundedRect(40, 106, w, 22, 11);
    const col = f > 0.5 ? COLORS.green : f > 0.2 ? COLORS.yellow : COLORS.red;
    if (f > 0) this.bar.fillStyle(col).fillRoundedRect(42, 108, Math.max(18, (w - 4) * f), 18, 9);
  }

  private drawBackground() {
    const W = this.W;
    const H = this.H;
    const g = this.add.graphics().setDepth(0);
    // sky
    g.fillStyle(0xbfe3f5).fillRect(BLEED.x, BLEED.y, BLEED.w, 330 - BLEED.y);
    // church tower (center-left, behind houses)
    const tx = 150;
    g.fillStyle(0xf3ead2).fillRect(tx - 36, 120, 72, 220);
    g.fillStyle(0xd9cfb4).fillRect(tx + 18, 120, 18, 220);
    g.fillStyle(0x3f8f7a).fillTriangle(tx - 44, 124, tx + 44, 124, tx, 14);
    g.fillStyle(0xffd23f).fillCircle(tx, 60, 13).lineStyle(2, 0x8a6d00).strokeCircle(tx, 60, 13);
    g.fillStyle(0x6b4423).fillRoundedRect(tx - 14, 150, 28, 44, 14);
    g.lineStyle(3, 0x1d3557, 0.9).lineBetween(tx, 60, tx, 60);
    // nave
    g.fillStyle(0xf3ead2).fillRect(tx + 36, 220, 140, 120);
    g.fillStyle(0x6b4423).fillRoundedRect(tx + 80, 270, 26, 40, 13);
    // house facades
    const facades: [number, number, number, number][] = [
      [0, 210, 110, 0xf7c6c6],
      [300, 190, 130, 0xfff1b0],
      [420, 220, 120, 0xb9e3d0],
      [185, 245, 90, 0xcfd8f5],
    ];
    for (const [x, y, w, c] of facades) {
      g.fillStyle(c).fillRect(x, y, w, 340 - y);
      g.fillStyle(0xb5533c).fillTriangle(x - 6, y, x + w + 6, y, x + w / 2, y - 44);
      g.fillStyle(0x7ac7ea).lineStyle(3, 0xffffff);
      for (let wx = x + 14; wx < x + w - 26; wx += 38) {
        g.fillRect(wx, y + 22, 24, 30).strokeRect(wx, y + 22, 24, 30);
        g.fillStyle(0xe63946).fillRect(wx - 2, y + 54, 28, 6).fillStyle(0x7ac7ea);
      }
    }
    // cobblestones
    g.fillStyle(0xc9c1b3).fillRect(BLEED.x, 330, BLEED.w, H - 330 + 400);
    const cs = [0xb9b09f, 0xd5cdbf, 0xaaa291, 0xc2baa8];
    for (let y = 336, row = 0; y < H; y += 26, row++) {
      for (let x = row % 2 ? -20 : 0; x < W; x += 40) {
        g.fillStyle(cs[(x / 40 + row * 3 + 8) % 4 | 0]).fillRoundedRect(x + 2, y, 36, 22, 8);
      }
    }
    g.fillStyle(0x000000, 0.12).fillRect(BLEED.x, 328, BLEED.w, 8);
    // bunting
    const bc = [0xe63946, 0xffd166, 0xffffff, 0x2a9d8f];
    g.lineStyle(3, 0x333333).beginPath().moveTo(0, 140).lineTo(W, 150).strokePath();
    for (let x = 20, i = 0; x < W; x += 42, i++) {
      const y = 140 + (x / W) * 10 + Math.sin(x / 40) * 4;
      g.fillStyle(bc[i % 4]).fillTriangle(x - 14, y, x + 14, y, x, y + 28);
    }
  }

  private makeCell(x: number, rimY: number) {
    // trough back (soil/inside) – depth 0.5
    const back = this.add.graphics().setDepth(0.5);
    back.fillStyle(0x000000, 0.18).fillEllipse(x, rimY + 126, 170, 26);
    back.fillStyle(0x3b2a1c).fillEllipse(x, rimY + 2, 146, 28);
    // front – depth 2
    const f = this.add.graphics().setDepth(2);
    f.fillStyle(0xb5703a).fillRoundedRect(x - 77, rimY, 154, 120, { tl: 4, tr: 4, bl: 22, br: 22 });
    f.fillStyle(0xcf8a50).fillRect(x - 77, rimY, 154, 14);
    f.lineStyle(2, 0x7a4a24, 0.8);
    for (let i = 1; i < 4; i++) f.lineBetween(x - 77, rimY + 14 + i * 26, x + 77, rimY + 14 + i * 26);
    f.lineStyle(3, 0x7a4a24).strokeRoundedRect(x - 77, rimY, 154, 120, { tl: 4, tr: 4, bl: 22, br: 22 });
    // flowers sitting on the rim ends (depth 3)
    const fl = this.add.graphics().setDepth(3);
    const fc = [0xe63946, 0xffd166, 0xff8fab, 0xffffff];
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const fx = x + side * (52 + i * 11);
        const fy = rimY - 4 - (i % 2) * 8;
        fl.fillStyle(0x2a9d8f).fillCircle(fx - 6, fy + 4, 6);
        fl.fillStyle(fc[(i + k * 2) % 4]).fillCircle(fx, fy - 4, 8);
        fl.fillStyle(0xffd23f).fillCircle(fx, fy - 4, 3);
      }
    }

    const cell: Cell = { x, rimY, phase: Phase.Idle, t: 0, riseD: 0, holdD: 0, fallD: 0, kind: 'cat' };
    this.cells.push(cell);
    const zone = this.add.zone(x, rimY + 20, 160, 190).setDepth(10).setInteractive();
    zone.on('pointerdown', () => this.tapCell(cell));
  }

  private freePet(cell: Cell) {
    cell.pet?.destroy();
    cell.pet = undefined;
    cell.phase = Phase.Idle;
  }

  private popUp() {
    const free = this.cells.filter((c) => c.phase === Phase.Idle);
    if (!free.length) return;
    const cell = Phaser.Utils.Array.GetRandom(free);
    const prog = 1 - this.timeLeft / ROUND_TIME;
    let kind: PetKind;
    let id: string;
    if (this.doloresT <= 0) {
      kind = 'dolores';
      id = 'dolores';
      this.doloresT = Phaser.Math.FloatBetween(11, 16);
    } else if (Math.random() < (this.easy ? 0.16 : 0.28)) {
      kind = 'dog';
      id = Phaser.Utils.Array.GetRandom(DOGS).id;
    } else {
      kind = 'cat';
      id = Phaser.Utils.Array.GetRandom(CATS.filter((c) => c.id !== 'dolores')).id;
    }
    const hold = (this.easy ? 1.9 - prog * 0.7 : 1.4 - prog * 0.6) * 1000;
    cell.kind = kind;
    cell.t = 0;
    cell.phase = Phase.Rise;
    cell.riseD = kind === 'dolores' ? 520 : 170;
    cell.holdD = kind === 'dolores' ? hold * 1.1 : hold;
    cell.fallD = kind === 'dolores' ? 450 : 170;
    cell.pet = createPet(this, id, cell.x, cell.rimY + 60, { size: HEAD, body: false }).setDepth(1);
    this.placePet(cell, 0);
  }

  private placePet(cell: Cell, h: number) {
    if (cell.pet) cell.pet.y = cell.rimY + 62 - h * 100;
  }

  private tapCell(cell: Cell) {
    if (this.ended || !this.started) return;
    if (cell.phase !== Phase.Rise && cell.phase !== Phase.Hold) return;
    const x = cell.x;
    const y = cell.rimY - 70;
    if (cell.kind === 'dog') {
      this.addScore(-2);
      sfx('woof');
      this.cameras.main.shake(120, 0.006);
      floatText(this, x, y, '-2', COLORS.red, 44);
      floatText(this, Phaser.Math.Clamp(x, 150, this.W - 150), y - 44, Phaser.Utils.Array.GetRandom(DOG_LINES), COLORS.yellow, 24);
    } else {
      const pts = cell.kind === 'dolores' ? 3 : 1;
      this.addScore(pts);
      sfx(cell.kind === 'dolores' ? 'good' : 'meow');
      floatText(this, x, y, `+${pts}`, cell.kind === 'dolores' ? COLORS.yellow : COLORS.white, cell.kind === 'dolores' ? 56 : 42);
      if (cell.kind === 'dolores') floatText(this, Phaser.Math.Clamp(x, 150, this.W - 150), y - 46, 'Dolores-Bonus!', COLORS.yellow, 26);
    }
    cell.phase = Phase.Hit;
    cell.t = 0;
    if (this.score >= this.target && !this.ended) {
      this.started = false;
      this.time.delayedCall(250, () => this.winGame('Alle Katzen erwischt!'));
    }
  }

  private addScore(d: number) {
    this.score = Math.max(0, this.score + d);
    this.setStatus(`Punkte ${this.score} / ${this.target}`);
  }

  update(_t: number, delta: number) {
    if (this.ended) return;
    if (this.started) {
      this.timeLeft -= delta / 1000;
      this.drawBar();
      this.doloresT -= delta / 1000;
      this.spawnT -= delta / 1000;
      if (this.spawnT <= 0) {
        this.popUp();
        const prog = 1 - this.timeLeft / ROUND_TIME;
        this.spawnT = (this.easy ? 1.0 - prog * 0.3 : 0.85 - prog * 0.35) * Phaser.Math.FloatBetween(0.8, 1.2);
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.drawBar();
        this.started = false;
        if (this.score >= this.target) this.winGame('Alle Katzen erwischt!');
        else this.loseGame('Die Zeit ist um!');
        return;
      }
    }
    for (const c of this.cells) {
      if (c.phase === Phase.Idle || !c.pet) continue;
      c.t += delta;
      switch (c.phase) {
        case Phase.Rise: {
          const k = Math.min(1, c.t / c.riseD);
          this.placePet(c, Phaser.Math.Easing.Back.Out(k));
          if (k >= 1) {
            c.phase = Phase.Hold;
            c.t = 0;
          }
          break;
        }
        case Phase.Hold:
          this.placePet(c, 1 + Math.sin(c.t / 120) * 0.02);
          if (c.t >= c.holdD) {
            c.phase = Phase.Fall;
            c.t = 0;
          }
          break;
        case Phase.Fall: {
          const k = Math.min(1, c.t / c.fallD);
          this.placePet(c, 1 - k);
          if (k >= 1) this.freePet(c);
          break;
        }
        case Phase.Hit: {
          const k = Math.min(1, c.t / 260);
          this.placePet(c, Math.max(0, 1.15 - k * 1.15));
          c.pet.setScale(1 + Math.sin(k * Math.PI) * 0.25, 1 - Math.sin(k * Math.PI) * 0.15);
          if (k >= 1) this.freePet(c);
          break;
        }
      }
    }
  }
}
