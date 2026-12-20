// Keyboard state, translated each step into the physics input shape.
// Arrows fly the stick (pull ArrowDown to climb), A/D also bank,
// W/S or Shift/Ctrl work the throttle.

export class Input {
  constructor(onAction) {
    this.keys = new Set();
    this.onAction = onAction;
    this.dropQueued = false;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === ' ') this.dropQueued = true;
      if (k === 'c') onAction('camera');
      if (k === 'p' || k === 'escape') onAction('pause');
      if (k === 'r') onAction('restart');
      if (k === 'm') onAction('mute');
      if (k === 'enter') onAction('start');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  read() {
    const k = this.keys;
    // Stick convention: pull ArrowDown to climb, push ArrowUp to descend.
    const pitch = k.has('arrowdown') ? 1 : k.has('arrowup') ? -1 : 0;
    const roll = (k.has('arrowright') || k.has('d')) ? 1
      : (k.has('arrowleft') || k.has('a')) ? -1 : 0;
    let throttle = 0;
    if (k.has('shift') || k.has('w')) throttle += 1;
    if (k.has('control') || k.has('s')) throttle -= 1;
    if (k.has('=' ) || k.has('+')) throttle += 1;
    if (k.has('-') || k.has('_')) throttle -= 1;
    const drop = this.dropQueued;
    this.dropQueued = false;
    return { pitch, roll, throttle, drop, brake: k.has('b') };
  }
}
