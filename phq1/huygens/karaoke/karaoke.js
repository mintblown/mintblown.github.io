"use strict";

const stages = [
  ["Der erste Kontakt", "Wo entsteht die erste Elementarwelle?"],
  ["Zwei neue Elementarwellen", "Welche beiden Fronten lösen jetzt wo eine Elementarwelle aus?"],
  ["Die dritte Front trifft ein", "Welche Bögen gehören zur selben einfallenden Front?"],
  ["Die vierte Front trifft ein", "Warum sind die Radien einer Farbe unterschiedlich groß?"],
  ["Die fünfte Front trifft ein", "Welche Elementarwelle hat sich am weitesten ausgebreitet?"],
  ["Durchlauf mit mehr Elementarwellen", "Welche gemeinsame Linie berührt die Bögen einer Farbe von außen?"],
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
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const fullscreen = document.querySelector("#fullscreen");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const reflection = new URLSearchParams(window.location.search).get("modus") === "reflexion";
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

  const replay = target === replayStep;
  const from = replay ? 0 : Math.min(step, lastContact);
  const to = replay ? lastContact : target;
  const finish = () => {
    step = target;
    moving = false;
    previous.removeAttribute("aria-disabled");
    next.removeAttribute("aria-disabled");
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
