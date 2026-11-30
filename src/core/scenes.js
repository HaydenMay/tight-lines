// Minimal scene manager. A scene is an object with any of:
//   enter(data), exit(), update(dt), draw(ctx)
// and optional flag `pausable` (default true).
//   scenes.register('game', gameScene)
//   scenes.go('game', { level: 1 })
export const scenes = {
  all: {},
  current: null,
  currentName: '',

  register(name, scene) { this.all[name] = scene; },

  go(name, data) {
    this.current?.exit?.();
    this.current = this.all[name];
    this.currentName = name;
    if (!this.current) throw new Error(`No scene named "${name}"`);
    this.current.enter?.(data);
  },

  update(dt) { this.current?.update?.(dt); },
  draw(ctx) { this.current?.draw?.(ctx); },
};
