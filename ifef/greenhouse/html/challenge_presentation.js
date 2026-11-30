import {
  systems, extendedSystems, stages, compileRule, importCode, exportCode, stageInputs, seasonImpact
} from "./challenge-data.js";

const $ = selector => document.querySelector(selector);
const keys = Object.keys(systems);
const rules = {};
const greenhouse = $("#greenhouse");
const advance = $("#advance");
const reset = $("#reset");
const currency = new Intl.NumberFormat("de-DE", {
  style: "currency", currency: "EUR", maximumFractionDigits: 0
});
// Diese Station prüft auch die Wassertanksperre, da beide Tanks leer sind.
const presentationStages = stages.map(stage => stage.day === 39 ? {
  ...stage, water: [stage.water[0], 0, stage.water[2]],
  event: stage.event + " Haupt- und Reservetank sind leer."
} : stage);
let stageIndex = -1;
let scores = [100, 100, 100];
let totalCosts = 0;

function violationCosts(stage, outputs) {
  const [dark, allowed, saving] = stage.light;
  const costs = [];
  if (outputs.light && (!dark || saving || !(allowed || stage.extra?.light))) {
    costs.push(["Unnötiger Stromverbrauch", 50]);
  }
  if (outputs.air && stage.air[2]) costs.push(["Fensterreparatur nach Sturm", 400]);
  if (outputs.water && !(stage.water[1] || stage.extra?.water)) {
    costs.push(["Pumpenreparatur nach Trockenlauf", 250]);
  }
  return costs;
}

$("#presented-rules").innerHTML = keys.map(key =>
  `<div><dt>${systems[key].name}</dt><dd><code id="display-${key}">–</code></dd></div>`
).join("");
$("#rule-fields").innerHTML = keys.map(key => `
  <div>
    <label for="rule-${key}">${systems[key].name}</label>
    <input id="rule-${key}" type="text" maxlength="144" spellcheck="false" autocomplete="off" aria-describedby="error-${key}">
    <span id="error-${key}" class="rule-error"></span>
  </div>`
).join("");

function parseRule(key, source) {
  const base = systems[key];
  const extension = extendedSystems[key];
  const extraVariable = Object.keys(extension.inputs).at(-1);
  const code = /^[A-Z]\+?:/i.exec(source);
  const extended = code
    ? code[0].includes("+")
    : (source.toUpperCase().match(/[A-ZÄÖÜ]+/g) ?? []).includes(extraVariable);
  const system = extended ? extension : base;
  const expression = code ? importCode(system, source) : source;
  const evaluate = compileRule(expression, Object.keys(system.inputs));
  const operators = { "&": " ∧ ", "|": " ∨ ", "!": "¬" };
  const display = exportCode(system, expression).split(":")[1]
    .replace(/[&|!]/g, symbol => operators[symbol]);
  return { extended, evaluate, display };
}

for (const key of keys) {
  const field = $("#rule-" + key);
  field.addEventListener("input", () => {
    const source = field.value.trim();
    const error = $("#error-" + key);
    const display = $("#display-" + key);
    delete rules[key];
    error.textContent = "";
    field.removeAttribute("aria-invalid");
    display.textContent = "–";
    if (source) {
      try {
        rules[key] = parseRule(key, source);
        display.textContent = rules[key].display;
      } catch (problem) {
        field.setAttribute("aria-invalid", "true");
        error.textContent = problem.message;
      }
    }
    resetSeason();
  });
}

function showHouse(outputs, stage) {
  const waterAvailable = Boolean(stage && (stage.water[1] || stage.extra?.water));
  keys.forEach(key => {
    greenhouse.classList.toggle(key + "-on", Boolean(outputs[key]) && (key !== "water" || waterAvailable));
  });
  greenhouse.classList.toggle("with-fruit", stageIndex >= 3);
  greenhouse.style.setProperty("--growth", [0.66, 0.8, 1, 1.12, 1.22, 1.25][Math.max(0, stageIndex)]);
  greenhouse.style.setProperty("--fruit-size", 0.65 + scores[0] / 285);
  greenhouse.style.setProperty("--ripeness", stageIndex === 3 ? "75deg" : stageIndex === 4 ? "29deg" : "0deg");
  $("#devices").innerHTML = keys.map(key => {
    const dryPump = key === "water" && outputs.water && !waterAvailable;
    return `<li class="${outputs[key] ? "on" : ""}">${systems[key].device} ${outputs[key] ? "an" : "aus"}${dryPump ? " · kein Wasser" : ""}</li>`;
  }).join("");
}

function showHarvest() {
  const labels = ["Größe", "Geschmack", "Konsistenz"];
  $("#kpis").innerHTML = labels.map((label, index) => `
    <div><dt>${label}</dt><dd><meter min="0" max="100" value="${scores[index]}" aria-label="${label}"></meter><strong>${scores[index]} %</strong></dd></div>`
  ).join("");
  const fruit = $("#fruit");
  fruit.style.setProperty("--harvest-scale", 0.55 + scores[0] / 170);
  fruit.style.setProperty("--harvest-saturation", 0.35 + scores[1] / 125);
  fruit.style.setProperty("--harvest-shape", 0.68 + scores[2] / 310);
  $("#harvest-cost").textContent = "Reparatur- und Zusatzkosten gesamt " + currency.format(totalCosts);
  $("#harvest").hidden = false;
}

function resetSeason() {
  stageIndex = -1;
  scores = [100, 100, 100];
  totalCosts = 0;
  const count = Object.keys(rules).length;
  advance.disabled = count !== keys.length;
  advance.textContent = "Simulation starten";
  reset.disabled = true;
  $("#harvest").hidden = true;
  $("#stage").innerHTML = "<p>Die Setzlinge stehen bereit.</p>";
  $("#readiness").textContent = count === keys.length
    ? "Alle drei Regeln sind einsatzbereit."
    : count + " von 3 Regeln einsatzbereit.";
  showHouse({});
}

advance.addEventListener("click", () => {
  const stage = presentationStages[++stageIndex];
  const outputs = Object.fromEntries(keys.map(key => {
    const rule = rules[key];
    return [key, rule.evaluate(stageInputs(stage, key, rule.extended))];
  }));
  const effects = seasonImpact(stage, outputs);
  const costs = violationCosts(stage, outputs);
  totalCosts += costs.reduce((sum, [, amount]) => sum + amount, 0);
  scores = scores.map((value, index) =>
    Math.max(0, value - effects.reduce((loss, [, penalties]) => loss + penalties[index], 0))
  );
  $("#stage").innerHTML = `<h3>Tag ${stage.day} · ${stage.name}</h3><p>${stage.event}</p><p>${
    effects.length ? effects.map(([message]) => message).join(" · ") : "Die Steuerungen passen zu dieser Situation."
  }</p>${costs.length ? "<p><strong>Zusatzkosten</strong> " +
    costs.map(([reason, amount]) => reason + " " + currency.format(amount)).join(" · ") + "</p>" : ""}`;
  showHouse(outputs, stage);
  reset.disabled = false;
  advance.disabled = stageIndex === presentationStages.length - 1;
  advance.textContent = advance.disabled ? "Saison beendet" : "Nächste Station";
  if (advance.disabled) showHarvest();
});

reset.addEventListener("click", resetSeason);
resetSeason();
