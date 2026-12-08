// NEON DERBY simulation: 5v5 players, ball physics, dribbling, passing, shooting,
// tackling, goalkeepers, goals, halves and the match clock. No drawing, no DOM.
import { PITCH, PLAYER_RADIUS, BALL_RADIUS, WALK_SPEED, SPRINT_SPEED, AI_SPEED, AI_SPRINT, GK_SPEED, DRIBBLE_OFFSET, TACKLE_RANGE, TACKLE_COOLDOWN, PASS_SPEED, SHOT_BASE, SHOT_CHARGE_BONUS, BALL_FRICTION, STAMINA_DRAIN, STAMINA_REGEN, HALF_SECONDS, COUNTDOWN_SECONDS, GOAL_PAUSE_SECONDS } from './config.js';
import { clamp, distance, length } from './random.js';

export const EV_GOAL = 1;
export const EV_KICK = 2;
export const EV_PASS = 4;
export const EV_TACKLE = 8;
export const EV_WHISTLE = 16;
export const EV_POST = 32;

// Formation slots as fractions of pitch width/height, listed GK first.
// Cyan attacks right in half 1, crimson attacks left.
const FORMATION = [
  { fx: 0.045, fy: 0.50, role: 'GK', num: 1 },
  { fx: 0.24, fy: 0.24, role: 'DF', num: 4 },
  { fx: 0.24, fy: 0.76, role: 'DF', num: 5 },
  { fx: 0.44, fy: 0.50, role: 'MF', num: 8 },
  { fx: 0.40, fy: 0.18, role: 'FW', num: 9 },
];
const KICKOFF_EXTRA = [
  { fx: 0.47, fy: 0.44 }, { fx: 0.47, fy: 0.58 },
];

function makePlayer(team, slot, index) {
  return {
    team, index, role: slot.role, num: slot.num,
    homeFx: slot.fx, homeFy: slot.fy,
    x: 0, y: 0, vx: 0, vy: 0, face: team === 0 ? 1 : -1,
    stamina: 1, tackleCd: 0, kickCd: 0, bob: Math.random() * 6.28, dive: 0, diveDir: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) players.push(makePlayer(t, FORMATION[i], i));
  const ball = { x: 640, y: 380, vx: 0, vy: 0, owner: null, freeTimer: 0, trail: [] };
  const particles = [];
  const state = {
    players, ball, particles,
    screen: 'title', // title | countdown | play | goal | halftime | fulltime
    timer: 0, half: 1, elapsed: 0, score: [0, 0],
    lastScorer: -1, controlled: null, shake: 0, muted: false,
    clockText: '00:00',
  };

  function attackDir(team) { return (state.half === 1) === (team === 0) ? 1 : -1; }
  function homePos(p) {
    const dir = p.team === 0 ? 1 : -1;
    // Mirror homes so each team defends its own goal after the half-time swap.
    const fx = attackDir(p.team) === 1 ? p.homeFx : 1 - p.homeFx;
    const shift = clamp((ball.x - 640) / 1280, -0.09, 0.09) * dir;
    const x = PITCH.left + (fx + shift * (p.role === 'GK' ? 0.15 : 1)) * (PITCH.right - PITCH.left);
    const y = PITCH.top + p.homeFy * (PITCH.bottom - PITCH.top) + clamp((ball.y - 380) / 720, -0.06, 0.06) * 120 * (p.role === 'GK' ? 0.3 : 1);
    return { x, y };
  }
  function resetPositions(kickoffTeam) {
    ball.x = 640; ball.y = 380; ball.vx = 0; ball.vy = 0; ball.owner = null; ball.trail.length = 0;
    for (const p of players) {
      const h = homePos(p);
      p.x = h.x; p.y = h.y; p.vx = 0; p.vy = 0; p.tackleCd = 0; p.kickCd = 0; p.dive = 0;
      if (p.role !== 'GK' && p.team === kickoffTeam) {
        const k = KICKOFF_EXTRA[players.filter(q => q.team === kickoffTeam && q.role !== 'GK').indexOf(p) % 2];
        if (p.index >= 3 && k) { p.x = PITCH.left + k.fx * (PITCH.right - PITCH.left) * (attackDir(p.team) === 1 ? 1 : 1); if (attackDir(p.team) === -1) p.x = 1280 - p.x; p.y = PITCH.top + k.fy * (PITCH.bottom - PITCH.top); }
      }
      p.face = attackDir(p.team);
    }
    pickControlled();
  }
  function pickControlled() {
    let best = null; let bd = Infinity;
    for (const p of players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    state.controlled = best;
  }
  function startMatch() {
    state.score = [0, 0]; state.half = 1; state.elapsed = 0;
    for (const p of players) p.stamina = 1;
    resetPositions(0);
    state.screen = 'countdown'; state.timer = COUNTDOWN_SECONDS;
    return EV_WHISTLE;
  }
  function spawnParticles(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = random() * Math.PI * 2; const s = 40 + random() * speed;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + random() * 0.8, max: 1.4, color, size: 2 + random() * 4 });
    }
    if (particles.length > 260) particles.splice(0, particles.length - 260);
  }
  function giveBall(p) { ball.owner = p; ball.vx = 0; ball.vy = 0; ball.freeTimer = 0.25; }
  function kickBall(from, tx, ty, speed, ev) {
    const dx = tx - ball.x; const dy = ty - ball.y; const m = length(dx, dy);
    ball.owner = null; ball.vx = dx / m * speed; ball.vy = dy / m * speed;
    ball.freeTimer = 0.28; from.kickCd = 0.35;
    spawnParticles(ball.x, ball.y, '#cfe8d8', 6, 70);
    return ev;
  }
  function nearestMate(p) {
    let best = null; let bd = Infinity;
    for (const q of players) { if (q === p || q.team !== p.team || q.role === 'GK') continue; const d = distance(q.x, q.y, p.x, p.y); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  function doPass(p) {
    const mate = nearestMate(p); if (!mate) return 0;
    const lead = 0.28;
    return kickBall(p, mate.x + mate.vx * lead, mate.y + mate.vy * lead, PASS_SPEED, EV_PASS);
  }
  function doShoot(p, power, aim) {
    const dir = attackDir(p.team);
    const gx = dir === 1 ? PITCH.right + 20 : PITCH.left - 20;
    const gy = aim && p.team === 0 ? clamp(aim.y, PITCH.goalTop + 14, PITCH.goalBottom - 14) : 380 + (random() - 0.5) * 70;
    return kickBall(p, gx, gy, SHOT_BASE + power * SHOT_CHARGE_BONUS, EV_KICK);
  }
  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x; const dy = ty - p.y; const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.7; p.vy *= 0.7; return; }
    const s = Math.min(speed, d / Math.max(dt, 0.001));
    p.vx = dx / d * s; p.vy = dy / d * s;
    p.face = dx >= 0 ? 1 : -1;
  }
  function updateGK(p, dt) {
    const dir = attackDir(p.team);
    const gx = dir === 1 ? PITCH.left + 18 : PITCH.right - 18;
    const ballComing = ball.owner === null && Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 160;
    let ty = clamp(ball.y, PITCH.goalTop - 8, PITCH.goalBottom + 8);
    if (ballComing && Math.abs(ball.x - gx) < 260) ty = clamp(ball.y + ball.vy * 0.18, PITCH.goalTop - 26, PITCH.goalBottom + 26);
    if (p.dive > 0) { p.dive -= dt; p.x = gx; p.y += p.diveDir * 340 * dt; p.y = clamp(p.y, PITCH.goalTop - 34, PITCH.goalBottom + 34); return; }
    if (ballComing && Math.abs(ball.x - gx) < 120 && Math.abs(ball.y - p.y) > 26) { p.dive = 0.32; p.diveDir = Math.sign(ball.y - p.y) || 1; }
    movePlayer(p, gx, ty, GK_SPEED, dt);
    p.x = gx;
  }
  function updateAI(p, dt) {
    if (p.role === 'GK') { updateGK(p, dt); return; }
    const hasBall = ball.owner === p;
    const teamHas = ball.owner && ball.owner.team === p.team;
    if (hasBall) {
      const dir = attackDir(p.team);
      const gx = dir === 1 ? PITCH.right : PITCH.left;
      const distGoal = Math.abs(gx - p.x);
      if (distGoal < 215) { if (p.kickCd <= 0) doShoot(p, 0.32 + random() * 0.3, null); }
      else if (random() < 0.006 && p.kickCd <= 0) doPass(p);
      else movePlayer(p, gx, 380 + Math.sin(p.index * 2.1) * 60, AI_SPRINT * (0.72 + p.stamina * 0.28), dt);
      return;
    }
    if (ball.owner === null) {
      // Loose ball: closest two on each side chase, the rest hold shape.
      const mates = players.filter(q => q.team === p.team && q.role !== 'GK').sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
      if (mates.indexOf(p) < 2) { movePlayer(p, ball.x, ball.y, AI_SPRINT * 0.9, dt); return; }
    }
    if (teamHas) {
      const h = homePos(p);
      movePlayer(p, h.x + attackDir(p.team) * 56, h.y, AI_SPEED, dt); return;
    }
    // Defending: nearest presses the carrier, others drop toward their goal-side home.
    if (ball.owner) {
      const mates = players.filter(q => q.team === p.team && q.role !== 'GK').sort((a, b) => distance(a.x, a.y, ball.owner.x, ball.owner.y) - distance(b.x, b.y, ball.owner.x, ball.owner.y));
      if (mates[0] === p) { movePlayer(p, ball.owner.x, ball.owner.y, AI_SPRINT * (0.7 + p.stamina * 0.3), dt); tryTackle(p); return; }
    }
    const h = homePos(p); movePlayer(p, h.x, h.y, AI_SPEED, dt);
  }
  function tryTackle(p) {
    if (!ball.owner || ball.owner.team === p.team || p.tackleCd > 0) return 0;
    if (distance(p.x, p.y, ball.owner.x, ball.owner.y) < TACKLE_RANGE) {
      p.tackleCd = TACKLE_COOLDOWN;
      if (random() < 0.62) { giveBall(p); spawnParticles(ball.x, ball.y, '#ffffff', 7, 80); return EV_TACKLE; }
      ball.owner = null; ball.vx = (random() - 0.5) * 240; ball.vy = (random() - 0.5) * 240; ball.freeTimer = 0.3;
      return EV_TACKLE;
    }
    return 0;
  }
  function step(dt, input, chargePower) {
    let events = 0;
    state.shake = Math.max(0, state.shake - dt * 2.4);
    for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt; if (pt.life <= 0) particles.splice(i, 1); }
    if (state.screen === 'countdown' || state.screen === 'goal' || state.screen === 'halftime') {
      state.timer -= dt;
      if (state.timer <= 0) {
        if (state.screen === 'halftime') { state.half = 2; state.elapsed = 0; resetPositions(1); state.screen = 'countdown'; state.timer = COUNTDOWN_SECONDS; }
        else if (state.screen === 'goal') { resetPositions(state.lastScorer === 0 ? 1 : 0); state.screen = 'countdown'; state.timer = COUNTDOWN_SECONDS * 0.6; }
        else state.screen = 'play';
        events |= EV_WHISTLE;
      }
      return events;
    }
    if (state.screen !== 'play') return events;

    state.elapsed += dt;
    const matchMinute = (state.half - 1) * 45 + (state.elapsed / HALF_SECONDS) * 45;
    const mm = Math.floor(matchMinute); const ss = Math.floor((matchMinute - mm) * 60);
    state.clockText = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
    if (state.elapsed >= HALF_SECONDS) {
      if (state.half === 1) { state.screen = 'halftime'; state.timer = 2.2; ball.owner = null; }
      else { state.screen = 'fulltime'; }
      return EV_WHISTLE;
    }

    // Controlled player from input
    pickControlled();
    const ctrl = state.controlled;
    if (ctrl) {
      const mv = input.moveVector();
      const sprint = input.sprinting() && ctrl.stamina > 0.08;
      const speed = (sprint ? SPRINT_SPEED : WALK_SPEED) * (0.78 + ctrl.stamina * 0.22);
      if (mv.active) { ctrl.vx = mv.x * speed; ctrl.vy = mv.y * speed; ctrl.face = mv.x !== 0 ? Math.sign(mv.x) : ctrl.face; ctrl.bob += dt * (sprint ? 13 : 10); }
      else { ctrl.vx *= 0.6; ctrl.vy *= 0.6; }
      ctrl.stamina = clamp(ctrl.stamina + (sprint && mv.active ? -STAMINA_DRAIN * dt : STAMINA_REGEN * dt), 0, 1);
      for (const a of input.take()) {
        if (a === 'pass' && ball.owner === ctrl) events |= doPass(ctrl);
        else if (a === 'shootUp' && ball.owner === ctrl) events |= doShoot(ctrl, chargePower, input.pointer());
        else if (a === 'pointerUp' && ball.owner === ctrl) events |= doShoot(ctrl, 0.65, input.pointer());
      }
      if (ball.owner && ball.owner.team !== 0) events |= tryTackle(ctrl);
    } else input.take();

    // A goalkeeper who catches the ball punts it upfield after a short hold —
    // otherwise the presser would tackle him on his own line again and again.
    if (ball.owner && ball.owner.role === 'GK') {
      const gk = ball.owner;
      gk.gkHold = (gk.gkHold || 0) + dt;
      if (gk.gkHold > 0.7 && gk.kickCd <= 0) {
        gk.gkHold = 0;
        events |= kickBall(gk, gk.x + attackDir(gk.team) * 430, 380 + (random() - 0.5) * 280, 650, EV_KICK);
      }
    } else if (ball.owner) ball.owner.gkHold = 0;

    for (const p of players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt); p.kickCd = Math.max(0, p.kickCd - dt);
      if (p !== ctrl) { updateAI(p, dt); p.bob += dt * (Math.hypot(p.vx, p.vy) > 20 ? 10 : 2); p.stamina = clamp(p.stamina + STAMINA_REGEN * dt * 0.6, 0.35, 1); }
    }
    // Integrate + separate players
    for (const p of players) {
      p.x = clamp(p.x + p.vx * dt, PITCH.left + PLAYER_RADIUS, PITCH.right - PLAYER_RADIUS);
      p.y = clamp(p.y + p.vy * dt, PITCH.top + PLAYER_RADIUS, PITCH.bottom - PLAYER_RADIUS);
      if (p.role === 'GK') p.x = clamp(p.x, PITCH.left + 10, PITCH.right - 10);
    }
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const a = players[i]; const b = players[j]; const d = distance(a.x, a.y, b.x, b.y);
      if (d > 0 && d < PLAYER_RADIUS * 2 - 2) { const push = (PLAYER_RADIUS * 2 - 2 - d) / 2; const ux = (b.x - a.x) / d; const uy = (b.y - a.y) / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
    }
    // Ball
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.face * DRIBBLE_OFFSET; ball.y = o.y + Math.sin(o.bob * 2) * 2;
      ball.trail.length = 0;
    } else {
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      const f = Math.exp(-BALL_FRICTION * dt * 3.2); ball.vx *= f; ball.vy *= f;
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 12) ball.trail.pop();
      // Posts bounce
      for (const gx of [PITCH.left, PITCH.right]) for (const gy of [PITCH.goalTop, PITCH.goalBottom]) {
        if (distance(ball.x, ball.y, gx, gy) < BALL_RADIUS + 5) { ball.vx = -ball.vx * 0.72; ball.vy += (random() - 0.5) * 60; events |= EV_POST; }
      }
      // Goal?
      const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
      if ((ball.x < PITCH.left - 8 || ball.x > PITCH.right + 8) && inMouth) {
        const scorer = ball.x > PITCH.right ? (state.half === 1 ? 0 : 1) : (state.half === 1 ? 1 : 0);
        // scorer is the team attacking that goal: right goal in H1 is cyan's target
        state.score[scorer] += 1; state.lastScorer = scorer; state.screen = 'goal'; state.timer = GOAL_PAUSE_SECONDS; state.shake = 1;
        spawnParticles(ball.x, 380, scorer === 0 ? '#19d7e8' : '#f03d55', 90, 260);
        spawnParticles(ball.x, 380, '#ffd94d', 40, 190);
        ball.vx *= 0.2; ball.vy *= 0.2;
        return events | EV_GOAL;
      }
      // Walls / goal kick reset when behind goal outside mouth
      if (ball.y < PITCH.top + BALL_RADIUS) { ball.y = PITCH.top + BALL_RADIUS; ball.vy = Math.abs(ball.vy) * 0.65; }
      if (ball.y > PITCH.bottom - BALL_RADIUS) { ball.y = PITCH.bottom - BALL_RADIUS; ball.vy = -Math.abs(ball.vy) * 0.65; }
      if (!inMouth) {
        if (ball.x < PITCH.left + BALL_RADIUS) { ball.x = PITCH.left + BALL_RADIUS; ball.vx = Math.abs(ball.vx) * 0.65; }
        if (ball.x > PITCH.right - BALL_RADIUS) { ball.x = PITCH.right - BALL_RADIUS; ball.vx = -Math.abs(ball.vx) * 0.65; }
      } else {
        if (ball.x < PITCH.left - 24 || ball.x > PITCH.right + 24) { ball.vx = 0; ball.vy = 0; }
      }
      ball.freeTimer -= dt;
      // Interception: outfielders can only trap a ball moving under 560 px/s, but a
      // goalkeeper can always get a body on a shot — hard ones are parried, not caught.
      if (ball.freeTimer <= 0) {
        const speed = Math.hypot(ball.vx, ball.vy);
        let best = null; let bd = PLAYER_RADIUS + BALL_RADIUS + 5;
        for (const p of players) {
          if (p.kickCd > 0) continue;
          if (p.role !== 'GK' && speed >= 560) continue;
          const d = distance(p.x, p.y, ball.x, ball.y);
          if (d < bd) { bd = d; best = p; }
        }
        if (best) {
          if (best.role === 'GK' && speed > 330) {
            if (random() < 0.68) { ball.vx = -ball.vx * 0.38; ball.vy = (random() - 0.5) * 340; ball.freeTimer = 0.3; spawnParticles(ball.x, ball.y, '#ffffff', 8, 90); events |= EV_TACKLE; }
            else giveBall(best);
          } else giveBall(best);
        }
      }
    }
    return events;
  }

  resetPositions(0);
  return { state, startMatch, resetPositions, step, spawnParticles, giveBall };
}
