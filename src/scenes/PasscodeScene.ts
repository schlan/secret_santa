import Phaser from 'phaser';
import { GAME_W, GAME_H, PASSCODES, BLEED, VIEW } from '../config/settings';
import { createPet } from '../core/petArt';
import { COLORS, FONT, button, confetti, outlined, panel, txt } from '../core/ui';
import { Save } from '../core/save';
import { sfx } from '../core/sfx';

/** Start screen: festive title, snow, Dolores peeking from below and a real DOM text input for the passcode. */
export class PasscodeScene extends Phaser.Scene {
  private input_: HTMLInputElement | null = null;
  private resizeFn = () => this.placeInput();
  private errorText!: Phaser.GameObjects.Text;
  private done = false;

  constructor() {
    super('Passcode');
  }

  create() {
    this.done = false;
    this.input_ = null;
    const cx = GAME_W / 2;

    // night sky
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x14243f, 0x14243f, 0x457b9d, 0x457b9d, 1);
    bg.fillRect(BLEED.x, BLEED.y, BLEED.w, BLEED.h);
    for (let i = 0; i < 40; i++) {
      const s = this.add
        .image(Phaser.Math.Between(10, GAME_W - 10), Phaser.Math.Between(20, 700), 'star')
        .setScale(Phaser.Math.FloatBetween(0.2, 0.5))
        .setAlpha(Phaser.Math.FloatBetween(0.3, 0.9));
      this.tweens.add({ targets: s, alpha: 0.2, duration: Phaser.Math.Between(700, 1800), yoyo: true, repeat: -1, delay: i * 40 });
    }
    this.add.circle(450, 120, 38, 0xfff4c2, 0.95);

    // string of Christmas lights
    const lights = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.sky, COLORS.orange];
    const wire = this.add.graphics();
    wire.lineStyle(3, 0x0b1626, 1).beginPath().moveTo(0, 30);
    for (let x = 0; x <= GAME_W; x += 20) wire.lineTo(x, 32 + Math.sin((x / GAME_W) * Math.PI * 4) * 12);
    wire.strokePath();
    for (let i = 0; i < 14; i++) {
      const x = 20 + i * 38;
      const y = 40 + Math.sin((x / GAME_W) * Math.PI * 4) * 12;
      const b = this.add.image(x, y, 'dot').setTint(lights[i % lights.length]).setScale(1.1);
      this.tweens.add({ targets: b, alpha: 0.35, duration: 600 + (i % 3) * 250, yoyo: true, repeat: -1, delay: i * 90 });
    }

    // title
    const title = this.add.text(cx, 190, 'Heimweg nach Orth', outlined(54, COLORS.white, COLORS.navy)).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.04, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(cx, 262, 'Ein Weihnachtsspiel für Stephi', outlined(28, COLORS.yellow)).setOrigin(0.5);

    // prompt
    panel(this, cx, 440, 480, 130, COLORS.cream);
    this.add
      .text(cx, 440, 'Wie heißt die dickste Katze der Welt?', txt(30, COLORS.navy, { align: 'center', wordWrap: { width: 420 } }))
      .setOrigin(0.5);

    button(this, cx, 700, 'Los geht’s!', () => this.submit(), { color: COLORS.green, width: 320 });
    this.errorText = this.add.text(cx, 790, '', outlined(30, COLORS.yellow, COLORS.red)).setOrigin(0.5).setDepth(5);

    // Dolores peeking from below the snow hill
    const dolores = createPet(this, 'dolores', cx, 1000, { size: 270, body: false }).setDepth(2);
    this.tweens.add({ targets: dolores, y: 982, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const hill = this.add.graphics().setDepth(3);
    hill.fillStyle(0xffffff, 1).fillEllipse(cx, 1160, 760, 240);
    hill.fillStyle(0xd9622b, 1).fillEllipse(cx - 62, 1046, 62, 36).fillEllipse(cx + 62, 1046, 62, 36);
    hill.fillStyle(0xf6b98a, 1).fillCircle(cx - 74, 1042, 6).fillCircle(cx - 62, 1038, 6).fillCircle(cx - 50, 1042, 6);
    hill.fillCircle(cx + 50, 1042, 6).fillCircle(cx + 62, 1038, 6).fillCircle(cx + 74, 1042, 6);

    // snow
    this.add
      .particles(0, 0, 'dot', {
        x: { min: 0, max: GAME_W },
        y: -10,
        lifespan: 9000,
        speedY: { min: 50, max: 110 },
        speedX: { min: -25, max: 25 },
        scale: { min: 0.15, max: 0.55 },
        alpha: { min: 0.5, max: 0.95 },
        frequency: 110,
        quantity: 1,
      })
      .setDepth(4);
    this.cameras.main.fadeIn(400);

    // DOM input
    const el = document.createElement('input');
    el.type = 'text';
    el.autocomplete = 'off';
    el.autocapitalize = 'off';
    el.spellcheck = false;
    el.enterKeyHint = 'go';
    el.placeholder = 'Name eingeben …';
    el.setAttribute('autocorrect', 'off');
    el.maxLength = 40;
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.submit();
    });
    el.addEventListener('input', () => this.errorText.setText(''));
    document.body.appendChild(el);
    this.input_ = el;
    this.placeInput();
    this.events.on('view-resize', this.resizeFn);
    window.addEventListener('resize', this.resizeFn);
    window.visualViewport?.addEventListener('resize', this.resizeFn);
    this.scale.on('resize', this.resizeFn);
    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());
  }

  /** Position and style the DOM input over the canvas (game coords 270,580, 410x76). */
  private placeInput() {
    const el = this.input_;
    if (!el) return;
    const r = this.game.canvas.getBoundingClientRect();
    const k = r.width / VIEW.w;
    const w = 410 * k;
    const h = 76 * k;
    const st = el.style;
    st.position = 'fixed';
    st.zIndex = '10';
    st.boxSizing = 'border-box';
    st.left = `${r.left + (VIEW.offX + GAME_W / 2) * k - w / 2}px`;
    st.top = `${r.top + (VIEW.offY + 580) * k - h / 2}px`;
    st.width = `${w}px`;
    st.height = `${h}px`;
    st.fontFamily = FONT;
    st.fontWeight = '600';
    st.fontSize = `${32 * k}px`;
    st.textAlign = 'center';
    st.color = '#1d3557';
    st.background = '#f1faee';
    st.border = `${4 * k}px solid #1d3557`;
    st.borderRadius = `${38 * k}px`;
    st.outline = 'none';
    st.boxShadow = `0 ${6 * k}px 0 rgba(0,0,0,0.25)`;
    st.padding = `0 ${16 * k}px`;
  }

  private submit() {
    if (this.done || !this.input_) return;
    const v = this.input_.value.trim().toLowerCase();
    if (PASSCODES.some((p) => p.trim().toLowerCase() === v)) {
      this.done = true;
      Save.unlocked = true;
      sfx('win');
      confetti(this, GAME_W / 2, 500, 70);
      this.errorText.setText('Richtig! Servus daham!').setColor('#ffffff');
      this.input_.blur();
      this.time.delayedCall(900, () => {
        this.cleanup();
        this.scene.start('Intro');
      });
    } else {
      sfx('bad');
      this.errorText.setText('Falsch! Dolores ist beleidigt.');
      this.cameras.main.shake(200, 0.008);
      this.input_.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-14px)' },
          { transform: 'translateX(14px)' },
          { transform: 'translateX(-10px)' },
          { transform: 'translateX(10px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 360 },
      );
      this.input_.select();
    }
  }

  private cleanup() {
    window.removeEventListener('resize', this.resizeFn);
    window.visualViewport?.removeEventListener('resize', this.resizeFn);
    this.scale.off('resize', this.resizeFn);
    this.events.off('view-resize', this.resizeFn);
    if (this.input_) {
      this.input_.remove();
      this.input_ = null;
    }
  }
}
