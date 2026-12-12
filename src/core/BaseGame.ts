import Phaser from 'phaser';
import { GAME_W, GAME_H, EASY_AFTER, SKIP_AFTER } from '../config/settings';
import { stationById, LAST_STATION, Station } from '../config/stations';
import { Save } from './save';
import { sfx } from './sfx';
import { COLORS, button, confetti, outlined, panel, txt } from './ui';

export interface GameData {
  stationId: string;
}

/**
 * Base class for every mini game.
 *
 * Contract for subclasses:
 *  - constructor: super('G_Xxx')  (key must match stations.ts)
 *  - implement create(): build the game. Call this.addHud() early.
 *  - read this.easy (true after EASY_AFTER fails) to make the game easier.
 *  - call this.winGame() exactly once on success, this.loseGame('reason') on failure.
 *    After that, stop your own game logic (check this.ended in update()).
 *  - do NOT override init() without calling super.init(data).
 *  - Retrying = the scene restarts, so create() must fully reset state (don't rely on constructor fields).
 */
export abstract class BaseGame extends Phaser.Scene {
  protected station!: Station;
  protected easy = false;
  protected ended = false;
  protected readonly W = GAME_W;
  protected readonly H = GAME_H;
  private hudText?: Phaser.GameObjects.Text;

  init(data: GameData) {
    this.station = stationById(data.stationId);
    this.easy = Save.fails(this.station.id) >= EASY_AFTER;
    this.ended = false;
    this.hudText = undefined;
  }

  /** Top bar: back-to-map button (left), station name, optional status text (right). Depth 500. */
  protected addHud(status = '') {
    const bar = this.add.rectangle(GAME_W / 2, 38, GAME_W, 76, COLORS.navy, 0.55).setDepth(500);
    bar.setScrollFactor(0);
    const back = this.add
      .text(18, 38, '‹ Karte', outlined(26))
      .setOrigin(0, 0.5)
      .setDepth(501)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    back.on('pointerup', () => {
      if (this.ended) return;
      sfx('tap');
      this.scene.start('Map');
    });
    this.hudText = this.add
      .text(GAME_W - 18, 38, status, outlined(28))
      .setOrigin(1, 0.5)
      .setDepth(501)
      .setScrollFactor(0);
    if (this.easy) {
      this.add.text(GAME_W / 2, 92, 'Leichter Modus', outlined(18, COLORS.yellow)).setOrigin(0.5).setDepth(501).setScrollFactor(0);
    }
  }

  /** Update the right-hand HUD text, e.g. "7 / 15". */
  protected setStatus(s: string) {
    this.hudText?.setText(s);
  }

  protected winGame(message = 'Geschafft!') {
    if (this.ended) return;
    this.ended = true;
    this.physics?.world?.pause();
    Save.complete(this.station.id);
    sfx('win');
    this.time.delayedCall(300, () => {
      confetti(this, GAME_W / 2, GAME_H / 2);
      this.showOverlay(message, this.station.id === LAST_STATION ? 'Und jetzt …?' : 'Station geschafft!', [
        {
          label: 'Weiter',
          color: COLORS.green,
          cb: () =>
            this.station.id === LAST_STATION
              ? this.scene.start(Save.endScene)
              : this.scene.start('Map', { justCompleted: this.station.id }),
        },
      ]);
    });
  }

  protected loseGame(reason = 'Hoppala!') {
    if (this.ended) return;
    this.ended = true;
    this.physics?.world?.pause();
    const fails = Save.addFail(this.station.id);
    sfx('lose');
    let sub = 'Probier’s gleich nochmal!';
    if (fails === EASY_AFTER) sub = 'Dolores hat Mitleid:\nab jetzt geht’s leichter.';
    const buttons: { label: string; color: number; cb: () => void }[] = [
      { label: 'Nochmal', color: COLORS.red, cb: () => this.scene.restart({ stationId: this.station.id }) },
    ];
    if (fails >= SKIP_AFTER) {
      buttons.push({
        label: 'Überspringen',
        color: COLORS.blue,
        cb: () => {
          Save.complete(this.station.id);
          this.station.id === LAST_STATION
            ? this.scene.start(Save.endScene)
            : this.scene.start('Map', { justCompleted: this.station.id });
        },
      });
    }
    this.time.delayedCall(400, () => this.showOverlay(reason, sub, buttons));
  }

  private showOverlay(title: string, sub: string, buttons: { label: string; color: number; cb: () => void }[]) {
    const D = 2000;
    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x000000, 0.5).setDepth(D).setScrollFactor(0).setInteractive();
    const ph = 300 + buttons.length * 95;
    panel(this, GAME_W / 2, GAME_H / 2, 440, ph).setDepth(D + 1).setScrollFactor(0);
    const top = GAME_H / 2 - ph / 2;
    this.add.text(GAME_W / 2, top + 70, title, txt(title.length > 18 ? 34 : 44, COLORS.navy, { align: 'center', wordWrap: { width: 400 } })).setOrigin(0.5).setDepth(D + 2).setScrollFactor(0);
    this.add
      .text(GAME_W / 2, top + 150, sub, txt(26, COLORS.dark, { align: 'center', wordWrap: { width: 380 } }))
      .setOrigin(0.5)
      .setDepth(D + 2)
      .setScrollFactor(0);
    buttons.forEach((b, i) => {
      button(this, GAME_W / 2, top + 250 + i * 95, b.label, b.cb, { color: b.color })
        .setDepth(D + 3)
        .setScrollFactor(0);
    });
  }
}
