"use strict";

const element = id => document.getElementById(id);
const sliders = ["lever", "wheel", "spool", "offset"].map(element);
const detail = element("detail").getContext("2d");
const track = element("track").getContext("2d");
const run = element("run");
const phase = element("phase");
const slowStart = element("slow-start");
const startDuration = 1;
const slowRate = 0.05;
const format = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const degrees = angle => angle * 180 / Math.PI;
const color = { ink: "#203b40", orange: "#ae4c20", blue: "#205fa3", green: "#147967", slip: "#ac3434" };
let model;
let frame = null;
let previous = null;
let remainder = 0;
let elapsed = 0;
let started = false;

function line(ctx, x1, y1, x2, y2, stroke, weight = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function disk(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(ctx, label, x, y, fill = color.ink, align = "left") {
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.textAlign = align;
  ctx.fillStyle = fill;
  ctx.fillText(label, x, y);
}

function arrow(ctx, x, y, angle, length, fill) {
  const endX = x + length * Math.cos(angle);
  const endY = y + length * Math.sin(angle);
  line(ctx, x, y, endX, endY, fill, 3);
  for (const side of [-1, 1]) {
    const wing = angle + side * 0.5;
    line(ctx, endX, endY, endX - 9 * Math.cos(wing), endY - 9 * Math.sin(wing), fill, 3);
  }
}

function wheel(ctx, x, y, radius, angle, marks) {
  disk(ctx, x, y, radius, "#263e44");
  disk(ctx, x, y, radius * 0.78, "#dce9e6");
  for (let i = 0; i < 12; i++) {
    const spoke = Math.PI / 2 + angle + i * Math.PI / 6;
    const dx = Math.cos(spoke);
    const dy = Math.sin(spoke);
    line(ctx, x + dx * radius * 0.38, y + dy * radius * 0.38,
      x + dx * radius * 0.76, y + dy * radius * 0.76, "#7b9595", 2);
    if (marks) {
      line(ctx, x + dx * radius * 0.82, y + dy * radius * 0.82,
        x + dx * radius, y + dy * radius, marks, 4);
    }
  }
  disk(ctx, x, y, 4, color.ink);
}

function drawDetail(state) {
  const ctx = detail;
  const scale = 700;
  const ground = 318;
  const axleX = 255;
  const axleY = ground - model.radius * scale;
  const pivotX = axleX + model.offset * scale;
  const pivotY = axleY - pivotHeight * scale;
  const frontX = axleX + Math.max(0.28, model.offset + 0.08) * scale;
  const tipX = axleX + state.x * scale;
  const tipY = axleY - state.y * scale;
  const marks = model.slipping ? color.slip : color.green;

  ctx.fillStyle = "#f3f8f6";
  ctx.fillRect(0, 0, 960, 360);
  ctx.fillStyle = "#dce9e5";
  ctx.fillRect(0, ground, 960, 42);
  line(ctx, 0, ground, 960, ground, "#688984");
  const spacing = model.radius * Math.PI / 6 * scale;
  const shift = (axleX - model.distance * scale) % spacing;
  for (let x = shift; x <= 960; x += spacing) {
    line(ctx, x, ground + 1, x, ground + 11, marks, 2);
  }
  ctx.fillStyle = "#6b918a";
  ctx.fillRect(axleX - 15, pivotY - 1, frontX - axleX + 30, 13);
  ctx.fillStyle = "#4b6c68";
  ctx.fillRect(pivotX - 20, pivotY - 7, 40, 8);
  wheel(ctx, frontX, axleY, model.radius * scale, model.distance / model.radius);
  wheel(ctx, axleX, axleY, model.radius * scale, model.wheelTravel / model.radius, marks);

  disk(ctx, axleX, axleY, model.spool * scale, color.blue);
  const wrapAngle = model.wheelTravel / model.radius;
  line(ctx, axleX, axleY, axleX + model.spool * scale * Math.cos(wrapAngle),
    axleY + model.spool * scale * Math.sin(wrapAngle), "#fff", 1.5);
  line(ctx, pivotX, pivotY, tipX, tipY, color.orange, 6);
  line(ctx, axleX, axleY, tipX, tipY, color.blue, 2);
  disk(ctx, pivotX, pivotY, 5, color.ink);
  disk(ctx, tipX, tipY, 4, color.orange);
  if (state.ropeForce > 0.01) {
    const direction = Math.atan2(axleY - tipY, axleX - tipX);
    const length = Math.min(Math.hypot(axleX - tipX, axleY - tipY) * 0.85, 16 + 18 * state.ropeForce);
    arrow(ctx, tipX, tipY, direction, length, color.blue);
  }

  line(ctx, axleX, 340, pivotX, 340, color.ink, 1);
  line(ctx, axleX, 336, axleX, 344, color.ink, 1);
  line(ctx, pivotX, 336, pivotX, 344, color.ink, 1);
  text(ctx, `a = ${format.format(model.offset * 100)} cm`, pivotX + 8, 346);
  text(ctx, `L = ${format.format(model.lever * 100)} cm`, 20, 33, color.orange);
  text(ctx, `r = ${format.format(model.spool * 1000)} mm`, 20, 57, color.blue);
  text(ctx, `d = ${format.format(model.radius * 200)} cm`, 20, 81);
  text(ctx, "Fahrt", 876, 31, color.ink, "right");
  arrow(ctx, 886, 25, 0, 45, color.ink);
}

function drawTrack() {
  const ctx = track;
  const left = 64;
  const width = 814;
  const range = Math.max(2, model.ropeTravel * model.ratio * 1.2, model.distance * 1.1);
  const magnitude = 10 ** Math.floor(Math.log10(range / 5));
  const rough = range / 5 / magnitude;
  const tick = (rough <= 1 ? 1 : rough <= 2 ? 2 : rough <= 5 ? 5 : 10) * magnitude;
  const maximum = Math.ceil(range / tick) * tick;
  const end = left + model.distance / maximum * width;

  ctx.fillStyle = "#f3f8f6";
  ctx.fillRect(0, 0, 960, 120);
  line(ctx, left, 69, left + width, 69, "#6e8c86", 3);
  line(ctx, left, 69, end, 69, color.green, 5);
  for (let i = 0; i <= Math.round(maximum / tick); i++) {
    const value = i * tick;
    const x = left + value / maximum * width;
    line(ctx, x, 69, x, 81, color.ink, 1);
    text(ctx, format.format(value), x, 103, color.ink, "center");
  }
  ctx.fillStyle = "#126b64";
  ctx.fillRect(end - 16, 43, 41, 12);
  disk(ctx, end - 9, 58, 6, color.ink);
  disk(ctx, end + 17, 58, 6, color.ink);
  line(ctx, end, 63, end, 69, color.orange, 2);
}

function draw() {
  const state = mechanism(model);
  drawDetail(state);
  drawTrack();
  for (const [id, value] of Object.entries({
    "spring-angle": degrees(state.angle),
    "spring-force": state.springForce,
    "rope-angle": degrees(state.ropeAngle),
    "angle-factor": state.angleFactor,
    "rope-force": state.ropeForce,
    ratio: model.ratio,
    distance: model.distance,
    speed: model.speed,
    ideal: model.ropeTravel * model.ratio
  })) {
    element(id).textContent = format.format(value);
  }

  let message = "Bereit";
  if (started) {
    if (model.finished) message = model.distance > 0 ? "Fahrt beendet" : "Antrieb zu schwach zum Anfahren";
    else if (frame === null) message = model.slipping ? "Pause · Rad dreht durch" : "Pause";
    else if (model.slipping) message = "Rad dreht durch";
    else message = state.pulling ? "Rad greift" : "Auto rollt aus";
    if (!model.finished && frame !== null && slowStart.checked && elapsed < startDuration) {
      message += " · Zeitlupe";
    }
  }
  if (phase.textContent !== message) phase.textContent = message;
}

function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  previous = null;
}

function reset() {
  stop();
  started = false;
  remainder = 0;
  elapsed = 0;
  const [lever, wheelSize, spool, offset] = sliders.map(slider => {
    const value = Number(slider.value);
    element(slider.id + "-value").value = format.format(value);
    return value;
  });
  model = createModel({ lever: lever / 100, radius: wheelSize / 200, spool: spool / 1000, offset: offset / 100 });
  run.textContent = "Fahrt starten";
  draw();
}

function animate(time) {
  if (previous !== null) {
    const wallTime = Math.min((time - previous) / 1000, 0.05);
    const slowRemaining = Math.max(0, startDuration - elapsed);
    const slowWallTime = slowStart.checked ? Math.min(wallTime, slowRemaining / slowRate) : 0;
    const simulationTime = slowWallTime * slowRate + (wallTime - slowWallTime);
    elapsed += simulationTime;
    if (Math.abs(elapsed - startDuration) < 1e-9) elapsed = startDuration;
    remainder += simulationTime;
  }
  previous = time;
  while (remainder >= stepTime && !model.finished) {
    advanceModel(model);
    remainder -= stepTime;
  }
  if (model.finished) {
    stop();
    run.textContent = "Neue Fahrt";
  } else {
    frame = requestAnimationFrame(animate);
  }
  draw();
}

run.addEventListener("click", () => {
  if (frame !== null) {
    stop();
    run.textContent = "Weiterfahren";
    draw();
    return;
  }
  if (model.finished) reset();
  started = true;
  frame = requestAnimationFrame(animate);
  run.textContent = "Pause";
  draw();
});
for (const slider of sliders) slider.addEventListener("input", reset);
element("reset").addEventListener("click", reset);
element("slip-example").addEventListener("click", () => {
  const values = [5, 4, 20, 5];
  sliders.forEach((slider, i) => { slider.value = values[i]; });
  reset();
});
reset();
