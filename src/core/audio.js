// Audio with zero asset files needed: a tiny synth makes sound effects
// from parameters (like sfxr/jsfxr). Swap in real files any time.
//
//   audio.play('pickup')                 -> play a preset
//   audio.play({ wave:'square', freq:440, freqEnd:880, dur:0.1 })
//   audio.playFile('assets/boom.mp3')    -> play a sound file
//   audio.startMusic() / stopMusic()     -> loops CONFIG.audio.musicUrl
//   audio.toggleMute()
//   audio.startAmbient() / stopAmbient() -> looping water bed + birds (CONFIG.audio.ambient)
//
// Presets can also live in CONFIG.sounds (live-tunable). Extra preset fields:
//   filter: 'lowpass'|'bandpass'|'highpass', cutoff, cutoffEnd, q   (noise only)
//   notes: [semitones...], gap: seconds   -> plays a little arpeggio
import { CONFIG } from '../config.js';
import { storage } from './storage.js';

// ---- SFX presets: tweak freely, add your own ----
// wave: 'sine' | 'square' | 'triangle' | 'sawtooth' | 'noise'
export const SFX = {
  click:   { wave: 'square',   freq: 660,  freqEnd: 880,  dur: 0.05, vol: 0.25 },
  blip:    { wave: 'triangle', freq: 520,  freqEnd: 520,  dur: 0.07, vol: 0.35 },
  pickup:  { wave: 'square',   freq: 700,  freqEnd: 1400, dur: 0.12, vol: 0.3 },
  powerup: { wave: 'sawtooth', freq: 300,  freqEnd: 1200, dur: 0.35, vol: 0.25 },
  hit:     { wave: 'noise',    freq: 0,    freqEnd: 0,    dur: 0.12, vol: 0.45 },
  explode: { wave: 'noise',    freq: 0,    freqEnd: 0,    dur: 0.45, vol: 0.55 },
  miss:    { wave: 'sawtooth', freq: 220,  freqEnd: 110,  dur: 0.18, vol: 0.25 },
  lose:    { wave: 'triangle', freq: 440,  freqEnd: 110,  dur: 0.7,  vol: 0.4 },
  win:     { wave: 'square',   freq: 523,  freqEnd: 1046, dur: 0.5,  vol: 0.3 },
};

let ctx = null;
let master = null;
let sfxBus = null;
let ambBus = null;
let amb = null;          // running ambient nodes
let noiseBuffer = null;
let musicEl = null;
const fileCache = new Map();

export const audio = {
  muted: storage.get('muted', false),

  // Called on the first tap/keypress (browsers block audio before that).
  unlock() {
    if (ctx) { ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    ambBus = ctx.createGain();
    ambBus.connect(master);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  },

  applyVolumes() {
    if (master) master.gain.value = this.muted ? 0 : CONFIG.audio.masterVolume;
    if (sfxBus) sfxBus.gain.value = CONFIG.audio.sfxVolume;
    if (ambBus) ambBus.gain.value = CONFIG.audio.ambient?.volume ?? 0.5;
    if (musicEl) {
      musicEl.volume = CONFIG.audio.musicVolume * CONFIG.audio.masterVolume;
      musicEl.muted = this.muted;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    storage.set('muted', this.muted);
    this.applyVolumes();
  },

  play(nameOrParams, { pitch = 1, volume = 1, delay = 0 } = {}) {
    if (!ctx || this.muted) return;
    const p = typeof nameOrParams === 'string' ? (CONFIG.sounds?.[nameOrParams] || SFX[nameOrParams]) : nameOrParams;
    if (!p) return;
    if (p.notes) {   // arpeggio: replay the preset once per note
      const one = { ...p, notes: null };
      p.notes.forEach((semi, i) => this.play(one, { pitch: pitch * Math.pow(2, semi / 12), volume, delay: (p.gap ?? 0.08) * i }));
      return;
    }
    const t = ctx.currentTime + (delay || 0);
    const g = ctx.createGain();
    const vol = (p.vol ?? 0.3) * volume;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (p.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
    g.connect(sfxBus);

    let src;
    if (p.wave === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = p.filter || 'lowpass';
      filter.Q.value = p.q ?? 1;
      filter.frequency.setValueAtTime((p.cutoff || 4000) * pitch, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, (p.cutoffEnd || 200) * pitch), t + p.dur);
      src.connect(filter);
      filter.connect(g);
    } else {
      src = ctx.createOscillator();
      src.type = p.wave;
      src.frequency.setValueAtTime(Math.max(1, p.freq * pitch), t);
      src.frequency.exponentialRampToValueAtTime(Math.max(1, (p.freqEnd || p.freq) * pitch), t + p.dur);
      src.connect(g);
    }
    src.start(t);
    src.stop(t + p.dur + 0.02);
  },

  async playFile(url, { volume = 1 } = {}) {
    if (!ctx || this.muted) return;
    try {
      let buf = fileCache.get(url);
      if (!buf) {
        const res = await fetch(url);
        buf = await ctx.decodeAudioData(await res.arrayBuffer());
        fileCache.set(url, buf);
      }
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = volume;
      src.buffer = buf;
      src.connect(g); g.connect(sfxBus);
      src.start();
    } catch (e) { console.warn('Sound failed:', url, e); }
  },

  startMusic(url = CONFIG.audio.musicUrl) {
    if (!url) return;
    if (!musicEl || musicEl.dataset.src !== url) {
      musicEl?.pause();
      musicEl = new Audio(url);
      musicEl.dataset.src = url;
      musicEl.loop = true;
    }
    this.applyVolumes();
    musicEl.play().catch(() => {});
  },

  stopMusic() { musicEl?.pause(); },

  // ---- Ambient bed: lapping water (filtered noise, slow swells) + the odd bird ----
  startAmbient() {
    if (!ctx || amb) return;
    const A = CONFIG.audio.ambient || {};
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = A.waterCutoff ?? 520;
    const swell = ctx.createGain(); swell.gain.value = A.water ?? 0.25;
    const lfo = ctx.createOscillator(); lfo.frequency.value = A.waveRate ?? 0.18;
    const depth = ctx.createGain(); depth.gain.value = (A.water ?? 0.25) * (A.waveDepth ?? 0.6);
    lfo.connect(depth); depth.connect(swell.gain);
    src.connect(lp); lp.connect(swell); swell.connect(ambBus);
    src.start(); lfo.start();
    amb = { src, lfo, lp, swell, depth, birdTimer: null };
    const bird = () => {
      const B = CONFIG.audio.ambient || {};
      if (!amb) return;
      if (!this.muted && (B.birds ?? 0.2) > 0 && ctx.state === 'running') {
        const base = 1900 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const t = ctx.currentTime + i * (0.09 + Math.random() * 0.05);
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(base * (1 + Math.random() * 0.15), t);
          o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.5 ? 1.35 : 0.8), t + 0.07);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(B.birds ?? 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
          o.connect(g); g.connect(ambBus); o.start(t); o.stop(t + 0.1);
        }
      }
      const [a, b] = B.birdEvery || [4, 12];
      amb.birdTimer = setTimeout(bird, (a + Math.random() * (b - a)) * 1000);
    };
    amb.birdTimer = setTimeout(bird, 2000);
  },

  // live-apply ambient knobs (call after tuning)
  updateAmbient() {
    if (!amb) return;
    const A = CONFIG.audio.ambient || {};
    amb.lp.frequency.value = A.waterCutoff ?? 520;
    amb.swell.gain.value = A.water ?? 0.25;
    amb.lfo.frequency.value = A.waveRate ?? 0.18;
    amb.depth.gain.value = (A.water ?? 0.25) * (A.waveDepth ?? 0.6);
    if (ambBus) ambBus.gain.value = A.volume ?? 0.5;
  },

  stopAmbient() {
    if (!amb) return;
    try { amb.src.stop(); amb.lfo.stop(); } catch { /* already stopped */ }
    clearTimeout(amb.birdTimer);
    amb = null;
  },
  pauseAll() { ctx?.suspend?.(); musicEl?.pause(); },
  resumeAll() { ctx?.resume?.(); if (musicEl && CONFIG.audio.musicUrl) musicEl.play().catch(() => {}); },
};
