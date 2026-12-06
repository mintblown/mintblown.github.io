"use strict";

const canvas = document.querySelector("#capacitor");
const ctx = canvas.getContext("2d");
const connected = document.querySelector("#connected");
const gap = document.querySelector("#gap");
const gapValue = document.querySelector("#gap-value");
const voltage = document.querySelector("#voltage");
const plateCharge = document.querySelector("#plate-charge");
const switchState = document.querySelector("#switch-state");

const supplyVoltage = 10000;
const vacuumPermittivity = 8.8541878128e-12;
const airRelativePermittivity = 1.0006;
const plateArea = 0.1; // m²
const fixedPlate = 118;
const pixelsPerCentimeter = 34;
const plateTop = 55;
const plateBottom = 195;
const number = new Intl.NumberFormat("de-DE");
const microcoulombs = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const centimeters = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1 });
let chargingGap = gap.valueAsNumber;
let drag = null;

function rightPlate() {
  return fixedPlate + gap.valueAsNumber * pixelsPerCentimeter;
}

function wire(points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

function dot(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 2 * Math.PI);
  ctx.fill();
}

function render() {
  const distance = gap.valueAsNumber;
  const x = rightPlate();
  const measuredVoltage = connected.checked ? supplyVoltage : supplyVoltage * distance / chargingGap;
  gapValue.value = centimeters.format(distance) + " cm";
  voltage.value = number.format(Math.round(measuredVoltage)) + " V";
  const chargeGap = connected.checked ? distance : chargingGap;
  const charge = vacuumPermittivity * airRelativePermittivity * plateArea * supplyVoltage / (chargeGap / 100);
  plateCharge.value = "+" + microcoulombs.format(charge * 1e6) + " µC";

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 3;
  ctx.strokeStyle = ctx.fillStyle = "#b5d3e2";
  wire([[fixedPlate, plateBottom], [fixedPlate, 280], [237, 280]]);
  wire([[fixedPlate, 280], [fixedPlate, 295]]);
  wire([[103, 295], [133, 295]]);
  wire([[108, 303], [128, 303]]);
  wire([[113, 311], [123, 311]]);
  wire([[291, 280], [385, 280]]);
  wire([[445, 280], [520, 280], [520, 78], [x, 78]]);
  wire([[385, 280], [445, connected.checked ? 280 : 253]]);
  dot(385, 280);
  dot(445, 280);
  dot(fixedPlate, 280);
  ctx.beginPath();
  ctx.arc(264, 280, 27, 0, 2 * Math.PI);
  ctx.stroke();
  wire([[246, 280], [256, 280]]);
  wire([[272, 280], [282, 280]]);
  wire([[277, 275], [277, 285]]);

  ctx.textAlign = "center";
  ctx.font = "600 19px system-ui";
  ctx.fillText("10.000 V DC", 264, 331);
  ctx.fillText("0 V (Erde)", fixedPlate, 38);
  ctx.fillText("↔", x, 38);
  ctx.fillText("Schalter", 415, 314);
  ctx.fillStyle = "#89c6ee";
  ctx.fillRect(fixedPlate - 6, plateTop, 12, plateBottom - plateTop);
  ctx.fillStyle = "#ffb389";
  ctx.fillRect(x - 6, plateTop, 12, plateBottom - plateTop);

  ctx.strokeStyle = "#b5d3e2";
  wire([[fixedPlate, 216], [x, 216]]);
  wire([[fixedPlate, 209], [fixedPlate, 223]]);
  wire([[x, 209], [x, 223]]);
  ctx.fillStyle = "#e0f1f8";
  ctx.fillText(gapValue.value, (fixedPlate + x) / 2, 242);
}

function pointerPosition(event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * canvas.width / box.width,
    y: (event.clientY - box.top) * canvas.height / box.height,
  };
}

function overPlate({ x, y }) {
  return Math.abs(x - rightPlate()) <= 22 && y >= plateTop - 8 && y <= plateBottom + 8;
}

canvas.addEventListener("pointerdown", (event) => {
  const point = pointerPosition(event);
  if (drag || event.button !== 0 || !overPlate(point)) return;
  drag = { id: event.pointerId, offset: point.x - rightPlate() };
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = "grabbing";
});

canvas.addEventListener("pointermove", (event) => {
  const point = pointerPosition(event);
  if (!drag) {
    canvas.style.cursor = overPlate(point) ? "grab" : "";
    return;
  }
  if (drag.id !== event.pointerId) return;
  const distance = (point.x - drag.offset - fixedPlate) / pixelsPerCentimeter;
  gap.value = Math.max(Number(gap.min), Math.min(Number(gap.max), distance)).toFixed(1);
  render();
});

canvas.addEventListener("lostpointercapture", (event) => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  canvas.style.cursor = overPlate(pointerPosition(event)) ? "grab" : "";
});

gap.addEventListener("input", render);
connected.addEventListener("change", () => {
  if (!connected.checked) chargingGap = gap.valueAsNumber;
  switchState.textContent = connected.checked
    ? "Schalter geschlossen. Die Quelle hält die Spannung bei 10.000 V."
    : "Schalter offen. Die Ladung der rechten Platte bleibt konstant.";
  render();
});
render();
