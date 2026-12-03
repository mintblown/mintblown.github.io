const secret = "Die ASCII-Tabelle gibt jedem Buchstaben eine Zahl. Ein Computer kann diese Zahl mit Nullen und Einsen speichern. Acht solcher Stellen nennt man ein Byte.";
const rows = document.querySelector("#ascii-rows");
const text = document.querySelector("#binary-text");
const progress = document.querySelector("#progress");
const dialog = document.querySelector("#decode");
const byteDisplay = document.querySelector("#selected-byte");
const form = document.querySelector("#decode-form");
const answerLabel = document.querySelector("#answer-label");
const answer = document.querySelector("#answer");
const feedback = document.querySelector("#feedback");
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const bytes = new Map();
let selected = null;
let opener = null;
let step = "decimal";

for (const letter of letters) {
  const row = rows.insertRow();
  row.insertCell().textContent = letter;
  row.insertCell().textContent = letter.charCodeAt(0);
}

for (const word of secret.split(" ")) {
  const group = document.createElement("span");
  group.className = "ascii-word";
  for (const letter of word) {
    if (!letters.includes(letter)) {
      group.append(letter);
      continue;
    }
    const value = letter.charCodeAt(0);
    const binary = value.toString(2).padStart(8, "0");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ascii-byte";
    button.textContent = binary;
    button.setAttribute("aria-label", `Byte ${[...binary].join(" ")} entschlüsseln`);
    button.setAttribute("aria-controls", "decode");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => openByte(value, binary, button));
    if (!bytes.has(value)) bytes.set(value, []);
    bytes.get(value).push(button);
    group.append(button);
  }
  text.append(group, " ");
}

const total = bytes.size;

function updateProgress() {
  progress.textContent = bytes.size
    ? `${total - bytes.size} von ${total} verschiedenen Bytes entschlüsselt`
    : "Geschafft! Du hast den ganzen Text entschlüsselt.";
}

function openByte(value, binary, button) {
  opener?.setAttribute("aria-expanded", "false");
  selected = value;
  opener = button;
  opener.setAttribute("aria-expanded", "true");
  byteDisplay.replaceChildren();
  for (const bit of binary) byteDisplay.insertCell().textContent = bit;
  step = "decimal";
  answerLabel.textContent = "Welche Dezimalzahl ergibt dieses Byte?";
  answer.inputMode = "numeric";
  answer.value = "";
  feedback.textContent = "";
  if (!dialog.open) dialog.show();
  dialog.scrollIntoView({ block: "nearest" });
  answer.focus();
}

function closeByte() {
  dialog.close();
  opener?.setAttribute("aria-expanded", "false");
  opener?.focus();
  selected = null;
  opener = null;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (selected === null) return;
  const entry = answer.value.trim();
  if (step === "decimal") {
    if (!/^\d+$/.test(entry) || Number(entry) !== selected) {
      feedback.textContent = "Versuch es noch einmal. Addiere die Stellenwerte, an denen eine 1 steht.";
      return;
    }
    step = "letter";
    answerLabel.textContent = `Richtig! Welcher Buchstabe gehört laut Tabelle zur Dezimalzahl ${selected}?`;
    answer.value = "";
    answer.inputMode = "text";
    feedback.textContent = "";
    answer.focus();
    return;
  }

  const letter = String.fromCharCode(selected);
  if (entry !== letter) {
    feedback.textContent = "Schau noch einmal in die Tabelle und achte auf Groß- und Kleinschreibung.";
    return;
  }
  const solved = bytes.get(selected);
  const buttons = [...text.querySelectorAll("button")];
  const next = buttons.slice(buttons.indexOf(opener) + 1).concat(buttons).find((button) => !solved.includes(button));
  for (const button of solved) {
    const character = document.createElement("span");
    character.className = "ascii-letter";
    character.textContent = letter;
    button.replaceWith(character);
  }
  bytes.delete(selected);
  closeByte();
  updateProgress();
  if (next) next.focus();
  else {
    progress.tabIndex = -1;
    progress.focus();
  }
});

document.querySelector("#cancel-decode").addEventListener("click", closeByte);
dialog.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeByte();
  }
});
updateProgress();
