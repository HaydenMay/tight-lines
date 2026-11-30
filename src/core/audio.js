// Audio with zero asset files needed: a tiny synth makes sound effects
// from parameters (like sfxr/jsfxr). Swap in real files any time.
//
//   audio.play('pickup')                 -> play a preset
//   audio.play({ wave:'square', freq:440, freqEnd:880, dur:0.1 })
//   audio.playFile('assets/boom.mp3')    -> play a sound file
//   audio.startMusic() / stopMusic()     -> loops CONFIG.audio.musicUrl
//   audio.toggleMute()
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
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  },

  applyVolumes() {
    if (master) master.gain.value = this.muted ? 0 : CONFIG.audio.masterVolume;
    if (sfxBus) sfxBus.gain.value = CONFIG.audio.sfxVolume;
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

  play(nameOrParams, { pitch = 1, volume = 1 } = {}) {
    if (!ctx || this.muted) return;
    const p = typeof nameOrParams === 'string' ? SFX[nameOrParams] : nameOrParams;
    if (!p) return;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    const vol = (p.vol ?? 0.3) * volume;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
    g.connect(sfxBus);

    let src;
    if (p.wave === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4000 * pitch, t);
      filter.frequency.exponentialRampToValueAtTime(200, t + p.dur);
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
  pauseAll() { ctx?.suspend?.(); musicEl?.pause(); },
  resumeAll() { ctx?.resume?.(); if (musicEl && CONFIG.audio.musicUrl) musicEl.play().catch(() => {}); },
};
