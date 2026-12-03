const distance = document.querySelector("#distance");
const vehicleMass = document.querySelector("#vehicle-mass");
const removeWeight = document.querySelector("#remove-weight");
const addWeight = document.querySelector("#add-weight");
const start = document.querySelector("#start");
const reset = document.querySelector("#reset");
const record = document.querySelector("#record");
const time = document.querySelector("#time");
const result = document.querySelector("#result");
const canvas = document.querySelector("#ramp");
const context = canvas.getContext("2d");

const ballMass = 20;
const gramsPerWeight = 50;
const maxWeights = 5;
const gravity = 9.81;
const pixelsPerCentimeter = 3.4;
const massFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 12 });
const timeFormat = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const distanceValue = document.querySelector("#distance-value");
const weightCountValue = document.querySelector("#weight-count");
const load = document.querySelector("#load");
const totalMass = document.querySelector("#total-mass");

let weightCount = 0;
let traveled = 0;
let frame = null;
let pendingMeasurement = null;

function line(x1, y1, x2, y2, color, width = 2) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function disc(x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
}

function label(text, x, y, color, align = "left") {
  context.font = "700 24px Arial, sans-serif";
  context.textAlign = align;
  context.fillStyle = color;
  context.fillText(text, x, y);
}

function drawSetup() {
  if (!context) return;
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * scale);
  const height = Math.round(canvas.clientHeight * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(width / 640, 0, 0, height / 500, 0, 0);

  const startX = 162;
  const finishX = startX + Number(distance.value) * pixelsPerCentimeter;
  const carX = startX + traveled * pixelsPerCentimeter;
  const pulleyX = 550;
  const pulleyY = 138;
  const radius = 15;
  const ballX = pulleyX + radius;
  const ballY = 175 + traveled * pixelsPerCentimeter;
  const trackY = 150;
  const measureY = 222;
  const marker = "#edb9cd";
  const measure = "#d4e6a8";

  context.fillStyle = "#28243d";
  context.fillRect(0, 0, 640, 500);
  for (let x = 20; x < 640; x += 20) line(x, 0, x, 500, "#35304a", 1);
  for (let y = 20; y < 500; y += 20) line(0, y, 640, y, "#35304a", 1);

  context.fillStyle = "#403a56";
  context.fillRect(36, trackY, pulleyX - 36, 20);
  line(36, trackY, pulleyX, trackY, "#9c96b1", 4);
  line(startX, trackY, finishX, trackY, measure, 4);
  for (const x of [startX, finishX]) {
    line(x, trackY, x, trackY + 18, marker, 4);
    line(x, measureY - 8, x, measureY + 8, measure);
  }
  label("Start", startX, 198, marker, "center");
  label("Ziel", finishX, 198, marker, "center");
  line(startX, measureY, finishX, measureY, measure);
  label(`${distance.value} cm`, (startX + finishX) / 2, 252, measure, "center");

  disc(pulleyX, pulleyY, radius, "#9c96b1");
  disc(pulleyX, pulleyY, 10, "#52506a");
  disc(pulleyX, pulleyY, 4, "#ddd9e8");
  context.beginPath();
  context.moveTo(carX, pulleyY - radius);
  context.lineTo(pulleyX, pulleyY - radius);
  context.arc(pulleyX, pulleyY, radius, -Math.PI / 2, 0);
  context.lineTo(ballX, ballY);
  context.strokeStyle = "#e4dfef";
  context.lineWidth = 2;
  context.stroke();

  disc(ballX, ballY, 14, "#b46e89");
  disc(ballX - 4, ballY - 5, 4, "#edb9cd");
  label("20 g", ballX + 24, ballY + 8, marker);

  context.fillStyle = "#6099bf";
  context.fillRect(carX - 94, 120, 94, 18);
  line(carX - 94, 121, carX - 2, 121, "#b5d7ec");
  for (const x of [carX - 76, carX - 18]) {
    disc(x, 141, 9, "#181629");
    disc(x, 141, 5, "#b6b4c8");
    disc(x, 141, 2, "#52506a");
  }
  line(carX - 47, 120, carX - 47, 62, "#ddd9e8", 4);
  for (let index = 0; index < weightCount; index += 1) {
    const y = 110 - index * 10;
    context.fillStyle = "#ad775e";
    context.fillRect(carX - 64, y, 34, 9);
    line(carX - 62, y + 1, carX - 32, y + 1, "#edb9cd");
  }
}

function updateSettings() {
  const rawMass = vehicleMass.valueAsNumber;
  const validMass = Number.isFinite(rawMass) && rawMass > 0;
  const loadMass = weightCount * gramsPerWeight;
  distanceValue.value = `${distance.value} cm`;
  distance.setAttribute("aria-valuetext", distanceValue.value);
  weightCountValue.value = `${weightCount} Stück`;
  load.value = `${loadMass} g Zuladung`;
  totalMass.value = validMass ? `${massFormat.format(rawMass + loadMass)} g` : "Rohmasse größer als 0 g eingeben";
  removeWeight.disabled = frame !== null || weightCount === 0;
  addWeight.disabled = frame !== null || weightCount === maxWeights;
  vehicleMass.disabled = frame !== null;
  distance.disabled = frame !== null;
  start.disabled = frame !== null || !validMass;
}

function returnToStart() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  pendingMeasurement = null;
  record.disabled = true;
  traveled = 0;
  time.textContent = "0,00 s";
  result.value = "";
  updateSettings();
  drawSetup();
}

function run() {
  // Both masses share the same acceleration. The hanging weight drives the system.
  const acceleration = gravity * ballMass / (vehicleMass.valueAsNumber + weightCount * gramsPerWeight + ballMass);
  const target = Number(distance.value);
  const arrival = Math.sqrt(2 * (target / 100) / acceleration);
  const started = performance.now();

  function advance(now) {
    const elapsed = Math.min((now - started) / 1000, arrival);
    const finished = elapsed === arrival;
    traveled = finished ? target : 50 * acceleration * elapsed ** 2;
    time.textContent = `${timeFormat.format(elapsed)} s`;
    drawSetup();
    if (finished) {
      frame = null;
      const measured = (Math.round(elapsed * 100) + Math.floor(Math.random() * 7) - 3) / 100;
      pendingMeasurement = { source: "sim", count: weightCount, time: measured };
      record.disabled = false;
      result.value = `Simulierter Messwert ${timeFormat.format(measured)} s. Beschleunigung ${timeFormat.format(acceleration)} m/s².`;
      updateSettings();
    } else {
      frame = requestAnimationFrame(advance);
    }
  }

  returnToStart();
  frame = requestAnimationFrame(advance);
  updateSettings();
}

distance.addEventListener("input", returnToStart);
vehicleMass.addEventListener("input", returnToStart);
removeWeight.addEventListener("click", () => {
  weightCount -= 1;
  returnToStart();
});
addWeight.addEventListener("click", () => {
  weightCount += 1;
  returnToStart();
});
start.addEventListener("click", run);
reset.addEventListener("click", returnToStart);
new ResizeObserver(drawSetup).observe(canvas);
returnToStart();

const realForm = document.querySelector("#real-form");
const realWeights = document.querySelector("#real-weights");
const realTime = document.querySelector("#real-time");
const stopwatchToggle = document.querySelector("#stopwatch-toggle");
const stopwatchTime = document.querySelector("#stopwatch-time");
const recordReal = document.querySelector("#record-real");
const status = document.querySelector("#measurement-status");
const rows = document.querySelector("#measurement-rows");
const exportCsv = document.querySelector("#export-csv");
const plot = document.querySelector("#measurements");
const plotContext = plot.getContext("2d");
const measurements = [];
const series = {
  sim: { color: "#496da3", label: "Simulation" },
  real: { color: "#a74b77", label: "Realer Versuch" },
};

function recordMeasurement({ source, count, time }) {
  measurements.push({
    source, count, time,
    mass: vehicleMass.valueAsNumber + count * gramsPerWeight,
    distance: Number(distance.value),
  });
  status.textContent = `${series[source].label}: ${massFormat.format(time)} s bei ${massFormat.format(measurements.at(-1).mass)} g eingetragen.`;
  updateMeasurements();
}

function selectedMeasurements() {
  return measurements.filter((point) => point.distance === Number(distance.value));
}

function drawMeasurements() {
  if (!plotContext) return;
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(plot.clientWidth * scale);
  const height = Math.round(plot.clientHeight * scale);
  plot.width = width;
  plot.height = height;
  const ctx = plotContext;
  ctx.setTransform(width / 640, 0, 0, height / 360, 0, 0);

  const points = selectedMeasurements();
  ctx.font = "700 20px Arial, sans-serif";
  ctx.fillStyle = "#382f52";
  if (points.length === 0) {
    ctx.textAlign = "center";
    ctx.fillText("Für diese Strecke liegen noch keine Messwerte vor.", 320, 175);
    return;
  }

  const left = 85;
  const right = 610;
  const top = 43;
  const bottom = 288;
  const minMass = Math.min(...points.map((point) => point.mass));
  const maxMass = Math.max(...points.map((point) => point.mass));
  const massSpan = Math.max(50, maxMass - minMass);
  const xStart = minMass - massSpan * 0.12;
  const xEnd = maxMass + massSpan * 0.12;
  const minTime = Math.min(...points.map((point) => point.time));
  const maxTime = Math.max(...points.map((point) => point.time));
  const padding = Math.max(0.04, (maxTime - minTime) * 0.12);
  const yMin = Math.max(0, minTime - padding);
  const yMax = maxTime + padding;
  const xAt = (mass) => left + (mass - xStart) / (xEnd - xStart) * (right - left);
  const yAt = (seconds) => bottom - (seconds - yMin) / (yMax - yMin) * (bottom - top);

  ctx.fillText("Fahrzeit (s)", left, 26);
  ctx.textAlign = "center";
  ctx.fillText("Fahrzeugmasse (g)", (left + right) / 2, 346);
  ctx.font = "18px Arial, sans-serif";
  for (let index = 0; index <= 4; index += 1) {
    const seconds = yMin + (yMax - yMin) * index / 4;
    const y = yAt(seconds);
    ctx.strokeStyle = "#d8dae4";
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(timeFormat.format(seconds), left - 12, y + 6);
  }
  const masses = [...new Set(points.map((point) => point.mass))].sort((a, b) => a - b);
  let lastLabelX = -Infinity;
  for (const mass of masses) {
    const x = xAt(mass);
    ctx.strokeStyle = "#d8dae4";
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    const label = massFormat.format(mass);
    const halfWidth = ctx.measureText(label).width / 2;
    if (x - halfWidth >= lastLabelX && x + halfWidth <= 638) {
      ctx.textAlign = "center";
      ctx.fillText(label, x, 314);
      lastLabelX = x + halfWidth + 10;
    }
  }

  for (const [source, style] of Object.entries(series)) {
    ctx.fillStyle = style.color;
    ctx.strokeStyle = style.color;
    for (const mass of masses) {
      const group = points.filter((point) => point.source === source && point.mass === mass);
      const center = xAt(mass);
      group.forEach((point, index) => {
        const x = center + (source === "sim" ? -5 : 5) + (index % 5 - 2) * 2;
        ctx.beginPath();
        ctx.arc(x, yAt(point.time), 4, 0, Math.PI * 2);
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      if (group.length > 1) {
        const x = center + (source === "sim" ? -15 : 15);
        const y = yAt(group.reduce((sum, point) => sum + point.time, 0) / group.length);
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function updateMeasurements() {
  exportCsv.disabled = measurements.length === 0;
  rows.replaceChildren();
  for (const point of selectedMeasurements()) {
    const row = rows.insertRow();
    for (const value of [series[point.source].label, point.count, massFormat.format(point.mass), massFormat.format(point.time)]) {
      row.insertCell().textContent = value;
    }
  }
  drawMeasurements();
}

exportCsv.addEventListener("click", () => {
  const header = "Quelle;Messstrecke (cm);Massestücke;Fahrzeugmasse (g);Fahrzeit (s)";
  const decimal = (value) => String(value).replace(".", ",");
  const lines = measurements.map((point) => [
    series[point.source].label,
    point.distance,
    point.count,
    decimal(point.mass),
    decimal(point.time),
  ].join(";"));
  const csv = new Blob(["\uFEFF", [header, ...lines].join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(csv);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ph9-seilzug-messwerte.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

record.addEventListener("click", () => {
  if (!pendingMeasurement) return;
  recordMeasurement(pendingMeasurement);
  pendingMeasurement = null;
  record.disabled = true;
});
realForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (stopwatchStarted !== null) return;
  if (!(vehicleMass.valueAsNumber > 0) || !Number.isFinite(vehicleMass.valueAsNumber)) {
    status.textContent = "Gib zuerst oben die Rohmasse des Fahrzeugs ein.";
    return;
  }
  const seconds = realTime.valueAsNumber;
  if (!(seconds > 0)) {
    status.textContent = "Gib eine Fahrzeit größer als 0 s ein.";
    return;
  }
  recordMeasurement({ source: "real", count: realWeights.valueAsNumber, time: seconds });
  realTime.value = "";
  stopwatchTime.textContent = "0,00 s";
  realTime.focus();
});

let stopwatchStarted = null;
let stopwatchFrame;

function showStopwatch(now) {
  const elapsed = Math.max(0, now - stopwatchStarted) / 1000;
  stopwatchTime.textContent = `${timeFormat.format(elapsed)} s`;
  return elapsed;
}

function tickStopwatch(now) {
  showStopwatch(now);
  stopwatchFrame = requestAnimationFrame(tickStopwatch);
}

stopwatchToggle.addEventListener("click", () => {
  const now = performance.now();
  if (stopwatchStarted === null) {
    stopwatchStarted = now;
    stopwatchToggle.textContent = "Stoppuhr stoppen";
    realTime.value = "";
    realTime.readOnly = true;
    recordReal.disabled = true;
    showStopwatch(now);
    stopwatchFrame = requestAnimationFrame(tickStopwatch);
  } else {
    cancelAnimationFrame(stopwatchFrame);
    realTime.value = showStopwatch(now).toFixed(2);
    stopwatchStarted = null;
    stopwatchToggle.textContent = "Stoppuhr starten";
    realTime.readOnly = false;
    recordReal.disabled = false;
    status.textContent = `Stoppuhr gestoppt bei ${stopwatchTime.textContent}`;
  }
});
distance.addEventListener("input", () => {
  status.textContent = "";
  updateMeasurements();
});
new ResizeObserver(drawMeasurements).observe(plot);
updateMeasurements();
