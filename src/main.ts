import Phaser from 'phaser';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import { GAME_W, GAME_H } from './config/settings';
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
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#1d3557',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    input: { activePointers: 2 },
    scene: [
      BootScene, PasscodeScene, IntroScene, MapScene, StationIntroScene, RevealScene, FinaleScene,
      MemoryGame, FlappyGame, FetchGame, WhackGame, RunGame, HerdGame, SlideGame, ShellGame, BreakoutGame,
    ],
  });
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
