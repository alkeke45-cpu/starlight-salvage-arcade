// Keyboard + mouse, read fresh every frame. WASD or arrows steer the skiff, the
// mouse aims the cannon, holding the button (or Space) fires. P pauses, M toggles
// the music, R restarts from game over, Enter/Space/click confirms on menus.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUSIC = 8;

export function createInput(canvas) {
  const keys = new Set();
  const state = { mx: 0, my: 0, aimX: 0, aimY: 0, firing: false, actions: 0 };

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'Enter') state.actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'Escape') state.actions |= ACTION_PAUSE;
    if (k === 'r') state.actions |= ACTION_RESTART;
    if (k === 'm') state.actions |= ACTION_MUSIC;
    if (k === ' ') state.firing = true;
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyOf(e));
    if (keyOf(e) === ' ') state.firing = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.firing = false;
  });

  function aimFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    state.aimX = (e.clientX - rect.left) * scaleX;
    state.aimY = (e.clientY - rect.top) * scaleY;
  }

  canvas.addEventListener('mousemove', aimFromEvent);
  canvas.addEventListener('mousedown', (e) => {
    aimFromEvent(e);
    state.firing = true;
    state.actions |= ACTION_CONFIRM;
  });
  window.addEventListener('mouseup', () => {
    state.firing = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Move vector this frame, each axis -1..1, from WASD or the arrow keys. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      state.mx = x;
      state.my = y;
      return state;
    },
    takeActions() {
      const a = state.actions;
      state.actions = 0;
      return a;
    },
    state,
  };
}
