// Keyboard + mouse input for NEON DERBY.
// Movement is held state, shooting is charge-and-release, pass / start / restart are queued presses.
export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  let pointer = { x: 640, y: 360, down: false };
  let chargeStarted = null;

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space') { chargeStarted = performance.now(); queue.push('shootDown'); }
      if (e.code === 'KeyJ' || e.code === 'KeyX') queue.push('pass');
      if (e.code === 'Enter') queue.push('confirm');
      if (e.code === 'KeyR') queue.push('restart');
      if (e.code === 'KeyM') queue.push('mute');
    }
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'Space') queue.push('shootUp');
  });
  window.addEventListener('blur', () => { held.clear(); pointer.down = false; });

  function toLocal(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (1280 / r.width), y: (e.clientY - r.top) * (720 / r.height) };
  }
  canvas.addEventListener('pointermove', (e) => { const p = toLocal(e); pointer.x = p.x; pointer.y = p.y; });
  canvas.addEventListener('pointerdown', (e) => { const p = toLocal(e); pointer = { x: p.x, y: p.y, down: true }; queue.push('pointerDown'); });
  window.addEventListener('pointerup', (e) => { if (pointer.down) { const p = toLocal(e); pointer.x = p.x; pointer.y = p.y; queue.push('pointerUp'); } pointer.down = false; });

  return {
    moveVector() {
      let x = 0; let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      const m = Math.hypot(x, y) || 1;
      return { x: x / m, y: y / m, active: x !== 0 || y !== 0 };
    },
    sprinting() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    pointer() { return pointer; },
    chargeRatio(now) { return chargeStarted === null ? 0 : Math.min(1, (now - chargeStarted) / 850); },
    clearCharge() { chargeStarted = null; },
    take() { const out = queue.slice(); queue.length = 0; return out; },
  };
}
