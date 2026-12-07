// Keyboard and mouse input. One object, read by world.js every tick.
// Keys are tracked by code so WASD and arrows both work.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    pointer: { x: 0, y: 0, inside: false },
    clicked: false,
    passPressed: false,
    shootPressed: false,
    shootReleased: false,
    tacklePressed: false,
    pausePressed: false,
    anyPressed: false,
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space') input.passPressed = true;
      if (e.code === 'KeyX') input.shootPressed = true;
      if (e.code === 'KeyZ' || e.code === 'KeyC') input.tacklePressed = true;
      if (e.code === 'KeyP' || e.code === 'Escape') input.pausePressed = true;
      input.anyPressed = true;
    }
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    if (e.code === 'KeyX') input.shootReleased = true;
  }
  function onPointerMove(e) {
    const r = canvas.getBoundingClientRect();
    input.pointer.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.pointer.y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.pointer.inside = true;
  }
  function onPointerDown(e) {
    onPointerMove(e);
    input.clicked = true;
    input.anyPressed = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  // Movement vector from held keys, normalised.
  input.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  };

  input.sprinting = function sprinting() {
    return keys.has('ShiftLeft') || keys.has('ShiftRight');
  };

  // Edge-triggered flags are consumed once per tick.
  input.consumeEdges = function consumeEdges() {
    input.passPressed = false;
    input.shootPressed = false;
    input.shootReleased = false;
    input.tacklePressed = false;
    input.pausePressed = false;
    input.clicked = false;
    input.anyPressed = false;
  };

  return input;
}
