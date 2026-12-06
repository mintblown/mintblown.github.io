"use strict";

const byId = (id) => document.getElementById(id);
const login = byId("login");
const measurement = byId("measurement");
const password = byId("password");
const realWeights = byId("real-weights");
const stopwatchToggle = byId("stopwatch-toggle");
const preview = byId("measurement-preview");
const measurementRows = byId("measurement-rows");
const save = byId("save");
const logout = byId("logout");
const accessStatus = byId("access-status");
const measurementStatus = byId("measurement-status");
const clock = byId("stopwatch-time");
const format = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false,
});

const fragment = new URLSearchParams(location.hash.slice(1));
const accessId = fragment.get("id");
if (location.hash) {
  history.replaceState(null, "", location.pathname + location.search);
}
// Ein neuer QR-Link startet einen neuen Zugang, auch in einem bereits genutzten Tab.
if (accessId) sessionStorage.removeItem("messlabor-lesson-session");
let session = sessionStorage.getItem("messlabor-lesson-session");
let startedAt = null;
let stopwatchFrame;
let draft = null;
let pending = null;
let transferCell = null;
let saved = false;
let busy = false;

function feedback(node, message = "", isError = false) {
  node.textContent = message;
  node.toggleAttribute("data-error", isError);
}

async function api(endpoint, method, data) {
  const headers = {};
  if (data !== undefined) headers["Content-Type"] = "application/json";
  if (session && endpoint !== "auth") headers.Authorization = "Bearer " + session;
  let response;
  try {
    response = await fetch(API_URL + "/" + endpoint + ".php", {
      method, headers, body: data === undefined ? undefined : JSON.stringify(data),
      credentials: "omit", signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error("Der Server ist gerade nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    const error = new Error(result?.message || "Der Server hat unerwartet geantwortet.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function update() {
  const running = startedAt !== null;
  byId("scan").hidden = Boolean(accessId || session);
  login.hidden = Boolean(!accessId || session);
  byId("signed-in").hidden = !session;
  stopwatchToggle.disabled = (!session && !running) || busy;
  stopwatchToggle.textContent = running ? "Zeitmessung stoppen" : "Zeitmessung starten";
  save.disabled = !session || running || !draft?.duration || saved || busy;
  save.textContent = pending && !saved ? "Übertragung wiederholen" : "Messwert bestätigen";
  logout.disabled = busy || running;
  realWeights.disabled = running;
  vehicleMass.readOnly = running;
  byId("save-hint").textContent = session ? "" : "Melde dich zum Messen und Bestätigen an.";
}

function setSession(token) {
  session = token;
  if (token) sessionStorage.setItem("messlabor-lesson-session", token);
  else sessionStorage.removeItem("messlabor-lesson-session");
  update();
}

async function checkSession() {
  if (!session) return;
  const checkedSession = session;
  try {
    await api("session", "GET");
  } catch (error) {
    if (session !== checkedSession) return;
    if (error.status === 401) setSession(null);
    feedback(accessStatus, error.message, true);
  }
}

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = login.querySelector("button");
  button.disabled = true;
  feedback(accessStatus);
  try {
    const result = await api("auth", "POST", { id: accessId, password: password.value });
    password.value = "";
    setSession(result.session_token);
  } catch (error) {
    feedback(accessStatus, error.message, true);
  } finally {
    button.disabled = false;
  }
});

logout.addEventListener("click", () => {
  setSession(null);
  feedback(accessStatus, "Du bist auf diesem Gerät abgemeldet.");
});

function render(milliseconds) {
  clock.textContent = format.format(milliseconds / 1000);
}

function tick() {
  render(performance.now() - startedAt);
  stopwatchFrame = requestAnimationFrame(tick);
}

stopwatchToggle.addEventListener("click", () => {
  if (startedAt !== null) {
    draft.duration = Math.max(1, Math.round(performance.now() - startedAt));
    startedAt = null;
    cancelAnimationFrame(stopwatchFrame);
    render(draft.duration);
    preview.textContent = `${draft.count} Massestücke · ${draft.mass.replace(".", ",")} g · ${clock.textContent} s`;
    update();
    return;
  }

  const count = realWeights.valueAsNumber;
  const rawMass = vehicleMass.valueAsNumber;
  const mass = (rawMass + count * gramsPerWeight).toFixed(3);
  if (!realWeights.reportValidity()) return;
  if (!vehicleMass.validity.valid || !(rawMass > 0) || !/^[0-9]{1,9}\.[0-9]{3}$/.test(mass)) {
    feedback(measurementStatus, "Gib oben eine gültige Rohmasse größer als 0 g mit bis zu drei Nachkommastellen ein.", true);
    return;
  }

  draft = { count, mass, duration: null };
  pending = null;
  transferCell = null;
  saved = false;
  startedAt = performance.now();
  preview.textContent = "Die Zeitmessung läuft.";
  feedback(measurementStatus);
  update();
  tick();
});

measurement.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  if (draft.duration > 86400000) {
    feedback(measurementStatus, "Die Dauer darf höchstens 24 Stunden betragen.", true);
    return;
  }
  if (!pending) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    pending = { duration_ms: draft.duration, mass_g: draft.mass, request_id: key };
    const row = measurementRows.insertRow();
    for (const value of [draft.count, draft.mass.replace(".", ","), format.format(draft.duration / 1000)]) {
      row.insertCell().textContent = value;
    }
    transferCell = row.insertCell();
  }
  transferCell.textContent = "Wird gesendet …";
  busy = true;
  feedback(measurementStatus, "Messung wird gespeichert …");
  update();
  try {
    const result = await api("log", "POST", pending);
    saved = true;
    transferCell.textContent = "Gesendet";
    feedback(measurementStatus, "Messung " + result.id + " gespeichert.");
  } catch (error) {
    if (error.status === 401) setSession(null);
    transferCell.textContent = "Fehlgeschlagen";
    feedback(measurementStatus, error.message, true);
  } finally {
    busy = false;
    update();
  }
});

update();
checkSession();
