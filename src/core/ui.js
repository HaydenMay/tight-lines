// Small drawing helpers for text and tappable buttons.
import { CONFIG } from '../config.js';

export function text(ctx, str, x, y, { size = 32, color = CONFIG.colors.text, align = 'center', baseline = 'middle', weight = 800, stroke = 0, strokeColor = '#000', alpha = 1, maxWidth = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${CONFIG.font}`;
  if (maxWidth) { // shrink to fit, never below 60%
    const m = ctx.measureText(str).width;
    if (m > maxWidth) ctx.font = `${weight} ${Math.max(size * 0.6, size * maxWidth / m)}px ${CONFIG.font}`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = strokeColor; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A button is just a rect + label. Check clicks with hit(button, point).
export function button(x, y, w, h, label, opts = {}) {
  return { x, y, w, h, label, ...opts };
}

export function hit(b, p) {
  return !!p && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}

export function drawButton(ctx, b, { hovered = false } = {}) {
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.min(18, b.h / 2));
  ctx.fillStyle = b.fill || CONFIG.colors.buttonFill;
  ctx.fill();
  ctx.lineWidth = hovered ? 5 : 3;
  ctx.strokeStyle = b.stroke || CONFIG.colors.buttonStroke;
  ctx.stroke();
  ctx.restore();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 2, { size: b.fontSize || Math.round(b.h * 0.42), color: b.color || CONFIG.colors.text });
}
