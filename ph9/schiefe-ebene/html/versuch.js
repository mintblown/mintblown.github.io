const distance = document.querySelector("#distance");
const vehicleMass = document.querySelector("#vehicle-mass");
const removeWeight = document.querySelector("#remove-weight");
const addWeight = document.querySelector("#add-weight");
const weightCountValue = document.querySelector("#weight-count");
const distanceValue = document.querySelector("#distance-value");
const load = document.querySelector("#load");
const totalMass = document.querySelector("#total-mass");
const canvas = document.querySelector("#ramp");
const context = canvas.getContext("2d");

const grade = 0.2;
const angle = Math.atan(grade);
const startX = 155;
const startY = 138;
const pixelsPerCentimeter = 4.4;
const maxWeights = 5;
const gramsPerWeight = 50;
const massFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 12 });
let weightCount = 0;

function line(x1, y1, x2, y2, color, width = 2) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function label(value, x, y, color, align = "left") {
  context.fillStyle = color;
  context.font = "700 24px Arial, sans-serif";
  context.textAlign = align;
  context.fillText(value, x, y);
}

function disc(x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
}

function drawSetup(centimeters, weightCount) {
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  context.setTransform(canvas.width / 640, 0, 0, canvas.height / 300, 0, 0);

  const rampLeft = 36;
  const rampRight = 604;
  const baseY = 246;
  const topAt = (x) => startY + (x - startX) * grade;
  const end = centimeters * pixelsPerCentimeter;

  context.fillStyle = "#28243d";
  context.fillRect(0, 0, 640, 300);
  for (let x = 20; x < 640; x += 20) {
    line(x, 0, x, 300, "#35304a", 1);
  }
  for (let y = 20; y < 300; y += 20) {
    line(0, y, 640, y, "#35304a", 1);
  }

  context.fillStyle = "#403a56";
  context.beginPath();
  context.moveTo(rampLeft, baseY);
  context.lineTo(rampLeft, topAt(rampLeft));
  context.lineTo(rampRight, topAt(rampRight));
  context.lineTo(rampRight, baseY);
  context.closePath();
  context.fill();
  for (let x = rampLeft; x <= rampRight; x += 71) {
    line(x, topAt(x), x, baseY, "#514b68");
    disc(x, baseY, 3, "#9c96b1");
  }
  line(rampLeft, topAt(rampLeft), rampRight, topAt(rampRight), "#9c96b1", 5);
  line(24, baseY, 616, baseY, "#817a99");
  label("20 % Gefälle", 36, 280, "#e4dfef");

  context.save();
  context.translate(startX, startY);
  context.rotate(angle);
  const markerColor = "#edb9cd";
  const distanceColor = "#d4e6a8";
  line(0, 0, end, 0, distanceColor, 5);
  for (const x of [0, end]) {
    line(x, -25, x, 12, markerColor, 4);
    line(x, -65, x, -47, distanceColor);
  }
  line(0, -56, end, -56, distanceColor);
  for (const x of [0, end]) {
    disc(x, -56, 4, distanceColor);
  }
  for (let step = 10; step < centimeters; step += 10) {
    const x = step * pixelsPerCentimeter;
    line(x, -56, x, -51, distanceColor, 1);
  }
  label(`${centimeters} cm`, end / 2, -69, distanceColor, "center");

  context.fillStyle = "#6099bf";
  context.fillRect(-94, -30, 94, 18);
  line(-94, -29, -2, -29, "#b5d7ec");
  line(-88, -21, -62, -21, "#cfe5f3");
  line(-55, -21, -29, -21, "#cfe5f3");
  line(-22, -21, -6, -21, "#cfe5f3");
  for (const x of [-76, -18]) {
    disc(x, -9, 9, "#181629");
    disc(x, -9, 5, "#b6b4c8");
    disc(x, -9, 2, "#52506a");
  }
  const loadCenter = -47;
  const deckY = -30;
  const weightHeight = 10;
  const weightWidth = 34;
  line(loadCenter, deckY, loadCenter, deckY - maxWeights * weightHeight - 8, "#ddd9e8", 4);
  for (let index = 0; index < weightCount; index += 1) {
    const top = deckY - (index + 1) * weightHeight;
    context.fillStyle = "#ad775e";
    context.fillRect(loadCenter - weightWidth / 2, top, weightWidth, weightHeight - 1);
    line(loadCenter - 15, top + 1, loadCenter + 15, top + 1, "#edb9cd");
  }
  context.restore();

  const finishX = startX + end * Math.cos(angle);
  const finishY = startY + end * Math.sin(angle);
  label("Start", startX, startY + 36, markerColor, "center");
  label("Ziel", finishX, finishY + 25, markerColor, "center");
}

function updateSetup() {
  const centimeters = Number(distance.value);
  const loadMass = weightCount * gramsPerWeight;
  distanceValue.value = `${centimeters} cm`;
  distance.setAttribute("aria-valuetext", distanceValue.value);
  weightCountValue.value = `${weightCount} Stück`;
  load.value = `${loadMass} g Zuladung`;
  removeWeight.disabled = weightCount === 0;
  addWeight.disabled = weightCount === maxWeights;
  const rawMass = vehicleMass.valueAsNumber;
  if (Number.isFinite(rawMass) && rawMass >= 0) {
    totalMass.value = `${massFormat.format(rawMass + loadMass)} g`;
  } else {
    totalMass.value = vehicleMass.validity.valid ? "Rohmasse eingeben" : "Rohmasse als Zahl ab 0 g eingeben";
  }
  canvas.setAttribute("aria-label", `Fahrzeug am Start einer schiefen Ebene mit 20 % Gefälle. Die Zuladung beträgt ${loadMass} g. Das Ziel liegt ${centimeters} cm entlang der Rampe vom Start entfernt.`);
  if (context) drawSetup(centimeters, weightCount);
}

distance.addEventListener("input", updateSetup);
vehicleMass.addEventListener("input", updateSetup);
removeWeight.addEventListener("click", () => {
  weightCount -= 1;
  updateSetup();
});
addWeight.addEventListener("click", () => {
  weightCount += 1;
  updateSetup();
});
new ResizeObserver(updateSetup).observe(canvas);
updateSetup();

for (const button of document.querySelectorAll(".hint button")) {
  const back = document.getElementById(button.getAttribute("aria-controls"));
  const card = back.closest(".flip-card");
  const front = card.querySelector(".flip-front");
  const title = front.querySelector("h3").textContent;
  button.addEventListener("click", () => {
    const flipped = card.classList.toggle("is-flipped");
    button.setAttribute("aria-expanded", flipped);
    button.setAttribute("aria-label", flipped ? `Zur Beobachtung – ${title}` : `Karte drehen – ${title}`);
    button.textContent = flipped ? "Zur Beobachtung" : "Karte drehen";
    front.setAttribute("aria-hidden", flipped);
    back.setAttribute("aria-hidden", !flipped);
  });
}
