const KEYS = {
  PLAYER_ID: 'click_battle_player_id',
  USERNAME: 'click_battle_username',
  PERSONAL_BEST: 'click_battle_personal_best',
  MUTED: 'click_battle_muted',
  ACTIVE_ROOM: 'click_battle_active_room',
};

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreatePlayerId(): string {
  let id = sessionStorage.getItem(KEYS.PLAYER_ID);
  if (!id) {
    id = generateUuid();
    sessionStorage.setItem(KEYS.PLAYER_ID, id);
  }
  return id;
}

export function getSavedUsername(): string {
  return localStorage.getItem(KEYS.USERNAME) ?? '';
}

export function saveUsername(username: string): void {
  localStorage.setItem(KEYS.USERNAME, username);
}

export function getPersonalBest(): number {
  const val = Number(localStorage.getItem(KEYS.PERSONAL_BEST) ?? '0');
  return Number.isFinite(val) ? val : 0;
}

export function updatePersonalBest(score: number): boolean {
  const current = getPersonalBest();
  if (score > current) {
    localStorage.setItem(KEYS.PERSONAL_BEST, String(score));
    return true;
  }
  return false;
}

export function getMuted(): boolean {
  return localStorage.getItem(KEYS.MUTED) === 'true';
}

export function saveMuted(muted: boolean): void {
  localStorage.setItem(KEYS.MUTED, String(muted));
}

export function getActiveRoomCode(): string | null {
  return sessionStorage.getItem(KEYS.ACTIVE_ROOM);
}

export function saveActiveRoomCode(code: string | null): void {
  if (code) {
    sessionStorage.setItem(KEYS.ACTIVE_ROOM, code);
  } else {
    sessionStorage.removeItem(KEYS.ACTIVE_ROOM);
  }
}
