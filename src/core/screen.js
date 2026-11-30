// Fixed logical resolution, scaled to fit any screen with letterboxing.
// Draw everything in logical units (e.g. 1280x720) and it just works.
import { CONFIG, logicalSize } from '../config.js';

export const screen = {
  canvas: null,
  ctx: null,
  width: 0,   // logical width
  height: 0,  // logical height
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  dpr: 1,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const resize = () => this.resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 150));
    this.resize();
  },

  resize() {
    let { width, height } = logicalSize();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    // Tall phones: stretch the logical height so there are no black bars.
    if (CONFIG.flexibleHeight && CONFIG.orientation === 'portrait' && ch > cw) {
      height = Math.round(Math.min(CONFIG.maxPortraitHeight, Math.max(height, width * ch / cw)));
    }
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(cw * this.dpr);
    this.canvas.height = Math.round(ch * this.dpr);
    this.scale = Math.min(cw / width, ch / height);
    this.offsetX = (cw - width * this.scale) / 2;
    this.offsetY = (ch - height * this.scale) / 2;
  },

  // Call at the start of each frame.
  begin() {
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = CONFIG.colors.letterbox;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.offsetX, dpr * this.offsetY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, this.height);
    ctx.clip();
    ctx.fillStyle = CONFIG.colors.background;
    ctx.fillRect(0, 0, this.width, this.height);
  },

  end() {
    this.ctx.restore();
  },

  // Convert page coordinates (pointer events) to logical game coordinates.
  toWorld(clientX, clientY) {
    return {
      x: (clientX - this.offsetX) / this.scale,
      y: (clientY - this.offsetY) / this.scale,
    };
  },
};
