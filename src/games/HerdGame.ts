import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { CATS, petById } from '../config/pets';
import { headKey } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined } from '../core/ui';

// Station "Schlossinsel in der Au": snake game. The Aussie herds the cats into a conga line.

const COLS = 10;
const ROWS = 15;
const CELL = 48;
const OX = 30;
const OY = 170;
const TARGET = 8;

interface Dir {
  x: number;
  y: number;
}
interface Cell {
  x: number;
  y: number;
}

export class HerdGame extends BaseGame {
  private snake: Cell[] = [];
  private dir: Dir = { x: 1, y: 0 };
  private queue: Dir[] = [];
  private started = false;
  private acc = 0;
  private collected = 0;
  private order: string[] = [];
  private head!: Phaser.GameObjects.Image;
  private tail: Phaser.GameObjects.Image[] = [];
  private food?: Phaser.GameObjects.Image;
  private foodCell: Cell = { x: 0, y: 0 };
  private foodId = '';
  private hint?: Phaser.GameObjects.Text;
  private downX = 0;
  private downY = 0;
  private downValid = false;

  constructor() {
    super('G_Herd');
  }

  private cx(c: number) {
    return OX + c * CELL + CELL / 2;
  }
  private cy(r: number) {
    return OY + r * CELL + CELL / 2;
  }
  private get stepMs() {
    return this.easy
      ? Math.max(190, 340 - this.collected * 14)
      : Math.max(130, 260 - this.collected * 12);
  }

  create() {
    this.snake = [{ x: 3, y: 9 }];
    this.dir = { x: 1, y: 0 };
    this.queue = [];
    this.started = false;
    this.acc = 0;
    this.collected = 0;
    this.order = Phaser.Utils.Array.Shuffle(CATS.map((c) => c.id));
    this.tail = [];
    this.food = undefined;
    this.downValid = false;

    this.cameras.main.setBackgroundColor(0x2f6b3a);
    this.drawBackground();
    this.addHud(`0 / ${TARGET}`);

    this.head = this.add.image(this.cx(3), this.cy(9), headKey('aussie')).setDisplaySize(60, 60).setDepth(20);
    this.spawnFood();

    this.hint = this.add
      .text(this.W / 2, OY + ROWS * CELL + 70, 'Wische in eine Richtung,\num loszulaufen!', outlined(28, COLORS.white, 0x1b4d2b))
      .setOrigin(0.5)
      .setAlign('center')
      .setDepth(50);
    this.tweens.add({ targets: this.hint, alpha: 0.5, yoyo: true, repeat: -1, duration: 700 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.downX = p.worldX;
      this.downY = p.worldY;
      this.downValid = p.worldY > 80;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.downValid) return;
      this.downValid = false;
      const dx = p.worldX - this.downX;
      const dy = p.worldY - this.downY;
      if (Math.abs(dx) < 30 && Math.abs(dy) < 30) return;
      if (Math.abs(dx) > Math.abs(dy)) this.turn(dx > 0 ? 1 : -1, 0);
      else this.turn(0, dy > 0 ? 1 : -1);
    });
    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-LEFT', () => this.turn(-1, 0));
      kb.on('keydown-RIGHT', () => this.turn(1, 0));
      kb.on('keydown-UP', () => this.turn(0, -1));
      kb.on('keydown-DOWN', () => this.turn(0, 1));
    }
  }

  private drawBackground() {
    const g = this.add.graphics().setDepth(0);
    // forest floor with subtle checker
    g.fillStyle(0x3f8a49).fillRect(BLEED.x, 76, BLEED.w, this.H - 76 + 400);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        g.fillStyle((r + c) % 2 ? 0x4a9a54 : 0x428f4c).fillRect(OX + c * CELL, OY + r * CELL, CELL, CELL);
      }
    // top: tree line
    g.fillStyle(0x24562f).fillRect(BLEED.x, 76, BLEED.w, OY - 76 - 14);
    for (let x = 10; x < this.W + 40; x += 62) {
      const h = 40 + ((x * 7) % 30);
      g.fillStyle(0x6b4a2b).fillRect(x - 5, OY - 40, 10, 26);
      g.fillStyle(0x2e7a3d).fillCircle(x, OY - 60, h * 0.6);
      g.fillStyle(0x3b9549).fillCircle(x - 10, OY - 70, h * 0.35);
    }
    // bottom: Danube side arm
    const by = OY + ROWS * CELL + 14;
    g.fillStyle(0x24562f).fillRect(BLEED.x, by, BLEED.w, 40);
    g.fillStyle(0x4aa3c7).fillRect(BLEED.x, by + 40, BLEED.w, this.H - by - 40 + 400);
    g.fillStyle(0xffffff, 0.35);
    for (let x = 0; x < this.W; x += 70) {
      g.fillRect(x + ((x / 70) % 2) * 25, by + 70, 36, 4);
      g.fillRect(x + 20 + ((x / 70) % 2) * 15, by + 120, 30, 4);
    }
    // reeds
    g.lineStyle(3, 0x8a9b3a);
    for (let x = 6; x < this.W; x += 22) {
      const h = 28 + ((x * 13) % 22);
      g.lineBetween(x, by + 44, x + 4, by + 44 - h);
      g.fillStyle(0x6b4a2b).fillRect(x + 1, by + 44 - h - 6, 6, 14);
    }
    // side bushes
    for (let y = OY; y < OY + ROWS * CELL; y += 44) {
      g.fillStyle(0x2e7a3d).fillCircle(8, y + 20, 20).fillCircle(this.W - 8, y + 20, 20);
      g.fillStyle(0x3b9549).fillCircle(10, y + 14, 11).fillCircle(this.W - 10, y + 14, 11);
    }
    // wooden fence around the field
    const fx = OX - 4;
    const fy = OY - 4;
    const fw = COLS * CELL + 8;
    const fh = ROWS * CELL + 8;
    g.lineStyle(6, 0x9b6b3a).strokeRect(fx, fy, fw, fh);
    g.fillStyle(0x7a4f28);
    for (let x = fx; x <= fx + fw; x += CELL) g.fillRect(x - 4, fy - 6, 8, 12).fillRect(x - 4, fy + fh - 6, 8, 12);
    for (let y = fy; y <= fy + fh; y += CELL) g.fillRect(fx - 6, y - 4, 12, 8).fillRect(fx + fw - 6, y - 4, 12, 8);
  }

  private turn(x: number, y: number) {
    if (this.ended) return;
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if (last.x === x && last.y === y) return;
    if (last.x === -x && last.y === -y) return; // no 180° reversals
    if (this.queue.length >= 2) return;
    this.queue.push({ x, y });
    if (!this.started) {
      this.started = true;
      this.hint?.destroy();
      this.hint = undefined;
      sfx('whoosh');
    }
  }

  private spawnFood() {
    const used = new Set(this.snake.map((c) => c.x + ',' + c.y));
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!used.has(x + ',' + y)) free.push({ x, y });
    this.foodCell = Phaser.Utils.Array.GetRandom(free);
    this.foodId = this.order[this.collected];
    this.food?.destroy();
    const img = this.add.image(this.cx(this.foodCell.x), this.cy(this.foodCell.y), headKey(this.foodId)).setDepth(10);
    img.setDisplaySize(56, 56);
    const s = img.scaleX;
    img.setScale(0);
    this.tweens.add({ targets: img, scale: s, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, angle: { from: -8, to: 8 }, yoyo: true, repeat: -1, duration: 400, delay: 300 });
    this.food = img;
  }

  update(_t: number, delta: number) {
    if (this.ended || !this.started) return;
    this.acc += delta;
    const ms = this.stepMs;
    if (this.acc < ms) return;
    this.acc -= ms;
    this.step(ms);
  }

  private step(ms: number) {
    if (this.queue.length) this.dir = this.queue.shift()!;
    const h = this.snake[0];
    const nx = h.x + this.dir.x;
    const ny = h.y + this.dir.y;
    const eat = nx === this.foodCell.x && ny === this.foodCell.y;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return this.crash(nx, ny);
    const body = eat ? this.snake : this.snake.slice(0, -1);
    if (body.some((c) => c.x === nx && c.y === ny)) return this.crash(nx, ny);

    this.snake.unshift({ x: nx, y: ny });
    if (!eat) this.snake.pop();
    const dur = Math.min(ms * 0.9, 220);
    this.tweens.add({ targets: this.head, x: this.cx(nx), y: this.cy(ny), duration: dur });
    if (this.dir.x !== 0) this.head.setFlipX(this.dir.x < 0);
    for (let i = 0; i < this.tail.length; i++) {
      const c = this.snake[i + 1];
      this.tweens.add({ targets: this.tail[i], x: this.cx(c.x), y: this.cy(c.y), duration: dur });
    }
    if (eat) this.collect();
  }

  private collect() {
    const id = this.foodId;
    const pet = petById(id);
    const last = this.snake[this.snake.length - 1];
    this.food?.destroy();
    this.food = undefined;
    const img = this.add.image(this.cx(last.x), this.cy(last.y), headKey(id)).setDepth(15 - this.tail.length * 0.01);
    img.setDisplaySize(48, 48);
    const s = img.scaleX;
    img.setScale(0);
    this.tweens.add({ targets: img, scale: s, duration: 250, ease: 'Back.easeOut' });
    this.tail.push(img);
    this.collected++;
    sfx('meow');
    floatText(this, this.head.x, this.head.y - 30, pet.name, COLORS.yellow, 32);
    this.setStatus(`${this.collected} / ${TARGET}`);
    if (this.collected >= TARGET) {
      this.winGame('Die ganze Mischpoche ist zusammengetrieben!');
      return;
    }
    this.spawnFood();
  }

  private crash(nx: number, ny: number) {
    sfx('hit');
    this.cameras.main.shake(180, 0.012);
    floatText(this, Phaser.Math.Clamp(this.cx(nx), 60, this.W - 60), Phaser.Math.Clamp(this.cy(ny), 140, this.H - 60), 'Miau!', COLORS.red, 40);
    this.loseGame('Katzenstau!');
  }
}
