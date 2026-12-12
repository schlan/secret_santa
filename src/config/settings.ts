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
