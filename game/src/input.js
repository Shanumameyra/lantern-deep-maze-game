// Lantern Deep — keyboard, mouse and touch input.
// WASD/arrows walk, Shift dashes, F flares, C chalks, M opens the big
// map, P/Esc pauses. Clicking a mapped corridor walks you there.

import { unlockAudio } from './audio.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const input = { x: 0, y: 0, dash: false, keys };

  function refresh() {
    input.x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    input.y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    input.dash = keys.has('dash');
  }

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ShiftLeft: 'dash', ShiftRight: 'dash',
  };

  window.addEventListener('keydown', (e) => {
    unlockAudio();
    if (KEYMAP[e.code]) {
      keys.add(KEYMAP[e.code]);
      refresh();
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyF': handlers.onFlare(); break;
      case 'KeyC': handlers.onChalk(); break;
      case 'KeyM': case 'Tab': handlers.onMap(); e.preventDefault(); break;
      case 'KeyP': case 'Escape': handlers.onPause(); break;
      case 'Enter': case 'Space': handlers.onConfirm(); e.preventDefault(); break;
      case 'KeyH': handlers.onHelp(); break;
      case 'KeyR': handlers.onRestart(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5':
        handlers.onLevel(Number(e.code.slice(-1)) - 1);
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) { keys.delete(KEYMAP[e.code]); refresh(); }
  });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * canvas.width / rect.width,
      y: (e.clientY - rect.top) * canvas.height / rect.height,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    handlers.onPointer(canvasPoint(e), e.button);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch swipe = walk that way while the finger is down.
  let touchStart = null;
  canvas.addEventListener('touchstart', (e) => {
    unlockAudio();
    touchStart = canvasPoint(e.touches[0]);
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (!touchStart) return;
    const now = canvasPoint(e.touches[0]);
    const dx = now.x - touchStart.x, dy = now.y - touchStart.y;
    if (Math.hypot(dx, dy) > 24) {
      keys.clear();
      if (Math.abs(dx) > Math.abs(dy)) keys.add(dx > 0 ? 'right' : 'left');
      else keys.add(dy > 0 ? 'down' : 'up');
      refresh();
    }
  }, { passive: true });
  canvas.addEventListener('touchend', () => {
    touchStart = null;
    keys.clear();
    refresh();
  }, { passive: true });

  return input;
}
