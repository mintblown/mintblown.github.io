"use strict";

const radius = 4;
const fleetSize = 3;
const directions = [
  { dq: 1, dr: 0 },
  { dq: 0, dr: 1 },
  { dq: -1, dr: 1 },
  { dq: -1, dr: 0 },
  { dq: 0, dr: -1 },
  { dq: 1, dr: -1 },
];
const board = document.querySelector("#board");
const message = document.querySelector("#message");
const revealed = document.querySelector("#revealed");
const scans = document.querySelector("#scans");
const restart = document.querySelector("#restart");
const help = document.querySelector("#help");
const helpLines = document.querySelector("#help-lines");
const helpLegend = document.querySelector("#help-legend");
const cells = new Map();
const scanned = new Set();
const found = new Set();
const observations = new Map();
let markedLines = [];
let helpVisible = false;
let hiddenShips = new Set();
let active = null;
let tabCell;

function key(q, r) {
  return `${q},${r}`;
}

function scanArea(origin) {
  return new Set(origin.gridLines.flatMap(line => line.map(cell => cell.id).filter(id => id !== origin.id)));
}

function render() {
  const coverage = hiddenShips.size ? observations.get(active)?.area : null;
  for (const [id, { button, label }] of cells) {
    const isFound = found.has(id);
    const isScanned = scanned.has(id) && !isFound;
    const total = isScanned && hiddenShips.size ? observations.get(id).count : null;
    button.classList.toggle("scanned", isScanned);
    button.classList.toggle("found", isFound);
    button.classList.toggle("active", id === active);
    button.classList.toggle("ray", coverage?.has(id) ?? false);
    button.textContent = total ?? (isScanned ? "·" : "");
    const status = isFound ? "Remoulader-Schiff enttarnt"
      : total !== null ? `${total} ${total === 1 ? "Echo" : "Echos"}`
        : isScanned ? "gescannt" : "ungescannt";
    button.setAttribute("aria-label", `${label}, ${status}`);
  }
  revealed.textContent = `${found.size} von ${fleetSize}`;
  scans.textContent = scanned.size;
  help.disabled = scanned.size === 0 || !hiddenShips.size;
  if (help.disabled) helpVisible = false;
  updateHelp();
}

function classifyLines() {
  const remaining = fleetSize - found.size;
  const clues = [...observations.values()];
  const excluded = new Set(scanned);
  for (const clue of clues) {
    if (clue.count === 0) for (const id of clue.area) excluded.add(id);
  }
  const candidates = [...cells.values()].filter(cell => !excluded.has(cell.id));
  const positiveClues = clues.filter(clue => clue.count > 0);
  const hits = new Map(gridLines.map(line => [line, 0]));
  const placement = [];
  let solutions = 0;

  function search(start) {
    const needed = remaining - placement.length;
    if (needed > 0) {
      for (let i = start; i <= candidates.length - needed; i++) {
        placement.push(candidates[i]);
        search(i + 1);
        placement.pop();
      }
      return;
    }
    if (positiveClues.some(({ area, count }) =>
      placement.filter(cell => area.has(cell.id)).length !== count)) return;
    solutions++;
    const touched = new Set(placement.flatMap(cell => cell.gridLines));
    for (const line of touched) hits.set(line, hits.get(line) + 1);
  }

  search(0);
  return gridLines.flatMap(line => {
    const count = hits.get(line);
    return count ? [{ line, certain: count === solutions }] : [];
  });
}

function drawHelp() {
  if (!helpVisible) return;
  const bounds = board.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  helpLines.width = Math.round(bounds.width * scale);
  helpLines.height = Math.round(bounds.height * scale);
  const ctx = helpLines.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  for (const { line, certain } of markedLines) {
    const first = line[0].button.getBoundingClientRect();
    const last = line.at(-1).button.getBoundingClientRect();
    ctx.beginPath();
    ctx.strokeStyle = certain ? "#ff636d" : "#ffd84b";
    ctx.lineWidth = certain ? 3 : 1.5;
    ctx.globalAlpha = certain ? 0.9 : 0.68;
    ctx.setLineDash(certain ? [] : [5, 5]);
    ctx.moveTo(first.left - bounds.left + first.width / 2, first.top - bounds.top + first.height / 2);
    ctx.lineTo(last.left - bounds.left + last.width / 2, last.top - bounds.top + last.height / 2);
    ctx.stroke();
  }
}

function updateHelp() {
  help.setAttribute("aria-pressed", String(helpVisible));
  helpLines.hidden = helpLegend.hidden = !helpVisible;
  if (!helpVisible) return;
  markedLines = classifyLines().sort((a, b) => Number(a.certain) - Number(b.certain));
  drawHelp();
}

function selectCell(cell) {
  if (tabCell) tabCell.button.tabIndex = -1;
  tabCell = cell;
  tabCell.button.tabIndex = 0;
}

function scan(cell) {
  if (!hiddenShips.size) return;
  const { id, label, button } = cell;
  active = id;
  if (found.has(id)) {
    message.textContent = `${label}: Dieses Remoulader-Schiff ist schon enttarnt.`;
    render();
    return;
  }
  scanned.add(id);
  if (hiddenShips.delete(id)) {
    found.add(id);
    for (const observation of observations.values()) {
      if (observation.area.has(id)) observation.count--;
    }
    message.textContent = hiddenShips.size
      ? `${label}: Remoulader-Schiff enttarnt! Die Scannerkarte hat sich aktualisiert.`
      : `Alle Remoulader-Schiffe enttarnt. Du hast ${scanned.size} Felder gescannt!`;
  } else {
    const area = scanArea(cell);
    const count = [...hiddenShips].filter(position => area.has(position)).length;
    observations.set(id, { area, count });
    message.textContent = count === 0 ? `${label}: Kein Echo auf den sechs Scanlinien.`
      : `${label}: Insgesamt ${count} ${count === 1 ? "Echo" : "Echos"} auf den sechs Scanlinien.`;
  }
  render();
  button.classList.remove("ping");
  // Restart the ripple when the player scans the same field again.
  void button.offsetWidth;
  button.classList.add("ping");
}

function navigate(event, cell) {
  const direction = {
    ArrowRight: directions[0],
    ArrowDown: directions[event.shiftKey ? 2 : 1],
    ArrowLeft: directions[3],
    ArrowUp: directions[event.shiftKey ? 5 : 4],
  }[event.key];
  if (!direction) return;
  event.preventDefault();
  cells.get(key(cell.q + direction.dq, cell.r + direction.dr))?.button.focus();
}

for (let r = -radius; r <= radius; r++) {
  const row = document.createElement("div");
  row.className = "hex-row";
  const first = Math.max(-radius, -r - radius);
  const last = Math.min(radius, -r + radius);
  for (let q = first; q <= last; q++) {
    const id = key(q, r);
    const label = `${String.fromCharCode(65 + q + radius)}${r + radius + 1}`;
    const button = document.createElement("button");
    const cell = { id, q, r, label, button };
    button.type = "button";
    button.className = "cell";
    button.tabIndex = -1;
    button.addEventListener("focus", () => selectCell(cell));
    button.addEventListener("click", () => {
      selectCell(cell);
      scan(cell);
    });
    button.addEventListener("keydown", event => navigate(event, cell));
    cells.set(id, cell);
    row.append(button);
  }
  board.append(row);
}

const center = cells.get(key(0, 0));
const axes = [cell => cell.q, cell => cell.r, cell => cell.q + cell.r];
const gridLines = axes.flatMap(axis => {
  const groups = new Map();
  for (const cell of cells.values()) {
    const position = axis(cell);
    if (!groups.has(position)) groups.set(position, []);
    const line = groups.get(position);
    line.push(cell);
    (cell.gridLines ??= []).push(line);
  }
  return [...groups.values()];
});

function newMission() {
  const pool = [...cells.keys()];
  hiddenShips = new Set();
  for (let count = 0; count < fleetSize; count++) {
    const choice = Math.floor(Math.random() * pool.length);
    hiddenShips.add(pool.splice(choice, 1)[0]);
  }
  scanned.clear();
  found.clear();
  observations.clear();
  helpVisible = false;
  active = null;
  for (const { button } of cells.values()) button.classList.remove("ping");
  message.textContent = "Wähle eine Wabe für deinen ersten Scan.";
  selectCell(center);
  render();
}

restart.addEventListener("click", () => {
  newMission();
  center.button.focus();
});
help.addEventListener("click", () => {
  helpVisible = !helpVisible;
  updateHelp();
});
new ResizeObserver(drawHelp).observe(board);
newMission();
