/**
 * IndexedDB offline mission & telemetry store for Recon AI Field Pilot PWA.
 * Allows DJI Enterprise pilots on Hong Kong hillsides with zero cellular signal
 * to load cached missions/3D vectors and queue flight commands for auto-sync.
 */

const DB_NAME = "reconai_offline_pilot_db";
const DB_VERSION = 1;
const STORE_MISSIONS = "cached_missions";
const STORE_OUTBOX = "pending_commands";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MISSIONS)) {
        db.createObjectStore(STORE_MISSIONS, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        db.createObjectStore(STORE_OUTBOX, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheFieldWorkspaceOffline(slopeId: number, payload: unknown): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_MISSIONS, "readwrite");
    tx.objectStore(STORE_MISSIONS).put({
      key: `slope_${slopeId}`,
      savedAt: new Date().toISOString(),
      payload,
    });
  } catch {
    // Graceful no-op when IndexedDB unavailable
  }
}

export async function loadCachedFieldWorkspace<T = unknown>(
  slopeId: number
): Promise<{ savedAt: string; payload: T } | null> {
  try {
    const db = await openDb();
    return await new Promise(resolve => {
      const tx = db.transaction(STORE_MISSIONS, "readonly");
      const req = tx.objectStore(STORE_MISSIONS).get(`slope_${slopeId}`);
      req.onsuccess = () => resolve((req.result as { savedAt: string; payload: T }) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function queueOfflineFlightCommand(command: Record<string, unknown>): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_OUTBOX, "readwrite");
    tx.objectStore(STORE_OUTBOX).add({
      queuedAt: new Date().toISOString(),
      command,
    });
  } catch {
    // ignore
  }
}

export async function getOfflinePendingCount(): Promise<number> {
  try {
    const db = await openDb();
    return await new Promise(resolve => {
      const tx = db.transaction(STORE_OUTBOX, "readonly");
      const req = tx.objectStore(STORE_OUTBOX).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

export function registerPilotServiceWorker() {
  if (typeof window !== "undefined" && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
  }
}
