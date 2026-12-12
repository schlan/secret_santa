import Phaser from 'phaser';
import { generatePetTextures, preloadPetPhotos } from '../core/petArt';
import { Save } from '../core/save';
import { STATIONS } from '../config/stations';
import { COLORS, outlined } from '../core/ui';
import { HAS_FAMILY_PHOTO, GIFT_KEY } from '../config/settings';

/**
 * Loads assets, generates placeholder textures, handles debug URL params:
 *   ?reset=1        wipe progress
 *   ?debug=1        unlock everything (all stations playable, passcode skipped)
 *   ?scene=G_Flappy  jump straight into a scene (with debug); station is looked up automatically
 *   ?walk=damm      (with debug) test the walk from that station to the next
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const t = this.add.text(270, 540, 'Lade …', outlined(32)).setOrigin(0.5);
    this.load.on('progress', (v: number) => t.setText(`Lade … ${Math.round(v * 100)}%`));
    preloadPetPhotos(this);
    if (HAS_FAMILY_PHOTO) this.load.image('family', 'assets/photos/family.jpg');
  }

  create() {
    generatePetTextures(this);
    this.cameras.main.setBackgroundColor(COLORS.navy);
    const q = new URLSearchParams(location.search);
    if (q.has('reset')) Save.reset();
    if (q.get('fuer') === GIFT_KEY) Save.giftAccess = true;
    if (q.has('familie')) Save.giftAccess = false; // testing: back to family mode
    if (q.has('fuer') || q.has('familie')) history.replaceState(null, '', location.pathname); // keep the secret out of the address bar
    if (q.has('debug')) {
      this.registry.set('debug', true);
      Save.unlocked = true;
      Save.introSeen = true;
    }
    // debug: ?debug=1&walk=<stationId> – mark everything up to that station done and play the walk to the next one
    const walk = q.get('walk');
    if (walk && this.registry.get('debug')) {
      const i = STATIONS.findIndex((s) => s.id === walk);
      if (i >= 0) {
        Save.completeAll(STATIONS.slice(0, i + 1).map((s) => s.id));
        this.scene.start('Map', { justCompleted: walk });
        return;
      }
    }
    const sceneParam = q.get('scene');
    if (sceneParam && this.registry.get('debug')) {
      const st = STATIONS.find((s) => s.scene === sceneParam);
      this.scene.start(sceneParam, st ? { stationId: st.id } : {});
      return;
    }
    if (!Save.unlocked) this.scene.start('Passcode');
    else if (!Save.introSeen) this.scene.start('Intro');
    else this.scene.start('Map');
  }
}
