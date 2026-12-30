import { AVATAR_COUNT } from './avatars.js';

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
  return { players, avatar, hadSavedAvatar: hasAvatar };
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
