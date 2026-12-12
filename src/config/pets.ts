// The pets of Neusiedlzeile 62.
// To swap a placeholder for a real photo: put a square, background-removed PNG at
// public/assets/pets/<id>.png and set `photo: true`. Nothing else in the code needs to change.

export type Species = 'cat' | 'golden' | 'aussie';

export interface Pet {
  id: string;
  name: string;
  species: Species;
  /** main fur colour of the placeholder / cartoon body */
  color: number;
  /** secondary colour (muzzle, belly, patches) */
  accent: number;
  /** one-line fun fact (German), shown e.g. in the memory game */
  trait: string;
  /** true once public/assets/pets/<id>.png exists */
  photo?: boolean;
}

export const PETS: Pet[] = [
  { id: 'dolores', name: 'Dolores', species: 'cat', color: 0xd98a3d, accent: 0xfaf3ea, trait: '', photo: true },
  { id: 'johnny', name: 'Johnny', species: 'cat', color: 0x9c8466, accent: 0xd9c9b0, trait: '', photo: true },
  { id: 'lucy', name: 'Lucy', species: 'cat', color: 0x8a8178, accent: 0xf4f1ec, trait: '', photo: true },
  { id: 'ruby', name: 'Ruby', species: 'cat', color: 0x3a2e2b, accent: 0x9a6a4a, trait: '', photo: true },
  { id: 'frieda', name: 'Frieda', species: 'cat', color: 0xf4f1ec, accent: 0x5a5a5a, trait: '', photo: true },
  { id: 'mia', name: 'Mia', species: 'cat', color: 0xf4f2ee, accent: 0xbdbdbd, trait: '', photo: true },
  { id: 'manny', name: 'Manny', species: 'cat', color: 0x7a756d, accent: 0xc9c2b5, trait: '', photo: true },
  { id: 'pommy', name: 'Pommy', species: 'cat', color: 0x6e6355, accent: 0xb5a58c, trait: '', photo: true },
  { id: 'abby', name: 'Abby', species: 'golden', color: 0xeedcbc, accent: 0xf8efdc, trait: '', photo: true },
  { id: 'jamie', name: 'Jamie', species: 'golden', color: 0xe6cfa0, accent: 0xf5e6c4, trait: '', photo: true },
  { id: 'aussie', name: 'Timmy', species: 'aussie', color: 0x262626, accent: 0xffffff, trait: '', photo: true },
];

export const CATS = PETS.filter((p) => p.species === 'cat');
export const DOGS = PETS.filter((p) => p.species !== 'cat');
export const petById = (id: string): Pet => {
  const p = PETS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown pet ${id}`);
  return p;
};
