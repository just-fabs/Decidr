import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { autoSave, autoRestore, clearAutoSave } from '@/utils/localStorage';
import type { DecisionFileSchema } from '@/types';

const KEY = 'decidr_autosave';

const data: DecisionFileSchema = {
  version: 1,
  title: 'Test',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  nodes: [
    { id: 'n1', type: 'decision', position: { x: 1, y: 2 }, data: { question: 'Q?', remark: 'r' } },
  ],
  edges: [],
};

describe('localStorage Auto-Save', () => {
  beforeEach(() => localStorage.clear());

  it('autoSave → autoRestore liefert dieselben Daten', () => {
    autoSave(data);
    expect(autoRestore()).toEqual(data);
  });

  it('autoRestore gibt null bei leerem Speicher', () => {
    expect(autoRestore()).toBeNull();
  });

  it('autoRestore gibt null bei kaputtem JSON', () => {
    localStorage.setItem(KEY, '{kaputt');
    expect(autoRestore()).toBeNull();
  });

  it('autoRestore gibt null bei falscher version', () => {
    localStorage.setItem(KEY, JSON.stringify({ ...data, version: 2 }));
    expect(autoRestore()).toBeNull();
  });

  it('clearAutoSave leert den Schlüssel', () => {
    autoSave(data);
    expect(localStorage.getItem(KEY)).not.toBeNull();
    clearAutoSave();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('autoRestore gibt null, wenn nodes kein Array ist', () => {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, nodes: 'x', edges: [] }));
    expect(autoRestore()).toBeNull();
  });

  it('autoRestore gibt null, wenn edges kein Array ist', () => {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, nodes: [], edges: 'x' }));
    expect(autoRestore()).toBeNull();
  });

  describe('Speicher voll', () => {
    afterEach(() => vi.restoreAllMocks());

    it('autoSave wirft nicht, wenn setItem wirft', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota', 'QuotaExceededError');
      });
      expect(() => autoSave(data)).not.toThrow();
    });
  });
});
