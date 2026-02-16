import type { DecisionFileSchema } from '@/types';

const STORAGE_KEY = 'decidr_autosave';

export function autoSave(data: DecisionFileSchema): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage might be full or unavailable
  }
}

export function autoRestore(): DecisionFileSchema | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data?.version === 1 && Array.isArray(data.nodes) && Array.isArray(data.edges)) {
      return data as DecisionFileSchema;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearAutoSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
