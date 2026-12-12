import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config/settings';
import { STATIONS, stationById } from '../config/stations';
import { petById } from '../config/pets';
import { createPet } from '../core/petArt';
import { COLORS, button, outlined, panel, txt } from '../core/ui';
import { Save } from '../core/save';

/** Title card shown before each mini game: station name, host pet with speech bubble, how-to, start button. */
export class StationIntroScene extends Phaser.Scene {
  private stationId!: string;
  constructor() {
    super('StationIntro');
  }
  init(data: { stationId: string }) {
    this.stationId = data.stationId;
  }
  create() {
    const st = stationById(this.stationId);
    const idx = STATIONS.indexOf(st) + 1;
    const host = petById(st.host);
    this.cameras.main.setBackgroundColor(COLORS.sky);
    // sunburst background
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.25);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.fillTriangle(GAME_W / 2, 380, GAME_W / 2 + Math.cos(a) * 900, 380 + Math.sin(a) * 900, GAME_W / 2 + Math.cos(a + 0.2) * 900, 380 + Math.sin(a + 0.2) * 900);
    }
    this.add.text(GAME_W / 2, 90, idx === STATIONS.length ? 'Letzte Station' : `Station ${idx}`, outlined(30, COLORS.yellow)).setOrigin(0.5);
    this.add.text(GAME_W / 2, 145, st.name, outlined(44)).setOrigin(0.5);

    const pet = createPet(this, host.id, GAME_W / 2, 360, { size: 200 });
    this.tweens.add({ targets: pet, y: 345, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // speech bubble
    panel(this, GAME_W / 2, 640, 480, 230, COLORS.white);
    this.add.text(GAME_W / 2 - 220, 545, host.name + ':', txt(24, COLORS.red)).setOrigin(0, 0);
    this.add.text(GAME_W / 2, 655, st.story, txt(25, COLORS.dark, { align: 'center', wordWrap: { width: 430 } })).setOrigin(0.5);

    this.add.text(GAME_W / 2, 815, '🎮 ' + st.howto, txt(24, COLORS.navy, { align: 'center', wordWrap: { width: 460 } })).setOrigin(0.5);

    const replay = Save.isCompleted(st.id);
    button(this, GAME_W / 2, 940, replay ? 'Nochmal spielen' : 'Los geht’s!', () => this.scene.start(st.scene, { stationId: st.id }), {
      color: COLORS.green,
      width: 340,
    });
    const back = this.add.text(GAME_W / 2, 1030, 'zurück zur Karte', txt(22, COLORS.navy)).setOrigin(0.5).setInteractive();
    back.on('pointerup', () => this.scene.start('Map'));
  }
}
