/** The sync server's HTTP address, matching the web app's NEXT_PUBLIC_SYNC_URL. */
export const SYNC_HTTP = (process.env.SYNC_URL || 'ws://localhost:1234').replace(/^ws/, 'http');

/**
 * What the sync server supports: accounts (it has a database), keys (room creator keys,
 * which need migration 0004) and guestResults (guests' quiz results, migration 0006).
 * @returns {Promise<{ accounts: boolean, keys: boolean, guestResults: boolean }>}
 */
export async function syncStatus() {
  try {
    const res = await fetch(`${SYNC_HTTP}/api/status`);
    return await res.json();
  } catch {
    return { accounts: false, keys: false, guestResults: false };
  }
}
