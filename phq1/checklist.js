"use strict";

const checkboxes = [...document.querySelectorAll('.panel input[type="checkbox"]')];
const progress = document.querySelector("#progress");
const progressCount = document.querySelector("#progress-count");
const storageKey = document.querySelector("[data-checklist]").dataset.checklist;
let checkedIds = [];

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) checkedIds = saved;
} catch {
  // The checklist still works when storage is unavailable.
}

function updateProgress() {
  const selected = checkboxes.filter(input => input.checked).map(input => input.id);
  progress.value = selected.length;
  progressCount.textContent = `${selected.length} von ${checkboxes.length}`;
  return selected;
}

for (const input of checkboxes) {
  input.checked = checkedIds.includes(input.id);
  input.addEventListener("change", () => {
    const selected = updateProgress();
    try {
      localStorage.setItem(storageKey, JSON.stringify(selected));
    } catch {
      // Keep the current selection on the page.
    }
  });
}
progress.max = checkboxes.length;
updateProgress();
progress.parentElement.hidden = false;
