import type { WorldSnapshot } from './worldData';
import { isWorldSnapshot } from './worldData';
const DATABASE = 'little-realms'; const STORE = 'worlds'; const SLOT = 'last-played';
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(DATABASE,1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB açılamadı.'));
  });
}
export async function saveWorld(snapshot:WorldSnapshot): Promise<void> {
  try {
    const db = await openDatabase();
    try {
      await new Promise<void>((resolve,reject) => {
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).put(snapshot,SLOT);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Kayıt yazılamadı.'));
        tx.onabort = () => reject(tx.error ?? new Error('Kayıt iptal edildi.'));
      });
    } finally {
      db.close();
    }
  } catch (error) {
    try { localStorage.setItem(`${DATABASE}:${SLOT}`,JSON.stringify(snapshot)); }
    catch { throw error; }
  }
}
export async function loadWorld(): Promise<WorldSnapshot|null> {
  try {
    const db = await openDatabase();
    let result: unknown;
    try {
      result = await new Promise<unknown>((resolve,reject) => {
        const req = db.transaction(STORE,'readonly').objectStore(STORE).get(SLOT);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Kayıt okunamadı.'));
      });
    } finally {
      db.close();
    }
    if (isWorldSnapshot(result)) return result;
  } catch { /* Fall back to localStorage. */ }
  try {
    const raw = localStorage.getItem(`${DATABASE}:${SLOT}`);
    if (!raw) return null;
    const parsed:unknown = JSON.parse(raw);
    return isWorldSnapshot(parsed) ? parsed : null;
  } catch { return null; }
}