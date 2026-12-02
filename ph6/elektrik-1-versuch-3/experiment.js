const parts = {
  battery: { name: 'Batteriehalter', count: 1 },
  long: { name: 'Verbundstecker', count: 2 },
  short: { name: 'Kurzschlussstecker', count: 1 },
  switch: { name: 'Hebelschalter', count: 1 },
  lamp: { name: 'Glühlampe', count: 1 },
};

const slots = [
  { type: 'battery', position: 'battery', name: 'Batteriehalter oben links', label: 'Batterie' },
  { type: 'long', position: 'long', name: 'Verbundstecker oben mittig' },
  { type: 'short', position: 'short', name: 'Kurzschlussstecker oben rechts' },
  { type: 'switch', position: 'switch', name: 'Hebelschalter links', label: 'Schalter' },
  { type: 'lamp', position: 'lamp', name: 'Glühlampe unten mittig', label: 'Lampe' },
  { type: 'long', position: 'probe', name: 'Prüfstelle zwischen a und b' },
];

const board = document.querySelector('#board');
const tray = document.querySelector('#parts');
const power = document.querySelector('#switch');
const status = document.querySelector('#status');
const hint = document.querySelector('#hint');
const trialLock = document.querySelector('#trial-lock');
const trialControls = document.querySelector('#trial-controls');
const trialStatus = document.querySelector('#trial-status');
const probeButtons = [...trialControls.querySelectorAll('button')];

let selected = null;
let closed = false;
let tested = false;
let probe = 'bridge';
const observations = new Map();
const probeNames = { bridge: 'Verbundstecker', clamps: 'Leere Klemmen', blue: 'Blauer Stab', red: 'Roter Stab' };

function graphic(type, viewBox, shape) {
  return `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false" class="graphic-${type}">${shape}</svg>`;
}

function connector() {
  const shape = '<rect x="3" y="6" width="114" height="22" rx="4" fill="#eff7fa" stroke="#516876" stroke-width="2"/><path d="M11 17H109" stroke="#7d949f" stroke-width="8"/><circle cx="7" cy="17" r="5" fill="#324c5b"/><circle cx="113" cy="17" r="5" fill="#324c5b"/>';
  return graphic('bridge', '0 0 120 34', shape);
}

function drawPart(type, lit = false) {
  switch (type) {
    case 'battery':
      return graphic(type, '0 0 72 72', `
        <rect x="12" y="5" width="10" height="17" rx="3" fill="#576a77"/>
        <rect x="50" y="5" width="10" height="17" rx="3" fill="#576a77"/>
        <rect x="5" y="16" width="62" height="52" rx="5" fill="#127d9d" stroke="#174252" stroke-width="2"/>
        <path d="M13 25h10m-5-5v10m31-5h10" stroke="white" stroke-width="2"/>
        <path d="M15 40h42m-42 9h42m-42 9h42" stroke="#72cddd" stroke-width="5"/>`);
    case 'short':
      return graphic(type, '0 0 42 36', `
        <path d="M5 18v12m32-12v12" stroke="#576a77" stroke-width="7"/>
        <path d="M5 18v-5q0-5 5-5h22q5 0 5 5v5" fill="none" stroke="#c12d40" stroke-width="9"/>`);
    case 'switch':
      return graphic(type, '0 0 60 124', `
        <rect x="9" y="3" width="26" height="118" rx="5" fill="#edf6fa" stroke="#516876" stroke-width="2"/>
        <path d="M22 8v22m0 65v21" stroke="#718792" stroke-width="8"/>
        <circle cx="22" cy="94" r="7" fill="#405866"/>
        <path d="M22 31L${closed ? '22 94' : '48 75'}" stroke="#a93543" stroke-width="11" stroke-linecap="round"/>
        <circle cx="22" cy="31" r="5" fill="#344c5b"/>`);
    case 'lamp':
      return graphic(type, '0 0 128 54', `
        <rect x="4" y="13" width="120" height="28" rx="5" fill="#eef6fa" stroke="#516876" stroke-width="2"/>
        <path d="M8 27h112" stroke="#748c98" stroke-width="8"/>
        <circle cx="64" cy="27" r="15" fill="#657d89"/>
        <circle class="bulb" cx="64" cy="27" r="12" fill="${lit ? '#ffda54' : '#f7fcff'}" stroke="#4b6170" stroke-width="2"/>
        <path d="M60 22q3-4 7-2" stroke="white" stroke-width="2" fill="none"/>`);
    case 'probe':
      return probeGraphic('bridge', `
        <rect x="17" y="1" width="22" height="122" rx="4" fill="#eff7fa" stroke="#516876" stroke-width="2"/>
        <path d="M28 6V118" stroke="#7d949f" stroke-width="8"/>
        <circle cx="28" cy="6" r="5" fill="#324c5b"/>
        <circle cx="28" cy="118" r="5" fill="#324c5b"/>`);
    default:
      return connector();
  }
}

// This viewport covers board coordinates x=340–396 and y=114–238.
function probeGraphic(type, shape) {
  return `<svg viewBox="0 0 56 124" preserveAspectRatio="none" aria-hidden="true" focusable="false" class="graphic-${type}">${shape}</svg>`;
}

function drawProbe() {
  const rod = probe === 'clamps' ? '' : `<path d="M25 25V99" stroke="${probe === 'blue' ? '#1465ad' : '#c12d40'}" stroke-width="11" stroke-linecap="round"/>`;
  return probeGraphic('clamps', `
    <rect x="18" y="1" width="20" height="122" rx="4" fill="#eff7fa" stroke="#516876" stroke-width="2"/>
    ${rod}
    <path d="M28 6v18H17m11 94v-18H17" fill="none" stroke="#687e89" stroke-width="8" stroke-linejoin="round"/>
    <path d="M14 30h18m-18 64h18" stroke="#344c5b" stroke-width="4" stroke-linecap="round"/>`);
}

for (const [type, part] of Object.entries(parts)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip part';
  button.innerHTML = `${drawPart(type)}<span></span>`;
  button.addEventListener('click', () => {
    selected = selected === type ? null : type;
    update();
  });
  tray.append(button);
  part.button = button;
}

for (const slot of slots) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `slot slot-${slot.position}`;
  button.setAttribute('aria-label', slot.name);
  button.title = slot.name;
  button.addEventListener('click', event => placePart(selected, slot, !event?.detail));
  board.append(button);
  slot.button = button;
}

function placePart(type, slot, keyboard = false) {
  if (slot.mounted || type !== slot.type || parts[type].button.disabled) {
    update(type ? 'Dieses Bauteil passt auf einen anderen Einbauplatz.' : 'Wähle zuerst ein Bauteil aus.');
    return;
  }
  slot.mounted = true;
  selected = null;
  update();
  if (keyboard) (tray.querySelector('button:enabled') || power).focus();
}

function insertProbe(button, keyboard = false) {
  if (button.disabled) return;
  probe = button.dataset.probe;
  update();
  if (keyboard) {
    (probe === 'clamps' ? trialControls.querySelector('[data-probe="blue"]') : power).focus({ preventScroll: true });
  }
}

function makeDraggable(button, accepts, drop) {
  let gesture;
  let suppressClick = false;
  button.classList.add('draggable-part');

  function targetAt(x, y) {
    const target = document.elementFromPoint(x, y)?.closest('.slot');
    return slots.find(slot => slot.button === target && accepts(slot));
  }

  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || button.disabled) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.preview) {
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) return;
      suppressClick = true;
      const preview = document.createElement('div');
      preview.className = 'chip part drag-preview';
      preview.setAttribute('aria-hidden', 'true');
      preview.innerHTML = button.innerHTML;
      document.body.append(preview);
      gesture.preview = preview;
      for (const slot of slots) slot.button.classList.toggle('drop-target', accepts(slot));
    }
    gesture.preview.style.transform = `translate(${event.clientX + 12}px, ${event.clientY + 12}px)`;
    const target = targetAt(event.clientX, event.clientY);
    gesture.target?.button.classList.remove('drop-hover');
    target?.button.classList.add('drop-hover');
    gesture.target = target;
  });

  function clearGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    gesture.preview?.remove();
    for (const slot of slots) slot.button.classList.remove('drop-target', 'drop-hover');
    gesture = null;
  }

  button.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const target = gesture.preview && targetAt(event.clientX, event.clientY);
    clearGesture(event);
    if (target) drop(target);
  });
  button.addEventListener('pointercancel', clearGesture);
  button.addEventListener('lostpointercapture', clearGesture);
  button.addEventListener('click', event => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

function update(message) {
  const complete = slots.every(slot => slot.mounted);
  const lit = closed && complete && (probe === 'bridge' || probe === 'blue');
  tested ||= lit && probe === 'bridge';
  if (complete && closed) observations.set(probe, lit);

  for (const [type, { button, count, name }] of Object.entries(parts)) {
    const remaining = count - slots.filter(slot => slot.type === type && slot.mounted).length;
    button.disabled = remaining === 0;
    button.setAttribute('aria-pressed', String(selected === type));
    button.querySelector('span').textContent = count > 1 ? `${name} (${remaining})` : name;
  }

  for (const { button, position, type, mounted, label } of slots) {
    button.disabled = Boolean(mounted);
    button.classList.toggle('mounted', Boolean(mounted));
    button.classList.toggle('accepts', !mounted && selected === type);
    if (mounted) {
      button.innerHTML = position === 'probe' && probe !== 'bridge' ? drawProbe() : drawPart(position, lit);
    } else {
      button.innerHTML = label ? `<span>${label}</span>` : '';
    }
  }

  board.classList.toggle('lamp-lit', lit);
  power.disabled = !slots.find(slot => slot.type === 'switch').mounted;
  power.textContent = closed ? 'Schalter öffnen' : 'Schalter schließen';
  power.setAttribute('aria-pressed', String(closed));
  status.dataset.state = lit ? 'lit' : 'open';
  if (!complete) status.textContent = 'Der Aufbau ist noch unvollständig.';
  else if (!closed) status.textContent = 'Der Schalter ist offen. Die Glühlampe ist aus.';
  else status.textContent = lit ? 'Die Glühlampe leuchtet.' : 'Die Glühlampe bleibt aus.';

  hint.textContent = message ?? (selected ? 'Tippe auf einen hervorgehobenen Einbauplatz.' : '');
  trialLock.hidden = tested;
  trialControls.hidden = trialStatus.hidden = !tested;
  for (const button of probeButtons) {
    const value = button.dataset.probe;
    button.disabled = closed || probe === value || (value !== 'clamps' && probe === 'bridge');
  }
  trialStatus.textContent = `An der Prüfstelle: ${probeNames[probe]}. ` + (closed
    ? `Die Glühlampe ${lit ? 'leuchtet' : 'bleibt aus'}. Öffne den Schalter vor dem Wechsel.`
    : 'Der Schalter ist offen.');
}

power.addEventListener('click', () => {
  closed = !closed;
  update();
});

for (const [type, { button }] of Object.entries(parts)) {
  makeDraggable(button, slot => !slot.mounted && slot.type === type, slot => placePart(type, slot));
}

for (const button of probeButtons) {
  makeDraggable(button, slot => slot.position === 'probe' && !button.disabled, () => insertProbe(button));
  button.addEventListener('click', event => insertProbe(button, !event?.detail));
}

document.querySelector('#reset').addEventListener('click', () => {
  for (const slot of slots) slot.mounted = false;
  selected = null;
  closed = tested = false;
  probe = 'bridge';
  observations.clear();
  update();
});

const materials = ['Kupfer', 'Glas', 'Aluminium', 'Eisen', 'Holz', 'Kohle', 'Kunststoff'];
document.querySelector('#materials').innerHTML = materials.map((material, index) => `
  <tr>
    <th scope="row">${material}</th>
    <td><label><input type="radio" name="material-${index}" value="leiter" aria-label="${material}: Leiter"></label></td>
    <td><label><input type="radio" name="material-${index}" value="nichtleiter" aria-label="${material}: Nichtleiter"></label></td>
  </tr>
`).join('');

const results = document.querySelector('#results');

document.querySelector('#show-results').addEventListener('click', () => {
  const snapshot = board.cloneNode(true);
  snapshot.removeAttribute('id');
  snapshot.classList.add('result-board');
  snapshot.setAttribute('aria-hidden', 'true');
  for (const button of snapshot.querySelectorAll('button')) {
    const part = document.createElement('div');
    part.className = button.className;
    part.innerHTML = button.innerHTML;
    button.replaceWith(part);
  }
  document.querySelector('#result-board').replaceChildren(snapshot);
  const mountedParts = slots.filter(slot => slot.mounted).map(slot => slot.position === 'probe'
    ? `${probeNames[probe]} an der Prüfstelle`
    : slot.name);
  document.querySelector('#result-circuit').textContent = [
    closed ? 'Schalter geschlossen.' : 'Schalter offen.',
    mountedParts.length ? `Eingesetzt: ${mountedParts.join(', ')}.` : 'Die Grundplatte ist leer.',
  ].join(' ');

  document.querySelector('#result-observations').innerHTML = Object.entries(probeNames)
    .map(([value, name]) => {
      const reading = observations.get(value);
      const label = reading === undefined ? 'Noch nicht getestet' : reading ? 'Lampe leuchtet' : 'Lampe bleibt aus';
      return `<dt>${name}</dt><dd>${label}</dd>`;
    }).join('');

  document.querySelector('#result-materials').innerHTML = materials.map((material, index) => {
    const value = document.querySelector(`input[name="material-${index}"]:checked`)?.value;
    const label = { leiter: 'Leiter', nichtleiter: 'Nichtleiter' }[value] ?? 'Offen';
    return `<dt>${material}</dt><dd>${label}</dd>`;
  }).join('');

  results.showModal();
});

update();
