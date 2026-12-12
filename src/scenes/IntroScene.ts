import Phaser from 'phaser';
import { GAME_W, GAME_H, BLEED } from '../config/settings';
import { petById } from '../config/pets';
import { createPet } from '../core/petArt';
import { COLORS, outlined, panel, txt } from '../core/ui';
import { Save } from '../core/save';
import { sfx } from '../core/sfx';

interface Panel {
  top: number;
  bottom: number;
  pet: string;
  extra?: string;
  deco: string[];
  text: string;
}

const PANELS: Panel[] = [
  {
    top: 0xffb347, bottom: 0xffe29a, pet: 'dolores', extra: 'aussie', deco: ['☀️', '🌴', '🦘'],
    text: 'Servus Stephi! Hier spricht Dolores. Du bist gerade ziemlich weit weg, in Sydney. Wir haben nachgemessen: Das sind ungefähr 16.000 Kilometer zu weit.',
  },
  {
    top: 0x1d3557, bottom: 0x8fb8d8, pet: 'dolores', deco: ['❄️', '🎄', '⭐'],
    text: 'Und bald ist Weihnachten! Daham in Orth ist alles geschmückt, der Christbaum steht, und ich habe schon dreimal probiert, ihn umzuwerfen.',
  },
  {
    top: 0x2a9d8f, bottom: 0xa8dadc, pet: 'abby', extra: 'jamie', deco: ['🎁', '🏠', '🔑'],
    text: 'Dein Geschenk haben wir in der Neusiedlzeile 62 versteckt. Bewacht wird es von uns allen. Bestechen kann man uns nur mit Würstel.',
  },
  {
    top: 0x457b9d, bottom: 0xf1faee, pet: 'aussie', deco: ['🗺️', '👣', '🌉'],
    text: 'G’day! Aber so einfach kommst du nicht heim. Du musst erst durch ganz Orth, Station für Station, vom Ortsschild bis zur Haustür.',
  },
  {
    top: 0xe63946, bottom: 0xffd166, pet: 'dolores', extra: 'frieda', deco: ['🐾', '🎮', '🎅'],
    text: 'An jeder Station wartet ein Tier mit einer Aufgabe. Schaffst du alle neun, wartet daham dein Geschenk. Na dann: Auf geht’s, Stephi!',
  },
];

/** Short story cutscene: tap-to-continue panels, Dolores narrates. */
export class IntroScene extends Phaser.Scene {
  private idx = 0;
  private content: Phaser.GameObjects.GameObject[] = [];
  private bubbleText!: Phaser.GameObjects.Text;
  private fullText = '';
  private typer?: Phaser.Time.TimerEvent;
  private busy = false;
  private finished = false;

  constructor() {
    super('Intro');
  }

  create() {
    this.idx = 0;
    this.content = [];
    this.busy = false;
    this.finished = false;
    this.typer = undefined;

    const zone = this.add.zone(BLEED.x, BLEED.y, BLEED.w, BLEED.h).setOrigin(0).setInteractive().setDepth(1);
    zone.on('pointerup', () => this.next());

    const skip = this.add
      .text(GAME_W - 20, 24, 'Überspringen', txt(24, COLORS.white, { stroke: '#1d3557', strokeThickness: 4 }))
      .setOrigin(1, 0)
      .setPadding(16, 14, 16, 14)
      .setDepth(50)
      .setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish());

    this.showPanel();
    this.cameras.main.fadeIn(400);
  }

  private showPanel() {
    for (const o of this.content) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.content = [];
    const p = PANELS[this.idx];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.content.push(o);
      return o;
    };

    const bg = add(this.add.graphics());
    bg.fillGradientStyle(p.top, p.top, p.bottom, p.bottom, 1);
    bg.fillRect(BLEED.x, BLEED.y, BLEED.w, BLEED.h);
    bg.fillStyle(0xffffff, 0.9).fillEllipse(GAME_W / 2, 960, 800, 220);

    // decorative emojis
    p.deco.forEach((e, i) => {
      const x = 90 + i * 180 + (i % 2) * 20;
      const y = 120 + (i % 2) * 50;
      const t = add(this.add.text(x, y, e, { fontSize: '70px' }).setOrigin(0.5));
      this.tweens.add({ targets: t, y: y - 14, angle: i % 2 ? 6 : -6, duration: 1200 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    // pets
    const main = add(createPet(this, p.pet, p.extra ? 200 : GAME_W / 2, 720, { size: 230 }));
    main.setScale(0.2);
    this.tweens.add({ targets: main, scale: 1, duration: 450, ease: 'Back.easeOut' });
    this.tweens.add({ targets: main, y: 706, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 450 });
    if (p.extra) {
      const e = add(createPet(this, p.extra, 380, 770, { size: 170 }));
      e.setScale(0.2);
      this.tweens.add({ targets: e, scale: 1, duration: 450, delay: 150, ease: 'Back.easeOut' });
      this.tweens.add({ targets: e, y: 758, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 });
    }
    sfx(petById(p.pet).species === 'cat' ? 'meow' : 'woof');

    // speech bubble
    const bubble = add(panel(this, GAME_W / 2, 330, 480, 290, COLORS.white));
    bubble.setAlpha(0);
    const tail = add(this.add.graphics());
    tail.fillStyle(COLORS.white, 1).fillTriangle(GAME_W / 2 - 40, 468, GAME_W / 2 + 10, 468, GAME_W / 2 - 10, 530);
    tail.lineStyle(4, COLORS.navy, 1).beginPath().moveTo(GAME_W / 2 - 40, 472).lineTo(GAME_W / 2 - 10, 530).lineTo(GAME_W / 2 + 10, 472).strokePath();
    tail.setAlpha(0);
    const name = add(this.add.text(GAME_W / 2 - 220, 205, petById(p.pet).name + ':', txt(24, COLORS.red)));
    name.setAlpha(0);
    this.fullText = p.text;
    this.bubbleText = add(
      this.add.text(GAME_W / 2, 345, '', txt(27, COLORS.dark, { align: 'center', wordWrap: { width: 430 } })),
    );
    this.bubbleText.setOrigin(0.5);
    this.tweens.add({ targets: [bubble, tail, name], alpha: 1, duration: 250 });

    // progress dots + hint
    for (let i = 0; i < PANELS.length; i++) {
      add(
        this.add
          .circle(GAME_W / 2 + (i - (PANELS.length - 1) / 2) * 30, 995, 8, i === this.idx ? COLORS.red : 0xffffff, i === this.idx ? 1 : 0.7)
          .setStrokeStyle(2, COLORS.navy),
      );
    }
    const hint = add(this.add.text(GAME_W / 2, 1040, 'Tippe zum Weiterlesen', outlined(24, COLORS.white)));
    (hint as Phaser.GameObjects.Text).setOrigin(0.5);
    this.tweens.add({ targets: hint, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    // typewriter
    let n = 0;
    this.busy = true;
    this.typer?.remove();
    this.typer = this.time.addEvent({
      delay: 22,
      repeat: this.fullText.length - 1,
      callback: () => {
        n++;
        this.bubbleText.setText(this.fullText.slice(0, n));
        if (n >= this.fullText.length) this.busy = false;
      },
    });
  }

  private next() {
    if (this.finished) return;
    if (this.busy) {
      this.typer?.remove();
      this.bubbleText.setText(this.fullText);
      this.busy = false;
      return;
    }
    sfx('pop');
    this.idx++;
    if (this.idx >= PANELS.length) this.finish();
    else this.showPanel();
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.typer?.remove();
    Save.introSeen = true;
    this.cameras.main.fadeOut(300);
    this.time.delayedCall(320, () => this.scene.start('Map'));
  }
}
