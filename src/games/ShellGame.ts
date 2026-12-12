import Phaser from 'phaser';
import { BLEED } from '../config/settings';
import { BaseGame } from '../core/BaseGame';
import { CATS } from '../config/pets';
import { headKey } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, floatText, outlined, txt } from '../core/ui';

// Station "Beim Greißler": shell game with cardboard boxes.

interface RoundCfg {
  boxes: number;
  swaps: number;
  dur: number; // ms per swap
  dog: boolean;
}
const ROUNDS: RoundCfg[] = [
  { boxes: 3, swaps: 5, dur: 560, dog: false },
  { boxes: 3, swaps: 7, dur: 480, dog: false },
  { boxes: 4, swaps: 8, dur: 420, dog: false },
  { boxes: 4, swaps: 10, dur: 320, dog: true },
  { boxes: 5, swaps: 10, dur: 270, dog: true },
  { boxes: 5, swaps: 12, dur: 220, dog: true },
];
const EASY_ROUNDS: RoundCfg[] = [
  { boxes: 3, swaps: 4, dur: 680, dog: false },
  { boxes: 3, swaps: 5, dur: 600, dog: false },
  { boxes: 4, swaps: 6, dur: 540, dog: false },
  { boxes: 4, swaps: 8, dur: 440, dog: false },
];

const BOX_Y = 730;

interface Box {
  c: Phaser.GameObjects.Container;
  lid: Phaser.GameObjects.Container;
  creature: Phaser.GameObjects.Image;
  w: number;
  h: number;
  hasCat: boolean;
  hasDog: boolean;
}

export class ShellGame extends BaseGame {
  private round = 0;
  private cfgs: RoundCfg[] = [];
  private slots: Box[] = []; // index = slot
  private slotX: number[] = [];
  private catId = '';
  private canTap = false;
  private msg?: Phaser.GameObjects.Text;

  constructor() {
    super('G_Shell');
  }

  create() {
    this.cfgs = this.easy ? EASY_ROUNDS : ROUNDS;
    this.round = 0;
    this.slots = [];
    this.canTap = false;
    this.cameras.main.setBackgroundColor(0x7a5230);
    this.drawBackground();
    this.addHud(`Runde 1 / ${this.cfgs.length}`);
    this.msg = this.add.text(this.W / 2, 905, '', outlined(34, COLORS.white, 0x3d2812)).setOrigin(0.5).setAlign('center').setDepth(50);
    this.time.delayedCall(300, () => this.startRound());
  }

  private say(s: string) {
    this.msg?.setText(s);
  }

  private drawBackground() {
    const g = this.add.graphics();
    // wall
    g.fillStyle(0xe9d8b4).fillRect(BLEED.x, 76, BLEED.w, 500);
    g.fillStyle(0xdcc79b);
    for (let x = 0; x < this.W; x += 60) g.fillRect(x, 76, 2, 500);
    // vintage sign
    g.fillStyle(0x1f3b2d).fillRoundedRect(110, 100, 320, 80, 14);
    g.lineStyle(5, 0xd9b44a).strokeRoundedRect(116, 106, 308, 68, 10);
    this.add.text(this.W / 2, 140, 'Greißler', txt(54, 0xf3dc8a, { fontStyle: 'bold' })).setOrigin(0.5);
    // shelves with jars
    const jarCols = [0xd1495b, 0xedae49, 0x00798c, 0x66a182, 0x8d5a97, 0xe9724c];
    for (let s = 0; s < 2; s++) {
      const sy = 300 + s * 130;
      g.fillStyle(0x8a5a2b).fillRect(20, sy, this.W - 40, 12);
      g.fillStyle(0x6b431d).fillRect(20, sy + 12, this.W - 40, 5);
      for (let i = 0; i < 8; i++) {
        const jx = 40 + i * 58;
        const jh = 50 + ((i * 7 + s * 3) % 3) * 8;
        g.fillStyle(0xffffff, 0.5).fillRoundedRect(jx, sy - jh, 42, jh, 8);
        g.fillStyle(jarCols[(i + s * 2) % jarCols.length]).fillRoundedRect(jx + 4, sy - jh + 14, 34, jh - 18, 6);
        g.fillStyle(0x8a5a2b).fillRect(jx + 6, sy - jh - 4, 30, 8);
      }
    }
    // counter
    g.fillStyle(0x9a6a36).fillRect(BLEED.x, 560, BLEED.w, 40);
    g.fillStyle(0xb98249).fillRect(BLEED.x, 560, BLEED.w, 14);
    g.fillStyle(0x6e4522).fillRect(BLEED.x, 600, BLEED.w, this.H - 600 + 400);
    g.fillStyle(0x5d3a1c);
    for (let x = 0; x < this.W; x += 90) g.fillRect(x, 600, 4, this.H - 600);
    g.fillStyle(0x000000, 0.15).fillRect(BLEED.x, 600, BLEED.w, 14);
  }

  private makeBox(x: number, w: number, creatureId: string): Box {
    const h = Math.round(w * 0.85);
    const creature = this.add.image(0, h * 0.05, headKey(creatureId)).setDisplaySize(w * 0.72, w * 0.72).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.25).fillEllipse(0, h / 2 + 6, w * 1.05, 18);
    g.fillStyle(0xc28a4a).fillRoundedRect(-w / 2, -h / 2, w, h, 6);
    g.fillStyle(0xa87238).fillRect(-w / 2, h / 2 - 10, w, 10);
    g.fillStyle(0xd9a566).fillRoundedRect(-w / 2 - 2, -h / 2 - 4, w + 4, h * 0.22, 4);
    g.lineStyle(2, 0x8a5a2b).lineBetween(0, -h / 2 - 4, 0, -h / 2 + h * 0.22 - 4);
    g.lineStyle(2, 0x8a5a2b).strokeRoundedRect(-w / 2, -h / 2, w, h, 6);
    g.fillStyle(0xe8d9a8, 0.9).fillRect(-w * 0.09, -h / 2 - 4, w * 0.18, h * 0.62);
    const stamp = this.add.text(0, h * 0.2, 'VORSICHT\nKATZE', txt(Math.max(11, Math.round(w / 7)), 0xb3261e, { align: 'center', fontStyle: 'bold' })).setOrigin(0.5).setAngle(-7);
    const sb = this.add.graphics();
    const sw = stamp.width + 8;
    const sh = stamp.height + 6;
    sb.lineStyle(2, 0xb3261e).strokeRect(-sw / 2, -sh / 2, sw, sh);
    sb.setPosition(0, h * 0.2).setAngle(-7);
    const lid = this.add.container(0, 0, [g, sb, stamp]);
    const c = this.add.container(x, BOX_Y, [creature, lid]).setSize(w, h + 10).setDepth(10);
    return { c, lid, creature, w, h, hasCat: false, hasDog: false };
  }

  private startRound() {
    if (this.ended) return;
    const cfg = this.cfgs[this.round];
    this.setStatus(`Runde ${this.round + 1} / ${this.cfgs.length}`);
    for (const b of this.slots) b.c.destroy();
    this.slots = [];
    this.canTap = false;
    this.catId = Phaser.Utils.Array.GetRandom(CATS).id;

    const n = cfg.boxes;
    const w = n === 3 ? 130 : n === 4 ? 108 : 90;
    const gap = n === 3 ? 150 : n === 4 ? 122 : 100;
    this.slotX = [];
    for (let i = 0; i < n; i++) this.slotX.push(this.W / 2 + (i - (n - 1) / 2) * gap);
    for (let i = 0; i < n; i++) {
      const b = this.makeBox(this.slotX[i], w, this.catId);
      b.c.setScale(0);
      this.tweens.add({ targets: b.c, scale: 1, duration: 300, delay: i * 80, ease: 'Back.easeOut' });
      this.slots.push(b);
    }
    this.say('Merk dir die Katze!');
    const catSlot = Phaser.Math.Between(0, n - 1);
    this.time.delayedCall(700, () => {
      this.jumpIn(this.catId, catSlot, () => {
        if (!cfg.dog) return void this.time.delayedCall(350, () => this.shuffle(cfg));
        let ds = Phaser.Math.Between(0, n - 1);
        while (ds === catSlot) ds = Phaser.Math.Between(0, n - 1);
        this.say('Und Jamie versteckt\nsich auch noch!');
        this.time.delayedCall(500, () => this.jumpIn('jamie', ds, () => this.time.delayedCall(350, () => this.shuffle(cfg))));
      });
    });
  }

  private jumpIn(petId: string, slot: number, done: () => void) {
    const box = this.slots[slot];
    const sx = this.W / 2;
    const sy = 440;
    const pet = this.add.image(sx, sy, headKey(petId)).setDisplaySize(130, 130).setDepth(30);
    const base = pet.scaleX;
    pet.setScale(0);
    this.tweens.add({ targets: pet, scale: base, duration: 300, ease: 'Back.easeOut' });
    this.time.delayedCall(800, () => {
      if (this.ended) return;
      sfx('jump');
      const tx = box.c.x;
      const ty = BOX_Y - box.h / 2;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 500,
        ease: 'Sine.easeInOut',
        onUpdate: (tw) => {
          const t = tw.getValue() as number;
          pet.x = sx + (tx - sx) * t;
          pet.y = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 120;
          pet.setScale(base * (1 - 0.5 * t));
        },
        onComplete: () => {
          pet.destroy();
          if (petId === 'jamie') box.hasDog = true;
          else box.hasCat = true;
          box.creature.setTexture(headKey(petId));
          sfx('pop');
          this.tweens.add({ targets: box.c, scaleY: 0.85, scaleX: 1.08, yoyo: true, duration: 110, onComplete: done });
        },
      });
    });
  }

  private shuffle(cfg: RoundCfg) {
    this.say('Wo ist sie?');
    let left = cfg.swaps;
    const n = this.slots.length;
    let prev = '';
    const next = () => {
      if (this.ended) return;
      if (left-- <= 0) return this.ready();
      let a = 0;
      let b = 0;
      let key = '';
      do {
        a = Phaser.Math.Between(0, n - 1);
        b = Phaser.Math.Between(0, n - 1);
        key = Math.min(a, b) + '-' + Math.max(a, b);
      } while (a === b || key === prev);
      prev = key;
      this.swap(a, b, cfg.dur, () => this.time.delayedCall(cfg.dur > 300 ? 90 : 40, next));
    };
    next();
  }

  private swap(a: number, b: number, dur: number, done: () => void) {
    const A = this.slots[a];
    const B = this.slots[b];
    const xa = this.slotX[a];
    const xb = this.slotX[b];
    const arc = 38 + Math.abs(a - b) * 8;
    A.c.setDepth(12);
    B.c.setDepth(11);
    sfx('whoosh');
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: dur,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue() as number;
        const s = Math.sin(t * Math.PI) * arc;
        A.c.x = xa + (xb - xa) * t;
        A.c.y = BOX_Y + s * 0.6;
        B.c.x = xb + (xa - xb) * t;
        B.c.y = BOX_Y - s;
      },
      onComplete: () => {
        A.c.setPosition(xb, BOX_Y).setDepth(10);
        B.c.setPosition(xa, BOX_Y).setDepth(10);
        this.slots[a] = B;
        this.slots[b] = A;
        done();
      },
    });
  }

  private ready() {
    this.say('Tippe auf die Kiste\nmit der Katze!');
    this.canTap = true;
    this.slots.forEach((b, i) => {
      b.c.setInteractive({ useHandCursor: true });
      b.c.once('pointerup', () => this.pick(i));
    });
  }

  private lift(b: Box, dur = 300) {
    this.tweens.add({ targets: b.lid, y: -b.h - 24, angle: -6, duration: dur, ease: 'Back.easeOut' });
    b.creature.setVisible(b.hasCat || b.hasDog);
    this.tweens.add({ targets: b.creature, y: b.creature.y - 26, duration: dur + 100, ease: 'Back.easeOut' });
  }

  private pick(i: number) {
    if (!this.canTap || this.ended) return;
    this.canTap = false;
    this.slots.forEach((b) => b.c.disableInteractive());
    const box = this.slots[i];
    sfx('pop');
    this.lift(box);
    if (box.hasCat) {
      sfx('meow');
      sfx('good');
      floatText(this, box.c.x, BOX_Y - box.h - 40, 'Leiwand!', COLORS.yellow, 44);
      this.say('Gefunden!');
      this.round++;
      if (this.round >= this.cfgs.length) {
        this.time.delayedCall(1100, () => this.winGame('Alle Kisten durchschaut!'));
      } else {
        this.time.delayedCall(1300, () => this.startRound());
      }
      return;
    }
    const dog = box.hasDog;
    this.say(dog ? 'Das ist Jamie,\nnicht die Katze!' : 'Leer!');
    sfx('bad');
    this.cameras.main.shake(150, 0.008);
    this.time.delayedCall(800, () => {
      const real = this.slots.find((b) => b.hasCat);
      if (real) this.lift(real);
    });
    this.time.delayedCall(1700, () => this.loseGame(dog ? 'Das ist Jamie,\nnicht die Katze!' : 'Leer!\nDie Katze war woanders.'));
  }
}
