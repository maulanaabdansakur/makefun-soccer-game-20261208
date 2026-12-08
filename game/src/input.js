// Keyboard and mouse: movement vector, aim point and one-shot actions.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    aim: { x: 900, y: 320 },
    queued: [], // "pass" | "through" | "tackle" | "switch" | "pause" | "restart" | "mute"
    shotHeld: false,
    shotReleased: false,
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "tab"].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === "j" || k === " ") input.queued.push("pass");
    if (k === "e") input.queued.push("through");
    if (k === "l") input.queued.push("tackle");
    if (k === "q" || k === "tab") input.queued.push("switch");
    if (k === "p") input.queued.push("pause");
    if (k === "r") input.queued.push("restart");
    if (k === "m") input.queued.push("mute");
    if (k === "k") input.shotHeld = true;
  };
  const up = (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === "k") { input.shotHeld = false; input.shotReleased = true; }
  };
  const aimFromEvent = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.aim.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.aim.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  };
  canvas.addEventListener("mousemove", aimFromEvent);
  canvas.addEventListener("mousedown", (e) => {
    aimFromEvent(e);
    if (e.button === 0) input.queued.push("pass");
    if (e.button === 2) input.shotHeld = true;
  });
  canvas.addEventListener("mouseup", (e) => {
    if (e.button === 2) { input.shotHeld = false; input.shotReleased = true; }
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  return input;
}

export function moveVector(input) {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.has("a") || k.has("arrowleft")) x -= 1;
  if (k.has("d") || k.has("arrowright")) x += 1;
  if (k.has("w") || k.has("arrowup")) y -= 1;
  if (k.has("s") || k.has("arrowdown")) y += 1;
  return { x, y };
}

export const sprinting = (input) => input.keys.has("shift");
