import Phaser from 'phaser';
import { BaseGame } from '../core/BaseGame';
import { PETS } from '../config/pets';
import { headKey } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, panel, txt } from '../core/ui';

// Station 1 – "Wer ist wer?": classic memory with all 11 pets.
// No losing – this is the gentle warm-up. A found pair shows the pet's name + trait.

interface Card {
  c: Phaser.GameObjects.Container;
  front: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Container;
  petId: string;
  open: boolean;
  done: boolean;
}

export class MemoryGame extends BaseGame {
  private cards: Card[] = [];
  private first?: Card;
  private busy = false;
  private pairs = 0;
  private moves = 0;
  private toast?: Phaser.GameObjects.Container;

  constructor() {
    super('G_Memory');
  }

  create() {
    this.cards = [];
    this.first = undefined;
    this.busy = false;
    this.pairs = 0;
    this.moves = 0;
    this.toast = undefined;

    this.cameras.main.setBackgroundColor(0x8ecae6);
    this.drawBackground();
    this.addHud(`0 / ${PETS.length}`);

    const ids = Phaser.Utils.Array.Shuffle([...PETS, ...PETS].map((p) => p.id));
    const cols = 4;
    const cw = 118;
    const ch = 132;
    const gap = 12;
    const rows = Math.ceil(ids.length / cols);
    const startY = 150 + ch / 2;
    ids.forEach((petId, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? ids.length - row * cols : cols;
      const col = i % cols;
      const rowW = inRow * cw + (inRow - 1) * gap;
      const x = this.W / 2 - rowW / 2 + cw / 2 + col * (cw + gap);
      const y = startY + row * (ch + gap);
      this.cards.push(this.makeCard(x, y, cw, ch, petId));
    });
  }

  private drawBackground() {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.25);
    for (let y = 0; y < this.H; y += 60) for (let x = (y / 60) % 2 ? 30 : 0; x < this.W; x += 60) g.fillCircle(x, y, 6);
  }

  private makeCard(x: number, y: number, w: number, h: number, petId: string): Card {
    const back = this.add.container(0, 0);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.2).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 16);
    bg.fillStyle(COLORS.red).fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    bg.lineStyle(4, 0xffffff).strokeRoundedRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 12);
    back.add(bg);
    back.add(this.add.image(0, 0, 'paw').setTint(0xffffff).setAlpha(0.9).setScale(1.1));

    const front = this.add.container(0, 0);
    const fg = this.add.graphics();
    fg.fillStyle(0x000000, 0.2).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 16);
    fg.fillStyle(COLORS.cream).fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    fg.lineStyle(4, COLORS.navy).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    front.add(fg);
    front.add(this.add.image(0, -8, headKey(petId)).setDisplaySize(w - 18, w - 18));
    const pet = PETS.find((p) => p.id === petId)!;
    front.add(this.add.text(0, h / 2 - 18, pet.name, txt(18, COLORS.navy)).setOrigin(0.5));
    front.setVisible(false);

    const c = this.add.container(x, y, [back, front]);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    const card: Card = { c, front, back, petId, open: false, done: false };
    c.on('pointerup', () => this.tapCard(card));
    // deal-in animation
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 300, delay: Phaser.Math.Between(0, 400), ease: 'Back.easeOut' });
    return card;
  }

  private flip(card: Card, open: boolean, cb?: () => void) {
    card.open = open;
    this.tweens.add({
      targets: card.c,
      scaleX: 0,
      duration: 110,
      onComplete: () => {
        card.front.setVisible(open);
        card.back.setVisible(!open);
        this.tweens.add({ targets: card.c, scaleX: 1, duration: 110, onComplete: () => cb?.() });
      },
    });
  }

  private tapCard(card: Card) {
    if (this.ended || this.busy || card.open || card.done) return;
    sfx('pop');
    if (!this.first) {
      this.first = card;
      this.flip(card, true);
      return;
    }
    const a = this.first;
    this.first = undefined;
    this.busy = true;
    this.moves++;
    this.flip(card, true, () => {
      if (a.petId === card.petId) {
        a.done = card.done = true;
        this.pairs++;
        this.setStatus(`${this.pairs} / ${PETS.length}`);
        sfx('good');
        for (const k of [a, card]) this.tweens.add({ targets: k.c, scale: 1.12, duration: 120, yoyo: true });
        floatText(this, card.c.x, card.c.y - 60, '♥', COLORS.red, 48);
        this.showToast(card.petId);
        this.busy = false;
        if (this.pairs === PETS.length) this.time.delayedCall(900, () => this.winGame(`Alle ${PETS.length} erkannt!`));
      } else {
        this.time.delayedCall(650, () => {
          this.flip(a, false);
          this.flip(card, false, () => (this.busy = false));
        });
      }
    });
  }

  private showToast(petId: string) {
    const pet = PETS.find((p) => p.id === petId)!;
    this.toast?.destroy();
    const y = this.H - 70;
    const parts: Phaser.GameObjects.GameObject[] = [];
    if (pet.trait) {
      parts.push(panel(this, 0, 0, 500, 100, COLORS.white));
      parts.push(this.add.text(-230, -34, pet.name, txt(26, COLORS.red)).setOrigin(0, 0));
      parts.push(this.add.text(-230, 0, pet.trait, txt(20, COLORS.dark, { wordWrap: { width: 460 } })).setOrigin(0, 0));
    } else {
      parts.push(panel(this, 0, 0, 300, 70, COLORS.white));
      parts.push(this.add.text(0, 0, `♥ ${pet.name}`, txt(30, COLORS.red)).setOrigin(0.5));
    }
    const box = this.add.container(this.W / 2, y + 150, parts).setDepth(400);
    this.toast = box;
    this.tweens.add({ targets: box, y, duration: 250, ease: 'Back.easeOut' });
    this.time.delayedCall(2600, () => {
      if (this.toast === box) this.tweens.add({ targets: box, y: y + 150, duration: 200, onComplete: () => box.destroy() });
    });
  }
}
