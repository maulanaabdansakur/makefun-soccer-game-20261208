// Match state: teams, ball, clock, score and the kick-off reset.
import { PITCH, FORMATION, MATCH_SECONDS } from "./config.js";

export const pitchWidth = () => PITCH.right - PITCH.left;
export const pitchHeight = () => PITCH.bottom - PITCH.top;
export const centre = () => ({
  x: (PITCH.left + PITCH.right) / 2,
  y: (PITCH.top + PITCH.bottom) / 2,
});

// Formation slot -> pitch coordinates for a team attacking attackDir.
export function homeSpot(team, slot) {
  const f = FORMATION[slot];
  const xFrac = team.attackDir === 1 ? f.x : 1 - f.x;
  return {
    x: PITCH.left + xFrac * pitchWidth(),
    y: PITCH.top + f.y * pitchHeight(),
  };
}

function makePlayer(team, slot) {
  const spot = homeSpot(team, slot);
  return {
    team: team.id, slot, role: FORMATION[slot].role, pace: FORMATION[slot].pace,
    x: spot.x, y: spot.y, vx: 0, vy: 0,
    face: team.attackDir, runPhase: slot * 1.7,
    stamina: 1, tackleTimer: 0, diveTimer: 0, celebrate: 0,
  };
}

export function createMatch(teams) {
  return {
    teams,
    players: teams.flatMap((team) => FORMATION.map((_, slot) => makePlayer(team, slot))),
    ball: { x: centre().x, y: centre().y, vx: 0, vy: 0, z: 0, vz: 0, spin: 0, owner: null, lastTouch: null },
    score: [0, 0],
    clock: 0,
    phase: "ready", // ready | play | goal | fulltime | paused
    phaseTimer: 0,
    activeSlot: 3, // the Senja midfielder the human starts with
    shotCharge: 0,
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] },
    commentary: "The crowd is on its feet. Senja to kick off.",
    lastScorer: null,
    difficulty: 2,
    seed: 7,
  };
}

// Everyone back to their shape; the conceding team restarts with the ball.
export function kickoff(match, teamWithBall) {
  for (const player of match.players) {
    const spot = homeSpot(match.teams[player.team], player.slot);
    player.x = spot.x; player.y = spot.y; player.vx = 0; player.vy = 0;
    player.tackleTimer = 0; player.diveTimer = 0;
  }
  const c = centre();
  const mid = match.players.find((p) => p.team === teamWithBall && p.slot === 3);
  mid.x = c.x - match.teams[teamWithBall].attackDir * 18;
  mid.y = c.y;
  Object.assign(match.ball, {
    x: c.x, y: c.y, vx: 0, vy: 0, z: 0, vz: 0, owner: mid, lastTouch: mid,
  });
  match.activeSlot = teamWithBall === 0 ? 3 : nearestSenjaSlot(match);
  match.shotCharge = 0;
}

export function nearestSenjaSlot(match) {
  let best = 3, bestDist = Infinity;
  for (const p of match.players) {
    if (p.team !== 0 || p.slot === 0) continue;
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestDist) { bestDist = d; best = p.slot; }
  }
  return best;
}

export const matchMinute = (match) =>
  Math.min(90, Math.floor((match.clock / MATCH_SECONDS) * 90));

export const activePlayer = (match) =>
  match.players.find((p) => p.team === 0 && p.slot === match.activeSlot);

export function say(match, line) {
  match.commentary = line;
}
