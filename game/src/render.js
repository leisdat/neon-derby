// NEON DERBY renderer: night stadium, striped pitch, glowing lines, shaded players,
// HUD scoreboard pill, title / goal / half-time / full-time screens. Canvas 2D only.
import { VIEW, PITCH, COLORS, FONT, PLAYER_RADIUS, BALL_RADIUS } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize); resize();

  function txt(s, x, y, size, color, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  }
  function drawStands() {
    ctx.fillStyle = COLORS.night; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = COLORS.stand; ctx.fillRect(18, 30, 1244, 660);
    // crowd speckle rows
    for (let row = 0; row < 3; row++) {
      ctx.fillStyle = row % 2 ? '#123527' : '#0e2c20';
      ctx.fillRect(24, 36 + row * 4, 1232, 2);
      ctx.fillRect(24, 682 - row * 4, 1232, 2);
    }
    for (let i = 0; i < 130; i++) {
      const x = 30 + ((i * 173) % 1220); const y = (i % 2 ? 40 : 684) + ((i * 37) % 10);
      ctx.fillStyle = i % 5 === 0 ? '#2d5a43' : '#1c4030'; ctx.fillRect(x, y, 3, 3);
    }
    // floodlight glow corners
    for (const [x, y] of [[40, 40], [1240, 40], [40, 690], [1240, 690]]) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, 150);
      g.addColorStop(0, 'rgba(255,250,200,0.30)'); g.addColorStop(1, 'rgba(255,250,200,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 150, y - 150, 300, 300);
      ctx.fillStyle = '#fff6bf'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    }
  }
  function drawPitch(state) {
    const { left, top, right, bottom } = PITCH;
    const w = right - left; const h = bottom - top;
    // mowing bands
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(left + (w / 12) * i, top, w / 12 + 1, h);
    }
    // subtle noise mottling on the grass
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 60; i++) { const x = left + ((i * 331) % w); const y = top + ((i * 197) % h); ctx.fillRect(x, y, 22, 3); }
    ctx.strokeStyle = COLORS.line; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(180,255,215,0.55)'; ctx.shadowBlur = 7;
    ctx.strokeRect(left, top, w, h);
    ctx.beginPath(); ctx.moveTo(640, top); ctx.lineTo(640, bottom); ctx.stroke();
    ctx.beginPath(); ctx.arc(640, 380, 72, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(640, 380, 5, 0, 7); ctx.fillStyle = COLORS.line; ctx.fill();
    // boxes both ends
    for (const side of [0, 1]) {
      const gx = side === 0 ? left : right; const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), 380 - 118, 150, 236);
      ctx.strokeRect(Math.min(gx, gx + dir * 58), 380 - 58, 58, 116);
      ctx.beginPath(); ctx.arc(gx + dir * 104, 380, 4, 0, 7); ctx.fillStyle = COLORS.line; ctx.fill();
    }
    ctx.shadowBlur = 0;
    // goals: posts + net
    for (const side of [0, 1]) {
      const gx = side === 0 ? left : right; const dir = side === 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(230,245,255,0.20)';
      ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
      ctx.strokeStyle = 'rgba(230,245,255,0.5)'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(gx + dir * PITCH.goalDepth * i / 5, PITCH.goalTop); ctx.lineTo(gx + dir * PITCH.goalDepth * i / 5, PITCH.goalBottom); ctx.stroke(); }
      for (let i = 1; i < 4; i++) { const y = PITCH.goalTop + (PITCH.goalBottom - PITCH.goalTop) * i / 4; ctx.beginPath(); ctx.moveTo(Math.min(gx, gx + dir * PITCH.goalDepth), y); ctx.lineTo(Math.max(gx, gx + dir * PITCH.goalDepth), y); ctx.stroke(); }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(gx, PITCH.goalTop, 6, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(gx, PITCH.goalBottom, 6, 0, 7); ctx.fill();
    }
  }
  function drawPlayer(p, state, time) {
    const bobY = Math.abs(Math.sin(p.bob)) * (Math.hypot(p.vx, p.vy) > 25 ? 2.4 : 0.6);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, 7); ctx.fill();
    if (state.controlled === p && state.screen === 'play') {
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 20, 8, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = COLORS.gold; ctx.beginPath(); ctx.moveTo(p.x - 6, p.y - 30 - bobY); ctx.lineTo(p.x + 6, p.y - 30 - bobY); ctx.lineTo(p.x, p.y - 22 - bobY); ctx.fill();
    }
    const kit = p.team === 0 ? COLORS.cyan : COLORS.crimson;
    const dark = p.team === 0 ? COLORS.cyanDark : COLORS.crimsonDark;
    const shorts = p.team === 0 ? COLORS.cyanShorts : COLORS.crimsonShorts;
    const y = p.y - bobY;
    // legs / shorts
    ctx.fillStyle = shorts; ctx.beginPath(); ctx.arc(p.x, y + 6, 10, 0, 7); ctx.fill();
    // body with vertical shading gradient
    const g = ctx.createLinearGradient(p.x - 12, y, p.x + 12, y);
    g.addColorStop(0, dark); g.addColorStop(0.5, kit); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, y - 2, 12.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(p.x - 2, y - 14, 4, 24);
    // head
    ctx.fillStyle = (p.index % 2 ? COLORS.skinA : COLORS.skinB); ctx.beginPath(); ctx.arc(p.x, y - 6, 6.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,12,8,0.9)'; ctx.beginPath(); ctx.arc(p.x, y - 9, 6.2, Math.PI, 0); ctx.fill();
    // number
    txt(String(p.num), p.x, y + 4, 11, p.team === 0 ? '#04222b' : '#2b040a', 'center', 800);
    if (p.dive > 0) { ctx.strokeStyle = kit; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x + 14, y + p.diveDir * 10); ctx.stroke(); }
  }
  function drawBall(state) {
    const b = state.ball;
    for (let i = 0; i < b.trail.length; i++) {
      const t = b.trail[i]; ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - i / b.trail.length)})`;
      ctx.beginPath(); ctx.arc(t.x, t.y, BALL_RADIUS * (1 - i / 22), 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 9, 3.6, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 2, b.x, b.y, 10);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9c4c0');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_RADIUS, 0, 7); ctx.fill();
    ctx.fillStyle = '#16211c';
    ctx.beginPath(); ctx.arc(b.x, b.y, 3.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x - 5, b.y + 3, 2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x + 5, b.y + 3, 2, 0, 7); ctx.fill();
  }
  function drawHud(state, charge) {
    // scoreboard pill
    ctx.fillStyle = 'rgba(4,18,12,0.88)'; roundRect(390, 14, 500, 52, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(140,255,195,0.45)'; ctx.lineWidth = 1.5; roundRect(390, 14, 500, 52, 26); ctx.stroke();
    ctx.fillStyle = COLORS.cyan; ctx.beginPath(); ctx.arc(424, 40, 10, 0, 7); ctx.fill();
    txt('CYAN', 492, 41, 21, '#eafffb');
    txt(String(state.score[0]), 566, 41, 27, '#ffffff');
    txt('—', 604, 41, 22, '#9fc7b2');
    txt(String(state.score[1]), 642, 41, 27, '#ffffff');
    txt('CRIMSON', 730, 41, 21, '#ffe9ec');
    ctx.fillStyle = COLORS.crimson; ctx.beginPath(); ctx.arc(856, 40, 10, 0, 7); ctx.fill();
    // clock pill
    ctx.fillStyle = 'rgba(4,18,12,0.88)'; roundRect(1052, 14, 196, 52, 16); ctx.fill();
    txt(state.clockText, 1118, 41, 25, COLORS.gold);
    txt(state.half === 1 ? '1ST' : '2ND', 1216, 41, 16, '#cfe8d8');
    // controls hint along the bottom apron, stamina as its own pill top-left:
    // both sit clear of the scoreboard pill and the floodlights.
    txt('WASD MOVE · SHIFT SPRINT · SPACE SHOOT · J PASS · MOUSE AIM + CLICK SHOOTS · M MUTE', 640, 703, 14, 'rgba(220,245,230,0.66)', 'center', 600);
    if (state.controlled) {
      ctx.fillStyle = 'rgba(4,18,12,0.88)'; roundRect(24, 14, 196, 52, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(140,255,195,0.35)'; ctx.lineWidth = 1.5; roundRect(24, 14, 196, 52, 16); ctx.stroke();
      txt('STAMINA', 122, 31, 12, '#cfe8d8');
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(40, 44, 164, 10, 5); ctx.fill();
      ctx.fillStyle = state.controlled.stamina > 0.3 ? '#57e389' : '#f0a13d';
      if (state.controlled.stamina > 0.02) { roundRect(40, 44, 164 * state.controlled.stamina, 10, 5); ctx.fill(); }
    }
    if (charge > 0.03) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(540, 682, 200, 14, 7); ctx.fill();
      ctx.fillStyle = COLORS.gold; roundRect(542, 684, 196 * charge, 10, 5); ctx.fill();
      txt('SHOT POWER', 640, 670, 12, COLORS.gold);
    }
    if (state.muted) txt('MUTED (M)', 1248, 690, 14, '#ffd94d', 'right');
  }
  function vignette() {
    const g = ctx.createRadialGradient(640, 360, 330, 640, 360, 760);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  }
  function panel(title, lines, prompt, accent) {
    ctx.fillStyle = 'rgba(3,14,9,0.72)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(6,30,20,0.96)'; roundRect(340, 196, 600, 330, 22); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5; roundRect(340, 196, 600, 330, 22); ctx.stroke();
    txt(title, 640, 268, 54, accent, 'center', 900);
    lines.forEach((s, i) => txt(s, 640, 330 + i * 38, 21, '#dcefe4'));
    txt(prompt, 640, 486, 22, COLORS.gold);
  }
  function draw(state, charge, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = COLORS.night; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const sx = state.shake > 0 ? (Math.sin(time * 91) * 7 * state.shake) : 0;
    const sy = state.shake > 0 ? (Math.cos(time * 83) * 5 * state.shake) : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawStands(); drawPitch(state);
    const sorted = state.players.slice().sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, state, time);
    drawBall(state);
    for (const pt of state.particles) { ctx.globalAlpha = Math.max(0, pt.life / pt.max); ctx.fillStyle = pt.color; ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size); }
    ctx.globalAlpha = 1;
    if (state.screen === 'goal') {
      // Expanding shockwave ring out of the goal mouth the ball crossed.
      const gx = state.lastScorer === 0 ? PITCH.right : PITCH.left;
      const age = 2.6 - Math.max(0, state.timer);
      ctx.strokeStyle = state.lastScorer === 0 ? 'rgba(25,215,232,0.55)' : 'rgba(240,61,85,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(gx, 380, 30 + age * 150, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, 380, 16 + age * 95, 0, 7); ctx.stroke();
    }
    drawHud(state, charge); vignette();

    if (state.screen === 'title') panel('NEON DERBY', ['Top-down 5v5 arcade soccer under the floodlights.', 'Cyan vs Crimson — two halves, most goals wins.', 'Move WASD · Sprint SHIFT · Shoot SPACE · Pass J'], 'CLICK OR PRESS ENTER TO KICK OFF', COLORS.cyan);
    else if (state.screen === 'countdown') { txt(state.timer > 0.7 ? 'READY…' : 'KICK OFF!', 640, 200, 52, COLORS.gold, 'center', 900); }
    else if (state.screen === 'goal') {
      txt('GOAL!', 640, 300, 92, state.lastScorer === 0 ? COLORS.cyan : COLORS.crimson, 'center', 900);
      txt(state.lastScorer === 0 ? 'NEON CYAN SCORES!' : 'CRIMSON SCORES!', 640, 372, 30, '#ffffff', 'center', 800);
      txt(`CYAN ${state.score[0]} — ${state.score[1]} CRIMSON`, 640, 416, 26, COLORS.gold);
    } else if (state.screen === 'halftime') panel('HALF TIME', [`CYAN ${state.score[0]} — ${state.score[1]} CRIMSON`, 'Teams swap ends for the second half.'], 'SECOND HALF STARTING…', COLORS.gold);
    else if (state.screen === 'fulltime') {
      const r = state.score[0] > state.score[1] ? 'YOU WIN!' : state.score[0] < state.score[1] ? 'FULL TIME — YOU LOSE' : 'FULL TIME — DRAW';
      panel('FULL TIME', [`CYAN ${state.score[0]} — ${state.score[1]} CRIMSON`, r, 'A neon night at the derby, done and dusted.'], 'PRESS R TO PLAY AGAIN', state.score[0] >= state.score[1] ? COLORS.cyan : COLORS.crimson);
    }
  }
  return { draw };
}
