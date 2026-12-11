"use strict";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const shift = 3;
const password = "BANANE";
const rails = 4;

function letters(text) {
  return text.toUpperCase().replace(/[^A-Z]/g, "");
}

function response(value) {
  return /^[A-Z\s]*$/i.test(value) ? letters(value) : "";
}

function shiftAlphabet(offset) {
  return alphabet.slice(offset) + alphabet.slice(0, offset);
}

const shifted = shiftAlphabet(shift);
const keyed = [...new Set(password + shifted)].join("");

const methods = {
  caesar: {
    title: "Klassische Caesar-Verschlüsselung",
    short: "Caesar · C3",
    exercise: "AM TOR",
    hint: "Suche einen Klartextbuchstaben oben und lies den Geheimtextbuchstaben direkt darunter ab. C3 bedeutet eine Verschiebung um drei Stellen. Aus A wird D, aus Z wird C.",
    target: shifted
  },
  password: {
    title: "Caesar mit Passwort",
    short: "Caesar mit Passwort · C3 BANANE",
    exercise: "DER BOTE",
    hint: "Schreibe die Buchstaben von BANANE ohne Wiederholungen auf: BANE. Ergänze danach das um drei Stellen verschobene Alphabet ab D. Überspringe dabei B, A, N und E. Lies dann wie bei Caesar von oben nach unten ab.",
    target: keyed
  },
  fence: {
    title: "Gartenzaun-Verschlüsselung",
    short: "Gartenzaun · 4 Zeilen",
    exercise: "IM VERSTECK",
    hint: "Schreibe von links nach rechts im Zickzack über vier Zeilen: 1–2–3–4–3–2–1 und so weiter. Lies danach jede Zeile von links nach rechts. Beginne oben. Trenne die abgelesenen Zeilen durch Leerzeichen."
  }
};

function railAt(column) {
  const period = 2 * (rails - 1);
  const position = column % period;
  return Math.min(position, period - position);
}

function railOrder(length) {
  const rows = Array.from({ length: rails }, () => []);
  for (let column = 0; column < length; column++) {
    rows[railAt(column)].push(column);
  }
  return rows.flat();
}

function transform(text, method, reverse = false) {
  if (method.target) {
    const source = reverse ? method.target : alphabet;
    const target = reverse ? alphabet : method.target;
    return Array.from(text, letter => target[source.indexOf(letter)]).join("");
  }

  const order = railOrder(text.length);
  if (!reverse) return order.map(column => text[column]).join("");
  const decoded = [];
  order.forEach((column, index) => {
    decoded[column] = text[index];
  });
  return decoded.join("");
}

function helperTable(method, text) {
  const wrapper = document.createElement("div");
  wrapper.className = "helper";
  wrapper.tabIndex = 0;
  const table = document.createElement("table");
  table.setAttribute("aria-label", method.target ? "Zuordnung von Klartext zu Geheimtext" : "Vierzeiliges Zickzack-Raster");
  wrapper.append(table);

  if (method.target) {
    for (const [label, row] of [["Klar", alphabet], ["Geheim", method.target]]) {
      const tr = table.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = label;
      tr.append(heading);
      for (const letter of row) tr.insertCell().textContent = letter;
    }
  } else {
    for (let row = 0; row < rails; row++) {
      const tr = table.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = String(row + 1);
      tr.append(heading);
      for (let column = 0; column < text.length; column++) {
        const cell = tr.insertCell();
        if (row === railAt(column)) {
          cell.className = "rail-letter";
          cell.textContent = text[column];
        }
      }
    }
  }
  return wrapper;
}
