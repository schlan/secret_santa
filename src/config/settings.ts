// Global settings – things the giver may want to change.

export const GAME_W = 540;
export const GAME_H = 1080;

/** Passcode on the first screen (case-insensitive, trimmed). TODO: decide with Seb. */
export const PASSCODES = ['dolores'];

/** Phone number for the WhatsApp button on the final screen, international format without + or spaces. TODO */
export const WHATSAPP_NUMBER = '';

/** Failed attempts after which a game switches to easy mode. */
export const EASY_AFTER = 3;
/** Failed attempts after which a game offers to skip. */
export const SKIP_AFTER = 8;

/** Personal message on the final screen. TODO: Seb's own words. */
export const FINAL_MESSAGE =
  'Frohe Weihnachten, Stephi! Wir vermissen dich daham. Dolores lässt ausrichten: Sie hat dein Bett warmgehalten.';

/** Set to true once public/assets/photos/family.jpg exists (used by the sliding puzzle). */
export const HAS_FAMILY_PHOTO = false;

/**
 * Secret gift link: only a visit with ?fuer=<GIFT_KEY> unlocks the present choice (remembered on that device).
 * Everyone else gets the family finale without presents. Stephi's link: <site>/?fuer=<GIFT_KEY>
 */
export const GIFT_KEY = 'oANpbAJwv1XI';

// ---------------------------------------------------------------------------------------------
// Full-screen layout. Every scene is designed for the GAME_W × GAME_H area. The canvas is made
// as big as needed to fill the phone screen exactly: the design area sits in the middle, and the
// extra strip (left/right on wide screens, top/bottom on tall ones) shows the scene's extended
// background. VIEW is updated on resize (see main.ts).
/** a rectangle generous enough to cover any visible area, in design coordinates */
export const BLEED = { x: -160, y: -200, w: GAME_W + 320, h: GAME_H + 400 };

export const VIEW = { w: GAME_W, h: GAME_H, offX: 0, offY: 0 };

export function computeView() {
  const vv = window.visualViewport;
  const sw = vv?.width || window.innerWidth || GAME_W;
  const sh = vv?.height || window.innerHeight || GAME_H;
  const aspect = sh / sw;
  let w = GAME_W;
  let h = GAME_H;
  if (aspect >= GAME_H / GAME_W) h = Math.round(Math.min(GAME_W * aspect, 1320));
  else w = Math.round(Math.min(GAME_H / aspect, GAME_W + 2 * 110));
  VIEW.w = w;
  VIEW.h = h;
  VIEW.offX = Math.round((w - GAME_W) / 2);
  VIEW.offY = Math.round((h - GAME_H) / 2);
  return VIEW;
}
