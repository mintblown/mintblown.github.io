import { combinations, compileRule } from "./challenge-data.js";

const inputs = {
  R: ["Sehr rot", "Die Tomate ist nicht sehr rot.", "Die Tomate ist sehr rot."],
  K: ["Perfekt rund", "Die Tomate ist nicht perfekt rund.", "Die Tomate ist perfekt rund."],
  D: ["Hat Druckstellen", "Die Tomate hat keine Druckstellen.", "Die Tomate hat Druckstellen."]
};
const cards = {
  ...Object.fromEntries(Object.entries(inputs).map(([letter, [label]]) => [letter, label])),
  "∧": "UND", "∨": "ODER", "¬": "NICHT", "(": "Klammer auf", ")": "Klammer zu"
};
const variables = Object.keys(inputs);
const expected = ([red, round, bruised]) => Boolean((red || round) && !bruised);
const $ = selector => document.querySelector(selector);
const tray = $("#cards");
const area = $("#rule-area");
const ruleFeedback = $("#rule-feedback");
const tableFeedback = $("#table-feedback");
const tokens = [];
let drag = null;

function card(symbol, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.draggable = true;
  button.className = "tomato-card";
  const glyph = document.createElement("strong");
  glyph.textContent = symbol;
  button.append(glyph);

  if (index === undefined) {
    const label = document.createElement("small");
    label.textContent = cards[symbol];
    button.append(label);
    button.addEventListener("click", () => place(symbol, tokens.length));
  } else {
    button.dataset.index = index;
    button.setAttribute("aria-label", cards[symbol] + " an Position " + (index + 1) + " entfernen");
    button.addEventListener("click", () => {
      tokens.splice(index, 1);
      renderRule();
      (area.children[index] ?? area.lastElementChild ?? tray.firstElementChild).focus();
    });
  }

  button.addEventListener("dragstart", event => {
    drag = { symbol, index };
    event.dataTransfer.setData("text/plain", symbol);
    event.dataTransfer.effectAllowed = index === undefined ? "copy" : "move";
    area.classList.add("is-dragging");
  });
  button.addEventListener("dragend", endDrag);
  return button;
}

function endDrag() {
  drag = null;
  area.classList.remove("is-dragging");
}

function place(symbol, position, from) {
  if (from !== undefined) {
    tokens.splice(from, 1);
    if (from < position) position -= 1;
  }
  tokens.splice(position, 0, symbol);
  renderRule();
}

function renderRule() {
  area.replaceChildren(...tokens.map(card));
  ruleFeedback.textContent = "";
  clearTableFeedback();
}

tray.replaceChildren(...Object.keys(cards).map(symbol => card(symbol)));

area.addEventListener("dragover", event => {
  if (!drag) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = drag.index === undefined ? "copy" : "move";
});

area.addEventListener("drop", event => {
  if (!drag) return;
  event.preventDefault();
  const target = event.target.closest("[data-index]");
  let position = tokens.length;
  if (target) {
    const bounds = target.getBoundingClientRect();
    position = Number(target.dataset.index) + Number(event.clientX > bounds.left + bounds.width / 2);
  }
  const { symbol, index } = drag;
  endDrag();
  place(symbol, position, index);
});

$("#clear-rule").addEventListener("click", () => {
  tokens.length = 0;
  renderRule();
});

function evaluateRule() {
  if (!tokens.length) throw new Error("Legen Sie zuerst eine Regel aus den Karten.");
  return combinations.map(compileRule(tokens.join(" "), variables));
}

$("#check-rule").addEventListener("click", () => {
  try {
    const outputs = evaluateRule();
    const matches = combinations.filter((values, index) => outputs[index] === expected(values)).length;
    ruleFeedback.textContent = matches === combinations.length
      ? "Die Kaufregel passt zu allen acht Situationen."
      : "Die Kaufregel passt zu " + matches + " von 8 Situationen. Prüfen Sie, welche Tomaten der Kunde mit dieser Regel kaufen würde.";
  } catch (error) {
    ruleFeedback.textContent = error.message;
  }
});

const body = $("#tomato-rows");
body.innerHTML = combinations.map((values, index) => {
  const combination = values.join("");
  const description = values.map((value, input) => inputs[variables[input]][value + 1]).join(" ");
  return `<tr><td class="situation-cell">
    <button type="button" class="secondary situation-help" aria-label="Situation ${combination}" aria-describedby="tomato-situation-${index}">?</button>
    <span class="situation-tooltip" id="tomato-situation-${index}" role="tooltip">${description}</span>
  </td>${values.map(value => "<td>" + value + "</td>").join("")}
  <td><input class="output-entry" type="text" inputmode="numeric" maxlength="1" aria-label="Ausgang für ${combination}"></td>
  <td class="row-check">–</td></tr>`;
}).join("");

const fields = Array.from(body.querySelectorAll(".output-entry"));
const results = Array.from(body.querySelectorAll(".row-check"));

function clearTableFeedback() {
  tableFeedback.textContent = "";
  results.forEach(result => { result.textContent = "–"; });
}

fields.forEach(field => field.addEventListener("input", () => {
  field.value = field.value.replace(/[^01]/g, "").slice(0, 1);
  clearTableFeedback();
}));

$("#check-table").addEventListener("click", () => {
  clearTableFeedback();
  try {
    const outputs = evaluateRule();
    let matches = 0;
    fields.forEach((field, index) => {
      if (!field.value) {
        results[index].textContent = "Fehlt";
      } else if (field.value === String(Number(outputs[index]))) {
        matches += 1;
        results[index].textContent = "Passt";
      } else {
        results[index].textContent = "Regel ergibt " + Number(outputs[index]);
      }
    });
    const ruleCorrect = combinations.every((values, index) => outputs[index] === expected(values));
    tableFeedback.textContent = matches + " von 8 Einträgen passen zur gelegten Regel. " +
      (ruleCorrect ? "Die Regel passt zum Kaufwunsch." : "Die gelegte Regel muss noch an den Kaufwunsch angepasst werden.");
  } catch (error) {
    tableFeedback.textContent = error.message;
  }
});
