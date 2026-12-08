// NEON DERBY boot + fixed-step loop. Screens flow title -> countdown -> play ->
// goal/halftime pauses -> fulltime -> restart, all inside createWorld's state.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EV_GOAL, EV_KICK, EV_PASS, EV_TACKLE, EV_WHISTLE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '7', 10);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(Number.isInteger(seedParam) ? seedParam : 7));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);
const state = world.state;

if (shotName) {
  stageShot(shotName, world);
  let painted = 0;
  const paint = () => { renderer.draw(state, 0, performance.now() / 1000); painted++; if (painted < 3) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
} else {
  let last = performance.now(); let acc = 0; let charge = 0; let spaceHeldAt = null;
  function handleMeta(actions) {
    for (const a of actions) {
      if (a === 'mute') { state.muted = audio.toggleMute(); }
      if (a === 'confirm' || a === 'pointerDown') {
        audio.unlock(); audio.click();
        if (state.screen === 'title') { world.startMatch(); audio.whistle(false); status.textContent = 'Match started.'; }
      }
      if (a === 'restart' && state.screen === 'fulltime') { world.startMatch(); audio.whistle(false); status.textContent = 'Match restarted.'; }
      if (a === 'shootDown') spaceHeldAt = performance.now();
      if (a === 'shootUp' || a === 'pointerUp') spaceHeldAt = null;
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min((now - last) / 1000, 0.25); last = now; acc += dtReal;
    // Drain meta actions every frame; gameplay actions are consumed inside world.step via a shim.
    const pending = input.take();
    handleMeta(pending);
    // Re-queue gameplay presses for the world by wrapping: world reads a fresh take each step.
    charge = spaceHeldAt === null && !input.pointer().down ? Math.max(0, charge - dtReal * 3) : Math.min(1, charge + dtReal / 0.85);
    const shim = {
      moveVector: () => input.moveVector(),
      sprinting: () => input.sprinting(),
      pointer: () => input.pointer(),
      take: () => pending.filter(a => a === 'pass' || a === 'shootUp' || a === 'pointerUp'),
    };
    let consumed = false;
    while (acc >= STEP) {
      const ev = world.step(STEP, consumed ? { ...shim, take: () => [] } : shim, charge);
      consumed = true; acc -= STEP;
      if (ev & EV_GOAL) { audio.cheer(); audio.whistle(false); status.textContent = `Goal! Cyan ${state.score[0]}, Crimson ${state.score[1]}.`; }
      if (ev & EV_KICK) audio.kick(charge);
      if (ev & EV_PASS) audio.pass();
      if (ev & EV_TACKLE) audio.tackle();
      if (ev & EV_WHISTLE && state.screen === 'fulltime') { audio.whistle(true); status.textContent = `Full time. Cyan ${state.score[0]}, Crimson ${state.score[1]}.`; }
    }
    renderer.draw(state, charge, now / 1000);
  }
  status.textContent = 'NEON DERBY. Click or press Enter to kick off.';
  requestAnimationFrame(frame);
}
