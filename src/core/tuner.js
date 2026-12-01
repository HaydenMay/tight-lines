// Live tuning panel. Auto-builds controls for CONFIG.tuning, CONFIG.colors,
// CONFIG.audio and CONFIG.juice. Changes apply instantly while you play.
// "Copy values" puts the current numbers on your clipboard as JSON.
import { CONFIG } from '../config.js';
import { audio } from './audio.js';

const SECTIONS = ['tuning', 'tournament', 'events', 'species', 'spotTypes', 'spotTables', 'baits', 'rods', 'rarityColors', 'colors', 'lodge', 'lodgeArt', 'look', 'fishLooks', 'countyTables', 'audio', 'sounds', 'juice'];
let panel;

export const tuner = {
  init() {
    panel = document.getElementById('tuner');
    const params = new URLSearchParams(location.search);
    if (params.has('debug')) CONFIG.debug = true;
    if (CONFIG.debug) this.build();
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') {
        CONFIG.debug = !CONFIG.debug;
        CONFIG.debug ? this.build() : (panel.hidden = true);
      }
    });
  },

  build() {
    panel.innerHTML = '';
    panel.hidden = false;
    const addGroup = (title, obj, section, depth) => {
      const h = document.createElement(depth === 0 ? 'h3' : 'h4');
      h.textContent = title;
      if (depth > 0) h.style.cssText = 'margin:8px 0 2px;color:#ffcf4a;font-size:12px';
      panel.appendChild(h);
      for (const key of Object.keys(obj)) {
        const v = obj[key];
        if (typeof v === 'number') panel.appendChild(numberControl(obj, key, section));
        else if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) panel.appendChild(colorControl(obj, key));
        else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) addGroup(key, v, section, depth + 1);
      }
    };
    for (const section of SECTIONS) {
      if (CONFIG[section]) addGroup(section, CONFIG[section], section, 0);
    }
    const copy = document.createElement('button');
    copy.textContent = 'Copy values';
    copy.onclick = async () => {
      const out = {};
      SECTIONS.forEach((s) => { out[s] = CONFIG[s]; });
      const json = JSON.stringify(out, null, 2);
      try { await navigator.clipboard.writeText(json); copy.textContent = 'Copied!'; }
      catch { console.log(json); copy.textContent = 'Logged to console'; }
      setTimeout(() => (copy.textContent = 'Copy values'), 1500);
    };
    const close = document.createElement('button');
    close.textContent = 'Close';
    close.onclick = () => { CONFIG.debug = false; panel.hidden = true; };
    panel.append(copy, close);
  },
};

function numberControl(obj, key, section) {
  const label = document.createElement('label');
  const start = obj[key];
  const isInt = Number.isInteger(start) && Math.abs(start) >= 2;
  const max = start === 0 ? 1 : Math.abs(start) * 3;
  const step = isInt ? 1 : Math.max(0.001, +(max / 200).toPrecision(1));
  label.innerHTML = `<span>${key}</span>`;
  const num = Object.assign(document.createElement('input'), { type: 'number', value: start, step });
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max, step, value: start });
  const set = (val) => {
    obj[key] = isInt ? Math.round(+val) : +val;
    num.value = obj[key]; range.value = obj[key];
    if (section === 'audio') { audio.applyVolumes(); audio.updateAmbient(); }
  };
  num.oninput = () => set(num.value);
  range.oninput = () => set(range.value);
  label.append(num, range);
  return label;
}

function colorControl(obj, key) {
  const label = document.createElement('label');
  label.innerHTML = `<span>${key}</span>`;
  const input = Object.assign(document.createElement('input'), { type: 'color', value: obj[key] });
  input.oninput = () => { obj[key] = input.value; };
  label.append(input);
  return label;
}
