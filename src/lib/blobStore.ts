/**
 * Lightweight IndexedDB store for large clinical attachments (PDFs / images)
 * when Cloudinary is unavailable and the payload exceeds Firestore/localStorage limits.
 */

const DB_NAME = 'sushriq_blob_store';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export const blobStore = {
  async save(key: string, dataUrl: string): Promise<void> {
    try {
      const db = await openBlobDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(dataUrl, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      });
      db.close();
    } catch (err) {
      console.warn('[blobStore] Could not save blob:', err);
    }
  },

  async get(key: string): Promise<string | null> {
    try {
      const db = await openBlobDb();
      const result = await new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as string) || null);
        req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
      });
      db.close();
      return result;
    } catch {
      return null;
    }
  },
};

export async function resolveRecordFileUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('idb://')) {
    const key = url.slice('idb://'.length);
    return blobStore.get(key);
  }
  return url;
}
