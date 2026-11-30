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
  set(k, v) {
    memory[k] = v;
    try { localStorage.setItem(key(k), JSON.stringify(v)); } catch { /* ignore */ }
  },
};
