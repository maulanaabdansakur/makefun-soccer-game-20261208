// Ball and body physics: dribbling, passing, shooting, tackling, goals.
import { PITCH, GOAL, TUNING, PLAYER_RADIUS, BALL_RADIUS } from "./config.js";
import { say } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function movePlayer(player, dirX, dirY, speed, dt) {
  const len = Math.hypot(dirX, dirY);
  if (len < 0.01) { player.vx *= 0.6; player.vy *= 0.6; return; }
  const nx = dirX / len, ny = dirY / len;
  player.vx = nx * speed; player.vy = ny * speed;
  player.x += player.vx * dt; player.y += player.vy * dt;
  player.face = nx >= 0 ? 1 : -1;
  player.runPhase += dt * speed * 0.055;
  player.x = clamp(player.x, PITCH.left - 14, PITCH.right + 14);
  player.y = clamp(player.y, PITCH.top + 6, PITCH.bottom - 6);
}

// A loose ball is picked up by the first outfield player who reaches it;
// a fast ball is only controlled if it is not already past them.
export function contestBall(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null, bestDist = Infinity;
  for (const p of match.players) {
    if (ball.z > (p.slot === 0 ? 78 : 26)) continue; // keepers reach the rising shot
    const reach = p.slot === 0 ? TUNING.keeperReach : PLAYER_RADIUS + BALL_RADIUS + 5;
    const d = dist(p, ball);
    if (d < reach && d < bestDist) { best = p; bestDist = d; }
  }
  if (!best) return;
  if (best.slot === 0 && speed > 250 && ball.lastTouch?.team !== best.team) {
    // Keeper parries a hard shot away instead of catching it.
    const away = best.team === 0 ? 1 : -1;
    ball.vx = away * (240 + speed * 0.25);
    ball.vy = (ball.y < (PITCH.top + PITCH.bottom) / 2 ? -1 : 1) * 190;
    ball.vz = 130; ball.z = Math.max(ball.z, 6);
    best.diveTimer = 0.55;
    ball.lastTouch = best;
    say(match, "What a save! The keeper throws a glove at it!");
    return;
  }
  if (speed > 560 && best.slot !== 0) return; // too hot to control
  ball.owner = best;
  ball.lastTouch = best;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  if (best.team === 0 && best.slot !== 0) match.activeSlot = best.slot;
}

export function dribble(match, dt) {
  const ball = match.ball, owner = ball.owner;
  if (!owner) return;
  const lead = 17;
  const tx = owner.x + (owner.vx ? Math.sign(owner.vx) * lead : owner.face * lead);
  const ty = owner.y + clamp(owner.vy * 0.05, -12, 12);
  ball.x += (tx - ball.x) * Math.min(1, dt * 14);
  ball.y += (ty - ball.y) * Math.min(1, dt * 14);
  ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.06;
}

export function passBall(match, from, aimX, aimY, through = false) {
  const ball = match.ball;
  if (ball.owner !== from) return false;
  // Pick the teammate best aligned with the aim, then lead their run.
  let target = null, bestScore = -Infinity;
  const aimLen = Math.hypot(aimX - from.x, aimY - from.y) || 1;
  const ax = (aimX - from.x) / aimLen, ay = (aimY - from.y) / aimLen;
  for (const mate of match.players) {
    if (mate.team !== from.team || mate === from || mate.slot === 0) continue;
    const dx = mate.x - from.x, dy = mate.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const score = (dx / d) * ax + (dy / d) * ay - d / 1400;
    if (score > bestScore) { bestScore = score; target = mate; }
  }
  if (!target) return false;
  const lead = through ? 0.55 : 0.28;
  const tx = target.x + target.vx * lead + (through ? match.teams[from.team].attackDir * 46 : 0);
  const ty = target.y + target.vy * lead;
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = through ? TUNING.throughSpeed : TUNING.passSpeed;
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.owner = null; ball.lastTouch = from;
  match.stats.passes[from.team]++;
  say(match, through ? "Threaded through the line — what a ball!" : "Neat passing, shifting the press.");
  return true;
}

export function shootBall(match, from, aimX, aimY, power) {
  const ball = match.ball;
  if (ball.owner !== from) return false;
  const dx = aimX - ball.x, dy = aimY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = TUNING.shotMin + (TUNING.shotMax - TUNING.shotMin) * clamp(power, 0, 1);
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.vz = 90 + power * 230; // the shot rises, then dips
  ball.z = 2;
  ball.owner = null; ball.lastTouch = from;
  match.stats.shots[from.team]++;
  say(match, power > 0.75 ? "Struck with real venom!" : "Shot on goal!");
  return true;
}

// Returns "goal" with the scoring team, "out", or null.
export function stepBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) { dribble(match, dt); return null; }
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  const keep = Math.pow(TUNING.ballFriction, dt);
  ball.vx *= keep; ball.vy *= keep;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt; ball.vz -= 620 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 120 ? -ball.vz * 0.42 : 0; }
  }
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - midY) < GOAL.halfHeight;
  // Posts: bounce off the woodwork at the mouth edges.
  for (const gx of [PITCH.left, PITCH.right]) {
    for (const gy of [midY - GOAL.halfHeight, midY + GOAL.halfHeight]) {
      if (Math.hypot(ball.x - gx, ball.y - gy) < BALL_RADIUS + 4) {
        ball.vx = -ball.vx * 0.72; ball.vy += (ball.y < gy ? -90 : 90);
        ball.x += ball.vx * dt * 2;
        say(match, "Off the post! So close!");
      }
    }
  }
  if (ball.x < PITCH.left - 6 && inMouth) return { goal: 1 };
  if (ball.x > PITCH.right + 6 && inMouth) return { goal: 0 };
  if (ball.x < PITCH.left - GOAL.depth || ball.x > PITCH.right + GOAL.depth ||
      ball.y < PITCH.top - 16 || ball.y > PITCH.bottom + 16) {
    return { out: true };
  }
  // Side walls of the goal box keep a wide shot from drifting forever.
  if ((ball.x < PITCH.left || ball.x > PITCH.right) && !inMouth) {
    ball.vx = -ball.vx * 0.55;
    ball.x = clamp(ball.x, PITCH.left - 4, PITCH.right + 4);
  }
  if (ball.y < PITCH.top + BALL_RADIUS) { ball.y = PITCH.top + BALL_RADIUS; ball.vy = Math.abs(ball.vy) * 0.7; }
  if (ball.y > PITCH.bottom - BALL_RADIUS) { ball.y = PITCH.bottom - BALL_RADIUS; ball.vy = -Math.abs(ball.vy) * 0.7; }
  contestBall(match);
  return null;
}

// A tackle wins the ball cleanly if timed close; a lunge from far only
// slows the tackler. Returns true when possession changes.
export function tackle(match, player) {
  const ball = match.ball;
  if (player.tackleTimer > 0 || !ball.owner || ball.owner.team === player.team) return false;
  player.tackleTimer = TUNING.tackleCooldown;
  const d = dist(player, ball.owner);
  if (d > TUNING.tackleRange + 16) return false;
  const carrier = ball.owner;
  carrier.stamina = Math.max(0, carrier.stamina - 0.08);
  ball.owner = player; ball.lastTouch = player;
  ball.x = player.x + player.face * 16; ball.y = player.y;
  match.stats.tackles[player.team]++;
  if (player.team === 0) match.activeSlot = player.slot;
  say(match, player.team === 0 ? "Won it back! The press pays off." : "Robbed in midfield — Merah counter!");
  return true;
}

// Restart after the ball leaves play: nearest opponent of the last touch
// takes it at the spot, so the match never stalls.
export function restartOut(match) {
  const ball = match.ball;
  const lastTeam = ball.lastTouch?.team ?? 0;
  let taker = null, best = Infinity;
  for (const p of match.players) {
    if (p.team === lastTeam || p.slot === 0) continue;
    const d = dist(p, ball);
    if (d < best) { best = d; taker = p; }
  }
  ball.x = clamp(ball.x, PITCH.left + 30, PITCH.right - 30);
  ball.y = clamp(ball.y, PITCH.top + 30, PITCH.bottom - 30);
  taker.x = ball.x; taker.y = ball.y;
  Object.assign(ball, { vx: 0, vy: 0, z: 0, vz: 0, owner: taker, lastTouch: taker });
  if (taker.team === 0) match.activeSlot = taker.slot;
  say(match, "Restart taken quickly — play flows on.");
}
