// Canvas rendering: sunset stands, striped pitch, kits, ball and crowd.
import { VIEW, PITCH, GOAL, BALL_RADIUS } from "./config.js";
import { centre } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Deterministic crowd so the stands look the same every frame.
const CROWD = [];
{
  let s = 1234567;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const palette = ["#f2c14e", "#e8ecfa", "#2f7df6", "#e8443a", "#7fd1a8", "#f4a261", "#cdb4f6"];
  for (let i = 0; i < 900; i++) {
    const top = rand() < 0.5;
    CROWD.push({
      x: 8 + rand() * (VIEW.width - 16),
      y: top ? 8 + rand() * 62 : VIEW.height - 70 + rand() * 62,
      c: palette[Math.floor(rand() * palette.length)],
      phase: rand() * Math.PI * 2,
    });
  }
}

function drawStands(ctx, match, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#1b2748"); grad.addColorStop(0.5, "#141e38"); grad.addColorStop(1, "#1b2748");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow in the corners.
  for (const [x, y] of [[40, 30], [VIEW.width - 40, 30], [40, VIEW.height - 30], [VIEW.width - 40, VIEW.height - 30]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 190);
    glow.addColorStop(0, "rgba(255,236,180,0.5)"); glow.addColorStop(1, "rgba(255,236,180,0)");
    ctx.fillStyle = glow; ctx.fillRect(x - 190, y - 190, 380, 380);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  }
  const excited = match.phase === "goal" || match.phase === "fulltime";
  for (const fan of CROWD) {
    const bounce = excited
      ? Math.abs(Math.sin(time * 7 + fan.phase)) * 5
      : Math.sin(time * 1.6 + fan.phase) * 1.1;
    ctx.fillStyle = fan.c;
    ctx.beginPath(); ctx.arc(fan.x, fan.y - bounce, 3.1, 0, Math.PI * 2); ctx.fill();
  }
  // Advertising boards along both touchlines.
  ctx.font = "900 15px 'Segoe UI', sans-serif"; ctx.textAlign = "center";
  const boards = ["SENJA COLA", "BATIK AIR", "KOPI PAGI", "GARUDA SPORT", "SATE 99"];
  boards.forEach((text, i) => {
    const x = PITCH.left + (i + 0.5) * ((PITCH.right - PITCH.left) / boards.length);
    ctx.fillStyle = i % 2 ? "#f4f1e6" : "#ffb340";
    ctx.fillText(text, x, PITCH.top - 12);
    ctx.fillStyle = i % 2 ? "#ffb340" : "#f4f1e6";
    ctx.fillText(text, x, PITCH.bottom + 24);
  });
}

function drawPitch(ctx) {
  const w = PITCH.right - PITCH.left, h = PITCH.bottom - PITCH.top;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? "#2f9e4f" : "#35ab57";
    ctx.fillRect(PITCH.left + (w / stripes) * i, PITCH.top, w / stripes + 1, h);
  }
  // Mowing sheen toward the sunset end.
  const sheen = ctx.createLinearGradient(PITCH.left, 0, PITCH.right, 0);
  sheen.addColorStop(0, "rgba(255,179,64,0.10)"); sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(20,40,90,0.12)");
  ctx.fillStyle = sheen; ctx.fillRect(PITCH.left, PITCH.top, w, h);

  ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, w, h);
  const c = centre();
  ctx.beginPath(); ctx.moveTo(c.x, PITCH.top); ctx.lineTo(c.x, PITCH.bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(c.x, c.y, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 128), c.y - 118, 128, 236); // penalty box
    ctx.strokeRect(Math.min(gx, gx + dir * 52), c.y - 66, 52, 132);   // six-yard box
    ctx.beginPath(); ctx.arc(gx + dir * 92, c.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); // penalty arc
    ctx.arc(gx + dir * 92, c.y, 52, dir === 1 ? -0.93 : Math.PI - 0.93, dir === 1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    drawGoal(ctx, gx, c.y, dir);
  }
  for (const [x, y] of [[PITCH.left, PITCH.top], [PITCH.right, PITCH.top], [PITCH.left, PITCH.bottom], [PITCH.right, PITCH.bottom]]) {
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawGoal(ctx, gx, midY, dir) {
  const x0 = gx - dir * GOAL.depth;
  ctx.fillStyle = "rgba(240,246,255,0.20)";
  ctx.fillRect(Math.min(gx, x0), midY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = gx - dir * (GOAL.depth / 4) * i;
    ctx.beginPath(); ctx.moveTo(x, midY - GOAL.halfHeight); ctx.lineTo(x, midY + GOAL.halfHeight); ctx.stroke();
  }
  for (let i = 1; i < 6; i++) {
    const y = midY - GOAL.halfHeight + (GOAL.halfHeight * 2 / 6) * i;
    ctx.beginPath(); ctx.moveTo(Math.min(gx, x0), y); ctx.lineTo(Math.max(gx, x0), y); ctx.stroke();
  }
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5;
  ctx.strokeRect(Math.min(gx, x0), midY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
}

function drawPlayer(ctx, match, player, time) {
  const team = match.teams[player.team];
  const speed = Math.hypot(player.vx, player.vy);
  const bob = speed > 12 ? Math.abs(Math.sin(player.runPhase)) * 2.4 : Math.sin(time * 2 + player.slot) * 0.7;
  const jump = player.celebrate > 0 ? Math.abs(Math.sin(time * 9 + player.slot)) * 9 : 0;
  const y = player.y - bob - jump;
  // Shadow stays on the grass while the body bounces.
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(player.x + 3, player.y + 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Legs swing with the run cycle; a dive stretches the keeper sideways.
  const swing = speed > 12 ? Math.sin(player.runPhase) * 8 : 0;
  ctx.strokeStyle = team.shorts; ctx.lineWidth = 5; ctx.lineCap = "round";
  const dive = player.diveTimer > 0 ? player.face * 12 : 0;
  ctx.beginPath();
  ctx.moveTo(player.x, y + 4); ctx.lineTo(player.x + swing + dive, y + 15);
  ctx.moveTo(player.x, y + 4); ctx.lineTo(player.x - swing + dive, y + 15);
  ctx.stroke();
  // Shirt with a chest stripe, arms pumping.
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.ellipse(player.x, y - 3, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.stripe;
  ctx.fillRect(player.x - 11, y - 7, 22, 5);
  ctx.strokeStyle = team.skin; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(player.x - 9, y - 6); ctx.lineTo(player.x - 14, y + 3 - swing * 0.5);
  ctx.moveTo(player.x + 9, y - 6); ctx.lineTo(player.x + 14, y + 3 + swing * 0.5);
  ctx.stroke();
  // Head and hair.
  ctx.fillStyle = team.skin;
  ctx.beginPath(); ctx.arc(player.x, y - 19, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1d1410";
  ctx.beginPath(); ctx.arc(player.x, y - 21.5, 7, Math.PI, Math.PI * 2); ctx.fill();
  if (player.slot === 0) { // keeper gloves
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath(); ctx.arc(player.x - 14, y + 3, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(player.x + 14, y + 3, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Shirt number.
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.font = "900 10px 'Segoe UI', sans-serif"; ctx.textAlign = "center";
  ctx.fillText(String(player.slot + 1), player.x, y + 3);
}

function drawBall(ctx, match) {
  const ball = match.ball;
  const lift = clamp(ball.z, 0, 90);
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath();
  ctx.ellipse(ball.x + lift * 0.35, ball.y + 7, BALL_RADIUS * (1 - lift / 260), 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = BALL_RADIUS * (1 + lift / 130);
  const by = ball.y - lift * 0.55;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(ball.x, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#c8cede"; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = "#22293d";
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, by, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawAim(ctx, match, input) {
  const ball = match.ball;
  if (match.phase !== "play" || ball.owner?.team !== 0) return;
  const dx = input.aim.x - ball.x, dy = input.aim.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const len = 44 + match.shotCharge * 90;
  ctx.strokeStyle = match.shotCharge > 0 ? "#ffb340" : "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(ball.x + (dx / d) * len, ball.y + (dy / d) * len); ctx.stroke();
  ctx.setLineDash([]);
}

const CONFETTI = Array.from({ length: 130 }, (_, i) => ({
  x: (i * 173) % VIEW.width, off: (i * 97) % 300,
  c: ["#ffb340", "#2f7df6", "#ffffff", "#e8443a", "#37d67a"][i % 5],
  spin: i * 1.3,
}));
function drawConfetti(ctx, time) {
  for (const bit of CONFETTI) {
    const y = ((time * 130 + bit.off * 3) % (VIEW.height + 40)) - 20;
    ctx.save();
    ctx.translate(bit.x + Math.sin(time * 2 + bit.spin) * 16, y);
    ctx.rotate(time * 3 + bit.spin);
    ctx.fillStyle = bit.c; ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}

export function drawMatch(ctx, match, input, time) {
  drawStands(ctx, match, time);
  drawPitch(ctx);
  drawAim(ctx, match, input);
  // Active-player ring so the human always knows who they drive.
  const active = match.players.find((p) => p.team === 0 && p.slot === match.activeSlot);
  if (active && match.phase === "play") {
    ctx.strokeStyle = "#ffb340"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(active.x, active.y + 15, 17 + Math.sin(time * 5) * 2, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffb340";
    ctx.beginPath();
    ctx.moveTo(active.x - 7, active.y - 42); ctx.lineTo(active.x + 7, active.y - 42);
    ctx.lineTo(active.x, active.y - 32); ctx.closePath(); ctx.fill();
  }
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, match, player, time);
  drawBall(ctx, match);
  if (match.phase === "goal" || match.phase === "fulltime") drawConfetti(ctx, time);
}
