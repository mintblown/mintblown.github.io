"use strict";

const format = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
for (const details of document.querySelectorAll(".simulation")) {
  const summary = details.querySelector("summary");
  details.addEventListener("toggle", () => {
    if (!details.open) {
      details.querySelector("iframe")?.remove();
      return;
    }
    if (details.querySelector("iframe")) return;
    const frame = document.createElement("iframe");
    frame.title = summary.textContent.trim();
    frame.src = details.dataset.src;
    frame.allowFullscreen = true;
    details.append(frame);
  });
}

function drawWave(canvas, cycles, { phase = 0, nodes = null } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  const center = height / 2;
  const padding = 8;
  const span = width - 2 * padding;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#bfd2d6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, center);
  ctx.lineTo(width - padding, center);
  ctx.stroke();

  for (const sign of nodes ? [-1, 1] : [1]) {
    ctx.strokeStyle = sign === 1 ? "#1c6471" : "#508795";
    ctx.setLineDash(sign === 1 ? [] : [7, 5]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= span; x++) {
      const y = center - sign * Math.sin(2 * Math.PI * cycles * x / span + phase) * height * 0.32;
      ctx.lineTo(x + padding, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  if (nodes) {
    ctx.fillStyle = "#18384e";
    for (const position of nodes) {
      ctx.beginPath();
      ctx.arc(padding + span * position, center, 4, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

function wavelength(frequency, lab) {
  const length = 343 / frequency;
  drawWave(lab.querySelector("canvas"), 2 / length);
  return [`${frequency} Hz`, `${format.format(length)} m`];
}

function string(mode, lab) {
  const ends = lab.querySelector("select").value;
  const open = ends === "open";
  const fixed = ends === "fixed";
  const halfWaves = ends === "mixed" ? mode - 0.5 : mode;
  const nodes = Array.from({ length: fixed ? mode + 1 : mode },
    (_, i) => (i + (open ? 0.5 : 0)) / halfWaves);
  drawWave(lab.querySelector("canvas"), halfWaves / 2, { phase: open ? Math.PI / 2 : 0, nodes });
  lab.querySelector("[data-left]").textContent = { fixed: "Festes Ende", open: "Offenes Ende", mixed: "Geschlossenes Ende" }[ends];
  lab.querySelector("[data-right]").textContent = fixed ? "Festes Ende" : "Offenes Ende";
  const antinodes = open ? mode + 1 : mode;
  const width = ends === "mixed" ? 4 : 2;
  const divisor = halfWaves * (ends === "mixed" ? 2 : 1);
  const length = divisor === 1 ? `${width} L` : `${width} L / ${divisor}`;
  return [mode, `${antinodes} ${antinodes === 1 ? "Bauch" : "Bäuche"} · ${nodes.length} Knoten · λ = ${length}`];
}

function grating(wavelengthNm, lab) {
  const positionCm = 100 * Math.tan(Math.asin(wavelengthNm / 2000));
  const screen = lab.querySelector(".screen");
  screen.style.setProperty("--shift", `${100 * positionCm / 80}%`);
  screen.style.setProperty("--light", `hsl(${(700 - wavelengthNm) * 0.92} 85% 70%)`);
  return [`${wavelengthNm} nm`, `${format.format(positionCm)} cm`];
}

function polarizer(angle, lab) {
  const percent = 100 * Math.cos(angle * Math.PI / 180) ** 2;
  const diagram = lab.querySelector(".polarizers");
  diagram.style.setProperty("--angle", `${angle}deg`);
  diagram.style.setProperty("--transmission", `${percent}%`);
  return [`${angle}°`, `${format.format(percent)} %`];
}

for (const lab of document.querySelectorAll(".lab")) {
  const input = lab.querySelector("input");
  const value = lab.querySelector("[data-value]");
  const result = lab.querySelector("[data-result]");
  const render = { wavelength, string, grating, polarizer }[lab.dataset.lab];
  const update = () => {
    [value.value, result.value] = render(input.valueAsNumber, lab);
  };
  input.addEventListener("input", update);
  lab.querySelector("select")?.addEventListener("change", update);
  update();
}
