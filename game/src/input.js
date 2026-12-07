// Keyboard input for the human-controlled Azure player.
export function createInput() {
  const keys = new Set();
  const pressed = new Set();

  function onKeyDown(event) {
    const code = event.code;
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
    if (code.startsWith("Arrow")) event.preventDefault();
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onBlur() {
    keys.clear();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  return {
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
      if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
    },
    sprint() {
      return keys.has("ShiftLeft") || keys.has("ShiftRight");
    },
    passHeld() {
      return keys.has("KeyZ");
    },
    shootHeld() {
      return keys.has("KeyX");
    },
    tackleHeld() {
      return keys.has("KeyC");
    },
    consumePress(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
    endFrame() {
      pressed.clear();
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
