import { describe, it, expect } from 'vitest';
import { validateFileSchema } from '@/utils/fileIO';

const valid = {
  version: 1,
  title: 'T',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  nodes: [],
  edges: [],
};

describe('validateFileSchema', () => {
  it('nimmt eine gültige Datei mit version 1 an', () => {
    expect(validateFileSchema(valid)).toEqual(valid);
  });

  it('lehnt null ab', () => {
    expect(() => validateFileSchema(null)).toThrow('Invalid file format');
  });

  it('lehnt Nicht-Objekte ab', () => {
    expect(() => validateFileSchema('text')).toThrow('Invalid file format');
    expect(() => validateFileSchema(42)).toThrow('Invalid file format');
  });

  it('lehnt eine andere version ab', () => {
    expect(() => validateFileSchema({ ...valid, version: 2 })).toThrow('Unsupported file version');
    expect(() => validateFileSchema({ ...valid, version: undefined })).toThrow('Unsupported file version');
  });

  it('lehnt fehlende nodes ab', () => {
    expect(() => validateFileSchema({ ...valid, nodes: undefined })).toThrow('Missing nodes');
  });

  it('lehnt fehlende edges ab', () => {
    expect(() => validateFileSchema({ ...valid, edges: undefined })).toThrow('Missing edges');
  });

  it('lehnt nodes, die kein Array sind, ab', () => {
    expect(() => validateFileSchema({ ...valid, nodes: {} })).toThrow('Missing nodes');
    expect(() => validateFileSchema({ ...valid, nodes: 'x' })).toThrow('Missing nodes');
  });

  it('lehnt edges, die kein Array sind, ab', () => {
    expect(() => validateFileSchema({ ...valid, edges: 'x' })).toThrow('Missing edges');
    expect(() => validateFileSchema({ ...valid, edges: {} })).toThrow('Missing edges');
  });
});
