// Progress persistence in localStorage.

export type GiftChoice = 'boots' | 'diving';

interface SaveData {
  unlocked: boolean;
  introSeen: boolean;
  completed: string[];
  fails: Record<string, number>;
  choice?: GiftChoice;
  giftAccess?: boolean;
}

const KEY = 'heimweg-orth-v1';

function fresh(): SaveData {
  return { unlocked: false, introSeen: false, completed: [], fails: {} };
}

let data: SaveData = load();

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return fresh();
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore (private mode etc.) */
  }
}

export const Save = {
  get unlocked() { return data.unlocked; },
  set unlocked(v: boolean) { data.unlocked = v; persist(); },
  get introSeen() { return data.introSeen; },
  set introSeen(v: boolean) { data.introSeen = v; persist(); },
  get giftAccess() { return !!data.giftAccess; },
  set giftAccess(v: boolean) { data.giftAccess = v; persist(); },
  /** scene shown after the last station: the present choice for Stephi, the family finale for everyone else */
  get endScene() { return data.giftAccess ? 'Reveal' : 'Finale'; },
  get choice() { return data.choice; },
  set choice(v: GiftChoice | undefined) { data.choice = v; persist(); },

  isCompleted(id: string) { return data.completed.includes(id); },
  complete(id: string) {
    if (!data.completed.includes(id)) data.completed.push(id);
    persist();
  },
  completedCount() { return data.completed.length; },

  fails(id: string) { return data.fails[id] ?? 0; },
  addFail(id: string) { data.fails[id] = (data.fails[id] ?? 0) + 1; persist(); return data.fails[id]; },

  reset() { const g = data.giftAccess; data = fresh(); data.giftAccess = g; persist(); },
  /** debug: mark given stations as completed */
  completeAll(ids: string[]) { data.unlocked = true; data.introSeen = true; data.completed = [...ids]; persist(); },
};
