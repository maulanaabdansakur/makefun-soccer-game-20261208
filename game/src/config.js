// Senja Strikers — every tuning number for the match in one place.
export const VIEW = { width: 1120, height: 640 };
export const PITCH = { left: 92, right: 1028, top: 92, bottom: 548 };
export const GOAL = { halfHeight: 62, depth: 30 };
export const MATCH_SECONDS = 90; // real seconds, shown as 90 match minutes
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const TEAMS = [
  {
    id: 0, name: "SENJA", short: "SEN", attackDir: 1,
    shirt: "#2f7df6", stripe: "#ffffff", shorts: "#12294f", skin: "#c98a5a",
  },
  {
    id: 1, name: "MERAH", short: "MER", attackDir: -1,
    shirt: "#e8443a", stripe: "#ffd23f", shorts: "#3d0f0c", skin: "#8a5a3b",
  },
];

// Five-a-side shape per team, in pitch fractions (x from own goal, y across).
export const FORMATION = [
  { role: "GK",  x: 0.035, y: 0.50, pace: 0.82 },
  { role: "DEF", x: 0.24,  y: 0.30, pace: 0.94 },
  { role: "DEF", x: 0.24,  y: 0.70, pace: 0.94 },
  { role: "MID", x: 0.46,  y: 0.50, pace: 1.00 },
  { role: "FWD", x: 0.66,  y: 0.44, pace: 1.05 },
];

export const DIFFICULTY = {
  1: { label: "Street", aiPace: 0.86, aiThink: 0.55, aiShot: 0.62, press: 0.7 },
  2: { label: "League", aiPace: 0.96, aiThink: 0.38, aiShot: 0.78, press: 1.0 },
  3: { label: "Final",  aiPace: 1.05, aiThink: 0.26, aiShot: 0.92, press: 1.3 },
};

export const TUNING = {
  playerSpeed: 218,
  sprintBoost: 1.42,
  dribbleSlow: 0.88,
  ballFriction: 0.62,       // velocity kept per second while rolling
  passSpeed: 430,
  throughSpeed: 520,
  shotMin: 460,
  shotMax: 900,
  tackleRange: 34,
  tackleCooldown: 0.85,
  staminaDrain: 0.24,       // per second of sprinting
  staminaRegen: 0.13,
  keeperReach: 46,
};
