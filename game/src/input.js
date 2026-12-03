// Keyboard and mouse input. Keys are read as a held set so the main loop
// can poll them; clicks are delivered as canvas coordinates for the menu.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = [];
    this.canvas = canvas;
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.toLowerCase());
      if (this.keyHandlers) this.keyHandlers(e.key.toLowerCase());
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };
    this.onMouseDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.clicks.push({
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      });
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousedown', this.onMouseDown);
    this.keyHandlers = null;
  }

  held(key) {
    return this.keys.has(key);
  }

  // Driving input for one frame, from arrows or WASD plus Space handbrake.
  driveInput() {
    const up = this.held('arrowup') || this.held('w');
    const down = this.held('arrowdown') || this.held('s');
    const left = this.held('arrowleft') || this.held('a');
    const right = this.held('arrowright') || this.held('d');
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      handbrake: this.held(' '),
    };
  }

  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  onKey(handler) {
    this.keyHandlers = handler;
  }
}
