import Phaser from 'phaser';
import { GAME_W, GAME_H, FINAL_MESSAGE, WHATSAPP_NUMBER, BLEED } from '../config/settings';
import { PETS } from '../config/pets';
import { createPet } from '../core/petArt';
import { COLORS, button, confetti, outlined, panel, txt } from '../core/ui';
import { Save, GiftChoice } from '../core/save';
import { sfx } from '../core/sfx';

const BLUNDSTONE_URL = 'https://www.blundstone.com.au/products/stout-brown-premium-leather-v-cut-boots-mens-style-500';

const GIFTS: Record<GiftChoice, { label: string; short: string; desc: string; box: number; ribbon: number }> = {
  boots: {
    label: '🥾 Blundstones',
    short: 'Blundstones',
    desc: 'Ein Paar Blundstones – Modell und Farbe suchst du dir aus, wir zahlen.',
    box: 0xc0392b,
    ribbon: 0xffd166,
  },
  diving: {
    label: '🤿 Ein Tag Tauchen',
    short: 'Ein Tag Tauchen',
    desc: 'Ein Tauchtag in Sydney – Bootsausfahrt mit zwei Tauchgängen, Ausrüstung inklusive. Haie optional.',
    box: 0x1f7a8c,
    ribbon: 0xffffff,
  },
};

type Obj = Phaser.GameObjects.GameObject;

function drawBoot(g: Phaser.GameObjects.Graphics) {
  // sole
  g.fillStyle(0x2b2118, 1).fillRoundedRect(-58, 36, 168, 22, 8);
  // upper
  g.fillStyle(0xb5651d, 1).fillPoints(
    [{ x: -52, y: -112 }, { x: 22, y: -112 }, { x: 26, y: -18 }, { x: 62, y: -12 }, { x: 96, y: 4 }, { x: 108, y: 28 }, { x: 104, y: 40 }, { x: -52, y: 40 }] as Phaser.Math.Vector2[],
    true,
  );
  g.fillStyle(0xd08a3c, 0.7).fillEllipse(80, 18, 44, 16);
  g.fillStyle(0x8e4a12, 1).fillRect(-52, -112, 74, 10);
  // elastic gusset
  g.fillStyle(0x1f1f1f, 1).fillRoundedRect(-30, -52, 44, 56, 9);
  g.lineStyle(2, 0x444444, 1);
  for (let y = -44; y < 0; y += 9) g.lineBetween(-26, y, 10, y);
  // pull tabs
  g.fillStyle(0x1f1f1f, 1).fillRoundedRect(-44, -130, 12, 28, 4).fillRoundedRect(8, -130, 12, 28, 4);
  // stitches
  g.lineStyle(2, 0xf1d08a, 1);
  for (let x = -48; x < 100; x += 10) g.lineBetween(x, 31, x + 5, 31);
  g.fillStyle(0xffffff, 0.16).fillRoundedRect(-44, -98, 10, 56, 5);
}

function drawMask(g: Phaser.GameObjects.Graphics) {
  // shark fin in the waves
  g.fillStyle(0x78909c, 1).fillTriangle(-100, 96, -58, 96, -84, 52);
  g.lineStyle(5, 0x4fc3f7, 1).beginPath().moveTo(-120, 96).lineTo(-100, 88).lineTo(-80, 96).lineTo(-60, 88).lineTo(-40, 96).strokePath();
  // strap
  g.lineStyle(12, 0x1f2a36, 1).lineBetween(-70, 0, -108, 14).lineBetween(70, 0, 108, 14);
  // snorkel
  g.lineStyle(13, 0xffc83c, 1).lineBetween(84, -14, 100, -100);
  g.fillStyle(0x1f2a36, 1).fillRoundedRect(92, -116, 20, 24, 6);
  g.fillStyle(0xffc83c, 1).fillRoundedRect(76, -26, 16, 12, 4);
  // mask frame + glass
  g.fillStyle(0x1f2a36, 1).fillRoundedRect(-74, -42, 148, 84, 34).fillRoundedRect(-20, 22, 40, 34, 14);
  g.fillStyle(0x7fdcff, 1).fillRoundedRect(-62, -30, 124, 58, 26);
  g.fillStyle(0x4cc3f0, 1).fillRoundedRect(-62, 2, 124, 26, { tl: 0, tr: 0, bl: 26, br: 26 });
  g.fillStyle(0x1f2a36, 1).fillRect(-3, -30, 6, 58);
  g.fillStyle(0xffffff, 0.75).fillRoundedRect(-52, -24, 24, 8, 4);
  // bubbles
  g.lineStyle(3, 0xffffff, 0.9).strokeCircle(70, -70, 7).strokeCircle(58, -96, 4).strokeCircle(84, -60, 3);
}

/** Wrapped present (box with lid, ribbon and bow), centered at 0,0. */
function drawPresent(g: Phaser.GameObjects.Graphics, w: number, h: number, box: number, ribbon: number) {
  g.fillStyle(0x000000, 0.25).fillEllipse(0, h / 2 + 8, w + 20, 22);
  g.fillStyle(box, 1).fillRoundedRect(-w / 2, -h / 2 + 28, w, h - 28, 10);
  g.fillStyle(0x000000, 0.14).fillRoundedRect(w / 6, -h / 2 + 28, w / 3, h - 28, 10);
  g.fillStyle(box, 1).fillRoundedRect(-w / 2 - 8, -h / 2, w + 16, 40, 10);
  g.fillStyle(0xffffff, 0.2).fillRoundedRect(-w / 2 - 2, -h / 2 + 4, w + 4, 10, 5);
  g.fillStyle(ribbon, 1).fillRect(-13, -h / 2, 26, h);
  g.fillRect(-w / 2, -h / 2 + 52, w, 22);
  // bow
  g.fillStyle(ribbon, 1).fillEllipse(-26, -h / 2 - 12, 48, 34).fillEllipse(26, -h / 2 - 12, 48, 34);
  g.fillStyle(0x000000, 0.18).fillEllipse(-26, -h / 2 - 12, 22, 16).fillEllipse(26, -h / 2 - 12, 22, 16);
  g.fillStyle(ribbon, 1).fillCircle(0, -h / 2 - 6, 13);
  g.lineStyle(3, 0x000000, 0.2).strokeCircle(0, -h / 2 - 6, 13);
}

export class RevealScene extends Phaser.Scene {
  private pets: Phaser.GameObjects.Container[] = [];
  private home: { x: number; y: number }[] = [];
  private stateObjs: Obj[] = [];
  private cardObjs: Obj[] = [];
  private houseC?: Phaser.GameObjects.Container;
  private cone?: Phaser.GameObjects.Graphics;
  private roofLights: Phaser.GameObjects.Image[] = [];
  private title!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private mapLink!: Phaser.GameObjects.Text;
  private changeLink!: Phaser.GameObjects.Text;
  private confettiTimer?: Phaser.Time.TimerEvent;
  private cardOpen = false;

  constructor() {
    super('Reveal');
  }

  create() {
    this.pets = [];
    this.home = [];
    this.stateObjs = [];
    this.cardObjs = [];
    this.roofLights = [];
    this.houseC = undefined;
    this.cone = undefined;
    this.cardOpen = false;
    this.confettiTimer = undefined;
    const cx = GAME_W / 2;

    // night sky + snowy ground
    const bg = this.add.graphics().setDepth(0);
    bg.fillGradientStyle(0x0f1f3a, 0x0f1f3a, 0x3d6f9a, 0x3d6f9a, 1);
    bg.fillRect(BLEED.x, BLEED.y, BLEED.w, BLEED.h);
    for (let i = 0; i < 50; i++) {
      const s = this.add
        .image(Phaser.Math.Between(8, GAME_W - 8), Phaser.Math.Between(10, 600), 'star')
        .setScale(Phaser.Math.FloatBetween(0.2, 0.55))
        .setAlpha(Phaser.Math.FloatBetween(0.3, 0.9))
        .setDepth(0);
      this.tweens.add({ targets: s, alpha: 0.2, duration: Phaser.Math.Between(700, 1800), yoyo: true, repeat: -1, delay: i * 30 });
    }
    bg.fillStyle(0xe8f1f8, 1).fillEllipse(cx, 1120, 980, 560);
    bg.fillStyle(0xffffff, 1).fillEllipse(cx, 1140, 900, 520);
    this.add
      .particles(0, 0, 'dot', {
        x: { min: 0, max: GAME_W }, y: -10, lifespan: 9000,
        speedY: { min: 40, max: 100 }, speedX: { min: -20, max: 20 },
        scale: { min: 0.15, max: 0.5 }, alpha: { min: 0.5, max: 0.9 }, frequency: 160, quantity: 1,
      })
      .setDepth(300);

    this.title = this.add.text(cx, 90, 'Frohe Weihnachten, Stephi!', outlined(38, COLORS.yellow, COLORS.navy))
      .setOrigin(0.5).setAlpha(0).setDepth(100);
    this.subtitle = this.add.text(cx, 152, 'Du darfst dir eines aussuchen:', outlined(27, COLORS.white, COLORS.navy))
      .setOrigin(0.5).setAlpha(0).setDepth(100);
    this.mapLink = this.makeLink(14, 14, 'Zur Karte', 0, () => this.scene.start('Map'));
    this.changeLink = this.makeLink(GAME_W - 14, 14, 'Anders entscheiden?', 1, () => {
      Save.choice = undefined;
      this.clearState();
      this.showChoose();
    });
    this.mapLink.setVisible(false);
    this.changeLink.setVisible(false);

    this.createPets();
    this.cameras.main.fadeIn(400);
    if (Save.choice) {
      this.placePetsInstantly();
      this.title.setAlpha(1);
      this.showFinal(false);
    } else {
      this.playDoor();
    }
  }

  private makeLink(x: number, y: number, label: string, ox: number, onClick: () => void) {
    const t = this.add
      .text(x, y, label, txt(22, COLORS.white, { stroke: '#0f1f3a', strokeThickness: 4 }))
      .setOrigin(ox, 0)
      .setPadding(14, 12, 14, 12)
      .setDepth(150)
      .setInteractive({ useHandCursor: true });
    t.on('pointerup', () => {
      if (this.cardOpen) return;
      sfx('tap');
      onClick();
    });
    return t;
  }

  // ------------------------------------------------------------------ pets

  private createPets() {
    const dolores = PETS.find((p) => p.id === 'dolores')!;
    const others = PETS.filter((p) => p.id !== 'dolores');
    const rowB = [65, 165, 375, 475];
    const order = [...others, dolores];
    order.forEach((p, i) => {
      let x: number;
      let y: number;
      let size = 80;
      if (p.id === 'dolores') {
        x = 270;
        y = 990;
        size = 96;
      } else if (i < 6) {
        x = 50 + i * 88;
        y = 905;
      } else {
        x = rowB[i - 6];
        y = 1000;
      }
      const c = createPet(this, p.id, 270, 790, { size }).setScale(0.25).setAlpha(0).setDepth(10 + y);
      this.pets.push(c);
      this.home.push({ x, y });
    });
  }

  private startCheer(i: number, amp = 12) {
    const c = this.pets[i];
    const y = this.home[i].y;
    this.tweens.add({
      targets: c, y: y - amp, duration: Phaser.Math.Between(300, 480), yoyo: true, repeat: -1,
      ease: 'Sine.easeOut', delay: Phaser.Math.Between(0, 400),
    });
  }

  private placePetsInstantly() {
    this.pets.forEach((c, i) => {
      c.setPosition(this.home[i].x, this.home[i].y).setScale(1).setAlpha(1);
      this.startCheer(i, 14);
    });
  }

  // ------------------------------------------------------------------ house + door

  private buildHouse() {
    const h = this.add.container(0, 0).setDepth(5);
    const g = this.add.graphics();
    // wall
    g.fillStyle(0x000000, 0.18).fillEllipse(270, 835, 440, 30);
    g.fillStyle(0xf6e2b3, 1).fillRect(90, 440, 360, 392);
    g.fillStyle(0x000000, 0.06).fillRect(380, 440, 70, 392);
    // roof
    g.fillStyle(0xb23a3a, 1).fillTriangle(54, 442, 486, 442, 270, 262);
    g.fillStyle(0xffffff, 1).fillTriangle(270, 262, 167, 348, 373, 348);
    g.fillStyle(0xffffff, 1).fillRect(54, 436, 432, 10);
    g.fillStyle(0x8d6e63, 1).fillRect(388, 300, 28, 80);
    g.fillStyle(0xffffff, 1).fillRect(384, 294, 36, 10);
    // windows
    for (const wx of [118, 352]) {
      g.fillStyle(0xffe08a, 1).fillRoundedRect(wx, 500, 72, 86, 6);
      g.lineStyle(5, 0xffffff, 1).strokeRoundedRect(wx, 500, 72, 86, 6);
      g.lineBetween(wx + 36, 500, wx + 36, 586).lineBetween(wx, 543, wx + 72, 543);
      g.fillStyle(0xe63946, 0.9).fillTriangle(wx, 500, wx + 20, 500, wx, 548).fillTriangle(wx + 72, 500, wx + 52, 500, wx + 72, 548);
    }
    // door frame, interior light, step
    g.fillStyle(0x6d4c33, 1).fillRoundedRect(186, 560, 168, 274, 8);
    g.fillGradientStyle(0xfff2c2, 0xfff2c2, 0xffb84d, 0xffb84d, 1);
    g.fillRect(195, 570, 150, 262);
    g.fillStyle(0xd9d9d9, 1).fillRoundedRect(170, 826, 200, 14, 4);
    // sign
    g.fillStyle(0x7a5230, 1).fillRoundedRect(160, 512, 220, 36, 8).lineStyle(3, 0x4e342e, 1).strokeRoundedRect(160, 512, 220, 36, 8);
    h.add(g);
    h.add(this.add.text(270, 530, 'Neusiedlzeile 62', txt(22, 0xffffff)).setOrigin(0.5));
    // roof lights
    const cols = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.sky];
    const groups: Phaser.GameObjects.Image[][] = [[], []];
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 14; i++) {
      pts.push({ x: 54 + (216 * i) / 14, y: 442 + (262 - 442) * (i / 14) });
      pts.push({ x: 486 - (216 * i) / 14, y: 442 + (262 - 442) * (i / 14) });
    }
    pts.forEach((p, i) => {
      const im = this.add.image(p.x, p.y + 6, 'dot').setTint(cols[i % 4]).setScale(0.55);
      h.add(im);
      groups[i % 2].push(im);
      this.roofLights.push(im);
    });
    this.tweens.add({ targets: groups[0], alpha: 0.25, duration: 500, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: groups[1], alpha: 0.25, duration: 500, yoyo: true, repeat: -1, delay: 500 });
    // door panel (hinged on the left)
    const door = this.add.container(195, 570);
    const dg = this.add.graphics();
    dg.fillStyle(0x8b5a2b, 1).fillRect(0, 0, 150, 262);
    dg.lineStyle(4, 0x6d4c33, 1).strokeRect(14, 16, 54, 100).strokeRect(82, 16, 54, 100).strokeRect(14, 134, 54, 100).strokeRect(82, 134, 54, 100);
    dg.fillStyle(0xffd166, 1).fillCircle(130, 140, 7);
    // big wreath
    const wx = 75;
    const wy = 90;
    dg.lineStyle(16, 0x2e7d32, 1).strokeCircle(wx, wy, 38);
    dg.lineStyle(7, 0x43a047, 1).strokeCircle(wx, wy, 38);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      dg.fillStyle(COLORS.red, 1).fillCircle(wx + Math.cos(a) * 38, wy + Math.sin(a) * 38, 5);
    }
    dg.fillStyle(COLORS.red, 1).fillTriangle(wx, wy + 36, wx - 24, wy + 62, wx - 4, wy + 42).fillTriangle(wx, wy + 36, wx + 24, wy + 62, wx + 4, wy + 42);
    dg.fillTriangle(wx - 14, wy + 40, wx - 26, wy + 70, wx, wy + 44).fillStyle(0xffd166, 1).fillCircle(wx, wy + 38, 7);
    door.add(dg);
    h.add(door);
    h.setData('door', door);
    this.houseC = h;

    // light cone on the ground
    const cone = this.add.graphics().setDepth(6).setAlpha(0);
    cone.fillStyle(0xffe9a8, 0.28).fillTriangle(195, 832, 345, 832, 560, 1080).fillTriangle(195, 832, 345, 832, -20, 1080);
    this.cone = cone;
  }

  private playDoor() {
    this.buildHouse();
    const door = this.houseC!.getData('door') as Phaser.GameObjects.Container;
    this.time.delayedCall(700, () => {
      sfx('whoosh');
      this.tweens.add({ targets: door, scaleX: 0.14, duration: 800, ease: 'Cubic.easeInOut' });
      this.tweens.add({ targets: this.cone, alpha: 1, duration: 800 });
    });
    const t0 = 1700;
    this.pets.forEach((c, i) => {
      const home = this.home[i];
      const isLast = i === this.pets.length - 1;
      this.time.delayedCall(t0 + i * 230, () => {
        sfx(i % 3 === 0 ? (c.getData('pet').species === 'cat' ? 'meow' : 'woof') : 'pop');
        this.tweens.add({ targets: c, alpha: 1, scale: 1, x: home.x, duration: 700, ease: 'Sine.easeOut' });
        this.tweens.add({
          targets: c, y: home.y, duration: 700, ease: 'Bounce.easeOut',
          onComplete: () => {
            this.startCheer(i);
            if (isLast) this.onLined();
          },
        });
        if (i % 4 === 0) confetti(this, 270, 800, 14);
      });
    });
  }

  private onLined() {
    sfx('win');
    confetti(this, 135, 700, 50);
    confetti(this, 405, 700, 50);
    this.time.delayedCall(250, () => confetti(this, 270, 640, 70));
    this.title.setScale(0.3).setAlpha(1);
    this.tweens.add({ targets: this.title, scale: 1, duration: 600, ease: 'Back.easeOut' });
    this.time.delayedCall(1700, () => {
      // fade the house away, presents appear
      const h = this.houseC;
      if (h) {
        this.tweens.add({
          targets: [h, this.cone], alpha: 0, duration: 700,
          onComplete: () => {
            this.tweens.killTweensOf(this.roofLights);
            h.destroy();
            this.cone?.destroy();
            this.houseC = undefined;
            this.cone = undefined;
          },
        });
      }
      this.time.delayedCall(500, () => this.showChoose());
    });
  }

  // ------------------------------------------------------------------ choose state

  private clearState() {
    this.confettiTimer?.remove();
    this.confettiTimer = undefined;
    for (const o of this.stateObjs) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.stateObjs = [];
  }

  private showChoose() {
    this.mapLink.setVisible(true);
    this.changeLink.setVisible(false);
    this.title.setPosition(GAME_W / 2, 90).setAlpha(1).setScale(1);
    this.subtitle.setAlpha(0);
    this.tweens.add({ targets: this.subtitle, alpha: 1, duration: 500 });
    this.makePresent(140, 520, 'boots', 0);
    this.makePresent(400, 520, 'diving', 250);
  }

  private makePresent(x: number, y: number, choice: GiftChoice, delay: number) {
    const gift = GIFTS[choice];
    const g = this.add.graphics();
    drawPresent(g, 150, 140, gift.box, gift.ribbon);
    const label = this.add.text(0, 125, gift.label, outlined(26, COLORS.white, COLORS.navy)).setOrigin(0.5);
    label.setWordWrapWidth(240).setAlign('center');
    const c = this.add.container(x, y, [g, label]).setDepth(50).setScale(0);
    c.setSize(220, 280);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tweens.add({ targets: c, scale: 0.94, duration: 70, yoyo: true }));
    c.on('pointerup', () => {
      if (this.cardOpen) return;
      sfx('tap');
      this.openCard(choice);
    });
    this.stateObjs.push(c);
    this.time.delayedCall(delay, () => {
      if (!c.active) return;
      sfx('pop');
      this.tweens.add({
        targets: c, scale: 1, duration: 800, ease: 'Bounce.easeOut',
        onComplete: () => {
          if (!c.active) return;
          this.tweens.add({ targets: c, angle: choice === 'boots' ? 3 : -3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          this.tweens.add({ targets: g, y: -8, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        },
      });
    });
  }

  private illustration(choice: GiftChoice, x: number, y: number, scale: number) {
    const g = this.add.graphics();
    if (choice === 'boots') {
      drawBoot(g);
      g.setPosition(x - 25 * scale, y + 33 * scale);
    } else {
      drawMask(g);
      g.setPosition(x, y + 8 * scale);
    }
    g.setScale(scale);
    return g;
  }

  private openCard(choice: GiftChoice) {
    this.cardOpen = true;
    const gift = GIFTS[choice];
    const objs = this.cardObjs;
    const dim = this.add.rectangle(BLEED.x, BLEED.y, BLEED.w, BLEED.h, 0x000000, 0.65).setOrigin(0).setDepth(200).setInteractive();
    const card = panel(this, GAME_W / 2, 480, 480, 660, COLORS.cream).setDepth(201);
    const title = this.add.text(GAME_W / 2, 200, gift.label, txt(34, COLORS.red)).setOrigin(0.5).setDepth(202);
    const ill = this.illustration(choice, GAME_W / 2, 340, 0.95).setDepth(202);
    const desc = this.add
      .text(GAME_W / 2, 505, gift.desc, txt(25, COLORS.dark, { align: 'center', wordWrap: { width: 380 } }))
      .setOrigin(0.5).setDepth(202);
    const yes = button(this, GAME_W / 2, 650, 'Das will ich!', () => this.confirm(choice), { width: 340, color: COLORS.green }).setDepth(202);
    const back = button(this, GAME_W / 2, 735, 'Zurück', () => this.closeCard(), { width: 220, height: 64, color: 0x6b7780, fontSize: 28 }).setDepth(202);
    objs.push(dim, card, title, ill, desc, yes, back);
    const all: Phaser.GameObjects.GameObject[] = [card, title, ill, desc, yes, back];
    if (choice === 'boots') {
      const link = this.add
        .text(GAME_W / 2, 580, 'Zum Beispiel der Klassiker #500 ↗', txt(22, COLORS.blue, { fontStyle: '600' }))
        .setOrigin(0.5).setDepth(202).setInteractive({ useHandCursor: true });
      const ul = this.add.rectangle(GAME_W / 2, 595, link.width, 2, COLORS.blue).setDepth(202);
      link.on('pointerup', () => window.open(BLUNDSTONE_URL, '_blank'));
      objs.push(link, ul);
      all.push(link, ul);
    }
    all.forEach((o) => (o as Phaser.GameObjects.Components.Alpha & Obj).setAlpha?.(0));
    this.tweens.add({ targets: all, alpha: 1, duration: 200 });
    this.tweens.add({ targets: ill, scale: 1.0, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private closeCard() {
    for (const o of this.cardObjs) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.cardObjs = [];
    this.cardOpen = false;
  }

  private confirm(choice: GiftChoice) {
    Save.choice = choice;
    sfx('win');
    this.closeCard();
    this.clearState();
    this.showFinal(true);
  }

  // ------------------------------------------------------------------ final state

  private showFinal(animate: boolean) {
    const choice = Save.choice;
    if (!choice) return;
    const gift = GIFTS[choice];
    const cx = GAME_W / 2;
    const add = <T extends Obj>(o: T): T => {
      this.stateObjs.push(o);
      return o;
    };
    this.mapLink.setVisible(true);
    this.changeLink.setVisible(true);
    this.title.setPosition(cx, 92).setAlpha(1).setScale(1);
    this.subtitle.setAlpha(0);

    // rotating sunburst
    const rays = add(this.add.graphics({ x: cx, y: 320 }).setDepth(2));
    rays.fillStyle(0xffe08a, 0.2);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillTriangle(0, 0, Math.cos(a) * 520, Math.sin(a) * 520, Math.cos(a + 0.18) * 520, Math.sin(a + 0.18) * 520);
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });

    // item rising out of the open box
    const itemY = choice === 'boots' ? 375 : 325;
    const item = add(this.illustration(choice, cx, itemY - (choice === 'boots' ? 0 : 0), choice === 'boots' ? 1.3 : 1.35).setDepth(20));
    const baseScale = item.scale;
    // wrapping bits, box front and tilted lid
    const bits = add(this.add.graphics().setDepth(30));
    const bw = 250;
    bits.fillStyle(0x000000, 0.2).fillEllipse(cx, 520, bw + 60, 24);
    bits.fillStyle(gift.box, 1).fillRoundedRect(cx - bw / 2, 430, bw, 86, 10);
    bits.fillStyle(0x000000, 0.15).fillRect(cx + 50, 430, 60, 86);
    bits.fillStyle(gift.ribbon, 1).fillRect(cx - 14, 430, 28, 86);
    bits.fillStyle(0xffffff, 0.2).fillRoundedRect(cx - bw / 2 + 6, 436, bw - 12, 8, 4);
    const lid = add(this.add.graphics({ x: cx + 175, y: 490 }).setDepth(30).setAngle(24));
    lid.fillStyle(gift.box, 1).fillRoundedRect(-70, -20, 140, 40, 8);
    lid.fillStyle(gift.ribbon, 1).fillRect(-12, -20, 24, 40).fillEllipse(-14, -28, 34, 22).fillEllipse(14, -28, 34, 22).fillCircle(0, -26, 9);
    const scraps = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.sky];
    for (let i = 0; i < 9; i++) {
      bits.fillStyle(scraps[i % 4], 1);
      const sx = cx - 190 + i * 48 + (i % 2) * 14;
      bits.fillRoundedRect(sx, 520 + (i % 3) * 8, 22, 9, 3);
    }
    for (let i = 0; i < 10; i++) {
      const s = add(
        this.add.image(cx + Phaser.Math.Between(-210, 210), Phaser.Math.Between(180, 440), 'star')
          .setTint(COLORS.yellow).setScale(Phaser.Math.FloatBetween(0.4, 0.9)).setDepth(35),
      );
      this.tweens.add({ targets: s, alpha: 0.1, scale: 0.2, duration: Phaser.Math.Between(500, 1100), yoyo: true, repeat: -1, delay: i * 90 });
    }
    this.tweens.add({ targets: item, angle: 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    add(this.add.text(cx, 565, gift.label, outlined(38, COLORS.white, COLORS.navy)).setOrigin(0.5).setDepth(40));
    add(panel(this, cx, 690, 480, 170, COLORS.cream).setDepth(40));
    add(
      this.add.text(cx, 690, FINAL_MESSAGE, txt(23, COLORS.navy, { align: 'center', wordWrap: { width: 430 } }))
        .setOrigin(0.5).setDepth(41),
    );
    const num = WHATSAPP_NUMBER.replace(/\D/g, '');
    const wa = add(
      button(this, cx, 812, 'Seb Bescheid geben 💬', () => {
        const msg = `Servus Seb! Ich hab Heimweg nach Orth geschafft und mich entschieden: ${gift.label} 🎉`;
        window.open(`https://wa.me/${num}?text=` + encodeURIComponent(msg), '_blank');
      }, { width: 440, height: 70, color: 0x25a244, fontSize: 28 }).setDepth(45),
    );
    this.tweens.add({ targets: wa, scale: 1.05, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    if (animate) {
      item.setScale(0.1);
      this.tweens.add({ targets: item, scale: baseScale, duration: 800, ease: 'Back.easeOut' });
      confetti(this, cx, 400, 80);
      this.time.delayedCall(200, () => confetti(this, 100, 500, 40));
      this.time.delayedCall(350, () => confetti(this, 440, 500, 40));
      this.pets.forEach((p, i) => {
        this.tweens.killTweensOf(p);
        p.setY(this.home[i].y);
        this.startCheer(i, 24);
      });
    }
    this.confettiTimer = this.time.addEvent({
      delay: 2600, loop: true,
      callback: () => confetti(this, Phaser.Math.Between(80, 460), Phaser.Math.Between(200, 420), 22),
    });
  }
}
