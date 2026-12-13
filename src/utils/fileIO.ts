import type { DecisionFileSchema } from '@/types';
import { tr } from '@/i18n';

function isFileSystemAccessSupported(): boolean {
  return 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
}

export async function saveToFile(data: DecisionFileSchema): Promise<void> {
  const json = JSON.stringify(data, null, 2);
  const fileName = `${data.title.replace(/[^a-zA-Z0-9äöüÄÖÜß\s-]/g, '').replace(/\s+/g, '_')}.decidr.json`;

  if (isFileSystemAccessSupported()) {
    try {
      const handle = await (window as unknown as { showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: tr('datei.typ'),
            accept: { 'application/json': ['.decidr.json', '.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      return;
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return;
    }
  }

  // Fallback: classic download
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function loadFromFile(): Promise<DecisionFileSchema | null> {
  if (isFileSystemAccessSupported()) {
    try {
      const [handle] = await (window as unknown as { showOpenFilePicker: (opts: unknown) => Promise<FileSystemFileHandle[]> }).showOpenFilePicker({
        types: [
          {
            description: tr('datei.typ'),
            accept: { 'application/json': ['.decidr.json', '.json'] },
          },
        ],
        multiple: false,
      });
      const file = await handle.getFile();
      const text = await file.text();
      return validateFileSchema(JSON.parse(text));
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return null;
      throw err;
    }
  }

  // Fallback: classic file input
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.decidr.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const text = await file.text();
        resolve(validateFileSchema(JSON.parse(text)));
      } catch (err) {
        reject(err);
      }
    };
    input.click();
  });
}

export function validateFileSchema(data: unknown): DecisionFileSchema {
  const obj = data as Record<string, unknown>;
  if (!obj || typeof obj !== 'object') throw new Error('Invalid file format');
  if (obj.version !== 1) throw new Error('Unsupported file version');
  if (!Array.isArray(obj.nodes)) throw new Error('Missing nodes');
  if (!Array.isArray(obj.edges)) throw new Error('Missing edges');
  return obj as unknown as DecisionFileSchema;
}
