// Screenshot staging: ?shot=kickoff|action|goal|fulltime poses real game states
// using the world's own rules and positions, then signals window.__shotReady.
import { STEP } from './config.js';

function runSteps(world, n, inputStub) {
  for (let i = 0; i < n; i++) world.step(STEP, inputStub, 0);
}
const idleInput = {
  moveVector() { return { x: 0, y: 0, active: false }; },
  sprinting() { return false; },
  pointer() { return { x: 1100, y: 360, down: false }; },
  take() { return []; },
};

export function stageShot(name, world) {
  const s = world.state;
  world.startMatch();
  s.screen = 'play'; s.timer = 0;
  if (name === 'action') {
    s.score = [1, 0]; s.elapsed = 58; s.clockText = '32:14';
    runSteps(world, 150, idleInput);
    // Pose an attack: cyan carrier in the final third, support and defenders converging.
    const cyan = s.players.filter(p => p.team === 0);
    const red = s.players.filter(p => p.team === 1);
    world.giveBall(cyan[4]);
    cyan[4].x = 905; cyan[4].y = 342; cyan[4].face = 1;
    cyan[3].x = 815; cyan[3].y = 452;
    cyan[2].x = 742; cyan[2].y = 268;
    cyan[1].x = 655; cyan[1].y = 505;
    red[3].x = 985; red[3].y = 360;
    red[2].x = 1020; red[2].y = 265;
    red[1].x = 1085; red[1].y = 430;
    red[4].x = 960; red[4].y = 478;
    s.ball.x = 924; s.ball.y = 344;
    s.controlled = cyan[4];
  } else if (name === 'goal') {
    s.score = [1, 0]; s.elapsed = 41; s.clockText = '23:05';
    s.screen = 'goal'; s.timer = 2.4; s.lastScorer = 0; s.shake = 0.7;
    s.ball.x = 1206; s.ball.y = 366; s.ball.vx = 0; s.ball.vy = 0;
    const cyan = s.players.filter(p => p.team === 0);
    cyan[4].x = 1080; cyan[4].y = 350; cyan[3].x = 985; cyan[3].y = 430;
    world.spawnParticles(1195, 365, '#19d7e8', 90, 260);
    world.spawnParticles(1195, 365, '#ffd94d', 45, 190);
    world.spawnParticles(1195, 365, '#ffffff', 30, 150);
    runSteps(world, 8, idleInput);
    s.screen = 'goal'; s.timer = 2.4;
  } else if (name === 'fulltime') {
    s.score = [2, 1]; s.half = 2; s.elapsed = 90; s.clockText = '90:00';
    s.screen = 'fulltime';
    runSteps(world, 2, idleInput);
    s.screen = 'fulltime'; s.score = [2, 1]; s.clockText = '90:00';
  } else {
    // kickoff: teams lined up, 0-0, clock at zero — the cover frame.
    s.score = [0, 0]; s.elapsed = 0; s.clockText = '00:00'; s.screen = 'play';
  }
  return s;
}
