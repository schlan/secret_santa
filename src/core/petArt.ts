import Phaser from 'phaser';
import { PETS, Pet, petById } from '../config/pets';

/**
 * Pet art.
 *  - Texture `head-<id>` (256x256) exists for every pet: either the real cut-out photo
 *    (public/assets/pets/<id>.png, loaded in Boot) or a generated cartoon placeholder.
 *  - createPet(): head on a simple cartoon body (big-head style), as a Container.
 *  - Generic textures: 'dot' (16px white circle), 'star' (32px white star), 'paw' (48px white paw).
 * Game code should ONLY reference these texture keys / helpers – never photo paths.
 */

export const HEAD = 256;
export const headKey = (id: string) => `head-${id}`;

export function preloadPetPhotos(scene: Phaser.Scene) {
  for (const p of PETS) if (p.photo) scene.load.image(headKey(p.id), `assets/pets/${p.id}.png`);
}

export function generatePetTextures(scene: Phaser.Scene) {
  for (const p of PETS) {
    if (!scene.textures.exists(headKey(p.id))) drawPlaceholderHead(scene, p);
  }
  generic(scene);
}

function drawPlaceholderHead(scene: Phaser.Scene, p: Pet) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const c = HEAD / 2;
  const R = 92;
  const dark = Phaser.Display.Color.IntegerToColor(p.color).darken(25).color;
  if (p.species === 'cat') {
    // ears
    g.fillStyle(p.color).fillTriangle(c - 88, c - 20, c - 70, c - 118, c - 18, c - 78);
    g.fillTriangle(c + 88, c - 20, c + 70, c - 118, c + 18, c - 78);
    g.fillStyle(0xf7a6b4).fillTriangle(c - 74, c - 36, c - 66, c - 96, c - 34, c - 72);
    g.fillTriangle(c + 74, c - 36, c + 66, c - 96, c + 34, c - 72);
    g.fillStyle(p.color).fillCircle(c, c + 6, R);
    // dolores is fat: chubby cheeks
    if (p.id === 'dolores') g.fillEllipse(c, c + 40, R * 2.25, R * 1.3);
    g.fillStyle(p.accent).fillEllipse(c, c + 44, 90, 60);
  } else {
    // floppy ears
    const earC = p.species === 'aussie' ? 0x2f2f36 : dark;
    g.fillStyle(earC).fillEllipse(c - 84, c + 4, 52, 120);
    g.fillEllipse(c + 84, c + 4, 52, 120);
    g.fillStyle(p.color).fillCircle(c, c, R);
    if (p.species === 'aussie') {
      // merle patches + white blaze
      g.fillStyle(0x2f2f36, 0.85).fillCircle(c - 46, c - 40, 30).fillCircle(c + 50, c - 30, 22).fillCircle(c + 20, c - 70, 14);
      g.fillStyle(0xffffff).fillRect(c - 12, c - R + 4, 24, 80);
    }
    g.fillStyle(p.accent).fillEllipse(c, c + 48, 104, 76);
  }
  // eyes
  const eyeY = p.species === 'cat' ? c - 4 : c - 10;
  g.fillStyle(0xffffff).fillCircle(c - 34, eyeY, 18).fillCircle(c + 34, eyeY, 18);
  g.fillStyle(p.species === 'cat' ? 0x2e7d32 : 0x3b2414).fillCircle(c - 32, eyeY + 2, 12).fillCircle(c + 36, eyeY + 2, 12);
  g.fillStyle(0x000000).fillCircle(c - 31, eyeY + 2, 6).fillCircle(c + 37, eyeY + 2, 6);
  g.fillStyle(0xffffff).fillCircle(c - 36, eyeY - 4, 4).fillCircle(c + 32, eyeY - 4, 4);
  // nose + mouth
  if (p.species === 'cat') {
    g.fillStyle(0xf06292).fillTriangle(c - 10, c + 28, c + 10, c + 28, c, c + 40);
    g.lineStyle(3, 0x333333).beginPath();
    g.moveTo(c, c + 40).lineTo(c - 12, c + 52).moveTo(c, c + 40).lineTo(c + 12, c + 52).strokePath();
    g.lineStyle(2, 0x333333, 0.7).beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(c + s * 30, c + 36).lineTo(c + s * 92, c + 26);
      g.moveTo(c + s * 30, c + 44).lineTo(c + s * 92, c + 46);
    }
    g.strokePath();
  } else {
    g.fillStyle(0x1a1a1a).fillEllipse(c, c + 30, 38, 26);
    g.fillStyle(0xef5b7a).fillRoundedRect(c - 13, c + 54, 26, 30, 12);
    g.lineStyle(3, 0x1a1a1a).beginPath();
    g.moveTo(c, c + 42).lineTo(c, c + 52).strokePath();
  }
  g.generateTexture(headKey(p.id), HEAD, HEAD);
  g.destroy();
}

function generic(scene: Phaser.Scene) {
  if (!scene.textures.exists('dot')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff).fillCircle(8, 8, 8).generateTexture('dot', 16, 16);
    g.destroy();
  }
  if (!scene.textures.exists('star')) {
    const g = scene.make.graphics({}, false);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 16 : 7;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(new Phaser.Math.Vector2(16 + Math.cos(a) * r, 16 + Math.sin(a) * r));
    }
    g.fillStyle(0xffffff).fillPoints(pts, true).generateTexture('star', 32, 32);
    g.destroy();
  }
  if (!scene.textures.exists('paw')) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff).fillEllipse(24, 32, 26, 20);
    g.fillCircle(10, 16, 6).fillCircle(19, 9, 6).fillCircle(29, 9, 6).fillCircle(38, 16, 6);
    g.generateTexture('paw', 48, 48);
    g.destroy();
  }
}

export interface PetOpts {
  /** head size in px (default 120). Body scales with it. */
  size?: number;
  /** show body (default true). false = head only, still in a container */
  body?: boolean;
}

/**
 * Big-head cartoon pet: container with (optional) body + head image.
 * Origin is the center of the head. Body hangs below/behind the head.
 * Handy members: container.getData('head') = the head Image, container.getData('body') = the body Graphics.
 */
export function createPet(scene: Phaser.Scene, id: string, x: number, y: number, opts: PetOpts = {}) {
  const p = petById(id);
  const size = opts.size ?? 120;
  const s = size / 120;
  const parts: Phaser.GameObjects.GameObject[] = [];
  let body: Phaser.GameObjects.Graphics | undefined;
  if (opts.body !== false) {
    body = scene.add.graphics();
    const fat = p.id === 'dolores' ? 1.35 : 1;
    const dog = p.species !== 'cat';
    const bw = (dog ? 110 : 90) * fat * s;
    const bh = (dog ? 64 : 58) * fat * s;
    const by = 52 * s;
    // tail
    body.lineStyle(14 * s, p.color, 1);
    body.beginPath();
    body.moveTo(bw * 0.45, by);
    body.lineTo(bw * 0.75, by - (dog ? 10 : 50) * s);
    body.strokePath();
    // legs
    body.fillStyle(Phaser.Display.Color.IntegerToColor(p.color).darken(15).color);
    for (const lx of [-0.32, -0.12, 0.14, 0.32]) body.fillRoundedRect(lx * bw - 8 * s, by + bh * 0.2, 16 * s, 34 * s, 7 * s);
    // torso + belly
    body.fillStyle(p.color).fillEllipse(0, by, bw, bh);
    body.fillStyle(p.accent, 0.9).fillEllipse(-bw * 0.08, by + bh * 0.15, bw * 0.55, bh * 0.5);
    parts.push(body);
  }
  const head = scene.add.image(0, 0, headKey(id)).setDisplaySize(size, size);
  parts.push(head);
  const c = scene.add.container(x, y, parts);
  c.setData('head', head);
  c.setData('body', body);
  c.setData('pet', p);
  return c;
}
