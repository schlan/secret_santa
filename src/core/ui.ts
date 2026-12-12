import Phaser from 'phaser';
import { sfx } from './sfx';

export const FONT = 'Fredoka, Arial Rounded MT Bold, sans-serif';

export const COLORS = {
  navy: 0x1d3557,
  blue: 0x457b9d,
  sky: 0xa8dadc,
  cream: 0xf1faee,
  red: 0xe63946,
  green: 0x2a9d8f,
  yellow: 0xffd166,
  orange: 0xf4a261,
  white: 0xffffff,
  dark: 0x222222,
};

export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** Standard text style. */
export function txt(
  size: number,
  color: number = COLORS.dark,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT, fontSize: `${size}px`, color: hex(color), fontStyle: '600', ...extra };
}

/** Text with outline – readable on any background (titles, HUD). */
export function outlined(size: number, color: number = COLORS.white, stroke: number = COLORS.navy) {
  return txt(size, color, { stroke: hex(stroke), strokeThickness: Math.max(4, size / 6) });
}

export interface ButtonOpts {
  width?: number;
  height?: number;
  color?: number;
  textColor?: number;
  fontSize?: number;
}

/** Chunky rounded button with press animation. Returns a container (setDepth/setVisible etc. work). */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = opts.width ?? 300;
  const h = opts.height ?? 76;
  const color = opts.color ?? COLORS.red;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, h / 2.6);
  g.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2.6);
  g.fillStyle(0xffffff, 0.18).fillRoundedRect(-w / 2 + 8, -h / 2 + 5, w - 16, h / 2.6, h / 4);
  const t = scene.add
    .text(0, 0, label, txt(opts.fontSize ?? 32, opts.textColor ?? COLORS.white, { align: 'center' }))
    .setOrigin(0.5);
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => {
    scene.tweens.add({ targets: c, scale: 0.93, duration: 60, yoyo: true });
  });
  c.on('pointerup', () => {
    sfx('tap');
    onClick();
  });
  return c;
}

/** Rounded white panel, centered at x,y. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color = COLORS.cream) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.25).fillRoundedRect(x - w / 2, y - h / 2 + 8, w, h, 28);
  g.fillStyle(color, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 28);
  g.lineStyle(4, COLORS.navy, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 28);
  return g;
}

/** Burst of confetti at x,y. */
export function confetti(scene: Phaser.Scene, x: number, y: number, count = 60) {
  const colors = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.sky, COLORS.orange, 0xffffff];
  for (let i = 0; i < count; i++) {
    const r = scene.add
      .rectangle(x, y, Phaser.Math.Between(8, 14), Phaser.Math.Between(12, 20), Phaser.Utils.Array.GetRandom(colors))
      .setDepth(1000);
    const ang = Phaser.Math.FloatBetween(-Math.PI, 0);
    const dist = Phaser.Math.Between(150, 420);
    scene.tweens.add({
      targets: r,
      x: x + Math.cos(ang) * dist,
      y: y + Math.sin(ang) * dist + 500,
      angle: Phaser.Math.Between(-720, 720),
      alpha: 0,
      duration: Phaser.Math.Between(1200, 2000),
      ease: 'Cubic.easeIn',
      onComplete: () => r.destroy(),
    });
  }
}

/** Show a short floating text (e.g. "+1", "Autsch!") that rises and fades. */
export function floatText(scene: Phaser.Scene, x: number, y: number, s: string, color = COLORS.white, size = 36) {
  const t = scene.add.text(x, y, s, outlined(size, color)).setOrigin(0.5).setDepth(900);
  scene.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 800, onComplete: () => t.destroy() });
}
