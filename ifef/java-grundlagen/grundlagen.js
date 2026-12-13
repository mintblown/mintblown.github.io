"use strict";

const truthForm = document.querySelector("#truth-check");
const branchForm = document.querySelector("#branch-check");
const loopForm = document.querySelector("#loop-config");

if (truthForm) setupTruthTable(truthForm);
if (branchForm) setupBranchCheck(branchForm);
if (loopForm) setupLoopTrace(loopForm);

function setupTruthTable(form) {
  const expression = document.querySelector("#expression");
  const body = document.querySelector("#truth-rows");
  const status = form.querySelector(".status");
  const expressions = {
    either: (a, b, c) => (a && b) || c,
    enabled: (a, b, c) => a && (b || c),
    normal: (a, b, c) => a && b && !c
  };
  const rows = [];

  for (const a of [false, true]) {
    for (const b of [false, true]) {
      for (const c of [false, true]) {
        const number = rows.length + 1;
        const row = body.insertRow();
        const header = document.createElement("th");
        header.scope = "row";
        header.textContent = number;
        row.append(header);
        for (const value of [a, b, c]) row.insertCell().textContent = String(value);

        const answer = document.createElement("select");
        answer.setAttribute("aria-label", `Ergebnis für Zeile ${number}`);
        answer.add(new Option("Bitte wählen", ""));
        answer.add(new Option("false"));
        answer.add(new Option("true"));
        row.insertCell().append(answer);
        rows.push({ inputs: [a, b, c], number, answer });
      }
    }
  }

  expression.addEventListener("change", () => {
    for (const { answer } of rows) answer.value = "";
    status.textContent = "";
  });
  form.addEventListener("change", () => { status.textContent = ""; });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const evaluate = expressions[expression.value];
    const missing = [];
    const incorrect = [];
    for (const { inputs, number, answer } of rows) {
      if (!answer.value) missing.push(number);
      else if (answer.value !== String(evaluate(...inputs))) incorrect.push(number);
    }
    const feedback = [];
    if (missing.length) feedback.push(`Noch offen sind die Zeilen ${missing.join(", ")}.`);
    if (incorrect.length) feedback.push(`Prüfen Sie die Zeilen ${incorrect.join(", ")} erneut.`);
    status.textContent = feedback.join(" ") || "Richtig. Alle acht Ergebnisse stimmen.";
  });
}

function setupBranchCheck(form) {
  const distance = document.querySelector("#distance");
  const prediction = document.querySelector("#branch");
  const status = form.querySelector(".status");

  form.addEventListener("input", () => { status.textContent = ""; });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = distance.valueAsNumber;
    let branch;
    let explanation;
    if (value < 10) {
      branch = "Stopp";
      explanation = `${value} < 10 ist wahr. Der if-Zweig wird ausgeführt.`;
    } else if (value < 25) {
      branch = "Langsam";
      explanation = `${value} < 10 ist falsch. ${value} < 25 ist wahr. Der else-if-Zweig wird ausgeführt.`;
    } else {
      branch = "Normal";
      explanation = `Beide Bedingungen sind falsch. Der else-Zweig wird ausgeführt.`;
    }
    const verdict = prediction.value === branch ? "Richtig." : "Prüfen Sie Ihre Vorhersage erneut.";
    status.textContent = `${verdict} Ausgabe „${branch}“. ${explanation}`;
  });
}

function* traceLoop(type, count) {
  let i = 1;
  yield { message: "Initialisierung. i = 1." };

  if (type !== "do-while") {
    yield checkLoopCondition(i, count);
    if (i > count) return;
  }
  do {
    yield { message: `Rumpf. Ausgabe ${i}.`, value: i };
    i++;
    yield { message: `Änderung. i wird auf ${i} erhöht.` };
    yield checkLoopCondition(i, count);
  } while (i <= count);
}

function checkLoopCondition(i, count) {
  const holds = i <= count;
  return { message: `Prüfung. ${i} <= ${count} ist ${holds ? "wahr" : "falsch"}.`, finished: !holds };
}

function setupLoopTrace(form) {
  const type = document.querySelector("#loop-type");
  const count = document.querySelector("#count");
  const step = document.querySelector("#loop-step");
  const trace = document.querySelector("#loop-trace");
  const status = document.querySelector("#loop-output");
  let events;
  let output;

  function advance() {
    const { message, value, finished } = events.next().value;
    if (value !== undefined) output.push(value);
    const item = document.createElement("li");
    item.textContent = message;
    trace.append(item);
    const progress = finished ? "Schleife beendet." : message;
    status.textContent = `${progress} Ausgabe ${output.length ? output.join(", ") : "leer"}.`;
    step.disabled = Boolean(finished);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    trace.replaceChildren();
    output = [];
    events = traceLoop(type.value, count.valueAsNumber);
    advance();
  });
  form.addEventListener("input", () => {
    step.disabled = true;
    trace.replaceChildren();
    status.textContent = "Starten Sie den Ablauf mit den gewählten Eingaben.";
  });
  step.addEventListener("click", advance);
}
