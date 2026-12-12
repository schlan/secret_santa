import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { PETS } from '../config/pets';
import { headKey } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, button, outlined, txt } from '../core/ui';

// Station "Pfarrkirche" – 3x3 sliding puzzle with the family picture.
// Uses texture 'family' if Boot loaded it, otherwise draws a placeholder with all pets on a sofa.
// No losing. Shuffled by random legal moves from the solved state, so always solvable.

const N = 3;
const T = 150; // tile size on screen
const BOARD = N * T;
const BX = (540 - BOARD) / 2; // board left
const BY = 250; // board top
const PIC = 480; // source picture size
const PIC_KEY = 'slide_pic';

interface Tile {
  id: number; // solved cell index
  c: Phaser.GameObjects.Container;
}

export class SlideGame extends BaseGame {
  private cells: number[] = []; // cell -> tile id, -1 = gap
  private tiles: Tile[] = [];
  private gapTile?: Phaser.GameObjects.Image;
  private moves = 0;
  private busy = false;
  private preview?: Phaser.GameObjects.Container;

  constructor() {
    super('G_Slide');
  }

  create() {
    this.cells = [];
    this.tiles = [];
    this.gapTile = undefined;
    this.moves = 0;
    this.busy = false;
    this.preview = undefined;

    this.cameras.main.setBackgroundColor(0x6d6a72);
    this.makePicture();
    this.drawBackground();
    this.addHud('Züge: 0');
    this.drawFrame();
    this.buildTiles();
    this.shuffle(this.easy ? 25 : 60);
    this.layoutTiles();
    this.buildPreviewUi();

    this.add.text(this.W / 2, 190, 'Setz das Familienfoto zusammen!', outlined(26, COLORS.yellow)).setOrigin(0.5);
  }

  // ---------- picture ----------

  private makePicture() {
    if (this.textures.exists(PIC_KEY)) this.textures.remove(PIC_KEY);
    const dt = this.textures.addDynamicTexture(PIC_KEY, PIC, PIC)!;
    if (this.textures.exists('family')) {
      const img = this.make.image({ key: 'family', x: PIC / 2, y: PIC / 2 }, false);
      img.setScale(Math.max(PIC / img.width, PIC / img.height));
      dt.draw(img);
      img.destroy();
    } else {
      this.drawPlaceholder(dt);
    }
    for (let i = 0; i < N * N; i++) {
      dt.add('t' + i, 0, (i % N) * (PIC / N), Math.floor(i / N) * (PIC / N), PIC / N, PIC / N);
    }
  }

  private drawPlaceholder(dt: Phaser.Textures.DynamicTexture) {
    const g = this.make.graphics({}, false);
    // wall + floor
    g.fillStyle(0xf4d9a8).fillRect(0, 0, PIC, PIC);
    g.fillStyle(0xe9c88e).fillRect(0, 0, PIC, 14);
    g.fillStyle(0xb9854f).fillRect(0, 380, PIC, 100);
    g.fillStyle(0xa3723f);
    for (let x = 0; x < PIC; x += 60) g.fillRect(x, 380, 3, 100);
    // window
    g.fillStyle(0x9ad1f0).fillRoundedRect(30, 80, 100, 120, 10);
    g.lineStyle(6, 0xffffff).strokeRoundedRect(30, 80, 100, 120, 10);
    g.lineStyle(4, 0xffffff).lineBetween(80, 80, 80, 200).lineBetween(30, 140, 130, 140);
    // wall frames
    g.fillStyle(0xd9a441).fillRect(360, 80, 80, 64);
    g.fillStyle(0xfff3d6).fillRect(366, 86, 68, 52);
    g.fillStyle(0xe5707e).fillCircle(400, 112, 14);
    g.fillStyle(0xd9a441).fillRect(215, 120, 50, 50);
    g.fillStyle(0xcfe8cf).fillRect(220, 125, 40, 40);
    // garland with lights
    g.lineStyle(4, 0x2f7d4a);
    g.beginPath();
    g.moveTo(0, 20);
    for (let x = 0; x <= PIC; x += 20) g.lineTo(x, 22 + Math.sin((x / 80) * Math.PI) * 14);
    g.strokePath();
    const lc = [0xe63946, 0xffd166, 0x4cc9f0, 0x80ed99];
    for (let i = 0; i < 12; i++) {
      const x = 20 + i * 40;
      g.fillStyle(lc[i % 4]).fillCircle(x, 26 + Math.sin((x / 80) * Math.PI) * 14, 6);
    }
    // rug
    g.fillStyle(0xc0392b).fillEllipse(240, 440, 400, 70);
    g.fillStyle(0xe8b04a).fillEllipse(240, 440, 340, 48);
    // sofa
    g.fillStyle(0x7b3f3f).fillRoundedRect(36, 190, 408, 230, 36);
    g.fillStyle(0x944d4d).fillRoundedRect(20, 250, 70, 170, 28).fillRoundedRect(390, 250, 70, 170, 28);
    g.fillStyle(0xa85a5a).fillRoundedRect(80, 340, 160, 80, 20).fillRoundedRect(240, 340, 160, 80, 20);
    g.fillStyle(0x5e2f2f).fillRect(60, 420, 14, 20).fillRect(406, 420, 14, 20);
    dt.draw(g);
    g.destroy();

    // heads: back row 6, front row 5
    const place = (id: string, x: number, y: number, size: number) => {
      const im = this.make.image({ key: headKey(id), x, y }, false);
      im.setDisplaySize(size, size);
      dt.draw(im);
      im.destroy();
    };
    PETS.slice(0, 6).forEach((p, i) => place(p.id, 62 + i * 71, 235, 92));
    PETS.slice(6).forEach((p, i) => place(p.id, 80 + i * 80, 330, 104));

    // banner
    const bg = this.make.graphics({}, false);
    bg.fillStyle(0x000000, 0.2).fillRoundedRect(110, 54, 260, 56, 18);
    bg.fillStyle(0xe63946).fillRoundedRect(110, 48, 260, 56, 18);
    bg.lineStyle(4, 0xffd166).strokeRoundedRect(110, 48, 260, 56, 18);
    dt.draw(bg);
    bg.destroy();
    const t = this.make.text({ x: 240, y: 76, text: 'Familie', style: txt(40, 0xffffff) }, false);
    t.setOrigin(0.5);
    dt.draw(t);
    t.destroy();
  }

  // ---------- scenery ----------

  private drawBackground() {
    const g = this.add.graphics();
    // stone wall
    g.fillStyle(0x7d7a84).fillRect(BLEED.x, BLEED.y, BLEED.w, this.H - BLEED.y + 400);
    const bh = 54;
    for (let r = 0; r * bh < this.H; r++) {
      const off = r % 2 ? 0 : 45;
      for (let x = -90 + off; x < this.W; x += 90) {
        const k = (r * 7 + Math.floor((x + 90) / 90) * 13) % 5;
        g.fillStyle(0x6f6c78 + k * 0x040404).fillRoundedRect(x + 2, r * bh + 2, 86, bh - 4, 6);
      }
    }
    g.fillStyle(0x000000, 0.18).fillRect(BLEED.x, BLEED.y, BLEED.w, this.H - BLEED.y + 400);
    // stained glass windows
    const win = (cx: number, top: number, w: number, h: number) => {
      const cols = [0xe63946, 0x4895ef, 0xffd166, 0x2a9d8f, 0x9b5de5, 0xf4a261];
      const l = cx - w / 2;
      g.fillStyle(0x3b3946).fillRoundedRect(l - 8, top - 8, w + 16, h + 8, { tl: w / 2 + 8, tr: w / 2 + 8, bl: 6, br: 6 });
      const arch = h - w / 2;
      for (let i = 0; i < 6; i++) {
        const cw = w / 2;
        g.fillStyle(cols[(i * 5) % cols.length], 0.9).fillRect(
          l + (i % 2) * cw + 2,
          top + w / 2 + Math.floor(i / 2) * (arch / 3) + 2,
          cw - 4,
          arch / 3 - 4,
        );
      }
      g.fillStyle(cols[2], 0.9).fillCircle(cx, top + w / 2, w / 2 - 3);
      g.fillStyle(cols[0], 0.95).fillCircle(cx, top + w / 2, w / 4);
      g.lineStyle(4, 0x2b2933);
      g.lineBetween(cx, top, cx, top + h).lineBetween(l, top + w / 2, l + w, top + w / 2);
      g.strokeCircle(cx, top + w / 2, w / 2 - 3);
    };
    win(80, 100, 90, 120);
    win(this.W - 80, 100, 90, 120);
    win(this.W / 2, 108, 70, 90);
    // floor stones below board
    g.fillStyle(0x4b4854).fillRect(BLEED.x, 800, BLEED.w, 680);
    g.lineStyle(3, 0x3a3844);
    for (let x = 0; x < this.W; x += 90) g.lineBetween(x, 800, x - 20, this.H);
    g.lineBetween(0, 800, this.W, 800);
    // candles
    for (const x of [28, this.W - 28]) {
      g.fillStyle(0xfff3d6).fillRoundedRect(x - 8, 700, 16, 70, 4);
      g.fillStyle(0xffd166).fillEllipse(x, 690, 12, 22);
    }
  }

  private drawFrame() {
    const g = this.add.graphics();
    const pad = 22;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(BX - pad + 6, BY - pad + 10, BOARD + pad * 2, BOARD + pad * 2, 18);
    g.fillStyle(0x8a5a12).fillRoundedRect(BX - pad, BY - pad, BOARD + pad * 2, BOARD + pad * 2, 18);
    g.fillStyle(0xe3b23c).fillRoundedRect(BX - pad + 4, BY - pad + 4, BOARD + pad * 2 - 8, BOARD + pad * 2 - 8, 15);
    g.fillStyle(0xf8dc7a).fillRoundedRect(BX - pad + 8, BY - pad + 8, BOARD + pad * 2 - 16, 8, 4);
    g.fillStyle(0xb98a22).fillRoundedRect(BX - 8, BY - 8, BOARD + 16, BOARD + 16, 8);
    g.fillStyle(0x2a2630).fillRect(BX, BY, BOARD, BOARD);
    for (const [cx, cy] of [
      [BX - pad + 10, BY - pad + 10],
      [BX + BOARD + pad - 10, BY - pad + 10],
      [BX - pad + 10, BY + BOARD + pad - 10],
      [BX + BOARD + pad - 10, BY + BOARD + pad - 10],
    ]) {
      g.fillStyle(0x8a5a12).fillCircle(cx, cy, 11);
      g.fillStyle(0xffe08a).fillCircle(cx, cy, 7);
    }
  }

  // ---------- puzzle ----------

  private cellPos(cell: number) {
    return { x: BX + (cell % N) * T + T / 2, y: BY + Math.floor(cell / N) * T + T / 2 };
  }

  private buildTiles() {
    this.cells = Array.from({ length: N * N }, (_, i) => (i === N * N - 1 ? -1 : i));
    const s = T - 4;
    for (let id = 0; id < N * N - 1; id++) {
      const im = this.add.image(0, 0, PIC_KEY, 't' + id).setDisplaySize(s, s);
      const edge = this.add.graphics();
      edge.lineStyle(3, 0xffffff, 0.55).strokeRect(-s / 2, -s / 2, s, s);
      edge.lineStyle(2, 0x000000, 0.35).strokeRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4);
      const c = this.add.container(0, 0, [im, edge]);
      c.setSize(T, T).setInteractive({ useHandCursor: true });
      const tile: Tile = { id, c };
      c.on('pointerup', () => this.tapTile(tile));
      this.tiles.push(tile);
    }
    this.gapTile = this.add.image(0, 0, PIC_KEY, 't' + (N * N - 1)).setDisplaySize(T, T).setAlpha(0).setVisible(false);
  }

  private shuffle(count: number) {
    let gap = this.cells.indexOf(-1);
    let prev = -1;
    for (let i = 0; i < count || this.isSolved(); i++) {
      const n = Phaser.Utils.Array.GetRandom(this.neighbours(gap).filter((c) => c !== prev));
      this.cells[gap] = this.cells[n];
      this.cells[n] = -1;
      prev = gap;
      gap = n;
    }
  }

  private neighbours(cell: number): number[] {
    const x = cell % N;
    const y = Math.floor(cell / N);
    const r: number[] = [];
    if (x > 0) r.push(cell - 1);
    if (x < N - 1) r.push(cell + 1);
    if (y > 0) r.push(cell - N);
    if (y < N - 1) r.push(cell + N);
    return r;
  }

  private isSolved() {
    return this.cells.every((v, i) => v === (i === N * N - 1 ? -1 : i));
  }

  private layoutTiles() {
    this.cells.forEach((id, cell) => {
      if (id < 0) return;
      const p = this.cellPos(cell);
      const c = this.tiles[id].c;
      c.setPosition(this.W / 2, BY + BOARD / 2).setScale(0.2).setAlpha(0);
      this.tweens.add({ targets: c, x: p.x, y: p.y, scale: 1, alpha: 1, duration: 450, delay: cell * 40, ease: 'Back.easeOut' });
    });
  }

  private tapTile(tile: Tile) {
    if (this.ended || this.busy || this.preview?.visible) return;
    const cell = this.cells.indexOf(tile.id);
    const gap = this.cells.indexOf(-1);
    if (!this.neighbours(cell).includes(gap)) {
      this.tweens.add({ targets: tile.c, angle: { from: -3, to: 3 }, duration: 50, yoyo: true, repeat: 1, onComplete: () => tile.c.setAngle(0) });
      return;
    }
    sfx('whoosh');
    this.cells[gap] = tile.id;
    this.cells[cell] = -1;
    this.moves++;
    this.setStatus(`Züge: ${this.moves}`);
    this.busy = true;
    const p = this.cellPos(gap);
    this.tweens.add({
      targets: tile.c,
      x: p.x,
      y: p.y,
      duration: 130,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.busy = false;
        if (this.isSolved()) this.solved();
      },
    });
  }

  private solved() {
    this.busy = true;
    sfx('good');
    const gt = this.gapTile!;
    const p = this.cellPos(N * N - 1);
    gt.setPosition(p.x, p.y).setVisible(true);
    this.tweens.add({ targets: gt, alpha: 1, duration: 400 });
    for (const t of this.tiles) this.tweens.add({ targets: t.c, scale: T / (T - 4), duration: 300 });
    const flash = this.add.rectangle(BX + BOARD / 2, BY + BOARD / 2, BOARD, BOARD, 0xffffff, 0).setDepth(10);
    this.tweens.add({ targets: flash, alpha: 0.85, duration: 150, yoyo: true, repeat: 3 });
    this.time.delayedCall(1700, () => this.winGame('Foto komplett!'));
  }

  // ---------- preview ----------

  private buildPreviewUi() {
    const y = 905;
    const g = this.add.graphics();
    g.fillStyle(0xe3b23c).fillRoundedRect(this.W / 2 - 196, y - 58, 116, 116, 10);
    const thumb = this.add.image(this.W / 2 - 138, y, PIC_KEY, '__BASE').setDisplaySize(100, 100);
    thumb.setInteractive({ useHandCursor: true }).on('pointerup', () => this.togglePreview());
    button(this, this.W / 2 + 80, y, 'Vorschau', () => this.togglePreview(), { width: 220, height: 76, color: COLORS.blue });

    const bg = this.add.rectangle(this.W / 2, this.H / 2, this.W, this.H, 0x000000, 0.7).setInteractive();
    const frame = this.add.rectangle(this.W / 2, BY + BOARD / 2, BOARD + 16, BOARD + 16, 0xe3b23c);
    const big = this.add.image(this.W / 2, BY + BOARD / 2, PIC_KEY, '__BASE').setDisplaySize(BOARD, BOARD);
    const hint = this.add.text(this.W / 2, BY + BOARD + 70, 'Tippen zum Schließen', outlined(26)).setOrigin(0.5);
    this.preview = this.add.container(0, 0, [bg, frame, big, hint]).setDepth(300).setVisible(false);
    bg.on('pointerup', () => this.togglePreview());
  }

  private togglePreview() {
    if (this.ended || !this.preview) return;
    sfx('tap');
    this.preview.setVisible(!this.preview.visible);
  }
}
