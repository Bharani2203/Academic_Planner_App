export type TimetableItem = {
  id: string;
  subjectName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  duration: string;
  venue: string;
  module: string;
};

function getUserScopedKey(base: string) {
  try {
    const raw = localStorage.getItem("user");
    const user = raw ? JSON.parse(raw) : null;
    const id = user?.id ?? user?.email ?? "anon";
    return `${base}_${id}`;
  } catch {
    return `${base}_anon`;
  }
}

const STORAGE_KEY_BASE = "timetable_items_v1";

export function loadTimetableItems(): TimetableItem[] {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TimetableItem[]) : [];
  } catch {
    return [];
  }
}

export function saveTimetableItems(items: TimetableItem[]) {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  localStorage.setItem(key, JSON.stringify(items));
}

export function addTimetableItem(item: TimetableItem) {
  const current = loadTimetableItems();
  saveTimetableItems([item, ...current]);
}

export function addManyTimetableItems(items: TimetableItem[]) {
  const current = loadTimetableItems();
  saveTimetableItems([...items, ...current]);
}

export function makeTimetableId() {
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

