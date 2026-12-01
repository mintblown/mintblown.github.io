"use strict";

const stages = [
  ["Der erste Kontakt", "Wo entsteht die erste Elementarwelle?"],
  ["Zwei neue Elementarwellen", "Welche beiden Fronten lösen jetzt wo eine Elementarwelle aus?"],
  ["Die dritte Front trifft ein", "Welche Bögen gehören zur selben einfallenden Front?"],
  ["Die vierte Front trifft ein", "Warum sind die Radien einer Farbe unterschiedlich groß?"],
  ["Die fünfte Front trifft ein", "Welche Elementarwelle hat sich am weitesten ausgebreitet?"],
  ["Durchlauf mit mehr Elementarwellen", "Welche gemeinsame Linie berührt die Bögen einer Farbe von außen?"],
];

const refractionHints = [
  [
    "Punkt 1 hat Premiere. Dort erreicht die blaue Front zuerst die Grenzfläche.",
    "Die Front kommt schräg an. Zeig, welcher Punkt deshalb zuerst dran ist.",
    "Am ersten Kontaktpunkt beginnt im unteren Medium eine Elementarwelle.",
    "Die blaue Linie ist die Wellenfront. Verfolge sie bis zu ihrem ersten Kontakt mit der Grenze.",
    "Der erste Bogen hat gerade erst angefangen. Im Moment des Kontakts ist sein Radius null.",
  ],
  [
    "Blau erreicht Punkt 2, Grün erreicht Punkt 1. Zeig beide Stellen.",
    "Zwei Farben, zwei Startpunkte. Welcher blaue Bogen hat dabei schon Vorsprung?",
    "Bei Punkt 1 beginnt jetzt auch eine grüne Elementarwelle. Die blaue von dort ist schon gewachsen.",
    "Gleicher Startmoment, verschiedene Orte. Schau, wo die blaue und die grüne Front jetzt ankommen.",
    "Die Grenzfläche verteilt keine Startnummern. Die Farbe zeigt, welche Front den jeweiligen Bogen ausgelöst hat.",
  ],
  [
    "Sortiere die Bögen nach Farbe. Jede Farbe gehört hier zu einer einfallenden Front.",
    "Gelb ist jetzt bei Punkt 1. Welche Farben waren dort schon vorher?",
    "Die blauen Bögen haben dieselbe Front als Auslöser. Ihre Startpunkte liegen an verschiedenen Stellen der Grenze.",
    "Blau hat schon mehrere Punkte erreicht. Such einen blauen Bogen und zeig seinen Mittelpunkt.",
    "Die dritte Front kommt gerade an. Vergleiche ihren Startpunkt mit dem der ersten Front.",
  ],
  [
    "Der ältere Bogen hat mehr Zeit zum Wachsen. Such bei einer Farbe den ältesten.",
    "Alle Bögen unten wachsen mit derselben Geschwindigkeit. Was unterscheidet dann zwei verschieden große blaue Bögen?",
    "Radius ist hier Geschwindigkeit mal Zeit seit dem Kontakt. Zeig am Bild, wo die Uhr früher loslief.",
    "Größer heißt hier länger unterwegs. Vergleiche zwei Bögen derselben Farbe.",
    "Die schräge Front erreicht die Punkte nacheinander. Erzähl, was dieser Zeitversatz mit den Radien macht.",
  ],
  [
    "Der blaue Bogen von Punkt 1 war am längsten unterwegs. Wo siehst du das?",
    "Wer hat den größten Radius? Such zuerst nach der Welle mit dem frühesten Start.",
    "Die fünfte Front erreicht gerade die Grenze. Vergleiche ihren Start mit dem Vorsprung des ältesten Bogens.",
    "Alle Elementarwellen unten wachsen mit halbem Tempo gegenüber der einfallenden Welle. Welche hatte dafür am meisten Zeit?",
    "Preis für den größten Bogen geht an den frühesten Start. Zeig die Gewinnerfarbe und ihren Startpunkt.",
  ],
  [
    "Denk dir ein Lineal, das gleichfarbige Bögen außen berührt. Seine Kante zeigt die gebrochene Front.",
    "Die zusätzlichen Bögen starten zwischen den markierten Punkten. Welche gemeinsame Kante zeichnen sie nach?",
    "Die gebrochene Front ist die Einhüllende gleichfarbiger Bögen. Zeig ungefähr, wo sie verläuft.",
    "Unten ist die Welle langsamer. Die gebrochene Ausbreitungsrichtung liegt dadurch näher am Lot.",
    "Zeichne die gemeinsame Tangente gedanklich ein. Die neue Ausbreitungsrichtung steht senkrecht darauf.",
  ],
];

const reflectionHints = [
  [
    "Punkt 1 ist zuerst dran. Dort erreicht die blaue Front die reflektierende Fläche.",
    "Schräger Anflug, erster Kontakt links bei Punkt 1. Zeig, wo der erste Halbkreis beginnt.",
    "Hier startet die erste reflektierte Elementarwelle. Sie breitet sich im Einfallsmedium aus.",
    "Der erste reflektierte Bogen hat beim Kontakt Radius null. Wo wächst er gleich los?",
    "Der Pfeil zeigt die Einfallsrichtung. Welche Stelle der Fläche erreicht die blaue Front zuerst?",
  ],
  [
    "Blau erreicht Punkt 2, Grün erreicht Punkt 1. Wo hat sich schon ein blauer Bogen ausgebreitet?",
    "Punkt 1 bekommt grünen Besuch. Der blaue Bogen von dort ist schon eine Weile unterwegs.",
    "Zwei neue Startpunkte zugleich. Such den grünen und den blauen auf der Fläche.",
    "Die reflektierten Bögen wachsen oberhalb der Fläche. Zeig, von wo der schon sichtbare Bogen ausgeht.",
    "Ein Punkt kann nacheinander mehrere Elementarwellen starten. Welche beiden Farben sind bei Punkt 1 schon angekommen?",
  ],
  [
    "Farbe ist hier das Trikot der Front. Welche Bögen spielen im blauen Team?",
    "Gelb erreicht jetzt Punkt 1. Wo haben die blauen Elementarwellen schon einen Vorsprung?",
    "Gleichfarbige Bögen wurden von derselben Front ausgelöst. Zeig zwei ihrer Startorte.",
    "Eine blaue Front, mehrere blaue Bögen. Was ist auf der Fläche zwischen ihren Starts passiert?",
    "Such einen grünen Bogen und seinen Mittelpunkt. Welche Front hat ihn ausgelöst?",
  ],
  [
    "Die reflektierten Bögen wachsen alle mit demselben Tempo. Der größere Bogen hatte mehr Zeit.",
    "Schau auf zwei blaue Bögen. Welcher hatte beim Start die Nase vorn?",
    "Die Front streicht schräg über die Fläche. Erklär damit, warum die Bögen derselben Farbe verschieden groß sind.",
    "Im Einfallsmedium bleibt die Wellengeschwindigkeit gleich. Welche Größe im Produkt aus Tempo und Zeit unterscheidet sich?",
    "Stell dir für jeden Bogen eine Stoppuhr ab Kontakt vor. Welche Uhr läuft schon am längsten?",
  ],
  [
    "Der größte Bogen gehört zur ersten Front und startet bei Punkt 1. Zeig, wie du das am Bild erkennst.",
    "Violett trifft gerade ein. Welche Elementarwelle hatte dagegen den längsten Anlauf?",
    "Bei gleichem Tempo gewinnt der früheste Start. Such den größten Radius oberhalb der Fläche.",
    "Verfolge den größten blauen Bogen zu seinem Mittelpunkt. Welches Ereignis hat ihn gestartet?",
    "Blau bei Punkt 1 hatte den größten Zeitvorsprung. Vergleiche den Bogen mit einem jüngeren derselben Farbe.",
  ],
  [
    "Leg gedanklich ein Lineal an die Außenseiten gleichfarbiger Bögen. Diese Kante ist die reflektierte Front.",
    "Auch zwischen den markierten Punkten entstehen Elementarwellen. Ihre gemeinsame Einhüllende ergibt die reflektierte Front.",
    "Die reflektierte Ausbreitungsrichtung steht senkrecht auf der gemeinsamen Tangente. Zeig, wohin sie weist.",
    "Die Ausbreitungsrichtungen liegen auf verschiedenen Seiten des Lots. Beide bilden hier 45 Grad mit ihm.",
    "Die Winkel passen spiegelbildlich ans Lot. Such im Bild die reflektierte Richtung und die zugehörige Front.",
  ],
];

const presentation = document.querySelector("#presentation");
const frontGroup = document.querySelector("#fronts");
const intermediateGroup = document.querySelector("#intermediate-wavelets");
const waveletGroup = document.querySelector("#wavelets");
const sourceGroup = document.querySelector("#sources");
const progress = document.querySelector("#step");
const progressMarks = document.querySelectorAll(".progress-track i");
const stageTitle = document.querySelector("#stage-title");
const prompt = document.querySelector("#prompt");
const hint = document.querySelector("#hint");
const showHint = document.querySelector("#show-hint");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const fullscreen = document.querySelector("#fullscreen");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const reflection = new URLSearchParams(window.location.search).get("modus") === "reflexion";
const hints = reflection ? reflectionHints : refractionHints;
const boundaryY = reflection ? 255 : 191;
const firstSourceX = 194;
const sourceSpacing = reflection ? 66 : 100;
const replayStep = stages.length - 1;
const frontCount = replayStep;
const lastContact = frontCount - 1;
const subdivisions = 4;
const millisecondsPerStep = 1500;
const incidence = Math.PI / 4;
const incidentSpeed = 1;
const waveletSpeed = reflection ? incidentSpeed : 0.5;
const waveletSweep = reflection ? 1 : 0;
const timeStep = sourceSpacing * Math.sin(incidence) / incidentSpeed;

if (reflection) {
  document.title = "Reflexion nach Huygens · Physik Q1";
  document.querySelector("#heading-title").textContent = "Reflexion an der Grenzfläche";
  document.querySelector("#diagram-description").textContent =
    "Fünf farbige Fronten treffen bei 45 Grad auf eine reflektierende Grenzfläche. Die gleichfarbigen Elementarwellen laufen im Einfallsmedium zurück. Der Abschlussdurchlauf zeigt auch Elementarwellen zwischen den fünf markierten Stellen.";
  document.querySelector("#upper-medium-label").textContent = "Einfallsmedium";
  document.querySelector("#upper-speed").textContent = "c = 1";
  document.querySelector("#lower-medium-label").setAttribute("visibility", "hidden");
  document.querySelector("#incidence-angle").setAttribute("visibility", "hidden");
  document.querySelector("#reflection-angles").setAttribute("visibility", "visible");
  document.querySelector("#front-clip").setAttribute("height", boundaryY);
  document.querySelector("#upper-background").setAttribute("height", boundaryY);
  const lowerBackground = document.querySelector("#lower-background");
  lowerBackground.setAttribute("y", boundaryY);
  lowerBackground.setAttribute("height", "100%");
  lowerBackground.setAttribute("fill", "#212a40");
  document.querySelector("#boundary").setAttribute("d", `M 0 ${boundaryY} H 920`);
  const boundaryLabel = document.querySelector("#boundary-label");
  boundaryLabel.setAttribute("y", boundaryY + 31);
  boundaryLabel.textContent = "Reflektierende Fläche";
}

let step = 0;
let moving = false;

function svgElement(parent, tag, attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }
  parent.append(element);
  return element;
}

function ink(front) {
  return `var(--front-${front + 1})`;
}

function sourceX(site) {
  return firstSourceX + site * sourceSpacing;
}

const fronts = Array.from({ length: frontCount }, (_, front) => svgElement(frontGroup, "line", {
  y1: 0, y2: boundaryY, stroke: ink(front), "stroke-width": 3.8, "stroke-linecap": "round",
}));

const wavelets = [];
for (let front = 0; front < frontCount; front++) {
  for (let sample = 0; sample < (lastContact - front) * subdivisions; sample++) {
    const site = sample / subdivisions;
    const intermediate = !Number.isInteger(site);
    const group = intermediate ? intermediateGroup : waveletGroup;
    const arc = svgElement(group, "path", { fill: "none", stroke: ink(front) });
    wavelets.push({ arc, site, arrival: front + site, intermediate });
  }
}

const sources = Array.from({ length: frontCount }, (_, site) => {
  const cx = sourceX(site);
  const mark = svgElement(sourceGroup, "circle", {
    cx, cy: boundaryY, stroke: "#0b1325",
  });
  const core = svgElement(sourceGroup, "circle", { cx, cy: boundaryY, r: 2, fill: "#fff" });
  const label = svgElement(sourceGroup, "text", { x: cx + 7, y: boundaryY + 27 });
  label.textContent = site + 1;
  return { mark, core };
});

function draw(time, showIntermediate = false) {
  intermediateGroup.setAttribute("visibility", showIntermediate ? "visible" : "hidden");
  fronts.forEach((line, front) => {
    const contactX = firstSourceX + sourceSpacing * (time - front);
    line.setAttribute("x1", contactX + boundaryY * Math.cos(incidence) / Math.sin(incidence));
    line.setAttribute("x2", contactX);
  });

  for (const { arc, site, arrival, intermediate } of wavelets) {
    if (intermediate && !showIntermediate) continue;
    const radius = waveletSpeed * timeStep * (time - arrival);
    if (radius <= 0) {
      arc.setAttribute("d", "");
      continue;
    }
    const cx = sourceX(site);
    arc.setAttribute("d", `M ${cx - radius} ${boundaryY} A ${radius} ${radius} 0 0 ${waveletSweep} ${cx + radius} ${boundaryY}`);
  }

  sources.forEach(({ mark, core }, site) => {
    const latestFront = Math.floor(time) - site;
    const active = latestFront >= 0;
    mark.setAttribute("fill", active ? ink(latestFront) : "#c0d0e0");
    mark.setAttribute("r", active ? 8 : 4);
    mark.setAttribute("stroke-width", active ? 4 : 0);
    core.setAttribute("visibility", active ? "visible" : "hidden");
  });
}

function updateStage() {
  const [title, question] = stages[step];
  progress.textContent = `Schritt ${step + 1} von ${stages.length}`;
  progressMarks.forEach((mark, index) => mark.classList.toggle("reached", index <= step));
  stageTitle.textContent = title;
  prompt.textContent = question;
  presentation.style.setProperty("--active-front", ink(Math.min(step, lastContact)));
  previous.disabled = step === 0;
  if (step === replayStep) {
    next.textContent = "Von vorn";
  } else {
    next.textContent = step === lastContact ? "Durchlauf starten" : "Weiter";
  }
}

function goTo(target) {
  if (moving || target === step || target < 0 || target >= stages.length) return;

  hint.textContent = "";
  const replay = target === replayStep;
  const from = replay ? 0 : Math.min(step, lastContact);
  const to = replay ? lastContact : target;
  const finish = () => {
    step = target;
    moving = false;
    previous.removeAttribute("aria-disabled");
    next.removeAttribute("aria-disabled");
    showHint.removeAttribute("aria-disabled");
    if (step === 0 && document.activeElement === previous) next.focus();
    draw(to, replay);
    updateStage();
  };

  if (reducedMotion.matches || from === to || (!replay && Math.abs(to - from) > 1)) {
    finish();
    return;
  }

  if (replay) {
    step = target;
    draw(from, true);
    updateStage();
  }
  moving = true;
  previous.setAttribute("aria-disabled", "true");
  next.setAttribute("aria-disabled", "true");
  if (!replay) showHint.setAttribute("aria-disabled", "true");
  const duration = millisecondsPerStep * Math.abs(to - from);
  let started;
  function animate(now) {
    started ??= now;
    const fraction = Math.min((now - started) / duration, 1);
    if (fraction === 1) {
      finish();
      return;
    }
    draw(from + (to - from) * fraction, replay);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

previous.addEventListener("click", () => goTo(step - 1));
next.addEventListener("click", () => goTo(step === stages.length - 1 ? 0 : step + 1));
showHint.addEventListener("click", () => {
  if (moving && step !== replayStep) return;

  const choices = hints[step].filter(text => text !== hint.textContent);
  hint.textContent = choices[Math.floor(Math.random() * choices.length)];
});

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const spaceOnPage = event.key === " " && !event.target.closest?.("button, a");
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && !spaceOnPage) return;
  event.preventDefault();
  if (!event.repeat) goTo(step + (event.key === "ArrowLeft" ? -1 : 1));
});

if (document.fullscreenEnabled && presentation.requestFullscreen) {
  fullscreen.hidden = false;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await presentation.requestFullscreen();
      }
    } catch {
      fullscreen.hidden = true;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    fullscreen.textContent = document.fullscreenElement ? "Vollbild beenden" : "Vollbild";
  });
}

draw(step);
updateStage();
