// The route through Orth an der Donau. Order = unlock order. The last one is home.
// mapX / mapY are positions in the map world (MAP_W x MAP_H), see MapScene.

import ORTH from './orthMap.json';

export const MAP_W = 540;
/** map height comes from the generated cartoon map (tools/build_map.py) */
export const MAP_H: number = ORTH.H;

export interface Station {
  id: string;
  /** Phaser scene key of the mini game */
  scene: string;
  name: string;
  /** pet that hosts / tells the story */
  host: string;
  /** short story told by the host on the title card (German) */
  story: string;
  /** how to play – max 2 short lines (German) */
  howto: string;
  mapX: number;
  mapY: number;
}

export const STATIONS: Station[] = [
  {
    id: 'einfahrt', scene: 'G_Memory', name: 'Ankunft am Donauufer', host: 'dolores',
    story: 'Servus Stephi! Du bist an der Donau angekommen – willkommen in Orth! Bevor’s heimgeht: Weißt du überhaupt noch, wer wer ist?',
    howto: 'Dreh immer zwei Karten um und finde alle Paare.',
    mapX: 150, mapY: 1785,
  },
  {
    id: 'donaustrand', scene: 'G_Fetch', name: 'Donaustrand beim Uferhaus', host: 'abby',
    story: 'Bälle! Würstel! Bälle! Fang alles, was vom Himmel fällt – aber nur keinen Kübel Badewasser!',
    howto: 'Zieh den Hund nach links und rechts. Fang Bälle und Würstel.',
    mapX: 420, mapY: 1770,
  },
  {
    id: 'damm', scene: 'G_Run', name: 'Hochwasserschutzdamm', host: 'aussie',
    story: 'G’day! Ich bin Timmy – ein Aussie, so wie du! Lauf mit mir den Damm entlang, aber pass auf, was da so herumliegt.',
    howto: 'Tippe zum Springen. Zweimal tippen = Doppelsprung.',
    mapX: 362, mapY: 1563,
  },
  {
    id: 'schlossinsel', scene: 'G_Herd', name: 'Schlossinsel in der Au', host: 'aussie',
    story: 'Die Katzen sind in der Au ausgebüxt! Ich bin ein Hütehund – hilf mir, alle einzusammeln.',
    howto: 'Wische, um die Richtung zu ändern. Nicht in die Katzenschlange laufen!',
    mapX: 134, mapY: 1257,
  },
  {
    id: 'schloss', scene: 'G_Flappy', name: 'Schloss Orth', host: 'dolores',
    story: 'Ich will aufs Schloss! Aber ich bin ein bissl … rund. Hilf mir zwischen den Türmen durchzufliegen!',
    howto: 'Tippe, damit Dolores flattert. Nicht die Türme berühren!',
    mapX: 118, mapY: 1000,
  },
  {
    id: 'kirche', scene: 'G_Slide', name: 'Pfarrkirche', host: 'jamie',
    story: 'Beim Pfarrer hängt ein Familienfoto – aber jemand hat es durcheinandergebracht. (Ich war’s nicht.)',
    howto: 'Schieb die Teile, bis das Bild wieder stimmt.',
    mapX: 318, mapY: 1060,
  },
  {
    id: 'hauptplatz', scene: 'G_Whack', name: 'Am Markt', host: 'lucy',
    story: 'Die Katzen verstecken sich in den Blumentrögen am Markt. Erwisch sie alle – aber lass die Hunde in Ruh!',
    howto: 'Tippe die Katzen an. Hunde nicht antippen!',
    mapX: 342, mapY: 805,
  },
  {
    id: 'greissler', scene: 'G_Shell', name: 'Beim Greißler', host: 'frieda',
    story: 'Beim Greißler in der Neusiedlzeile gibt’s neue Kartons. Und was machen Katzen mit Kartons? Genau. Finde mich!',
    howto: 'Merk dir, unter welchem Karton die Katze ist, und folge ihm.',
    mapX: 428, mapY: 578,
  },
  {
    id: 'daham', scene: 'G_Breakout', name: 'Neusiedlzeile 62', host: 'dolores',
    story: 'Endlich daham! Der Christbaum steht. Und was macht eine Katze mit einem Christbaum? Abräumen!',
    howto: 'Zieh Dolores hin und her und schupf das Wollknäuel zu den Kugeln.',
    mapX: 420, mapY: 335,
  },
];

// Station badge positions come from the generated map (real locations in Orth); mapX/mapY above are fallbacks.
const POS = ORTH.stations as Record<string, { x: number; y: number }>;
for (const s of STATIONS) {
  const p = POS[s.id];
  if (p) {
    s.mapX = p.x;
    s.mapY = p.y;
  }
}

export const stationById = (id: string): Station => {
  const s = STATIONS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown station ${id}`);
  return s;
};
export const LAST_STATION = STATIONS[STATIONS.length - 1].id;
