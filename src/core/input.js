// Unified input: mouse + touch (pointer events) and keyboard.
// Query per frame:
//   input.tapped           -> {x, y} if a pointer went down this frame, else null
//   input.released         -> {x, y} if a pointer went up this frame, else null
//   input.pointer          -> {x, y, down} of the primary pointer
//   input.keyPressed('Space') / input.keyDown('ArrowLeft')
//   input.drag             -> {startX, startY, x, y, dx, dy} while dragging, else null
import { screen } from './screen.js';

const keysDown = new Set();
const keysPressed = new Set();
let firstGestureCallbacks = [];

export const input = {
  pointer: { x: 0, y: 0, down: false },
  tapped: null,
  released: null,
  drag: null,

  init(canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      const p = screen.toWorld(e.clientX, e.clientY);
      this.pointer = { x: p.x, y: p.y, down: true };
      this.tapped = { x: p.x, y: p.y };
      this.drag = { startX: p.x, startY: p.y, x: p.x, y: p.y, dx: 0, dy: 0 };
      fireFirstGesture();
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = screen.toWorld(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      if (this.drag) {
        this.drag.x = p.x; this.drag.y = p.y;
        this.drag.dx = p.x - this.drag.startX;
        this.drag.dy = p.y - this.drag.startY;
      }
    });
    const up = (e) => {
      const p = screen.toWorld(e.clientX, e.clientY);
      this.pointer.down = false;
      this.released = { x: p.x, y: p.y };
      this.drag = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (!keysDown.has(e.code)) keysPressed.add(e.code);
      keysDown.add(e.code);
      fireFirstGesture();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => keysDown.delete(e.code));
    window.addEventListener('blur', () => keysDown.clear());
  },

  keyDown(code) { return keysDown.has(code); },
  keyPressed(code) { return keysPressed.has(code); },
  anyKeyPressed(...codes) { return codes.some((c) => keysPressed.has(c)); },

  // Swallow this frame's tap (e.g. after a UI button handled it).
  consumeTap() { this.tapped = null; },

  // Browsers require a user gesture before audio can play.
  onFirstGesture(cb) { firstGestureCallbacks.push(cb); },

  // Call at the END of each frame.
  endFrame() {
    this.tapped = null;
    this.released = null;
    keysPressed.clear();
  },
};

function fireFirstGesture() {
  if (!firstGestureCallbacks.length) return;
  const cbs = firstGestureCallbacks;
  firstGestureCallbacks = [];
  cbs.forEach((cb) => cb());
}
