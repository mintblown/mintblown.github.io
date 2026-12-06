"use strict";

const byId = (id) => document.getElementById(id);
const login = byId("login");
const measurement = byId("measurement");
const password = byId("password");
const mass = byId("mass");
const start = byId("start");
const stop = byId("stop");
const reset = byId("reset");
const save = byId("save");
const logout = byId("logout");
const accessStatus = byId("access-status");
const measurementStatus = byId("measurement-status");
const clock = byId("time");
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
let duration = null;
let frame;
let pending = null;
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
  start.disabled = running || busy;
  stop.disabled = !running || busy;
  reset.disabled = (!running && duration === null) || busy;
  save.disabled = !session || running || !duration || saved || busy;
  logout.disabled = busy;
  mass.readOnly = busy;
  byId("save-hint").textContent = !session ? "Melde dich zum Speichern an."
    : saved ? "Starte eine neue Zeitmessung für den nächsten Datensatz."
    : "Stoppe die Zeit und gib die Masse in Gramm ein.";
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
  frame = requestAnimationFrame(tick);
}

start.addEventListener("click", () => {
  startedAt = performance.now();
  duration = null;
  pending = null;
  saved = false;
  feedback(measurementStatus);
  update();
  tick();
});

stop.addEventListener("click", () => {
  duration = Math.max(1, Math.round(performance.now() - startedAt));
  startedAt = null;
  cancelAnimationFrame(frame);
  render(duration);
  feedback(measurementStatus, "Zeit gestoppt bei " + clock.textContent + " s.");
  update();
});

reset.addEventListener("click", () => {
  startedAt = duration = pending = null;
  saved = false;
  cancelAnimationFrame(frame);
  render(0);
  feedback(measurementStatus, "Stoppuhr zurückgesetzt.");
  update();
});

measurement.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  const value = mass.value.trim().replace(",", ".");
  if (!/^[0-9]{1,9}(\.[0-9]{1,3})?$/.test(value) || duration > 86400000) {
    feedback(measurementStatus, "Gib eine Masse mit bis zu drei Nachkommastellen ein. Die Dauer darf höchstens 24 Stunden betragen.", true);
    return;
  }
  if (!pending || pending.mass_g !== value) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    pending = { duration_ms: duration, mass_g: value, request_id: key };
  }
  busy = true;
  feedback(measurementStatus, "Messung wird gespeichert …");
  update();
  try {
    const result = await api("log", "POST", pending);
    saved = true;
    feedback(measurementStatus, "Messung " + result.id + " gespeichert.");
  } catch (error) {
    if (error.status === 401) setSession(null);
    feedback(measurementStatus, error.message, true);
  } finally {
    busy = false;
    update();
  }
});

update();
checkSession();
