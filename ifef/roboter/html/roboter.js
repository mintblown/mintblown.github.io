"use strict";

const driveForm = document.querySelector(".method-check");
const driveInput = driveForm.querySelector("input");
const driveStatus = driveForm.querySelector(".status");

driveForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const call = driveInput.value.trim().match(
    /^(?:this\s*\.\s*)?(?:(\w+)\s*\.\s*)?(\w+)\s*\(\s*(\w+)\s*,\s*(\w+)\s*\)\s*;$/
  );

  if (!call) {
    driveStatus.textContent = "Prüfen Sie Punkt, Klammern, Komma und das Semikolon am Ende.";
    return;
  }
  const [, receiver, name, first, second] = call;
  if (receiver !== "steuerung") {
    driveStatus.textContent = "Rufen Sie die Methode auf dem Objekt im Attribut steuerung auf. Ein Aufruf ohne Empfänger kann hier die Robotermethode erneut aufrufen.";
  } else if (name !== "fahre") {
    driveStatus.textContent = "Rufen Sie die Methode fahre der Steuerung auf.";
  } else if (first !== "geschwindigkeit" || second !== "strecke") {
    driveStatus.textContent = "Übergeben Sie zuerst geschwindigkeit und dann strecke.";
  } else {
    driveStatus.textContent = "Richtig. Der Aufruf gibt beide Parameter in der passenden Reihenfolge an die Steuerung weiter.";
  }
});

driveInput.addEventListener("input", () => { driveStatus.textContent = ""; });

const width = 100;
const height = 70;
const start = { x: width / 2, y: height / 2, heading: 0 };
const canvas = document.querySelector("#surface");
const ctx = canvas.getContext("2d");
const scale = canvas.width / width;
const editor = document.querySelector("#program");
const result = document.querySelector("#result");
const formatter = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const decimal = "(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?";
const driveCall = new RegExp(
  `^roboter\\s*\\.\\s*fahre\\s*\\(\\s*(${decimal})\\s*,\\s*(${decimal})\\s*\\)\\s*;$`
);
const turnCall = new RegExp(
  `^roboter\\s*\\.\\s*drehe\\s*\\(\\s*([+-]?${decimal})\\s*\\)\\s*;$`
);

function parseProgram(source) {
  const commands = [];
  for (const [index, rawLine] of source.split("\n").entries()) {
    const line = index + 1;
    const statement = rawLine.split("//", 1)[0].trim();
    if (!statement) continue;

    const drive = statement.match(driveCall);
    const turn = statement.match(turnCall);
    if (drive && Number.isFinite(Number(drive[1])) && Number.isFinite(Number(drive[2]))) {
      if (Number(drive[1]) <= 0) {
        throw new Error(`Zeile ${line}: Geben Sie eine Geschwindigkeit größer als 0 ein.`);
      }
      commands.push({ line, distance: Number(drive[2]) });
    } else if (turn && Number.isFinite(Number(turn[1]))) {
      commands.push({ line, angle: -Number(turn[1]) });
    } else {
      throw new Error(`Zeile ${line}: Verwenden Sie einen direkten Aufruf von roboter.fahre oder roboter.drehe pro Zeile. Verwenden Sie für drehe nur den Winkel, zum Beispiel roboter.drehe(-90);`);
    }
  }
  return commands;
}

function simulate(commands, limit) {
  let position = start;
  const path = [start];
  let completed = 0;
  let blockedLine = null;

  for (const command of commands.slice(0, limit)) {
    if (command.distance === undefined) {
      const heading = (position.heading + command.angle % 360 + 360) % 360;
      position = { ...position, heading };
    } else {
      const radians = position.heading * Math.PI / 180;
      const x = position.x + command.distance * Math.cos(radians);
      const y = position.y + command.distance * Math.sin(radians);
      const tolerance = 1e-8;
      if (x < -tolerance || x > width + tolerance || y < -tolerance || y > height + tolerance) {
        blockedLine = command.line;
        break;
      }
      position = {
        x: Math.max(0, Math.min(width, x)),
        y: Math.max(0, Math.min(height, y)),
        heading: position.heading
      };
      path.push(position);
    }
    completed++;
  }
  return { position, path, completed, blockedLine };
}

function draw({ position, path }) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#f4faf8";
  ctx.fillRect(0, 0, width, height);

  ctx.beginPath();
  for (let x = 10; x < width; x += 10) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 10; y < height; y += 10) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.strokeStyle = "#c5dbd6";
  ctx.lineWidth = 0.18;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (const point of path) ctx.lineTo(point.x, point.y);
  ctx.strokeStyle = "#126b64";
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(start.x, start.y, 1.15, 0, 2 * Math.PI);
  ctx.fillStyle = "#126b64";
  ctx.fill();

  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(position.heading * Math.PI / 180);
  ctx.beginPath();
  ctx.moveTo(3.2, 0);
  ctx.lineTo(-2, -2);
  ctx.lineTo(-2, 2);
  ctx.closePath();
  ctx.fillStyle = "#b35325";
  ctx.fill();
  ctx.restore();
}

let shown = 0;

function reset(message = "Startposition") {
  shown = 0;
  draw({ position: start, path: [start] });
  result.textContent = `${message}. Mitte der Fläche, Blick nach rechts.`;
}

function preview(singleStep) {
  let commands;
  try {
    commands = parseProgram(editor.value);
  } catch (error) {
    result.textContent = error.message;
    return;
  }
  if (!commands.length) {
    result.textContent = "Geben Sie mindestens einen Fahr- oder Drehbefehl ein.";
    return;
  }
  const state = simulate(commands, singleStep ? shown + 1 : commands.length);
  shown = state.completed;
  draw(state);

  const { x, y, heading } = state.position;
  const progress = state.blockedLine === null
    ? `${shown} von ${commands.length} Befehlen ausgeführt.`
    : `Stopp vor Zeile ${state.blockedLine}. Die Strecke würde über den Rand führen.`;
  result.textContent = `${progress} Position vom linken oberen Rand aus: ${formatter.format(x)} cm nach rechts, ${formatter.format(y)} cm nach unten. Blickrichtung: ${formatter.format(heading)}° im Uhrzeigersinn ab rechts.`;
}

document.querySelector("#run").addEventListener("click", () => preview(false));
document.querySelector("#step").addEventListener("click", () => preview(true));
document.querySelector("#reset").addEventListener("click", () => reset());
editor.addEventListener("input", () => reset("Code geändert. Vorschau an der Startposition"));
reset();
