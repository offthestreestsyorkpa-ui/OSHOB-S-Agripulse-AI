import { PendingSyncAction, SyncActionType, SyncStatus } from '../types';

const DB_NAME = 'agripulse_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_sync_actions';

// Sample initial offline records seeded on first load to demonstrate pending sync
const INITIAL_ACTIONS: Omit<PendingSyncAction, 'id' | 'timestamp'>[] = [
  {
    type: 'REGISTER_FARMER',
    title: 'New Farmer Onboarding',
    summary: 'Babatunde Alabi • 3.5 ha Cassava • South West (Abeokuta North)',
    payload: {
      farmerName: 'Babatunde Alabi',
      farmSize: 3.5,
      cropType: 'Cassava',
      location: { lat: 7.1557, lng: 3.3458, cluster: 'Abeokuta North', zone: 'South West' },
      phone: '+234 803 123 4567',
      agentId: 'FA-NG-SW-04',
      gps: {
        latitude: 7.1557,
        longitude: 3.3458,
        accuracy: 3.8,
        altitude: 142,
        formatted: '7.15570° N, 3.34580° E (±4m)',
        source: 'browser_geolocation_api',
        capturedAt: new Date().toISOString(),
        nearestHub: 'Bodija Regional Wholesale Depot (Ibadan)',
        distanceToHubKm: 12.4,
        logisticsTier: 'Tier 1',
        transitEstimateMins: 24,
        evacuationFeasibility: 'Optimal Immediate Dispatch',
        logisticsGrade: 'Primary Arterial Corridor'
      }
    },
    status: 'pending',
    retryCount: 0
  },
  {
    type: 'LOG_YIELD',
    title: 'Harvest Yield Intake Log',
    summary: '65 Bags Maize (SAMMAZ 52) • North West (Makarfi Depot)',
    payload: {
      farmerId: 'F-1042',
      farmerName: 'Aminu Danladi',
      crop: 'Grain Maize',
      quantityBags: 65,
      qualityGrade: 'Grade A',
      moistureContent: '12.4%',
      depot: 'Makarfi Grain Depot, Kaduna',
      zone: 'North West'
    },
    status: 'pending',
    retryCount: 0
  },
  {
    type: 'RECORD_SOIL_SAMPLE',
    title: 'Field Soil Test Reading',
    summary: 'pH 6.2, NPK 15-15-15 Baseline • North Central (Zaki Biam Yam Hub)',
    payload: {
      cluster: 'Zaki Biam Agro Hub',
      sampleId: 'SOIL-ZB-904',
      pH: 6.2,
      nitrogenLevel: 'Adequate (0.21%)',
      phosphorus: 'High (24 ppm)',
      potassium: 'Rich (0.48 cmol/kg)',
      recommendation: 'Ideal mound condition for White Guinea Yam bulking',
      zone: 'North Central'
    },
    status: 'pending',
    retryCount: 0
  },
  {
    type: 'LOG_YIELD',
    title: 'Paddy Rice Intake Log',
    summary: '90 Bags FARO 44 Lowland Rice • South East (Abakaliki Rice Basin)',
    payload: {
      farmerId: 'F-2088',
      farmerName: 'Chidiebere Nnaji',
      crop: 'Paddy Rice',
      quantityBags: 90,
      qualityGrade: 'Grade A Premium',
      moistureContent: '13.1%',
      depot: 'Abakaliki Central Mill Hub',
      zone: 'South East'
    },
    status: 'pending',
    retryCount: 0
  }
];

// Fallback in-memory / localStorage cache in case IndexedDB is restricted
const FALLBACK_KEY = 'agripulse_offline_indexeddb_fallback';

function isIndexedDBAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
  } catch {
    return false;
  }
}

// Global change subscribers
type ChangeListener = (actions: PendingSyncAction[]) => void;
const listeners = new Set<ChangeListener>();

export function subscribeToOfflineDb(listener: ChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifySubscribers(actions: PendingSyncAction[]) {
  listeners.forEach(fn => {
    try {
      fn(actions);
    } catch (e) {
      console.error('OfflineDb subscriber error:', e);
    }
  });
}

/**
 * Open or upgrade the IndexedDB database
 */
export function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('type', 'type', { unique: false });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });
}

/**
 * Seed sample data if database is empty on first load
 */
export async function ensureInitialized(): Promise<void> {
  try {
    const existing = await getAllSyncActions();
    if (existing.length === 0) {
      for (const item of INITIAL_ACTIONS) {
        await addSyncAction({
          type: item.type,
          title: item.title,
          summary: item.summary,
          payload: item.payload
        });
      }
    }
  } catch (err) {
    console.warn('ensureInitialized fallback error:', err);
  }
}

/**
 * Fetch all sync actions (both pending, syncing, and synced)
 */
export async function getAllSyncActions(): Promise<PendingSyncAction[]> {
  if (!isIndexedDBAvailable()) {
    return getFallbackActions();
  }

  try {
    const db = await openOfflineDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const result: PendingSyncAction[] = (request.result || []).sort(
          (a, b) => b.timestamp - a.timestamp
        );
        resolve(result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (e) {
    console.warn('IndexedDB getAll failed, using fallback:', e);
    return getFallbackActions();
  }
}

/**
 * Fetch only pending actions awaiting network sync
 */
export async function getPendingSyncActions(): Promise<PendingSyncAction[]> {
  const all = await getAllSyncActions();
  return all.filter(a => a.status === 'pending' || a.status === 'failed');
}

/**
 * Add a new action to the offline queue stored in IndexedDB
 */
export async function addSyncAction(params: {
  type: SyncActionType;
  title: string;
  summary: string;
  payload: Record<string, any>;
}): Promise<PendingSyncAction> {
  const newAction: PendingSyncAction = {
    id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    type: params.type,
    title: params.title,
    summary: params.summary,
    payload: params.payload,
    timestamp: Date.now(),
    status: 'pending',
    retryCount: 0
  };

  if (!isIndexedDBAvailable()) {
    const actions = getFallbackActions();
    const updated = [newAction, ...actions];
    saveFallbackActions(updated);
    notifySubscribers(updated);
    return newAction;
  }

  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.add(newAction);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    const all = await getAllSyncActions();
    notifySubscribers(all);
    return newAction;
  } catch (err) {
    console.warn('IndexedDB add failed, falling back:', err);
    const actions = getFallbackActions();
    const updated = [newAction, ...actions];
    saveFallbackActions(updated);
    notifySubscribers(updated);
    return newAction;
  }
}

/**
 * Update the sync status of an existing action in IndexedDB
 */
export async function updateActionStatus(
  id: string,
  status: SyncStatus,
  errorMessage?: string
): Promise<void> {
  if (!isIndexedDBAvailable()) {
    const actions = getFallbackActions();
    const updated = actions.map(a => {
      if (a.id === id) {
        return {
          ...a,
          status,
          errorMessage,
          retryCount: status === 'failed' ? a.retryCount + 1 : a.retryCount,
          syncedAt: status === 'synced' ? Date.now() : a.syncedAt
        };
      }
      return a;
    });
    saveFallbackActions(updated);
    notifySubscribers(updated);
    return;
  }

  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const item: PendingSyncAction | undefined = getReq.result;
        if (!item) {
          return resolve();
        }

        item.status = status;
        if (errorMessage) item.errorMessage = errorMessage;
        if (status === 'synced') item.syncedAt = Date.now();
        if (status === 'failed') item.retryCount = (item.retryCount || 0) + 1;

        const putReq = store.put(item);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };

      getReq.onerror = () => reject(getReq.error);
    });

    const all = await getAllSyncActions();
    notifySubscribers(all);
  } catch (err) {
    console.warn('IndexedDB update failed:', err);
  }
}

/**
 * Delete a single action from IndexedDB
 */
export async function deleteSyncAction(id: string): Promise<void> {
  if (!isIndexedDBAvailable()) {
    const actions = getFallbackActions().filter(a => a.id !== id);
    saveFallbackActions(actions);
    notifySubscribers(actions);
    return;
  }

  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    const all = await getAllSyncActions();
    notifySubscribers(all);
  } catch (err) {
    console.warn('IndexedDB delete failed:', err);
  }
}

/**
 * Clear synced items from IndexedDB to free space
 */
export async function clearSyncedActions(): Promise<void> {
  const all = await getAllSyncActions();
  const keep = all.filter(a => a.status === 'pending' || a.status === 'failed');

  if (!isIndexedDBAvailable()) {
    saveFallbackActions(keep);
    notifySubscribers(keep);
    return;
  }

  try {
    const db = await openOfflineDB();
    const toDelete = all.filter(a => a.status === 'synced').map(a => a.id);

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      toDelete.forEach(id => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    notifySubscribers(keep);
  } catch (err) {
    console.warn('IndexedDB clearSynced failed:', err);
  }
}

/**
 * Reset database with fresh sample items for testing
 */
export async function resetWithSampleData(): Promise<void> {
  if (!isIndexedDBAvailable()) {
    localStorage.removeItem(FALLBACK_KEY);
    await ensureInitialized();
    return;
  }

  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    for (const item of INITIAL_ACTIONS) {
      await addSyncAction({
        type: item.type,
        title: item.title,
        summary: item.summary,
        payload: item.payload
      });
    }
  } catch (err) {
    console.warn('Reset error:', err);
  }
}

// LocalStorage fallback utilities
function getFallbackActions(): PendingSyncAction[] {
  try {
    const data = localStorage.getItem(FALLBACK_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function saveFallbackActions(actions: PendingSyncAction[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(actions));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}
