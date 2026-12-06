"use strict";

const canvas = document.querySelector("#trajectory");
const ctx = canvas.getContext("2d");
const geometry = document.querySelector("#geometry");
const charge = document.querySelector("#charge");
const start = document.querySelector("#run");
const clear = document.querySelector("#clear");
const trajectoryStatus = document.querySelector("#trajectory-status");
const { width, height } = canvas;

const leftPlate = 82;
const rightPlate = 558;
const sourceRadius = 21;
const probeRadius = 11;
const positive = "#ffb389";
const negative = "#89c6ee";
const pointCharges = {
  positive: [{ x: width / 2, y: height / 2, sign: 1 }],
  dipole: [{ x: 200, y: height / 2, sign: 1 }, { x: 440, y: height / 2, sign: -1 }],
};
const step = 1 / 240;
const initialDuration = 0.2;
const initialArrows = new Map();
let probe = null;
let trail = [];
let frame = null;
let previousTime;
let remaining;

function isPlateModel() {
  return geometry.value === "plates";
}

function sources() {
  return pointCharges[geometry.value] ?? [];
}

function drawCharge(x, y, sign, radius) {
  ctx.fillStyle = sign > 0 ? positive : negative;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#162e41";
  ctx.font = `700 ${radius + 5}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sign > 0 ? "+" : "−", x, y);
}

function render() {
  ctx.clearRect(0, 0, width, height);
  if (isPlateModel()) {
    for (const [x, color, label] of [[leftPlate, positive, "+V"], [rightPlate, negative, "−V"]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x - 5, 37, 10, height - 74);
      ctx.font = "700 20px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, 20);
    }
  }
  for (const { x, y, sign } of sources()) drawCharge(x, y, sign, sourceRadius);

  if (trail.length > 1) {
    ctx.strokeStyle = "#fff1bd";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  if (probe) drawCharge(probe.x, probe.y, probe.sign, probeRadius);
  for (const { from, to } of initialArrows.get(geometry.value) ?? []) {
    drawInitialArrow(from, to);
  }
}

function drawInitialArrow(from, to) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.strokeStyle = "#b8ef96";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  for (const side of [-1, 1]) {
    const wing = angle + side * Math.PI / 5;
    ctx.moveTo(to.x - 8 * Math.cos(wing), to.y - 8 * Math.sin(wing));
    ctx.lineTo(to.x, to.y);
  }
  ctx.stroke();
}

function syncControls() {
  start.disabled = !probe || trail.length > 1 || frame !== null;
  clear.disabled = !probe;
}

function stopAnimation() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}

function clearProbe() {
  stopAnimation();
  probe = null;
  trail = [];
  trajectoryStatus.textContent = isPlateModel()
    ? "Setze eine Probeladung zwischen die Platten."
    : "Setze eine Probeladung in die Fläche.";
  syncControls();
  render();
}

function reachesObstacle(x, y) {
  if (isPlateModel()) {
    return x <= leftPlate + 5 + probeRadius || x >= rightPlate - 5 - probeRadius;
  }
  return sources().some((source) => Math.hypot(x - source.x, y - source.y) <= sourceRadius + probeRadius);
}

function placeProbe(x, y) {
  if (x < probeRadius || x > width - probeRadius || y < probeRadius || y > height - probeRadius
      || reachesObstacle(x, y) || (isPlateModel() && (y < 37 || y > height - 37))) {
    trajectoryStatus.textContent = "Wähle einen freien Startpunkt" + (isPlateModel() ? " zwischen den Platten." : " abseits der Punktladungen.");
    return;
  }
  stopAnimation();
  probe = { x, y, vx: 0, vy: 0, sign: Number(charge.value) };
  trail = [{ x, y }];
  trajectoryStatus.textContent = "Startpunkt gesetzt. Starte die Probeladung aus der Ruhe.";
  syncControls();
  render();
}

function acceleration({ x, y, sign }) {
  if (isPlateModel()) return { x: sign * 230, y: 0 };

  // Coulomb-Felder fester Punktladungen addieren sich vektoriell.
  let ax = 0;
  let ay = 0;
  for (const source of sources()) {
    const dx = x - source.x;
    const dy = y - source.y;
    const factor = sign * source.sign * 2400000 / Math.hypot(dx, dy) ** 3;
    ax += factor * dx;
    ay += factor * dy;
  }
  return { x: ax, y: ay };
}

function integrate(particle) {
  const a = acceleration(particle);
  particle.vx += a.x * step;
  particle.vy += a.y * step;
  particle.x += particle.vx * step;
  particle.y += particle.vy * step;
}

function reachesEdge({ x, y }) {
  return x < probeRadius || x > width - probeRadius || y < probeRadius || y > height - probeRadius;
}

function rememberInitialArrow() {
  const to = { ...probe };
  for (let i = 0; i < Math.round(initialDuration / step); i++) {
    integrate(to);
    if (reachesObstacle(to.x, to.y) || reachesEdge(to)) break;
  }
  if (Math.hypot(to.x - probe.x, to.y - probe.y) < 1e-6) return;
  const arrows = initialArrows.get(geometry.value) ?? [];
  arrows.push({ from: { x: probe.x, y: probe.y }, to });
  initialArrows.set(geometry.value, arrows);
}

function advance(now) {
  if (previousTime === undefined) previousTime = now;
  remaining += Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;
  let end = "";
  while (remaining >= step && !end) {
    integrate(probe);
    remaining -= step;
    if (reachesObstacle(probe.x, probe.y)) {
      end = isPlateModel() ? "Die Probeladung hat eine Platte erreicht." : "Die Probeladung hat eine Punktladung erreicht.";
    } else if (reachesEdge(probe)) {
      end = "Die Probeladung hat den Bildrand erreicht.";
    }
  }
  const last = trail[trail.length - 1];
  if (end || Math.hypot(probe.x - last.x, probe.y - last.y) >= 1) trail.push({ x: probe.x, y: probe.y });
  render();
  if (end) {
    frame = null;
    trajectoryStatus.textContent = end + " Setze eine neue Probeladung, um erneut zu starten.";
    syncControls();
  } else {
    frame = requestAnimationFrame(advance);
  }
}

canvas.addEventListener("click", (event) => {
  const box = canvas.getBoundingClientRect();
  placeProbe((event.clientX - box.left) * width / box.width, (event.clientY - box.top) * height / box.height);
});
canvas.addEventListener("keydown", (event) => {
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  const origin = probe ?? { x: width / 2, y: height / 2 - 60 };
  placeProbe(origin.x + direction[0] * 12, origin.y + direction[1] * 12);
});
start.addEventListener("click", () => {
  if (start.disabled) return;
  rememberInitialArrow();
  render();
  previousTime = undefined;
  remaining = 0;
  frame = requestAnimationFrame(advance);
  trajectoryStatus.textContent = "Die Probeladung bewegt sich.";
  syncControls();
});
clear.addEventListener("click", clearProbe);
geometry.addEventListener("change", clearProbe);
charge.addEventListener("change", () => {
  if (probe && frame === null && trail.length === 1) placeProbe(probe.x, probe.y);
});
clearProbe();
