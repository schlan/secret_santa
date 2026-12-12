import Phaser from 'phaser';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import { VIEW, computeView } from './config/settings';
import { unlockAudio } from './core/sfx';
import { BootScene } from './scenes/BootScene';
import { PasscodeScene } from './scenes/PasscodeScene';
import { IntroScene } from './scenes/IntroScene';
import { MapScene } from './scenes/MapScene';
import { StationIntroScene } from './scenes/StationIntroScene';
import { RevealScene } from './scenes/RevealScene';
import { FinaleScene } from './scenes/FinaleScene';
import { MemoryGame } from './games/MemoryGame';
import { FlappyGame } from './games/FlappyGame';
import { FetchGame } from './games/FetchGame';
import { WhackGame } from './games/WhackGame';
import { RunGame } from './games/RunGame';
import { HerdGame } from './games/HerdGame';
import { SlideGame } from './games/SlideGame';
import { ShellGame } from './games/ShellGame';
import { BreakoutGame } from './games/BreakoutGame';

async function start() {
  // make sure the font is ready before Phaser renders text
  try {
    await Promise.all([document.fonts.load('600 32px Fredoka'), document.fonts.load('500 32px Fredoka')]);
  } catch {
    /* fall back to system font */
  }
  computeView();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW.w,
    height: VIEW.h,
    backgroundColor: '#1d3557',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    input: { activePointers: 2 },
    scene: [
      BootScene, PasscodeScene, IntroScene, MapScene, StationIntroScene, RevealScene, FinaleScene,
      MemoryGame, FlappyGame, FetchGame, WhackGame, RunGame, HerdGame, SlideGame, ShellGame, BreakoutGame,
    ],
  });
  // centre the design area in the (possibly bigger) canvas in every scene
  const centre = (sc: Phaser.Scene) => {
    const cam = sc.cameras?.main;
    if (!cam) return;
    cam.setViewport(0, 0, VIEW.w, VIEW.h);
    if (sc.sys.settings.key === 'Map') return; // the map positions its own camera
    cam.setScroll(-VIEW.offX, -VIEW.offY);
  };
  game.events.once(Phaser.Core.Events.READY, () => {
    for (const sc of game.scene.getScenes(false)) {
      sc.sys.events.on(Phaser.Scenes.Events.CREATE, () => centre(sc));
    }
  });
  let resizeT = 0;
  const onResize = () => {
    clearTimeout(resizeT);
    resizeT = window.setTimeout(() => {
      const oldW = VIEW.w;
      const oldH = VIEW.h;
      computeView();
      if (VIEW.w === oldW && VIEW.h === oldH) return;
      game.scale.setGameSize(VIEW.w, VIEW.h);
      for (const sc of game.scene.getScenes(true)) {
        centre(sc);
        sc.events.emit('view-resize');
      }
    }, 150);
  };
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);

  const unlock = () => unlockAudio();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('touchend', unlock);

  // On phones: go fullscreen + lock portrait on the first tap (browsers require a user gesture).
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const standalone = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if (isTouch && !standalone) {
    const goFull = async () => {
      window.removeEventListener('pointerup', goFull);
      try {
        await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
        await (screen.orientation as any)?.lock?.('portrait');
      } catch {
        /* not supported – fine */
      }
    };
    window.addEventListener('pointerup', goFull);
  }

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

start();
