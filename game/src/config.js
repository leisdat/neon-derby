// NEON DERBY tuning: every balance number lives here so gameplay can be
// retuned without touching the simulation or the renderer.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const PITCH = { left: 64, top: 84, right: 1216, bottom: 676, goalTop: 306, goalBottom: 414, goalDepth: 26 };
export const HALF_SECONDS = 90;
export const COUNTDOWN_SECONDS = 1.4;
export const GOAL_PAUSE_SECONDS = 2.6;
export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 9;
export const WALK_SPEED = 178;
export const SPRINT_SPEED = 268;
export const AI_SPEED = 168;
export const AI_SPRINT = 238;
export const GK_SPEED = 205;
export const DRIBBLE_OFFSET = 19;
export const TACKLE_RANGE = 30;
export const TACKLE_COOLDOWN = 0.9;
export const PASS_SPEED = 520;
export const SHOT_BASE = 430;
export const SHOT_CHARGE_BONUS = 430;
export const CHARGE_SECONDS = 0.85;
export const BALL_FRICTION = 0.42;
export const STAMINA_DRAIN = 0.24;
export const STAMINA_REGEN = 0.16;
export const COLORS = {
  night: '#07130d',
  stand: '#0a1f16',
  standRow: '#0d2a1d',
  grassA: '#17603a',
  grassB: '#125233',
  grassEdge: '#0d4429',
  line: '#e8fff2',
  cyan: '#19d7e8',
  cyanDark: '#0793a5',
  cyanShorts: '#073b4a',
  crimson: '#f03d55',
  crimsonDark: '#a91e33',
  crimsonShorts: '#3d0a18',
  skinA: '#f2c49b',
  skinB: '#8a5a3b',
  ball: '#ffffff',
  gold: '#ffd94d',
};
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
