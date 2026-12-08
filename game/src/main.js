// Senja Strikers — match loop, human controls, HUD and shot staging.
import { TEAMS, TUNING, MATCH_SECONDS, PITCH } from "./config.js";
import { createMatch, kickoff, matchMinute, activePlayer, nearestSenjaSlot, say } from "./world.js";
import { movePlayer, passBall, shootBall, tackle, stepBall, restartOut } from "./physics.js";
import { updateAI } from "./ai.js";
import { createInput, moveVector, sprinting } from "./input.js";
import { createAudio } from "./audio.js";
import { drawMatch } from "./render.js";

const canvas = document.getElementById("pitch");
const ctx = canvas.getContext("2d");
const els = {
  score: document.getElementById("score"),
  clock: document.getElementById("clock"),
  state: document.getElementById("match-state"),
  commentary: document.getElementById("commentary"),
  stamina: document.getElementById("stamina-fill"),
  shot: document.getElementById("shot-fill"),
  overlay: document.getElementById("overlay"),
  banner: document.getElementById("banner"),
};
const input = createInput(canvas);
const audio = createAudio();
const match = createMatch(TEAMS);
kickoff(match, 0);

const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

function showBanner(html) {
  els.banner.innerHTML = html;
  els.banner.hidden = false;
}
function hideBanner() { els.banner.hidden = true; }

function startMatch() {
  match.score = [0, 0];
  match.clock = 0;
  match.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
  for (const p of match.players) { p.stamina = 1; p.celebrate = 0; }
  kickoff(match, 0);
  match.phase = "play";
  els.overlay.hidden = true;
  hideBanner();
  say(match, "We're under way in the sunset final!");
  audio.start(); audio.whistle(false);
}

function onGoal(team) {
  match.score[team]++;
  match.lastScorer = team;
  match.phase = "goal";
  match.phaseTimer = 2.6;
  for (const p of match.players) p.celebrate = p.team === team ? 2.6 : 0;
  const name = TEAMS[team].name;
  showBanner(team === 0
    ? `GOAL!<small>${name} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].name} · ${matchMinute(match)}'</small>`
    : `GOAL<small>${TEAMS[0].name} ${match.score[0]} – ${match.score[1]} ${name} · ${matchMinute(match)}'</small>`);
  say(match, team === 0
    ? "GOAL! The Senja end erupts — what a finish!"
    : "Merah score. Heads up, Senja — plenty of clock left.");
  audio.goal();
}

function fullTime() {
  match.phase = "fulltime";
  const [a, b] = match.score;
  const verdict = a > b ? "SENJA LIFT THE TROPHY!" : a < b ? "MERAH TAKE THE FINAL" : "HONOURS EVEN";
  const poss = match.stats.possession;
  const possPct = Math.round((poss[0] / Math.max(1, poss[0] + poss[1])) * 100);
  showBanner(`${verdict}<small>FULL TIME ${a} – ${b} · SHOTS ${match.stats.shots[0]}–${match.stats.shots[1]} · PASSES ${match.stats.passes[0]}–${match.stats.passes[1]} · POSSESSION ${possPct}% · PRESS R</small>`);
  say(match, a > b ? "Full time! Senja are champions of the sunset final."
    : a < b ? "Full time. Merah edge it — run it back with R."
    : "Full time, level. Press R for the rematch.");
  audio.whistle(true);
}

function switchPlayer() {
  const ball = match.ball;
  const candidates = match.players
    .filter((p) => p.team === 0 && p.slot !== 0 && p.slot !== match.activeSlot)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  if (candidates[0]) match.activeSlot = candidates[0].slot;
}

function humanTurn(dt) {
  const player = activePlayer(match);
  const vec = moveVector(input);
  const wantsSprint = sprinting(input) && player.stamina > 0.02;
  const hasBall = match.ball.owner === player;
  let speed = TUNING.playerSpeed * player.pace;
  if (hasBall) speed *= TUNING.dribbleSlow;
  if (wantsSprint && (vec.x || vec.y)) {
    speed *= TUNING.sprintBoost;
    player.stamina = Math.max(0, player.stamina - dt * TUNING.staminaDrain);
  } else {
    player.stamina = Math.min(1, player.stamina + dt * TUNING.staminaRegen);
  }
  movePlayer(player, vec.x, vec.y, speed, dt);
  player.tackleTimer = Math.max(0, player.tackleTimer - dt);

  for (const action of input.queued.splice(0)) {
    if (action === "pass" && hasBall) { if (passBall(match, player, input.aim.x, input.aim.y)) audio.kick(0.35); }
    if (action === "through" && hasBall) { if (passBall(match, player, input.aim.x, input.aim.y, true)) audio.kick(0.5); }
    if (action === "tackle" && !hasBall) tackle(match, player);
    if (action === "switch") switchPlayer();
    if (action === "pause" && match.phase === "play") { match.phase = "paused"; showBanner("PAUSED<small>P TO RESUME</small>"); }
    else if (action === "pause" && match.phase === "paused") { match.phase = "play"; hideBanner(); }
    if (action === "restart") startMatch();
    if (action === "mute") say(match, audio.toggleMute() ? "Sound off." : "Sound on — hear that crowd.");
  }
  if (input.shotHeld && hasBall) {
    match.shotCharge = Math.min(1, match.shotCharge + dt * 1.5);
  }
  if (input.shotReleased) {
    input.shotReleased = false;
    if (hasBall && match.shotCharge > 0.04) {
      if (shootBall(match, player, input.aim.x, input.aim.y, match.shotCharge)) audio.kick(match.shotCharge);
    }
    match.shotCharge = 0;
  }
  if (!hasBall) match.shotCharge = 0;
}

function step(dt) {
  if (match.phase === "paused" || match.phase === "ready") return;
  if (match.phase === "goal") {
    match.phaseTimer -= dt;
    for (const p of match.players) p.celebrate = Math.max(0, p.celebrate - dt);
    updateAI(match, dt * 0.25);
    if (match.phaseTimer <= 0) {
      hideBanner();
      if (match.clock >= MATCH_SECONDS) { fullTime(); return; }
      kickoff(match, match.lastScorer === 0 ? 1 : 0);
      match.phase = "play";
      audio.whistle(false);
    }
    return;
  }
  if (match.phase === "fulltime") { updateAI(match, dt * 0.3); return; }

  match.clock += dt;
  if (match.ball.owner) match.stats.possession[match.ball.owner.team] += dt;
  humanTurn(dt);
  updateAI(match, dt);
  // Auto-switch to the nearest Senja shirt when defending a loose ball.
  if (match.ball.owner?.team === 1) {
    const nearest = nearestSenjaSlot(match);
    const current = activePlayer(match);
    const gap = Math.hypot(current.x - match.ball.x, current.y - match.ball.y);
    const near = match.players.find((p) => p.team === 0 && p.slot === nearest);
    if (Math.hypot(near.x - match.ball.x, near.y - match.ball.y) < gap - 130) match.activeSlot = nearest;
  }
  const event = stepBall(match, dt);
  if (event?.goal !== undefined) onGoal(event.goal);
  else if (event?.out) restartOut(match);
  if (match.clock >= MATCH_SECONDS && match.phase === "play") fullTime();
}

function syncHud() {
  els.score.textContent = `${match.score[0]} – ${match.score[1]}`;
  els.clock.textContent = `${matchMinute(match)}'`;
  els.state.textContent = {
    ready: "KICK-OFF READY", play: "LIVE · SENJA ATTACK →",
    goal: "GOAL!", paused: "PAUSED", fulltime: "FULL TIME",
  }[match.phase];
  els.commentary.textContent = match.commentary;
  els.stamina.style.width = `${Math.round(activePlayer(match).stamina * 100)}%`;
  els.shot.style.width = `${Math.round(match.shotCharge * 100)}%`;
}

// Deterministic staging so screenshots show the real game at its best.
function stageShot(name) {
  els.overlay.hidden = name === "start" ? false : true;
  if (name === "start") { match.phase = "ready"; kickoff(match, 0); return; }
  startMatch();
  const bySlot = (team, slot) => match.players.find((p) => p.team === team && p.slot === slot);
  if (name === "play") {
    match.clock = MATCH_SECONDS * 0.63; match.score = [1, 1];
    const fwd = bySlot(0, 4);
    Object.assign(fwd, { x: 742, y: 286, vx: 150, vy: -30 });
    Object.assign(bySlot(0, 3), { x: 612, y: 392, vx: 90, vy: -40 });
    Object.assign(bySlot(0, 1), { x: 388, y: 238 });
    Object.assign(bySlot(0, 2), { x: 402, y: 428 });
    Object.assign(bySlot(1, 1), { x: 812, y: 252, vx: -70, vy: 30 });
    Object.assign(bySlot(1, 2), { x: 838, y: 404 });
    Object.assign(bySlot(1, 3), { x: 664, y: 318, vx: 60, vy: 20 });
    Object.assign(bySlot(1, 4), { x: 512, y: 210 });
    Object.assign(bySlot(1, 0), { x: 986, y: 306 });
    match.activeSlot = 4;
    Object.assign(match.ball, { x: 762, y: 284, vx: 0, vy: 0, owner: fwd, lastTouch: fwd });
    input.aim.x = PITCH.right; input.aim.y = 286;
    match.shotCharge = 0.62;
    say(match, "Senja break through — the shot is loading up!");
  }
  if (name === "goal") {
    match.clock = MATCH_SECONDS * 0.78; match.score = [1, 1];
    const fwd = bySlot(0, 4);
    Object.assign(fwd, { x: 880, y: 300 });
    Object.assign(bySlot(0, 3), { x: 720, y: 410 });
    Object.assign(bySlot(1, 0), { x: 972, y: 368, diveTimer: 0.5 });
    Object.assign(match.ball, { x: 1012, y: 272, vx: 0, vy: 0, z: 34, owner: null, lastTouch: fwd });
    onGoal(0);
  }
  if (name === "end") {
    match.clock = MATCH_SECONDS; match.score = [2, 1];
    match.stats.shots = [7, 5]; match.stats.passes = [31, 24];
    match.stats.possession = [52, 38];
    for (const p of match.players) if (p.team === 0) p.celebrate = 3;
    fullTime();
  }
}

document.getElementById("kickoff").addEventListener("click", startMatch);
for (const button of document.querySelectorAll(".difficulty button")) {
  button.addEventListener("click", () => {
    match.difficulty = Number(button.dataset.level);
    document.querySelectorAll(".difficulty button").forEach((b) => b.classList.toggle("chosen", b === button));
  });
}
window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && match.phase === "ready") startMatch();
  if ((e.key === "r" || e.key === "R") && match.phase !== "play") startMatch();
});

if (shotMode) stageShot(shotMode);
syncHud();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shotMode) step(dt);
  drawMatch(ctx, match, input, now / 1000);
  syncHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console; harmless in the browser.
window.senjaStrikers = { match, startMatch, step };
