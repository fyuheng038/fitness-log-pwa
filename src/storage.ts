import { openDB } from 'idb';
import { createInitialData } from './initialData';
import type { AppData } from './types';

const dbPromise = openDB('fitness-log-pwa', 1, {
  upgrade(db) { db.createObjectStore('state'); },
});

export async function loadData(): Promise<AppData> {
  const tx = (await dbPromise).transaction('state', 'readwrite');
  const existing = await tx.store.get('app') as AppData | undefined;
  if (existing) {
    await tx.done;
    return existing;
  }
  const initial = createInitialData();
  await Promise.all([tx.store.put(initial, 'app'), tx.done]);
  return initial;
}

export async function updateData(change: (current: AppData) => AppData): Promise<AppData> {
  const tx = (await dbPromise).transaction('state', 'readwrite');
  const current = (await tx.store.get('app') as AppData | undefined) ?? createInitialData();
  const next = change(current);
  await Promise.all([tx.store.put(next, 'app'), tx.done]);
  return next;
}

export function saveData(data: AppData, restoreNutrition = false): Promise<AppData> {
  return updateData(current => ({
    ...data,
    // Training edits and restores of older backups leave the current food log intact.
    nutrition: restoreNutrition && data.nutrition !== undefined ? data.nutrition : current.nutrition,
  }));
}

export { normalizeBackup } from './backup';

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
