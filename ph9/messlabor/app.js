"use strict";

const byId = (id) => document.getElementById(id);
const login = byId("login");
const measurement = byId("measurement");
const password = byId("password");
const realWeights = byId("real-weights");
const vehicleMass = byId("vehicle-mass");
const gramsPerWeight = 50;
const stopwatchToggle = byId("stopwatch-toggle");
const preview = byId("measurement-preview");
const measurementRows = byId("measurement-rows");
const measurementChart = byId("measurement-chart");
const chartPreviewPoint = byId("chart-preview-point");
const chartPoints = [];
const save = byId("save");
const correctMass = byId("correct-mass");
const resetMeasurement = byId("reset-measurement");
const massCorrection = byId("mass-correction");
const correctedWeights = byId("corrected-weights");
const initialPreview = "Starte und stoppe zuerst die Zeitmessung.";
const logout = byId("logout");
const guestAccess = byId("guest-access");
const cardSymbol = byId("card-symbol");
const accessStatus = byId("access-status");
const measurementStatus = byId("measurement-status");
const comment = byId("comment");
const commentText = byId("comment-text");
const sendComment = byId("send-comment");
const commentStatus = byId("comment-status");
const summary = byId("summary");
const summaryChart = byId("summary-chart");
const clock = byId("stopwatch-time");
const format = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false,
});
const axisFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 3 });

const fragment = new URLSearchParams(location.hash.slice(1));
const query = new URLSearchParams(location.search);
const qrAccessId = fragment.get("id") || query.get("id");
const accessId = qrAccessId || sessionStorage.getItem("messlabor-card-id");

// Eine neu geöffnete Zugangskarte fragt erneut nach dem Passwort.
if (qrAccessId) {
  sessionStorage.setItem("messlabor-card-id", qrAccessId);
  sessionStorage.removeItem("messlabor-lesson-session");
  query.delete("id");
  const remainingQuery = query.toString();
  history.replaceState(null, "", location.pathname + (remainingQuery ? "?" + remainingQuery : ""));
}

window.addEventListener("hashchange", () => {
  if (new URLSearchParams(location.hash.slice(1)).get("id")) location.reload();
});

let session = sessionStorage.getItem("messlabor-lesson-session");
let checkingSession = Boolean(session);
let guest = false;
let startedAt = null;
let stopwatchFrame;
let draft = null;
let pending = null;
let transferCell = null;
let saved = false;
let busy = false;
let pendingComment = null;
let sendingComment = false;
let lastSentComment = "";
const commentStorageKey = "messlabor-comment:" + (accessId || "ohne-karte");

function restoreComment() {
  const stored = sessionStorage.getItem(commentStorageKey + (guest ? ":guest" : ":pending"));
  if (!stored) return;
  if (guest) lastSentComment = stored;
  else pendingComment = JSON.parse(stored);
  commentText.value = guest ? lastSentComment : pendingComment.text;
  feedback(commentStatus, "Kommentar in diesem Tab gespeichert.");
}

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
  const signedIn = Boolean(session && !checkingSession && !guest);
  const canMeasure = signedIn || guest;
  const sending = busy || sendingComment;
  byId("access").hidden = guest;
  byId("lab-content").hidden = !canMeasure;
  byId("scan").hidden = Boolean(accessId || signedIn || checkingSession);
  login.hidden = Boolean(!accessId || signedIn || checkingSession);
  guestAccess.hidden = signedIn;
  byId("signed-in").hidden = !signedIn;
  stopwatchToggle.disabled = (!canMeasure && !running) || busy || Boolean(draft?.duration && !saved);
  stopwatchToggle.textContent = running ? "Zeitmessung stoppen" : "Zeitmessung starten";
  save.disabled = !canMeasure || running || !draft?.duration || saved || sending;
  correctMass.disabled = save.disabled || Boolean(pending);
  resetMeasurement.disabled = !canMeasure || !draft || saved || busy;
  save.textContent = pending && !saved ? "Übertragung wiederholen" : "Messwert bestätigen";
  logout.disabled = sending || running;
  realWeights.disabled = running;
  byId("save-hint").textContent = guest ? "Deine Messwerte bleiben auf dieser Seite." : "";
  commentText.disabled = !canMeasure;
  commentText.readOnly = sendingComment;
  sendComment.disabled = !canMeasure || sending;
  const saveCommentHere = guest || !navigator.onLine;
  sendComment.textContent = saveCommentHere ? "Kommentar speichern"
    : pendingComment?.text === commentText.value.trim() ? "Übertragung wiederholen" : "Kommentar senden";
}

function setSession(token, symbol = "") {
  session = token;
  if (token) {
    sessionStorage.setItem("messlabor-lesson-session", token);
    if (!guest) restoreComment();
  } else {
    sessionStorage.removeItem("messlabor-lesson-session");
  }
  cardSymbol.textContent = token && symbol ? "Dein Symbol " + symbol : "";
  cardSymbol.hidden = !cardSymbol.textContent;
  update();
}

async function checkSession() {
  if (!session) return;
  feedback(accessStatus, "Anmeldung wird geprüft …");
  try {
    const result = await api("session", "GET");
    setSession(session, result.symbol);
    feedback(accessStatus);
  } catch (error) {
    if (error.status === 401) setSession(null);
    feedback(accessStatus, error.message, true);
  } finally {
    checkingSession = false;
    update();
  }
}

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = login.querySelector("button");
  button.disabled = true;
  guestAccess.disabled = true;
  feedback(accessStatus);
  try {
    const result = await api("auth", "POST", { id: accessId, password: password.value });
    password.value = "";
    setSession(result.session_token, result.symbol);
    byId("hypothesis-title").focus();
  } catch (error) {
    feedback(accessStatus, error.message, true);
  } finally {
    button.disabled = false;
    guestAccess.disabled = false;
  }
});

guestAccess.addEventListener("click", () => {
  guest = true;
  restoreComment();
  update();
  byId("hypothesis-title").focus();
});

logout.addEventListener("click", () => {
  setSession(null);
  feedback(accessStatus, "Du bist auf diesem Gerät abgemeldet.");
  byId("access-title").focus();
});

function render(milliseconds) {
  clock.textContent = format.format(milliseconds / 1000);
}

function axisStep(range) {
  const magnitude = 10 ** Math.floor(Math.log10(range / 4));
  const units = range / (4 * magnitude);
  return (units <= 1 ? 1 : units <= 2 ? 2 : units <= 5 ? 5 : 10) * magnitude;
}

function drawAxisTitle(ctx, title, symbol, unit, x, y) {
  const prefix = title + " ";
  const suffix = " / " + unit;
  const regularFont = ctx.font;
  const italicFont = "italic " + regularFont;
  const prefixWidth = ctx.measureText(prefix).width;
  const suffixWidth = ctx.measureText(suffix).width;
  ctx.save();
  ctx.font = italicFont;
  const symbolWidth = ctx.measureText(symbol).width;
  const start = ctx.textAlign === "center" ? x - (prefixWidth + symbolWidth + suffixWidth) / 2 : x;
  ctx.textAlign = "left";
  ctx.font = regularFont;
  ctx.fillText(prefix, start, y);
  ctx.font = italicFont;
  ctx.fillText(symbol, start + prefixWidth, y);
  ctx.font = regularFont;
  ctx.fillText(suffix, start + prefixWidth + symbolWidth, y);
  ctx.restore();
}

function drawMeasurementChart(canvas) {
  const provisional = canvas === measurementChart && !saved && draft?.duration
    ? { mass: Number(draft.mass), seconds: draft.duration / 1000 }
    : null;
  if ((!chartPoints.length && !provisional) || !canvas.clientWidth) return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  ctx.font = "12px Arial, sans-serif";

  let minMass = provisional?.mass ?? Infinity;
  let maxMass = provisional?.mass ?? 0;
  let maxTime = provisional?.seconds ?? 0;
  for (const { mass, seconds } of chartPoints) {
    minMass = Math.min(minMass, mass);
    maxMass = Math.max(maxMass, mass);
    maxTime = Math.max(maxTime, seconds);
  }
  const massStep = axisStep(Math.max(100, maxMass - minMass));
  const firstMassTick = Math.max(0, Math.floor(minMass / massStep) - 1);
  const lastMassTick = Math.ceil(maxMass / massStep) + 1;
  const timeStep = axisStep(Math.max(0.004, maxTime));
  const lastTimeTick = Math.ceil(maxTime / timeStep);
  const left = Math.ceil(ctx.measureText(axisFormat.format(lastTimeTick * timeStep)).width) + 12;
  const right = width - Math.max(16, ctx.measureText(axisFormat.format(lastMassTick * massStep)).width / 2 + 4);
  const top = 27;
  const bottom = height - 46;
  const x = mass => left + (right - left) * (mass / massStep - firstMassTick) / (lastMassTick - firstMassTick);
  const y = seconds => bottom - (bottom - top) * seconds / (lastTimeTick * timeStep);

  ctx.fillStyle = "#53566b";
  drawAxisTitle(ctx, "Zeit", "t", "s", left, 12);
  ctx.strokeStyle = "#d8dae4";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.beginPath();
  for (let tick = 0; tick <= lastTimeTick; tick++) {
    const seconds = tick * timeStep;
    ctx.moveTo(left, y(seconds));
    ctx.lineTo(right, y(seconds));
    ctx.fillText(axisFormat.format(seconds), left - 8, y(seconds));
  }
  ctx.stroke();
  ctx.strokeStyle = "#53566b";
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const tickStride = width < 400 ? 2 : 1;
  for (let tick = firstMassTick; tick <= lastMassTick; tick += tickStride) {
    const mass = tick * massStep;
    ctx.fillText(axisFormat.format(mass), x(mass), bottom + 7);
  }
  drawAxisTitle(ctx, "Gesamtmasse des Fahrzeugs", "m", "g", (left + right) / 2, height - 15);

  ctx.fillStyle = "#773751";
  for (const { mass, seconds } of chartPoints) {
    ctx.beginPath();
    ctx.arc(x(mass), y(seconds), 4, 0, 2 * Math.PI);
    ctx.fill();
  }
  if (provisional) {
    chartPreviewPoint.style.left = `${x(provisional.mass)}px`;
    chartPreviewPoint.style.top = `${y(provisional.seconds)}px`;
  }
}

function updateMeasurementChart() {
  const showPreview = Boolean(draft?.duration && !saved);
  const hasData = chartPoints.length > 0 || showPreview;
  byId("chart-empty").hidden = hasData;
  byId("chart-plot").hidden = !hasData;
  chartPreviewPoint.hidden = !showPreview;
  byId("chart-preview-label").hidden = !showPreview;
  if (hasData) drawMeasurementChart(measurementChart);
}

function totalMass(count) {
  return (vehicleMass.valueAsNumber + count * gramsPerWeight).toFixed(3);
}

function showDraft() {
  preview.textContent = `${draft.count} Massestücke · ${draft.mass.replace(".", ",")} g · ${clock.textContent} s`;
  update();
  updateMeasurementChart();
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
    showDraft();
    return;
  }

  if (!realWeights.reportValidity()) return;
  const count = realWeights.valueAsNumber;
  draft = { count, mass: totalMass(count), duration: null };
  pending = null;
  transferCell = null;
  saved = false;
  startedAt = performance.now();
  preview.textContent = "Die Zeitmessung läuft.";
  feedback(measurementStatus);
  update();
  updateMeasurementChart();
  tick();
});

correctMass.addEventListener("click", () => {
  correctedWeights.min = realWeights.min;
  correctedWeights.max = realWeights.max;
  correctedWeights.value = String(draft.count);
  massCorrection.showModal();
});

byId("mass-correction-form").addEventListener("submit", (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  if (correctMass.disabled || !correctedWeights.reportValidity()) return;
  const count = correctedWeights.valueAsNumber;
  realWeights.value = String(count);
  draft.count = count;
  draft.mass = totalMass(count);
  showDraft();
  massCorrection.close();
});

resetMeasurement.addEventListener("click", () => {
  cancelAnimationFrame(stopwatchFrame);
  startedAt = null;
  draft = null;
  pending = null;
  transferCell = null;
  render(0);
  preview.textContent = initialPreview;
  feedback(measurementStatus);
  update();
  updateMeasurementChart();
  stopwatchToggle.focus();
});

function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

commentText.addEventListener("input", update);
window.addEventListener("online", update);
window.addEventListener("offline", update);

comment.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (sendComment.disabled) return;

  const text = commentText.value.trim();
  if (!text || Array.from(text).length > 500) {
    feedback(commentStatus, "Gib einen Kommentar mit 1 bis 500 Zeichen ein.", true);
    commentText.focus();
    return;
  }
  if (guest) {
    sessionStorage.setItem(commentStorageKey + ":guest", text);
    lastSentComment = text;
    feedback(commentStatus, "Kommentar in diesem Tab gespeichert.");
    return;
  }
  if (pendingComment?.text !== text) {
    pendingComment = { is_comment: true, text, request_id: requestId() };
  }

  const pendingKey = commentStorageKey + ":pending";
  sessionStorage.setItem(pendingKey, JSON.stringify(pendingComment));
  if (!navigator.onLine) {
    feedback(commentStatus, "Kommentar in diesem Tab gespeichert. Sobald du wieder online bist, kannst du ihn senden.");
    update();
    return;
  }

  sendingComment = true;
  feedback(commentStatus, "Kommentar wird gesendet …");
  update();
  try {
    await api("log", "POST", pendingComment);
    lastSentComment = pendingComment.text;
    commentText.value = "";
    pendingComment = null;
    sessionStorage.removeItem(pendingKey);
    feedback(commentStatus, "Kommentar gesendet.");
  } catch (error) {
    if (error.status === 401) setSession(null);
    feedback(commentStatus, error.message + " Der Kommentar ist in diesem Tab gespeichert.", true);
  } finally {
    sendingComment = false;
    update();
  }
});

measurement.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  if (draft.duration > 86400000) {
    feedback(measurementStatus, "Die Dauer darf höchstens 24 Stunden betragen.", true);
    return;
  }
  if (!transferCell) {
    const row = measurementRows.insertRow();
    for (const value of [draft.count, draft.mass.replace(".", ","), format.format(draft.duration / 1000)]) {
      row.insertCell().textContent = value;
    }
    transferCell = row.insertCell();
  }
  if (guest) {
    transferCell.textContent = "Nur auf dieser Seite";
    finishMeasurement();
    return;
  }
  pending ??= { is_comment: false, duration_ms: draft.duration, mass_g: draft.mass, request_id: requestId() };
  transferCell.textContent = "Wird gesendet …";
  busy = true;
  feedback(measurementStatus, "Messung wird gespeichert …");
  update();
  try {
    const result = await api("log", "POST", pending);
    transferCell.textContent = "Gesendet";
    feedback(measurementStatus, "Messung " + result.id + " gespeichert.");
  } catch (error) {
    if (error.status === 401) setSession(null);
    transferCell.textContent = "Fehlgeschlagen";
    feedback(measurementStatus, error.message, true);
    return;
  } finally {
    busy = false;
    update();
  }
  finishMeasurement();
});

function finishMeasurement() {
  saved = true;
  chartPoints.push({ count: draft.count, mass: Number(draft.mass), seconds: draft.duration / 1000 });
  render(0);
  preview.textContent = initialPreview;
  update();
  updateMeasurementChart();
}

byId("show-summary").addEventListener("click", () => {
  const selection = byId("hypothesis").querySelector("input:checked");
  byId("summary-hypothesis").textContent = selection
    ? "Wenn ich die Masse des Fahrzeugs erhöhe, dann " + selection.value
    : "Du hast noch keine Hypothese ausgewählt.";
  byId("summary-comment").textContent = commentText.value.trim() || lastSentComment || "Du hast noch keinen Kommentar geschrieben.";

  const hasMeasurements = chartPoints.length > 0;
  const rows = byId("summary-rows");
  rows.replaceChildren();
  for (const { count, mass, seconds } of chartPoints) {
    const row = rows.insertRow();
    for (const value of [count, format.format(mass), format.format(seconds)]) {
      row.insertCell().textContent = value;
    }
  }
  byId("summary-empty").hidden = hasMeasurements;
  byId("summary-measurements").hidden = !hasMeasurements;
  summaryChart.hidden = !hasMeasurements;
  summary.showModal();
  drawMeasurementChart(summaryChart);
});

update();
const chartObserver = new ResizeObserver(entries => {
  for (const { target } of entries) drawMeasurementChart(target);
});
chartObserver.observe(measurementChart);
chartObserver.observe(summaryChart);
checkSession();
