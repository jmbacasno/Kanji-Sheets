import type { SavedSheetPreset } from '@/types/sheet';

const STORAGE_KEY = 'kanji-grid-saved-sheets';
const LAST_SESSION_KEY = 'kanji-grid-last-session';

export function loadSavedSheets(): SavedSheetPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedSheets(sheets: SavedSheetPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sheets));
  } catch {
    // ignore storage quota errors
  }
}

export function saveLastSession(data: {
  selectedChars: string[];
  title: string;
}): void {
  try {
    localStorage.setItem(LAST_SESSION_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadLastSession(): {
  selectedChars?: string[];
  title?: string;
} | null {
  try {
    const raw = localStorage.getItem(LAST_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
