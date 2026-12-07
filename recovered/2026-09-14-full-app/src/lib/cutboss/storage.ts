/** localStorage first; IndexedDB when the JSON is large or quota throws. */

const POINTER = "__idb__";
const LIMIT = 1_400_000;
const DB_NAME = "cutboss";
const STORE = "kv";

const memory: Record<string, string> = {};

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function lsGet(name: string): string | null {
  if (!hasWindow()) return memory[name] ?? null;
  try {
    return window.localStorage.getItem(name);
  } catch {
    return memory[name] ?? null;
  }
}

function lsSet(name: string, value: string): boolean {
  if (!hasWindow()) {
    memory[name] = value;
    return true;
  }
  try {
    window.localStorage.setItem(name, value);
    return true;
  } catch {
    return false;
  }
}

function lsRemove(name: string): void {
  if (!hasWindow()) {
    delete memory[name];
    return;
  }
  try {
    window.localStorage.removeItem(name);
  } catch {
    /* ignore */
  }
}

function idbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(name: string): Promise<string | null> {
  if (!idbAvailable()) return null;
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(name);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(name: string, value: string): Promise<void> {
  if (!idbAvailable()) {
    memory[name] = value;
    return;
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, name);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDel(name: string): Promise<void> {
  if (!idbAvailable()) {
    delete memory[name];
    return;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(name);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

export const cutbossStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const v = lsGet(name);
    if (v === POINTER) return await idbGet(name);
    return v;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (value.length <= LIMIT) {
      if (lsSet(name, value)) {
        void idbDel(name);
        return;
      }
    }
    await idbSet(name, value);
    lsSet(name, POINTER);
  },
  removeItem: async (name: string): Promise<void> => {
    lsRemove(name);
    await idbDel(name);
  },
};
