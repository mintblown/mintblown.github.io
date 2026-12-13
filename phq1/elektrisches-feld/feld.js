"use strict";

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const elementaryCharge = 1.602176634e-19;
const mass = { electron: 9.1093837e-31, proton: 1.6726219e-27 };

function bind(ids, update) {
  const inputs = ids.map(byId);
  const render = () => update(...inputs.map(input => input.type === "range" ? input.valueAsNumber : input.value));
  for (const input of inputs) input.addEventListener("input", render);
  render();
}

function set(id, text) {
  byId(id).textContent = text;
}

function caption(id, text) {
  set(id + "-caption", text);
  byId(id + "-plot").setAttribute("aria-label", text);
}

function arrowhead(ctx, x, y, angle) {
  ctx.beginPath();
  ctx.moveTo(x - 9 * Math.cos(angle - 0.45), y - 9 * Math.sin(angle - 0.45));
  ctx.lineTo(x, y);
  ctx.lineTo(x - 9 * Math.cos(angle + 0.45), y - 9 * Math.sin(angle + 0.45));
  ctx.stroke();
}

function fieldAt(x, y, charges) {
  let ex = 0;
  let ey = 0;
  for (const { cx, cy, q } of charges) {
    const dx = x - cx;
    const dy = y - cy;
    const factor = q / Math.max(1, Math.hypot(dx, dy)) ** 3;
    ex += factor * dx;
    ey += factor * dy;
  }
  return [ex, ey];
}

function pointCharge(ctx, { cx, cy, q }) {
  ctx.fillStyle = q > 0 ? "#9e3829" : "#254f88";
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(q > 0 ? "+" : "−", cx, cy);
}

function traceField(ctx, charges, width, height) {
  const [start, opposite] = charges;
  const direction = start.q;
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    let x = start.cx + 16 * Math.cos(angle);
    let y = start.cy + 16 * Math.sin(angle);
    let arrow;
    let leavesView = false;
    const points = [[x, y]];
    for (let step = 0; step < 380; step++) {
      const [ex, ey] = fieldAt(x, y, charges);
      const magnitude = Math.hypot(ex, ey);
      if (magnitude < 1e-12) break;
      x += direction * 2 * ex / magnitude;
      y += direction * 2 * ey / magnitude;
      points.push([x, y]);
      if (step === 20) arrow = [x, y, Math.atan2(ey, ex)];
      leavesView = x < 0 || x > width || y < 0 || y > height;
      if (leavesView || charges.some(({ cx, cy }) => Math.hypot(x - cx, y - cy) < 14)) break;
    }
    strokeFieldLine(ctx, points);
    if (arrow) arrowhead(ctx, ...arrow);
    if (opposite && leavesView) {
      // The equal, opposite charges mirror the off-screen continuation.
      const reflectX = x => start.cx + opposite.cx - x;
      strokeFieldLine(ctx, points.map(([x, y]) => [reflectX(x), y]));
      if (arrow) arrowhead(ctx, reflectX(arrow[0]), arrow[1], -arrow[2]);
    }
  }
  for (const charge of charges) pointCharge(ctx, charge);
}

function strokeFieldLine(ctx, [[x, y], ...points]) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const [px, py] of points) ctx.lineTo(px, py);
  ctx.stroke();
}

function drawField(type) {
  const names = {
    uniform: "Parallele Feldlinien weisen von der positiven zur negativen Platte.",
    positive: "Die Feldlinien zeigen radial von der positiven Punktladung weg.",
    negative: "Die Feldlinien zeigen radial auf die negative Punktladung zu.",
    dipole: "Die Feldlinien des Dipols zeigen von der positiven zur negativen Ladung und krümmen sich außerhalb der Verbindungslinie.",
  };
  caption("field", names[type]);
  const canvas = byId("field-plot");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#286c75";
  ctx.lineWidth = 2.5;
  if (type !== "uniform") {
    const cy = height / 2;
    const charges = type === "dipole"
      ? [{ cx: 220, cy, q: 1 }, { cx: 420, cy, q: -1 }]
      : [{ cx: width / 2, cy, q: type === "positive" ? 1 : -1 }];
    traceField(ctx, charges, width, height);
    return;
  }
  for (let y = 52; y <= 230; y += 35) {
    ctx.beginPath();
    ctx.moveTo(94, y);
    ctx.lineTo(546, y);
    ctx.stroke();
    arrowhead(ctx, width / 2, y, 0);
  }
  ctx.fillStyle = "#9e3829";
  ctx.fillRect(84, 36, 10, 208);
  ctx.fillStyle = "#254f88";
  ctx.fillRect(546, 36, 10, 208);
  ctx.font = "bold 28px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("−", 581, height / 2);
  ctx.fillStyle = "#9e3829";
  ctx.fillText("+", 59, height / 2);
}

function drawDeflection(voltage) {
  set("deflection-value", `${voltage > 0 ? "+" : ""}${number.format(voltage)} V`);
  const description = voltage === 0 ? "Ohne Ablenkspannung verläuft der Strahl geradeaus."
    : `Der Elektronenstrahl biegt zur positiven ${voltage > 0 ? "oberen" : "unteren"} Platte ab.`;
  caption("deflection", description);

  const canvas = byId("deflection-plot");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const plateStart = 120;
  const plateEnd = 520;
  const center = canvas.height / 2;
  const gap = 160;
  const accelerationVoltage = 240;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const side of [-1, 1]) {
    const upper = side === -1;
    const positive = upper === (voltage > 0);
    ctx.fillStyle = voltage === 0 ? "#516678" : positive ? "#9e3829" : "#254f88";
    const y = center + side * gap / 2;
    ctx.fillRect(plateStart, y - 3, plateEnd - plateStart, 6);
    ctx.font = "bold 22px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(voltage === 0 ? "0" : positive ? "+" : "−", plateStart - 17, y);
  }

  const curvature = voltage / (4 * accelerationVoltage * gap);
  const length = plateEnd - plateStart;
  ctx.strokeStyle = "#176f71";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, center);
  ctx.lineTo(plateStart, center);
  for (let x = 1; x <= length; x++) ctx.lineTo(plateStart + x, center - curvature * x ** 2);
  const end = 604;
  const slope = -2 * curvature * length;
  const endY = center - curvature * length ** 2 + slope * (end - plateEnd);
  ctx.lineTo(end, endY);
  ctx.stroke();
  arrowhead(ctx, end, endY, Math.atan(slope));
}

bind(["field-type"], drawField);
bind(["plate-voltage", "plate-gap"], (voltage, gapCm) => {
  set("plate-voltage-value", `${voltage} V`);
  set("plate-gap-value", `${gapCm} cm`);
  set("plate-result", `${number.format(100 * voltage / gapCm)} V/m`);
});

bind(["particle", "acceleration"], (particle, voltage) => {
  const speed = Math.sqrt(2 * elementaryCharge * voltage / mass[particle]);
  set("acceleration-value", `${voltage} V`);
  set("energy-result", `${voltage} eV`);
  set("speed-result", `${number.format(Math.round(speed))} m/s`);
});

bind(["deflection"], drawDeflection);
