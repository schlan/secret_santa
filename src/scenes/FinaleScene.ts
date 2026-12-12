import Phaser from 'phaser';
import { GAME_W, GAME_H, BLEED } from '../config/settings';
import { PETS } from '../config/pets';
import { createPet } from '../core/petArt';
import { sfx } from '../core/sfx';
import { COLORS, button, confetti, outlined, panel, txt } from '../core/ui';

/**
 * Ending for everyone WITHOUT the secret gift link (family members playing along):
 * the pets celebrate, but no presents are shown.
 */
export class FinaleScene extends Phaser.Scene {
  constructor() {
    super('Finale');
  }

  create() {
    // night sky
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0b1d3a, 0x0b1d3a, 0x2e5b8a, 0x2e5b8a, 1).fillRect(BLEED.x, BLEED.y, BLEED.w, BLEED.h);
    for (let i = 0; i < 70; i++) {
      const s = this.add.image(Phaser.Math.Between(0, GAME_W), Phaser.Math.Between(0, 640), 'star')
        .setScale(Phaser.Math.FloatBetween(0.12, 0.35)).setAlpha(Phaser.Math.FloatBetween(0.4, 1));
      this.tweens.add({ targets: s, alpha: 0.2, duration: Phaser.Math.Between(800, 2000), yoyo: true, repeat: -1 });
    }
    // snow hill
    bg.fillStyle(0xf1faee).fillEllipse(GAME_W / 2, GAME_H + 120, GAME_W * 1.8, 640);

    // falling snow
    this.time.addEvent({
      delay: 140, loop: true, callback: () => {
        const f = this.add.image(Phaser.Math.Between(0, GAME_W), -10, 'dot').setScale(Phaser.Math.FloatBetween(0.2, 0.5)).setAlpha(0.85);
        this.tweens.add({ targets: f, y: GAME_H + 20, x: f.x + Phaser.Math.Between(-60, 60), duration: Phaser.Math.Between(5000, 9000), onComplete: () => f.destroy() });
      },
    });

    this.add.text(GAME_W / 2, 120, 'Geschafft!', outlined(64, COLORS.yellow)).setOrigin(0.5);
    this.add.text(GAME_W / 2, 195, 'Du bist daham angekommen.', outlined(30)).setOrigin(0.5);

    panel(this, GAME_W / 2, 400, 460, 230, COLORS.cream);
    this.add.text(GAME_W / 2, 400,
      'Frohe Weihnachten aus der\nNeusiedlzeile 62!\n\nDas Geschenk unterm Baum\nist diesmal nur für Stephi 🎁',
      txt(26, COLORS.navy, { align: 'center' })).setOrigin(0.5);

    // pets parade
    const order = ['dolores', ...PETS.map((p) => p.id).filter((id) => id !== 'dolores')];
    const rows = [order.slice(0, 6), order.slice(6)];
    rows.forEach((row, r) => {
      row.forEach((id, i) => {
        const x = GAME_W / 2 + (i - (row.length - 1) / 2) * 84;
        const y = 690 + r * 130;
        const pet = createPet(this, id, x, GAME_H + 100, { size: 74 }).setDepth(10 + r);
        this.tweens.add({
          targets: pet, y, duration: 600, delay: 400 + (r * 6 + i) * 120, ease: 'Back.easeOut',
          onStart: () => sfx(PETS.find((p) => p.id === id)!.species === 'cat' ? 'meow' : 'woof'),
          onComplete: () => this.tweens.add({ targets: pet, y: y - 18, duration: 380 + i * 30, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        });
      });
    });

    this.time.delayedCall(2200, () => {
      sfx('win');
      confetti(this, GAME_W / 2, 300, 80);
    });
    this.time.addEvent({ delay: 4500, loop: true, callback: () => confetti(this, Phaser.Math.Between(100, GAME_W - 100), 260, 40) });

    button(this, GAME_W / 2, 1000, 'Zur Karte', () => this.scene.start('Map'), { width: 260, height: 70, color: COLORS.blue, fontSize: 28 }).setDepth(50);
  }
}
