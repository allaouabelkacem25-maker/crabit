import { supabase } from '../supabase/client.js';
import { appState, setOnlineStatus } from '../state/appState.js';
import { emit, on, EVENTS } from '../state/stateEvents.js';
import { getPendingQueue, removePendingItem, clearPendingQueue } from './pendingQueue.js';
import { showToast } from '../components/toast.js';

let isSyncing = false;

export function initSyncManager() {
  on(EVENTS.ONLINE_STATUS_CHANGED, async ({ isOnline }) => {
    if (isOnline) {
      await flushQueue();
    }
  });

  if (appState.isOnline) {
    flushQueue();
  }
}

export async function enqueueWrite(operation) {
  if (appState.isOnline) {
    return executeOperation(operation);
  }

  const { addPendingItem } = await import('./pendingQueue.js');
  await addPendingItem(operation);
  showToast({
    type:    'warning',
    title:   'Saved offline',
    message: 'This change will sync when you reconnect.',
  });
}

async function flushQueue() {
  if (isSyncing) return;

  const queue = await getPendingQueue();
  if (queue.length === 0) return;

  isSyncing = true;

  let synced  = 0;
  let failed  = 0;

  for (const item of queue) {
    try {
      await executeOperation(item.operation);
      await removePendingItem(item.id);
      synced++;
    } catch {
      failed++;
    }
  }

  isSyncing = false;

  if (synced > 0) {
    showToast({
      type:    'success',
      title:   'Back online',
      message: `${synced} pending change${synced !== 1 ? 's' : ''} synced successfully.`,
    });
  }

  if (failed > 0) {
    showToast({
      type:    'error',
      title:   'Sync incomplete',
      message: `${failed} change${failed !== 1 ? 's' : ''} could not be synced. They will retry on next reconnect.`,
    });
  }
}

async function executeOperation({ table, method, payload, match }) {
  if (method === 'insert') {
    const { error } = await supabase.from(table).insert(payload);
    if (error) throw error;
    return;
  }

  if (method === 'update') {
    let query = supabase.from(table).update(payload);
    if (match) {
      Object.entries(match).forEach(([col, val]) => {
        query = query.eq(col, val);
      });
    }
    const { error } = await query;
    if (error) throw error;
    return;
  }

  if (method === 'delete') {
    let query = supabase.from(table).delete();
    if (match) {
      Object.entries(match).forEach(([col, val]) => {
        query = query.eq(col, val);
      });
    }
    const { error } = await query;
    if (error) throw error;
    return;
  }

  throw new Error(`Unknown operation method: ${method}`);
}
