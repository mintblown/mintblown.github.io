"use strict";

function visitedCamps() {
  const url = new URL(window.location.href);
  const fromUrl = (url.searchParams.get("lager") ?? "").split(",");
  const fromHistory = window.history.state?.visitedCamps ?? [];
  return new Set([...fromUrl, ...fromHistory].filter(id => Object.hasOwn(methods, id)));
}

function campLink(link, camps) {
  const url = new URL(link.href);
  if (camps.size) url.searchParams.set("lager", [...camps].join(","));
  return url.href;
}

function startWheel(initialShift = 0) {
  document.querySelector("#wheel-demo").innerHTML = `
    <div class="cipher-wheel" id="cipher-wheel" aria-hidden="true">
      <div id="wheel-outer" class="wheel-layer"></div>
      <div id="wheel-inner" class="wheel-layer"></div>
      <div class="wheel-hub">Caesar</div>
    </div>
    <p class="wheel-legend"><strong>Außen:</strong> Klartext · <strong>Innen:</strong> Geheimtext</p>
    <div class="wheel-controls">
      <label for="wheel-shift">Verschiebung <output id="wheel-value" for="wheel-shift">0</output></label>
      <input type="range" id="wheel-shift" min="0" max="25" value="${initialShift}">
      <button type="button" id="wheel-prev" aria-label="Scheibe einen Platz zurückdrehen">−</button>
      <button type="button" id="wheel-next" aria-label="Scheibe einen Platz weiterdrehen">+</button>
    </div>
    <label for="wheel-letter">Buchstabe auf dem Außenring</label>
    <select id="wheel-letter"></select>
    <p class="lesson-readout" id="wheel-pair" role="status"></p>`;
  const wheelInner = document.querySelector("#wheel-inner");
  const wheelOuter = document.querySelector("#wheel-outer");
  const wheelShift = document.querySelector("#wheel-shift");
  const wheelValue = document.querySelector("#wheel-value");
  const wheelLetter = document.querySelector("#wheel-letter");
  const wheelPair = document.querySelector("#wheel-pair");
  const wheelPrev = document.querySelector("#wheel-prev");
  const wheelNext = document.querySelector("#wheel-next");
  const anglePerLetter = 360 / alphabet.length;

  function makeRing(layer, radius) {
    return Array.from(alphabet, (letter, index) => {
      const mark = document.createElement("span");
      const angle = index * Math.PI * 2 / alphabet.length;
      mark.className = "wheel-letter";
      mark.textContent = letter;
      mark.style.left = `${50 + radius * Math.sin(angle)}%`;
      mark.style.top = `${50 - radius * Math.cos(angle)}%`;
      layer.append(mark);
      return mark;
    });
  }

  const outerMarks = makeRing(wheelOuter, 44);
  const innerMarks = makeRing(wheelInner, 32);
  for (const letter of alphabet) wheelLetter.add(new Option(letter, letter));

  function updateWheel() {
    const offset = Number(wheelShift.value);
    const from = wheelLetter.selectedIndex;
    const to = (from + offset) % alphabet.length;
    wheelValue.value = `C${offset}`;
    wheelInner.style.transform = `rotate(${-offset * anglePerLetter}deg)`;
    outerMarks.forEach((mark, index) => mark.classList.toggle("active", index === from));
    innerMarks.forEach((mark, index) => {
      mark.style.transform = `translate(-50%, -50%) rotate(${offset * anglePerLetter}deg)`;
      mark.classList.toggle("active", index === to);
    });
    const lettersPassed = Array.from({ length: offset + 1 }, (_, step) => alphabet[(from + step) % alphabet.length]);
    wheelPair.textContent = offset
      ? `${lettersPassed.join(" → ")}. Aus ${alphabet[from]} wird ${alphabet[to]}.`
      : `Ohne Verschiebung bleibt ${alphabet[from]} gleich.`;
    wheelPrev.disabled = offset === 0;
    wheelNext.disabled = offset === alphabet.length - 1;
  }

  wheelShift.addEventListener("input", updateWheel);
  wheelLetter.addEventListener("change", updateWheel);
  wheelPrev.addEventListener("click", () => {
    wheelShift.stepDown();
    wheelShift.dispatchEvent(new Event("input"));
    if (wheelPrev.disabled) wheelShift.focus();
  });
  wheelNext.addEventListener("click", () => {
    wheelShift.stepUp();
    wheelShift.dispatchEvent(new Event("input"));
    if (wheelNext.disabled) wheelShift.focus();
  });
  updateWheel();
  return wheelShift;
}

function addExample(id, words, method, { wheelShift, passwordInput } = {}) {
  const container = document.getElementById(id);
  container.innerHTML = `
    <h2>Gemeinsam verschlüsseln</h2>
    <label for="${id}-word">Beispiel wählen</label>
    <select id="${id}-word"></select>
    <div class="example-visual"></div>
    <p class="lesson-readout" role="status"></p>
    <p class="example-output">Geheimtext <strong class="cipher-text"></strong></p>
    <div class="tutorial-controls">
      <button type="button" class="example-back">Zurück</button>
      <button type="button" class="example-next">Weiter</button>
    </div>`;
  const heading = container.querySelector("h2");
  const select = container.querySelector("select");
  for (const word of words) select.add(new Option(word, word));
  const visual = container.querySelector(".example-visual");
  const status = container.querySelector(".lesson-readout");
  const output = container.querySelector(".cipher-text");
  const back = container.querySelector(".example-back");
  const next = container.querySelector(".example-next");
  let step = 0;
  let text;
  let grid;
  let secretCells;
  const cleanPassword = passwordInput && document.querySelector("#clean-password");
  const passwordFirstLetter = passwordInput && document.querySelector("#password-first-letter");
  let mappingRows;
  if (wheelShift) {
    const mapping = helperTable(method, "");
    document.getElementById(id + "-mapping").append(mapping);
    mappingRows = [...mapping.querySelectorAll("tr")];
  }

  function reset() {
    step = 0;
    text = letters(select.value);
    visual.replaceChildren();
    if (method.target) {
      const table = document.createElement("table");
      table.setAttribute("aria-label", "Buchstaben im Beispielwort");
      const plain = table.insertRow();
      const secret = table.insertRow();
      for (const [row, label] of [[plain, "Klartext"], [secret, "Geheimtext"]]) {
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = label;
        row.append(heading);
      }
      secretCells = Array.from(text, letter => {
        plain.insertCell().textContent = letter;
        return secret.insertCell();
      });
      const wrapper = document.createElement("div");
      wrapper.className = "helper example-grid";
      wrapper.append(table);
      visual.append(wrapper);
    } else {
      grid = helperTable(method, text);
      grid.classList.add("example-grid", "fence-example-grid");
      visual.append(grid);
    }
    render();
  }

  function render() {
    const offset = wheelShift ? Number(wheelShift.value) : null;
    const shiftedAlphabet = wheelShift ? shiftAlphabet(offset) : "";
    const chosenPassword = passwordInput ? letters(passwordInput.value) : "";
    const prefix = [...new Set(chosenPassword)].join("");
    const currentMethod = wheelShift ? { target: [...new Set(prefix + shiftedAlphabet)].join("") } : method;
    if (passwordInput) {
      cleanPassword.textContent = prefix || "–";
      passwordFirstLetter.textContent = shiftedAlphabet[0];
    }
    const encoded = transform(text, currentMethod);
    if (wheelShift) {
      heading.textContent = `Gemeinsam verschlüsseln · C${offset}${chosenPassword ? " " + chosenPassword : ""}`;
      const currentLetter = alphabet.indexOf(text[step - 1] ?? "");
      mappingRows.forEach((row, rowIndex) => {
        for (let column = 0; column < alphabet.length; column++) {
          const cell = row.cells[column + 1];
          if (rowIndex === 1) cell.textContent = currentMethod.target[column];
          cell.classList.toggle("mapping-current", step > 0 && column === currentLetter);
        }
      });
    }
    const lastStep = text.length + (method.target ? 0 : rails);
    const messages = [];
    let revealed = method.target ? encoded.slice(0, step) : "";
    if (method.target) {
      secretCells.forEach((cell, index) => {
        cell.textContent = index < step ? encoded[index] : "·";
        cell.classList.toggle("has-letter", index < step);
        cell.classList.toggle("is-current", index === step - 1);
      });
    }
    if (method.target && step > 0) {
      const index = step - 1;
      const from = text[index];
      const to = encoded[index];
      messages.push(!passwordInput && wheelShift
        ? offset === 0
          ? `${from} bleibt ${to}.`
          : `${from} rückt ${offset === 1 ? "einen Platz" : offset + " Plätze"} weiter und wird zu ${to}.`
        : `Such ${from} oben im Klaralphabet. Im Passwortalphabet steht darunter ${to}.`);
    } else if (!method.target) {
      const rows = [...grid.querySelectorAll("tr")];
      rows.forEach((row, rowIndex) => {
        [...row.querySelectorAll("td")].forEach((cell, column) => {
          const visible = column < step && railAt(column) === rowIndex;
          cell.textContent = visible ? text[column] : "";
          cell.classList.toggle("rail-letter", visible);
          cell.classList.toggle("has-letter", visible);
          cell.classList.toggle("is-current", visible && (step <= text.length
            ? column === step - 1
            : rowIndex === step - text.length - 1));
        });
      });
      if (step > 0 && step <= text.length) {
        const column = step - 1;
        messages.push(`Schreibe ${text[column]} in Spalte ${step}, Zeile ${railAt(column) + 1}.`);
        if (step === text.length) messages.push("Jetzt liest du die Zeilen von oben nach unten.");
      } else if (step > text.length) {
        const row = step - text.length - 1;
        const lines = rows.slice(0, row + 1).map(gridRow =>
          [...gridRow.cells].slice(1).map(cell => cell.textContent).join("")
        );
        const line = lines[row];
        revealed = lines.filter(Boolean).join(" ");
        messages.push(line
          ? `Lies Zeile ${row + 1} von links nach rechts: ${line}.`
          : `Zeile ${row + 1} ist leer. Du hängst nichts an.`);
      }
    }
    status.textContent = messages.join(" ") || "Klick auf „Weiter“.";
    output.textContent = revealed || "–";
    back.disabled = step === 0;
    next.textContent = step === lastStep ? "Neu beginnen" : "Weiter";
  }

  select.addEventListener("change", reset);
  wheelShift?.addEventListener("input", render);
  passwordInput?.addEventListener("input", render);
  next.addEventListener("click", () => {
    const lastStep = text.length + (method.target ? 0 : rails);
    step = (step + 1) % (lastStep + 1);
    render();
  });
  back.addEventListener("click", () => {
    step--;
    render();
    if (back.disabled) next.focus();
  });
  reset();
}

function showExercise(method) {
  const panel = document.querySelector("#exercise-content");
  panel.innerHTML = `
    <p>Nutze ${method.short}.</p>
    <p class="exercise">Verschlüssle <strong class="cipher-text">${method.exercise}</strong></p>
    <details>
      <summary>${method.target ? "Zuordnungstabelle" : "Zickzack-Raster"} öffnen</summary>
    </details>
    <form autocomplete="off">
      <label for="exercise-answer">Dein Geheimtext</label>
      <input id="exercise-answer" spellcheck="false" autocapitalize="characters" required>
      <button type="submit">Ergebnis prüfen</button>
    </form>
    <p class="station-result" role="status"></p>`;
  const clear = letters(method.exercise);
  panel.querySelector("details").append(helperTable(method, clear));

  const input = panel.querySelector("input");
  const status = panel.querySelector(".station-result");
  input.addEventListener("input", () => status.replaceChildren());
  panel.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    const answer = response(input.value);
    const correct = answer === transform(clear, method);
    status.classList.toggle("success", correct);
    status.classList.toggle("error", !correct);
    if (correct) {
      input.readOnly = true;
      panel.querySelector("button").disabled = true;
      status.textContent = "Richtig! Mach jetzt einen Screenshot.";
    } else {
      status.textContent = answer
        ? "Prüfe die Buchstaben und ihre Reihenfolge."
        : "Gib den Geheimtext mit Buchstaben von A bis Z ein.";
    }
  });
}

const lesson = document.body.dataset.lesson;
if (lesson) {
  const camps = visitedCamps();
  camps.add(lesson);
  for (const link of document.querySelectorAll('a[href^="index.html#"], a[href^="learn-"]')) {
    link.href = campLink(link, camps);
  }
}
if (lesson === "caesar") {
  const wheelShift = startWheel();
  addExample("caesar-example", ["TAG", "ZUG", "OMA"], methods.caesar, { wheelShift });
} else if (lesson === "password") {
  const wheelShift = startWheel(shift);
  const passwordInput = document.querySelector("#lesson-password");
  addExample("password-example", ["BAD", "ENTE", "MOND"], methods.password, { wheelShift, passwordInput });
} else if (lesson === "fence") {
  addExample("fence-example", ["WIR TREFFEN UNS HIER", "DER BOTE IST AM TOR", "WIR REISEN NACH ROM"], methods.fence);
}

if (lesson) showExercise(methods[lesson]);
