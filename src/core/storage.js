// Safe localStorage wrapper (some embeds/private modes throw).
import { CONFIG } from '../config.js';

const memory = {};
const key = (k) => `${CONFIG.storageKey}:${k}`;

export const storage = {
  get(k, fallback = null) {
    try {
      const v = localStorage.getItem(key(k));
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return k in memory ? memory[k] : fallback;
    }
  },
  // Erase every saved key for this game (except the ones in `keep`)
  clearAll(keep = []) {
    for (const k of Object.keys(memory)) if (!keep.includes(k)) delete memory[k];
    try {
      const pre = `${CONFIG.storageKey}:`;
      const doomed = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre) && !keep.includes(k.slice(pre.length))) doomed.push(k); }
      doomed.forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  },
  set(k, v) {
    memory[k] = v;
    try { localStorage.setItem(key(k), JSON.stringify(v)); } catch { /* ignore */ }
  },
};
