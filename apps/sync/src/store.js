/**
 * Saves each room's Yjs document as a binary file, one file per room.
 * Writes are debounced so a burst of strokes becomes one save.
 *
 * This is the day 1 store. Phase 2 swaps it for Supabase Postgres behind the
 * same three functions (load, scheduleSave, saveNow).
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
  };
}
