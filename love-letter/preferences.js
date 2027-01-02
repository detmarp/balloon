import { AVATAR_COUNT, AVATAR_STYLES, DEFAULT_AVATAR_STYLE } from './avatars.js';
import { DECK_STYLES, DEFAULT_DECK_STYLE } from './decks.js';

const DEFAULT_STORAGE_KEY = 'love-letter:save';
let memoryPrefs = null;

function readBlob(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return null;
  }
}

function writeBlob(storageKey, blob) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(blob));
    return true;
  } catch {
    return false;
  }
}

export function loadPreferences(pulsar) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  const blob = readBlob(key);
  const stored = blob && blob.preferences && typeof blob.preferences === 'object'
    ? blob.preferences
    : memoryPrefs || {};
  const players = [2, 3, 4].includes(stored.players) ? stored.players : 2;
  const hasAvatar = Number.isInteger(stored.avatar) && stored.avatar >= 0 && stored.avatar < AVATAR_COUNT;
  const avatar = hasAvatar ? stored.avatar : Math.floor(Math.random() * AVATAR_COUNT);
  const validStyles = AVATAR_STYLES.map((s) => s.id);
  const avatarStyle = validStyles.includes(stored.avatarStyle) ? stored.avatarStyle : DEFAULT_AVATAR_STYLE;
  const validDeckStyles = DECK_STYLES.map((s) => s.id);
  const deckStyle = validDeckStyles.includes(stored.deckStyle) ? stored.deckStyle : DEFAULT_DECK_STYLE;
  const manualOpponents = Boolean(stored.manualOpponents);
  const showCardValues = Boolean(stored.showCardValues);
  const endGameAtOne = Boolean(stored.endGameAtOne);
  return { players, avatar, hadSavedAvatar: hasAvatar, avatarStyle, deckStyle, manualOpponents, showCardValues, endGameAtOne };
}

export function savePreferences(pulsar, patch) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  const blob = readBlob(key);
  const current = blob && blob.preferences && typeof blob.preferences === 'object'
    ? blob.preferences
    : memoryPrefs || {};
  const next = { ...current, ...patch };
  memoryPrefs = next;
  if (blob) {
    blob.preferences = next;
    writeBlob(key, blob);
  }
  return next;
}

let memoryCurrent = null;

export function loadCurrentGame(pulsar) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  const blob = readBlob(key);
  if (blob && blob.current && typeof blob.current === 'object') {
    return blob.current;
  }
  return memoryCurrent;
}

export function saveCurrentGame(pulsar, current) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  memoryCurrent = current;
  const blob = readBlob(key);
  if (blob) {
    if (current === null || current === undefined) {
      delete blob.current;
    } else {
      blob.current = current;
    }
    writeBlob(key, blob);
  }
  return current;
}

function emptyRecord() {
  return { wins: 0, losses: 0, streak: 0 };
}

function normalizeRecord(rec) {
  if (!rec || typeof rec !== 'object') return emptyRecord();
  return {
    wins: Number.isInteger(rec.wins) && rec.wins >= 0 ? rec.wins : 0,
    losses: Number.isInteger(rec.losses) && rec.losses >= 0 ? rec.losses : 0,
    streak: Number.isInteger(rec.streak) ? rec.streak : 0,
  };
}

function applyResult(rec, didWin) {
  const cur = normalizeRecord(rec);
  if (didWin) {
    return {
      wins: cur.wins + 1,
      losses: cur.losses,
      streak: cur.streak >= 0 ? cur.streak + 1 : 1,
    };
  }
  return {
    wins: cur.wins,
    losses: cur.losses + 1,
    streak: cur.streak <= 0 ? cur.streak - 1 : -1,
  };
}

let memoryStats = null;

export function loadStats(pulsar) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  const blob = readBlob(key);
  const stored = blob && blob.stats && typeof blob.stats === 'object'
    ? blob.stats
    : memoryStats || {};
  const byP = stored.byPlayers && typeof stored.byPlayers === 'object' ? stored.byPlayers : {};
  return {
    combined: normalizeRecord(stored.combined),
    byPlayers: {
      2: normalizeRecord(byP[2]),
      3: normalizeRecord(byP[3]),
      4: normalizeRecord(byP[4]),
    },
  };
}

export function recordGameResult(pulsar, playerCount, didWin) {
  const key = (pulsar && pulsar.storageKey) || DEFAULT_STORAGE_KEY;
  const cur = loadStats(pulsar);
  const pc = [2, 3, 4].includes(playerCount) ? playerCount : 2;
  const next = {
    combined: applyResult(cur.combined, didWin),
    byPlayers: {
      ...cur.byPlayers,
      [pc]: applyResult(cur.byPlayers[pc], didWin),
    },
  };
  memoryStats = next;
  const blob = readBlob(key);
  if (blob) {
    blob.stats = next;
    writeBlob(key, blob);
  }
  return next;
}

export function formatRecord(rec) {
  const r = normalizeRecord(rec);
  if (r.wins + r.losses === 0) return '0–0';
  const streakTag = r.streak > 0 ? `W${r.streak}` : r.streak < 0 ? `L${Math.abs(r.streak)}` : '';
  return streakTag ? `${r.wins}–${r.losses} (${streakTag})` : `${r.wins}–${r.losses}`;
}

