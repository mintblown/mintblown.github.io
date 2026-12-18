"use strict";

const missionText = "Wir holen dich ab";
const missionPassword = "STERN";
const passwordTarget = [...new Set(missionPassword + shifted)].join("");
const missionMethods = {
  ...methods,
  password: {
    ...methods.password,
    short: "Caesar mit Passwort · C3 STERN",
    hint: "Such den Buchstaben oben. Lies in deiner STERN-Tabelle den Buchstaben darunter ab.",
    target: passwordTarget
  }
};

startWheel(shift);

const passwordWorkshop = document.querySelector("#password-workshop");
const passwordForm = document.querySelector("#password-form");
const passwordRow = document.querySelector("#password-row");
const passwordStatus = document.querySelector("#password-status");
const passwordPreview = helperTable({ target: "·".repeat(alphabet.length) }, "");
document.querySelector("#password-preview").append(passwordPreview);
const passwordCells = [...passwordPreview.querySelectorAll("tr:last-child td")];

function passwordError() {
  const row = response(passwordRow.value);
  if (row.length !== alphabet.length || new Set(row).size !== alphabet.length) {
    return "Schreib alle 26 Buchstaben genau einmal in die untere Zeile.";
  }
  return row === passwordTarget ? "" : "Prüfe die Reihenfolge. Beginne mit STERN. Geh dann das C3-Alphabet ab D durch.";
}

function feedback(element, message, correct) {
  element.textContent = message;
  element.classList.toggle("success", correct && Boolean(message));
  element.classList.toggle("error", !correct && Boolean(message));
}

passwordRow.addEventListener("input", () => {
  const row = response(passwordRow.value);
  passwordCells.forEach((cell, index) => {
    cell.textContent = row[index] || "·";
  });
  feedback(passwordStatus, "", false);
  const step = plan.find(item => item.id === "password");
  if (step) feedback(step.status, "", false);
});

passwordForm.addEventListener("submit", event => {
  event.preventDefault();
  const error = passwordError();
  feedback(passwordStatus, error || "Die Tabelle stimmt.", !error);
});

const clearMission = letters(missionText);
const stepList = document.querySelector("#steps");
const addButtons = [...document.querySelectorAll("[data-add]")];
const sendButton = document.querySelector("#send");
const result = document.querySelector("#result");
const summary = document.querySelector("#journey-summary");
const plan = [];
let travelling = false;
let hasTravelled = false;

document.querySelector("#mission-source").textContent = clearMission;

function buildFenceInput(step, length) {
  const grid = helperTable(step.method, " ".repeat(length));
  grid.classList.add("fence-input-grid");
  grid.querySelector("table").setAttribute("aria-label", "Ausfüllbarer vierzeiliger Gartenzaun");
  const cells = Array.from({ length });
  const firstRow = [];
  grid.querySelectorAll("tr").forEach((row, rowIndex) => {
    [...row.querySelectorAll("td")].forEach((cell, column) => {
      if (!cell.classList.contains("rail-letter")) return;
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 1;
      input.autocomplete = "off";
      input.autocapitalize = "characters";
      input.spellcheck = false;
      input.setAttribute("aria-label", `Zeile ${rowIndex + 1}, Spalte ${column + 1}`);
      input.addEventListener("input", () => {
        input.value = response(input.value);
        if (input.value) cells[column + 1]?.focus();
      });
      cell.replaceChildren(input);
      cells[column] = input;
      if (rowIndex === 0) firstRow.push(column + 1);
    });
  });
  const tip = document.createElement("p");
  tip.className = "step-source";
  const columns = new Intl.ListFormat("de").format(firstRow.map(String));
  tip.textContent = "Tipp für die erste Zeile · Lies die Buchstaben in " +
    (firstRow.length === 1 ? "Spalte " : "den Spalten ") + columns +
    " von links nach rechts. Schreibe sie zuerst ins Feld „Dein Geheimtext“. Lies dann die Zeilen 2, 3 und 4 genauso ab.";
  step.raster.replaceChildren(grid, tip);
  step.rasterFields = cells;
}

function syncPlan() {
  let source = clearMission;
  for (const [index, step] of plan.entries()) {
    step.heading.textContent = step.method.short;
    step.inputLabel.textContent = "Dein Geheimtext";
    if (step.lastSource !== source) feedback(step.status, "", false);
    step.lastSource = source;
    step.source.textContent = source || "Hier fehlt noch der Ausgangstext.";
    if (step.raster) {
      if (step.rasterSource !== source) {
        step.raster.replaceChildren();
        step.rasterFields = [];
        if (source) buildFenceInput(step, source.length);
        step.rasterSource = source;
      }
      for (const field of step.rasterFields) field.disabled = travelling;
    }
    source = response(step.input.value);
    step.input.disabled = travelling;
    step.remove.disabled = travelling;
    step.check.disabled = travelling;
    step.move.hidden = plan.length < 2;
    step.move.disabled = travelling || index === 0;
  }
  for (const button of addButtons) {
    button.disabled = travelling || plan.some(step => step.id === button.dataset.add);
  }
  passwordRow.disabled = travelling;
  passwordForm.querySelector("button").disabled = travelling;
  sendButton.disabled = travelling || !plan.length;
  sendButton.textContent = hasTravelled ? "Finn erneut losschicken" : "Finn losschicken";
}

for (const button of addButtons) {
  button.addEventListener("click", () => {
    const id = button.dataset.add;
    const method = missionMethods[id];
    const item = document.createElement("li");
    item.innerHTML = `
      <div class="step-header"><h3></h3><div class="step-controls">
        <button type="button" class="step-move">Nach oben</button>
        <button type="button" class="step-remove">Entfernen</button>
      </div></div>
      <p class="step-source">Ausgangstext <strong class="cipher-text"></strong></p>
      <details><summary>Hilfe öffnen</summary><p>${method.hint}</p></details>
      <label for="step-${id}"></label>
      <textarea id="step-${id}" rows="2" maxlength="180" autocomplete="off" spellcheck="false" autocapitalize="characters"></textarea>
      <button type="button" class="step-check">Geheimtext prüfen</button>
      <p class="step-feedback" role="status"></p>`;
    const step = {
      id,
      method,
      heading: item.querySelector("h3"),
      source: item.querySelector("strong"),
      details: item.querySelector("details"),
      inputLabel: item.querySelector("label"),
      input: item.querySelector("textarea"),
      item,
      move: item.querySelector(".step-move"),
      remove: item.querySelector(".step-remove"),
      check: item.querySelector(".step-check"),
      status: item.querySelector(".step-feedback")
    };
    if (id === "fence") {
      step.details.open = true;
      step.details.querySelector("summary").textContent = "Gartenzaun-Raster";
      step.raster = document.createElement("div");
      step.details.append(step.raster);
    }
    if (id === "password") {
      const link = document.createElement("a");
      link.href = "#password-workshop";
      link.textContent = "Zur STERN-Tabelle ↑";
      link.addEventListener("click", () => {
        passwordWorkshop.open = true;
      });
      step.details.append(link);
    }
    if (id === "caesar") {
      const link = document.createElement("a");
      const wheel = document.querySelector("#mission-wheel");
      link.href = "#mission-wheel";
      link.textContent = "Zur Caesar-Scheibe ↑";
      link.addEventListener("click", () => {
        wheel.open = true;
      });
      step.details.append(link);
    }
    step.check.setAttribute("aria-label", method.short + " prüfen");
    step.check.addEventListener("click", () => {
      const source = step.lastSource;
      const answer = response(step.input.value);
      const error = !source ? "Hier fehlt noch der Ausgangstext."
        : id === "password" && passwordError() ? "Prüfe zuerst deine STERN-Tabelle."
        : !answer ? "Gib einen Geheimtext aus Buchstaben von A bis Z ein."
        : answer !== transform(source, method) ? "Prüfe die Buchstaben und ihre Reihenfolge."
        : "";
      feedback(step.status, error || "Dein Geheimtext stimmt.", !error);
    });
    step.move.setAttribute("aria-label", method.short + " nach oben verschieben");
    step.move.addEventListener("click", () => {
      const index = plan.indexOf(step);
      const previous = plan[index - 1];
      plan.splice(index - 1, 2, step, previous);
      stepList.insertBefore(item, previous.item);
      syncPlan();
      (step.move.disabled ? step.check : step.move).focus();
    });
    step.remove.setAttribute("aria-label", method.short + " entfernen");
    step.remove.addEventListener("click", () => {
      plan.splice(plan.indexOf(step), 1);
      item.remove();
      syncPlan();
      button.focus();
    });
    step.input.addEventListener("input", () => {
      feedback(step.status, "", false);
      syncPlan();
    });
    stepList.append(item);
    plan.push(step);
    syncPlan();
    (step.rasterFields?.[0] ?? step.input).focus();
  });
}

const route = document.querySelector("#route");
const messenger = document.querySelector("#messenger");
const thief = document.querySelector("#thief");
const santa = document.querySelector("#santa");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const fullDistance = route.getTotalLength();

function placeFigure(figure, distance, path = route) {
  const point = path.getPointAtLength(distance);
  figure.style.left = `${point.x / 10}%`;
  figure.style.top = `${point.y / 5}%`;
}

const ambush = fullDistance * .51;
placeFigure(thief, ambush);
placeFigure(messenger, 0);

function travel(from, to, path = route) {
  if (reducedMotion.matches) {
    placeFigure(messenger, to, path);
    return Promise.resolve();
  }
  messenger.classList.add("walking");
  const duration = Math.abs(to - from) * 5;
  return new Promise(resolve => {
    const start = performance.now();
    function frame(now) {
      const fraction = Math.min(1, (now - start) / duration);
      placeFigure(messenger, from + fraction * (to - from), path);
      if (fraction < 1) {
        requestAnimationFrame(frame);
      } else {
        messenger.classList.remove("walking");
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

function journeyMessage(message, type = "") {
  summary.textContent = message;
  result.textContent = message;
  result.className = ["mission-result", type].filter(Boolean).join(" ");
}

function resetMap() {
  santa.hidden = false;
  messenger.classList.remove("returning");
  placeFigure(messenger, 0);
  thief.hidden = true;
  thief.classList.remove("caught");
}

function showMap() {
  document.querySelector("#map-title").scrollIntoView({
    behavior: reducedMotion.matches ? "instant" : "smooth",
    block: "start"
  });
}

const villages = ["caesar", "password", "fence"];
function showVisits() {
  const note = document.querySelector("#visit-note");
  const progress = document.querySelector("#progress");
  try {
    let count = 0;
    for (const id of villages) {
      const visited = sessionStorage.getItem("winter-village-" + id) === "visited";
      if (visited) count++;
      for (const link of document.querySelectorAll(`a[href="learn-${id}.html"]`)) {
        link.classList.toggle("visited", visited);
      }
    }
    progress.textContent = count + " von 3 Elfendörfern besucht";
    note.hidden = count === villages.length;
    note.textContent = "Wenn du Hilfe brauchst, folge den grünen Wegen zu den Elfendörfern.";
  } catch {
    note.hidden = true;
    progress.textContent = "";
  }
}

for (const id of villages) {
  const path = document.querySelector("#path-" + id);
  for (const link of document.querySelectorAll(`a[href="learn-${id}.html"]`)) {
    link.addEventListener("click", async event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (travelling) return;
      travelling = true;
      syncPlan();
      resetMap();
      showMap();
      summary.textContent = "Finn fährt ins Elfendorf …";
      await travel(0, path.getTotalLength(), path);
      if (!reducedMotion.matches) await new Promise(resolve => setTimeout(resolve, 180));
      window.location.assign(link.href);
    });
  }
}

window.addEventListener("pageshow", event => {
  if (!event.persisted) return;
  showVisits();
  if (!travelling) return;
  travelling = false;
  syncPlan();
  resetMap();
  summary.textContent = "Finn wartet am Nordpol.";
});

async function runJourney(complete) {
  resetMap();
  showMap();
  await travel(0, ambush);
  thief.hidden = false;
  if (!complete) {
    thief.classList.add("caught");
    journeyMessage("Knack hat Finn abgefangen! Nutze zuerst Caesar mit Passwort und danach den Gartenzaun.", "error");
    return;
  }
  journeyMessage("Knack kann den Geheimtext nicht lesen. Finn fährt weiter!");
  await travel(ambush, fullDistance);
  thief.hidden = true;
  journeyMessage("Am Dortmunder U steigt der Weihnachtsmann in den Schlitten.");
  if (!reducedMotion.matches) await new Promise(resolve => setTimeout(resolve, 1100));
  santa.hidden = true;
  messenger.classList.add("returning");
  await travel(fullDistance, 0);
  journeyMessage("Geschafft! Finn und der Weihnachtsmann sind wieder am Nordpol. Die Bescherung kann beginnen!", "success");
}

function firstWrongStep(steps, answers, clearText) {
  return steps.findIndex((step, index) => {
    const source = index === 0 ? clearText : answers[index - 1];
    return answers[index] !== transform(source, step.method);
  });
}

sendButton.addEventListener("click", async () => {
  const answers = plan.map(step => response(step.input.value));
  const missing = answers.findIndex(answer => !answer);
  if (missing !== -1) {
    journeyMessage("Gib einen Geheimtext aus Buchstaben von A bis Z ein.", "error");
    plan[missing].input.focus();
    return;
  }

  const passwordIndex = plan.findIndex(step => step.id === "password");
  const fenceIndex = plan.findIndex(step => step.id === "fence");
  if (passwordIndex !== -1 && passwordError()) {
    passwordWorkshop.open = true;
    feedback(passwordStatus, passwordError(), false);
    passwordRow.focus();
    return;
  }

  const wrongStep = firstWrongStep(plan, answers, clearMission);
  if (wrongStep !== -1) {
    const step = plan[wrongStep];
    feedback(step.status, "Prüfe die Buchstaben und ihre Reihenfolge.", false);
    journeyMessage(`Finn wartet. Prüfe deinen Geheimtext bei „${step.method.short}“.`, "error");
    step.input.focus();
    return;
  }

  travelling = true;
  syncPlan();
  journeyMessage("Finn fährt nach Dortmund …");
  await runJourney(passwordIndex !== -1 && fenceIndex > passwordIndex);
  travelling = false;
  hasTravelled = true;
  syncPlan();
});

syncPlan();
showVisits();
