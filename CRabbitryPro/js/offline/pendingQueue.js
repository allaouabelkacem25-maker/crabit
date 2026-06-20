import { openDB } from 'idb';

const DB_NAME    = 'rabbitrypro_offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_queue';

let dbPromise = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath:       'id',
            autoIncrement: false,
          });
          store.createIndex('created_at', 'created_at');
        }
      },
    });
  }
  return dbPromise;
}

// fix #2 — safe UUID for non-secure contexts
function safeUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try { return crypto.randomUUID(); } catch { /* falls through */ }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function addPendingItem(operation) {
  const db   = await getDB();
  const item = {
    id:         safeUUID(),
    operation,
    created_at: new Date().toISOString(),
  };
  await db.put(STORE_NAME, item);
  return item;
}

export async function getPendingQueue() {
  const db    = await getDB();
  const items = await db.getAllFromIndex(STORE_NAME, 'created_at');
  return items;
}

export async function removePendingItem(id) {
  const db = await getDB();
  await db.delete(STORE_NAME, id);
}

export async function clearPendingQueue() {
  const db = await getDB();
  await db.clear(STORE_NAME);
}

export async function getPendingCount() {
  const db = await getDB();
  return db.count(STORE_NAME);
}
