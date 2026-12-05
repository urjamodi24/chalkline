/**
 * Saves each room's Yjs document as a binary file, one file per room.
 * Writes are debounced so a burst of strokes becomes one save.
 * Used when Supabase is not configured (local development without accounts, and CI).
 *
 * Every store has the same functions: load, scheduleSave, saveNow, loadKeyHash, setKeyHash.
 * The key hash belongs to whoever opened the room first (see keys.js).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * @param {string | URL} dir
 * @param {number} [delay] ms to wait after the last change before saving
 */
export function createFileStore(dir, delay = 1000) {
  const root = dir instanceof URL ? fileURLToPath(dir) : dir;
  /** @type {Map<string, NodeJS.Timeout>} */
  const timers = new Map();
  const file = (name) => path.join(root, `${name}.bin`);
  const keyFile = (name) => path.join(root, `${name}.key`);

  return {
    /** @param {string} name @returns {Promise<Uint8Array | null>} */
    async load(name) {
      try {
        return new Uint8Array(await fs.readFile(file(name)));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },

    /** @param {string} name @param {Uint8Array} state */
    async saveNow(name, state) {
      clearTimeout(timers.get(name));
      timers.delete(name);
      await fs.mkdir(root, { recursive: true });
      const tmp = `${file(name)}.tmp`;
      await fs.writeFile(tmp, state);
      await fs.rename(tmp, file(name)); // atomic, so a crash never leaves half a file
    },

    /** @param {string} name @param {() => Uint8Array} getState */
    scheduleSave(name, getState) {
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => {
          this.saveNow(name, getState()).catch((err) => console.error(`save ${name} failed`, err));
        }, delay),
      );
    },

    /** @param {string} name @returns {Promise<string | null>} */
    async loadKeyHash(name) {
      try {
        return (await fs.readFile(keyFile(name), 'utf8')).trim() || null;
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },

    /**
     * Records the creator's key hash, unless the room already has one.
     * @returns {Promise<string>} the hash now stored (ours, or the one that was there first)
     */
    async setKeyHash(name, hash) {
      await fs.mkdir(root, { recursive: true });
      try {
        await fs.writeFile(keyFile(name), hash, { flag: 'wx' });
        return hash;
      } catch (err) {
        if (err.code === 'EEXIST') return (await this.loadKeyHash(name)) || hash;
        throw err;
      }
    },
  };
}
