"use strict";

{
  const element = name => document.getElementById("millikan-" + name);
  const field = element("field");
  const choice = element("drop");
  const view = element("view");
  const measure = element("measure");
  const record = element("record");
  const exportButton = element("export");
  const gravity = 9.81;
  const effectiveDensity = 859;
  const fieldFormat = new Intl.NumberFormat("de-DE");
  const radiusFormat = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const measurements = [];
  let nextId = 1;
  let drops = [];
  let reading;
  let visible = false;

  function newDrop(slot) {
    const charge = elementaryCharge * (1 + Math.floor(Math.random() * 6));
    const balanceField = 2400 + 11600 * Math.random();
    const effectiveMass = charge * balanceField / gravity;
    const radius = 1e6 * Math.cbrt(3 * effectiveMass / (4 * Math.PI * effectiveDensity));
    const measuredRadius = radius * (1 + 0.024 * (Math.random() - 0.5));
    const id = nextId++;
    const marker = document.createElement("span");
    marker.className = "millikan-drop";
    marker.textContent = id;
    marker.style.left = `${13 + slot * 18 + Math.random() * 3}%`;
    marker.style.top = `${32 + Math.random() * 32}%`;
    marker.style.setProperty("--drop-size", `${Math.min(24, 11 + radius * 12)}px`);
    return { id, balanceField, radius: Number(measuredRadius.toFixed(3)), marker, recorded: false };
  }

  function selectedDrop() {
    return drops[choice.selectedIndex];
  }

  function balance(drop, strength) {
    return (strength - drop.balanceField) / drop.balanceField;
  }

  function isFloating(drop, strength) {
    return Math.abs(balance(drop, strength)) <= 0.008;
  }

  function updateView() {
    const drop = selectedDrop();
    const strength = field.valueAsNumber;
    element("field-value").textContent = `${fieldFormat.format(strength)} V/m`;
    const motion = isFloating(drop, strength) ? "schwebt näherungsweise" : balance(drop, strength) > 0 ? "steigt" : "sinkt";
    element("motion").textContent = `Tröpfchen ${drop.id} ${motion}.`;
    measure.disabled = drop.recorded || !isFloating(drop, strength);
    record.disabled = !reading || drop.recorded;

    for (const candidate of drops) {
      const { marker } = candidate;
      marker.classList.toggle("selected", candidate === drop);
      for (const animation of marker.getAnimations()) animation.cancel();
      if (!visible || reducedMotion.matches || isFloating(candidate, strength)) continue;
      const drift = balance(candidate, strength);
      const distance = drift > 0 ? -170 : 170;
      const speed = Math.min(140, Math.max(5, Math.abs(drift) * 55));
      marker.animate([{ translate: "0 0" }, { translate: `0 ${distance}px` }], {
        duration: 1000 * Math.abs(distance) / speed,
        fill: "forwards",
      });
    }
  }

  function clearReading() {
    reading = null;
    const drop = selectedDrop();
    element("reading").textContent = drop.recorded
      ? `Tröpfchen ${drop.id} steht bereits in der Tabelle.`
      : "Die Radiusmessung erfolgt im Modell mit einer virtuellen Messskala.";
    updateView();
  }

  function spray() {
    drops = Array.from({ length: 5 }, (_, slot) => newDrop(slot));
    view.replaceChildren(...drops.map(drop => drop.marker));
    choice.replaceChildren(...drops.map(drop => new Option(`Tröpfchen ${drop.id}`, drop.id)));
    clearReading();
  }

  function adjustField(direction) {
    const target = field.valueAsNumber + direction * Number(field.step);
    field.valueAsNumber = Math.max(Number(field.min), Math.min(Number(field.max), target));
    clearReading();
  }

  function measureDrop() {
    const drop = selectedDrop();
    const strength = field.valueAsNumber;
    if (drop.recorded || !isFloating(drop, strength)) return;
    reading = { id: drop.id, radius: drop.radius, strength };
    element("reading").textContent = `Tröpfchen ${drop.id}: Radius ${radiusFormat.format(drop.radius)} µm bei ${fieldFormat.format(strength)} V/m.`;
    record.disabled = false;
  }

  function recordDrop() {
    const drop = selectedDrop();
    if (!reading || drop.recorded) return;
    measurements.push(reading);
    drop.recorded = true;
    choice.options[choice.selectedIndex].textContent += " (erfasst)";
    element("empty")?.remove();
    const row = element("rows").insertRow();
    for (const value of [reading.id, radiusFormat.format(reading.radius), fieldFormat.format(reading.strength)]) {
      row.insertCell().textContent = value;
    }
    exportButton.disabled = false;
    clearReading();
  }

  function exportRows() {
    const lines = ["Tröpfchen;Radius (µm);Schwebefeld (V/m)",
      ...measurements.map(({ id, radius, strength }) => `${id};${radiusFormat.format(radius)};${strength}`)];
    const file = new Blob(["\uFEFF", lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "millikan-messwerte.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  element("spray").addEventListener("click", spray);
  element("center").addEventListener("click", updateView);
  element("less").addEventListener("click", () => adjustField(-1));
  element("more").addEventListener("click", () => adjustField(1));
  choice.addEventListener("change", clearReading);
  field.addEventListener("input", clearReading);
  measure.addEventListener("click", measureDrop);
  record.addEventListener("click", recordDrop);
  exportButton.addEventListener("click", exportRows);
  reducedMotion.addEventListener("change", updateView);

  spray();
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateView();
  });
  observer.observe(view);
}
