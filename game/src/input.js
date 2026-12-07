// Keyboard and mouse, read as one intent the world understands. Movement comes from the
// arrow keys or WASD; J passes, K shoots, L sprints; the mouse aims the controlled
// player and a click shoots toward the pointer. Enter and Space confirm, P pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let passQueued = false;
  let shootQueued = false;
  let pointer = null;
  let clickShot = null;

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'KeyL') {
      held.add(event.code);
      event.preventDefault();
    }
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyJ' || event.code === 'KeyZ') passQueued = true;
    else if (event.code === 'KeyK' || event.code === 'KeyX') shootQueued = true;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clickShot = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The movement direction held right now, normalised, or {x:0,y:0}. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprint() {
      return held.has('KeyL') || held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** One-shot requests, each cleared as it is read. */
    takePass() {
      const was = passQueued;
      passQueued = false;
      return was;
    },
    takeShoot() {
      const was = shootQueued;
      shootQueued = false;
      return was;
    },
    takeClickShot() {
      const was = clickShot;
      clickShot = null;
      return was;
    },
    aim() {
      return pointer;
    },
    takeActions() {
      const was = actions;
      actions = 0;
      return was;
    },
  };
}
