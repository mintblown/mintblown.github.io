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
