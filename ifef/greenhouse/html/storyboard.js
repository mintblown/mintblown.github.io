import { combinations, systems } from "./challenge-data.js";

// Die Piktogramme folgen der Reihenfolge der Eingänge im jeweiligen System.
const pictograms = {
  light: [["☀️", "🌙"], ["🔒", "🕒"], ["🔌", "🔋"]],
  water: [["🌱", "🏜️"], ["🪣", "💧"], ["⏸️", "👆"]],
  air: [["🌡️", "🥵"], ["🍃", "💦"], ["☁️", "🌩️"]]
};

const modelRules = {
  light: "D ∧ Z ∧ ¬E",
  water: "W ∧ (T ∨ M)",
  air: "(H ∨ F) ∧ ¬S"
};

for (const [key, system] of Object.entries(systems)) {
  const section = document.getElementById(key);
  const brief = document.createElement("p");
  brief.textContent = system.brief;

  const output = document.createElement("p");
  output.textContent = {
    light: "Ausgang: Die Lampe leuchtet.",
    water: "Ausgang: Die Pumpe läuft.",
    air: "Ausgang: Die Lüftung ist offen."
  }[key];

  const scenes = document.createElement("ol");
  scenes.className = "storyboard-scenes";
  const inputs = Object.keys(system.inputs);

  for (const [index, values] of combinations.entries()) {
    const scene = document.createElement("li");
    const picture = document.createElement("div");
    picture.className = "storyboard-picture";
    picture.setAttribute("aria-hidden", "true");

    for (const [input, value] of values.entries()) {
      const symbol = document.createElement("span");
      symbol.textContent = pictograms[key][input][value];
      picture.append(symbol);
    }

    const heading = document.createElement("h3");
    heading.textContent = "Szene " + (index + 1);
    const description = document.createElement("p");
    description.textContent = values.map((value, input) =>
      system.descriptions[input][value]
    ).join(" ");

    const signals = document.createElement("p");
    signals.className = "storyboard-inputs";
    signals.textContent = values.map((value, input) =>
      inputs[input] + " = " + value
    ).join(" · ");

    scene.append(picture, heading, description, signals);
    scenes.append(scene);
  }

  const model = document.createElement("p");
  model.className = "storyboard-model";
  const rule = document.createElement("code");
  rule.textContent = modelRules[key];
  model.append("Modellhafte Verknüpfung der Eingänge ", rule);

  section.append(brief, output, scenes, model);
}
