// Eingabe: Tastatur + Gamepad (Standard-Mapping). Liefert normierte Steuerwerte.
export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.gamepadIndex = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('gamepadconnected', (e) => { this.gamepadIndex = e.gamepad.index; });
    window.addEventListener('gamepaddisconnected', () => { this.gamepadIndex = null; });
    this._padPrev = {};
  }

  /** einmalige Tastendrücke seit letztem Frame */
  consume(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }
  endFrame() { this.pressed.clear(); }

  _pad() {
    if (this.gamepadIndex == null || !navigator.getGamepads) return null;
    return navigator.getGamepads()[this.gamepadIndex] || null;
  }

  padPressed(btn) {
    const gp = this._pad(); if (!gp) return false;
    const now = !!(gp.buttons[btn] && gp.buttons[btn].pressed);
    const was = this._padPrev[btn];
    this._padPrev[btn] = now;
    return now && !was;
  }

  read() {
    const k = this.keys;
    // W/↑ = Gas, S/↓ = Bremse, D/→ = nach vorne drehen, A/← = nach hinten drehen
    let throttle = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0;
    let brake = k.has('KeyS') || k.has('ArrowDown') ? 1 : 0;
    let lean = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let boost = k.has('Space') || k.has('ShiftLeft');
    const gp = this._pad();
    if (gp) {
      const b = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0);
      throttle = Math.max(throttle, b(7), b(0));
      brake = Math.max(brake, b(6), b(1) > 0.5 ? 1 : 0);
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.2) lean = Math.max(-1, Math.min(1, ax));
      if (b(12) > 0.5) lean = 1; if (b(13) > 0.5) lean = -1;
      if (b(15) > 0.5) lean = 1; if (b(14) > 0.5) lean = -1;
      boost = boost || b(5) > 0.5 || b(2) > 0.5;
    }
    return { throttle, brake, lean, boost };
  }
}
