// Team intelligence: support runs, pressing, marking and the keepers.
import { PITCH, TUNING, DIFFICULTY } from "./config.js";
import { homeSpot, say } from "./world.js";
import { movePlayer, passBall, shootBall, tackle, dist } from "./physics.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Where a player wants to be: their shape, shifted toward the ball,
// pushed up when their team has it and dropped off when it does not.
function shapeTarget(match, player) {
  const home = homeSpot(match.teams[player.team], player.slot);
  const ball = match.ball;
  const ours = ball.owner?.team === player.team;
  const dir = match.teams[player.team].attackDir;
  const shift = ours ? dir * 64 : -dir * 34;
  return {
    x: clamp(home.x + (ball.x - home.x) * 0.16 + shift, PITCH.left + 24, PITCH.right - 24),
    y: clamp(home.y + (ball.y - home.y) * 0.22, PITCH.top + 26, PITCH.bottom - 26),
  };
}

function keeperTarget(match, keeper) {
  const dir = match.teams[keeper.team].attackDir;
  const goalX = dir === 1 ? PITCH.left + 26 : PITCH.right - 26;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const ball = match.ball;
  const danger = dir === 1 ? ball.x < PITCH.left + 300 : ball.x > PITCH.right - 300;
  return {
    x: goalX + (danger ? dir * 20 : 0),
    y: clamp(midY + (ball.y - midY) * 0.92, midY - 54, midY + 54),
  };
}

function runTo(match, player, target, speedScale, dt) {
  const dx = target.x - player.x, dy = target.y - player.y;
  if (Math.hypot(dx, dy) < 7) { player.vx *= 0.6; player.vy *= 0.6; return; }
  const tired = 0.78 + player.stamina * 0.22;
  movePlayer(player, dx, dy, TUNING.playerSpeed * player.pace * speedScale * tired, dt);
}

// The AI carrier dribbles into space, passes under pressure and shoots
// when the goal opens up — decisions on a think timer, not every frame.
function carrierBrain(match, player, level, dt) {
  const dir = match.teams[player.team].attackDir;
  const goal = { x: dir === 1 ? PITCH.right : PITCH.left, y: (PITCH.top + PITCH.bottom) / 2 };
  const nearestFoe = Math.min(...match.players
    .filter((p) => p.team !== player.team && p.slot !== 0)
    .map((p) => dist(p, player)));
  player.think = (player.think ?? 0) - dt;
  const range = Math.hypot(goal.x - player.x, goal.y - player.y);
  if (player.think <= 0) {
    player.think = level.aiThink * (0.7 + Math.random() * 0.6);
    if (range < 248 && Math.random() < level.aiShot) {
      const corner = goal.y + (Math.random() < 0.5 ? -44 : 44);
      shootBall(match, player, goal.x, corner, 0.45 + Math.random() * 0.5);
      return;
    }
    if (nearestFoe < 74 && Math.random() < 0.82) {
      const mate = match.players
        .filter((p) => p.team === player.team && p !== player && p.slot !== 0)
        .sort((a, b) => (b.x - a.x) * dir)[0];
      passBall(match, player, mate.x, mate.y, Math.random() < 0.3);
      return;
    }
  }
  // Dribble: toward goal, veering away from the nearest presser.
  let tx = goal.x, ty = goal.y + Math.sin(match.clock * 1.4 + player.slot) * 70;
  const presser = match.players
    .filter((p) => p.team !== player.team && p.slot !== 0)
    .sort((a, b) => dist(a, player) - dist(b, player))[0];
  if (presser && dist(presser, player) < 96) {
    ty += player.y < presser.y ? -120 : 120;
    tx = player.x + dir * 160;
  }
  runTo(match, player, { x: tx, y: clamp(ty, PITCH.top + 30, PITCH.bottom - 30) },
    level.aiPace * TUNING.dribbleSlow, dt);
}

// One frame of intelligence for everyone the human is not driving.
export function updateAI(match, dt) {
  const level = DIFFICULTY[match.difficulty];
  const ball = match.ball;
  // Each defending team sends its nearest outfielder to press the ball.
  const presser = {};
  for (const team of [0, 1]) {
    if (ball.owner?.team === team) continue;
    presser[team] = match.players
      .filter((p) => p.team === team && p.slot !== 0)
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
  }
  for (const player of match.players) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    const humanDriven = player.team === 0 && player.slot === match.activeSlot;
    if (humanDriven && match.phase === "play") continue;
    if (player.slot === 0) {
      if (ball.owner === player) {
        player.think = (player.think ?? 0.6) - dt;
        if (player.think <= 0) {
          const mate = match.players.find((p) => p.team === player.team && p.slot === 3);
          passBall(match, player, mate.x, mate.y, false);
          say(match, "Keeper rolls it out and the move begins again.");
        }
      } else {
        runTo(match, player, keeperTarget(match, player), 1.02, dt);
      }
      continue;
    }
    if (ball.owner === player) { carrierBrain(match, player, level, dt); continue; }
    if (presser[player.team] === player && ball.owner) {
      const chase = player.team === 1 ? level.press : 0.92;
      runTo(match, player, ball.owner, chase, dt);
      player.stamina = Math.max(0, player.stamina - dt * 0.05 * chase);
      if (dist(player, ball.owner) < TUNING.tackleRange + 8) {
        const rate = player.team === 1 ? 2.4 * level.press : 1.5;
        if (Math.random() < dt * rate) tackle(match, player);
      }
      continue;
    }
    if (!ball.owner && presser[player.team] === player) {
      runTo(match, player, ball, 1.0, dt);
      continue;
    }
    runTo(match, player, shapeTarget(match, player), 0.88, dt);
    player.stamina = Math.min(1, player.stamina + dt * TUNING.staminaRegen * 0.6);
  }
}
