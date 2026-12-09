const battery = { id: 'B', name: 'Batterie', type: 'battery', x: 240, y: 272 };
const component = (id, name, type, x, y, color) => ({ id, name, type, x, y, color });
const switchPair = (first, second, type = 'switch') => [
  component('S1', first, type, 112, 80),
  component('S2', second, type, 368, 80),
];
const lamp = component('L', 'Lampe', 'lamp', 240, 176, '#ffdc63');

const tasks = [
  {
    title: 'Der Tresor mit zwei Schlüsseln',
    description: 'Die Lampe soll nur leuchten, wenn beide Schlüssel stecken. Verwende für jeden Schlüssel einen Schalter.',
    switches: switchPair('Schlüssel 1', 'Schlüssel 2'),
    lamps: [lamp],
    expected: ([first, second]) => first && second ? ['L'] : [],
  },
  {
    title: 'Die Klingel an zwei Türen',
    description: 'Die Klingel soll läuten, sobald mindestens einer der beiden Knöpfe gedrückt ist. Verwende eine Lampe als Klingel.',
    switches: switchPair('Vordertür', 'Hintertür'),
    lamps: [{ ...lamp, name: 'Klingel' }],
    expected: ([first, second]) => first || second ? ['L'] : [],
  },
  {
    title: 'Die Alarmanlage für die Schatzkiste',
    description: 'Wenn die Anlage eingeschaltet ist, soll die Lampe beim Öffnen der Kiste aufleuchten. Beschreibe auf dem Arbeitsblatt, wo du den Kontakt an der Kiste einbaust und wann er geschlossen ist.',
    switches: switchPair('Alarmanlage', 'Kistenkontakt'),
    lamps: [lamp],
    expected: ([armed, contact]) => armed && contact ? ['L'] : [],
  },
  {
    title: 'Die Reklamation',
    description: 'Wenn die Kundin den Schalter schließt, geht die Lampe aus und die Batterie wird warm. Untersuche den Fehlerplan und baue eine Schaltung, bei der der Schalter die Lampe einschaltet.',
    switches: [component('S1', 'Schalter S', 'switch', 240, 80)],
    lamps: [lamp],
    expected: ([closed]) => closed ? ['L'] : [],
  },
  {
    title: 'Die Ampel',
    description: 'Verwende zwei Wechselschalter für die vier Phasen Rot, Rot-Gelb, Grün und Gelb. Trage die passenden Stellungen auf dem Arbeitsblatt ein. Testet zu zweit: Eine Person stellt die Schalter um, die andere verfolgt den Stromweg.',
    switches: switchPair('Schalter S1', 'Schalter S2', 'changeover'),
    lamps: [
      component('R', 'Rot', 'lamp', 96, 176, '#f76c65'),
      component('Y', 'Gelb', 'lamp', 240, 176, '#ffdc63'),
      component('G', 'Grün', 'lamp', 384, 176, '#71d28e'),
    ],
    phases: { R: 'Rot', 'R,Y': 'Rot-Gelb', G: 'Grün', Y: 'Gelb' },
  },
];

function terminals({ id, name, type, x, y }) {
  const make = (key, dx, dy, label) => ({ id: id + key, x: x + dx, y: y + dy, label: name + ' · ' + label });
  if (type === 'changeover') {
    return [make('a', -48, 0, 'Eingang E'), make('b', 48, -16, 'Ausgang 1'), make('c', 48, 16, 'Ausgang 2')];
  }
  return [
    make('a', -48, 0, type === 'battery' ? 'Pluspol' : 'links'),
    make('b', 48, 0, type === 'battery' ? 'Minuspol' : 'rechts'),
  ];
}

function simulate(task, wires, positions) {
  // Leitungen und geschlossene Kontakte verbinden Anschlüsse mit gleichem Potenzial.
  const parts = [battery, ...task.switches, ...task.lamps];
  const parent = new Map(parts.flatMap(terminals).map(({ id }) => [id, id]));
  function root(id) {
    while (parent.get(id) !== id) id = parent.get(id);
    return id;
  }
  const join = (a, b) => parent.set(root(a), root(b));
  wires.forEach(({ from, to }) => join(from, to));
  task.switches.forEach(({ id, type }, index) => {
    if (type === 'changeover') join(id + 'a', id + (positions[index] ? 'c' : 'b'));
    else if (positions[index]) join(id + 'a', id + 'b');
  });

  const plus = root('Ba');
  const minus = root('Bb');
  if (plus === minus) return { short: true, lit: [] };

  // Alle Lampen haben im Modell denselben Widerstand. An jedem freien Knoten
  // ergibt sich die Spannung aus dem Mittel der Spannungen seiner Nachbarn.
  const lamps = task.lamps.map(({ id }) => ({ id, a: root(id + 'a'), b: root(id + 'b') }));
  const neighbors = new Map();
  for (const { a, b } of lamps) {
    if (a === b) continue;
    if (!neighbors.has(a)) neighbors.set(a, []);
    if (!neighbors.has(b)) neighbors.set(b, []);
    neighbors.get(a).push(b);
    neighbors.get(b).push(a);
  }
  const voltage = new Map([[plus, 1], [minus, 0]]);
  for (const node of neighbors.keys()) {
    if (!voltage.has(node)) voltage.set(node, 0.5);
  }
  for (let step = 0; step < 100; step++) {
    for (const [node, adjacent] of neighbors) {
      if (node === plus || node === minus) continue;
      voltage.set(node, adjacent.reduce((sum, other) => sum + voltage.get(other), 0) / adjacent.length);
    }
  }
  const lit = lamps.filter(({ a, b }) => a !== b && Math.abs(voltage.get(a) - voltage.get(b)) > 1e-6);
  return { short: false, lit: lit.map(({ id }) => id) };
}

const $ = (id) => document.getElementById(id);
const states = tasks.map((task) => ({ wires: [], positions: task.switches.map(() => false) }));
const tabList = $('tabs');
let current = 0;
let draft = null;
const activeTask = () => tasks[current];
const state = () => states[current];
const pinMap = () => new Map([battery, ...activeTask().switches, ...activeTask().lamps]
  .flatMap(terminals).map((pin) => [pin.id, pin]));

function svg(tag, attributes = {}, content = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.textContent = content;
  return element;
}

function drawSymbol(part, position, lit) {
  const { type, x, y, name, color } = part;
  const group = svg('g', { class: 'symbol', transform: `translate(${x} ${y})`, 'aria-hidden': 'true' });
  const path = (d) => group.append(svg('path', { d }));
  if (type === 'battery') {
    path('M-48 0H-8 M-8 -17V17 M8 -10V10 M8 0H48');
    group.append(svg('text', { x: -27, y: -11 }, '+'), svg('text', { x: 27, y: -11 }, '−'));
  } else if (type === 'lamp') {
    path('M-48 0H-19 M19 0H48');
    const bulb = svg('circle', { class: 'bulb', r: 19 });
    if (lit) bulb.style.fill = color;
    group.append(bulb);
    path('M-13 -13L13 13 M13 -13L-13 13');
  } else if (type === 'changeover') {
    path('M-48 0H-19 M19 -16H48 M19 16H48');
    path(position ? 'M-19 0L19 16' : 'M-19 0L19 -16');
    group.append(svg('text', { x: -45, y: -10 }, 'E'),
      svg('text', { x: 46, y: -26 }, '1'), svg('text', { x: 46, y: 39 }, '2'));
  } else {
    path('M-48 0H-19 M19 0H48');
    path(position ? 'M-19 0H19' : 'M-19 0L14 -19');
  }
  group.append(svg('text', { y: type === 'changeover' ? -29 : 38 }, name));
  return group;
}

function drawWires() {
  const pins = pinMap();
  const line = ({ from, to, bends }, className) => {
    const points = [pins.get(from), ...bends];
    if (to) points.push(pins.get(to));
    return svg('polyline', { class: className, points: points.map(({ x, y }) => `${x},${y}`).join(' ') });
  };
  $('wires').replaceChildren(...state().wires.map((wire) => line(wire, 'wire')));
  if (draft) $('wires').append(line(draft, 'wire draft'));
  for (const pin of $('pins').children) pin.classList.toggle('selected', pin.dataset.pin === draft?.from);
  $('cancel').disabled = !draft;
  $('undo').disabled = !state().wires.length;
}

function describe(result) {
  if (result.short) return 'Kurzschluss';
  if (!result.lit.length) return 'Alles aus';
  const names = activeTask().lamps.filter(({ id }) => result.lit.includes(id)).map(({ name }) => name);
  return activeTask().phases && activeTask().phases[result.lit.join(',')] || names.join(' + ');
}

function positionLabel(part, position) {
  if (part.type === 'changeover') return position ? '2' : '1';
  return position ? 'geschlossen' : 'offen';
}

function updateCircuit() {
  const task = activeTask();
  const { wires, positions } = state();
  const result = simulate(task, wires, positions);
  const parts = [battery, ...task.switches, ...task.lamps];
  $('symbols').replaceChildren(...parts.map((part) =>
    drawSymbol(part, positions[task.switches.indexOf(part)], result.lit.includes(part.id))));
  for (const [index, button] of Array.from($('switches').children).entries()) {
    const part = task.switches[index];
    button.textContent = part.name + ' · ' + positionLabel(part, positions[index]);
  }
  $('live').classList.toggle('short', result.short);
  $('live').textContent = result.short
    ? 'Kurzschluss! Die Batteriepole sind direkt leitend verbunden.'
    : result.lit.length ? 'Leuchtet: ' + describe(result) : 'Alles aus.';
  drawWires();
}

function selectPin(id) {
  if (!draft) {
    draft = { from: id, bends: [] };
    $('wiring-status').textContent = pinMap().get(id).label + ' gewählt. Wähle den zweiten Anschluss.';
  } else if (id === draft.from) {
    cancelWire();
    return;
  } else {
    const { from, bends } = draft;
    state().wires.push({ from, to: id, bends });
    draft = null;
    $('wiring-status').textContent = 'Leitung verbunden.';
    $('report').replaceChildren();
  }
  updateCircuit();
}

function cancelWire() {
  draft = null;
  $('wiring-status').textContent = 'Leitung abgebrochen.';
  drawWires();
}

function showTask(index) {
  current = index;
  draft = null;
  const task = activeTask();
  Array.from(tabList.children).forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
  });
  $('task').setAttribute('aria-labelledby', 'tab-' + index);
  $('title').textContent = task.title;
  $('description').textContent = task.description;
  $('example').hidden = index !== 3;
  $('report').replaceChildren();
  $('wiring-status').textContent = '';
  $('pins').replaceChildren(...Array.from(pinMap().values(), ({ id, x, y, label }) => {
    const pin = svg('g', { class: 'pin', transform: `translate(${x} ${y})`, role: 'button', tabindex: '0', 'aria-label': label });
    pin.dataset.pin = id;
    pin.append(svg('circle', { class: 'hit', r: 16 }), svg('circle', { class: 'terminal', r: 5 }));
    pin.addEventListener('click', (event) => {
      event.stopPropagation();
      selectPin(id);
    });
    pin.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      selectPin(id);
    });
    return pin;
  }));
  $('switches').replaceChildren(...task.switches.map((part, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => {
      state().positions[i] = !state().positions[i];
      updateCircuit();
    });
    return button;
  }));
  updateCircuit();
}

tasks.forEach((task, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'tab-' + index;
  button.textContent = 'Aufgabe ' + (index + 1);
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', 'task');
  button.addEventListener('click', () => showTask(index));
  tabList.append(button);
});
tabList.addEventListener('keydown', (event) => {
  const last = tasks.length - 1;
  const indices = { ArrowLeft: current ? current - 1 : last, ArrowRight: current === last ? 0 : current + 1, Home: 0, End: last };
  if (!Object.hasOwn(indices, event.key)) return;
  event.preventDefault();
  showTask(indices[event.key]);
  tabList.children[current].focus();
});

$('board').addEventListener('click', (event) => {
  if (!draft) return;
  const board = $('board');
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(board.getScreenCTM().inverse());
  const snap = (value, limit) => Math.max(16, Math.min(limit - 16, Math.round(value / 16) * 16));
  draft.bends.push({ x: snap(point.x, 480), y: snap(point.y, 320) });
  drawWires();
});
$('task').addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && draft) cancelWire();
});
$('cancel').addEventListener('click', cancelWire);
$('undo').addEventListener('click', () => {
  state().wires.pop();
  $('wiring-status').textContent = 'Letzte Leitung entfernt.';
  $('report').replaceChildren();
  updateCircuit();
});
$('reset').addEventListener('click', () => {
  state().wires = [];
  state().positions.fill(false);
  draft = null;
  $('wiring-status').textContent = 'Schaltplan geleert.';
  $('report').replaceChildren();
  updateCircuit();
});
$('example').addEventListener('click', () => {
  // Der Fehlerplan aus dem Arbeitsblatt hat zwei parallele Zweige.
  if (state().wires.length && !window.confirm('Deinen aktuellen Plan durch den Fehlerplan ersetzen?')) return;
  state().wires = [
    { from: 'Ba', to: 'La', bends: [] },
    { from: 'Bb', to: 'Lb', bends: [] },
    { from: 'La', to: 'S1a', bends: [] },
    { from: 'Lb', to: 'S1b', bends: [] },
  ];
  state().positions.fill(false);
  draft = null;
  $('wiring-status').textContent = 'Fehlerplan geladen. Lege Schalter S um.';
  $('report').replaceChildren();
  updateCircuit();
});

$('check').addEventListener('click', () => {
  const task = activeTask();
  const cases = Array.from({ length: 2 ** task.switches.length }, (_, n) =>
    task.switches.map((part, i) => Boolean(n & (1 << (task.switches.length - i - 1)))));
  const results = cases.map((positions) => simulate(task, state().wires, positions));
  const phases = results.map(({ lit }) => lit.join(','));
  const matches = results.map((result, index) => !result.short && (task.phases
    ? Object.hasOwn(task.phases, phases[index]) && phases.indexOf(phases[index]) === phases.lastIndexOf(phases[index])
    : phases[index] === task.expected(cases[index]).join(',')));
  const summary = document.createElement('p');
  summary.textContent = matches.every(Boolean)
    ? 'Auftrag erfüllt! Alle Schalterstellungen passen.'
    : task.phases ? 'Die Ampel braucht jede der vier Phasen genau einmal.'
    : 'Mindestens eine Schalterstellung passt noch nicht zum Auftrag.';
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const label of [...task.switches.map(({ name }) => name), 'Ergebnis', 'Passt?']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    head.append(cell);
  }
  const body = table.createTBody();
  cases.forEach((positions, index) => {
    const row = body.insertRow();
    const labels = positions.map((position, i) => positionLabel(task.switches[i], position));
    labels.push(describe(results[index]), matches[index] ? 'Ja' : 'Nein');
    labels.forEach((label) => { row.insertCell().textContent = label; });
    if (!matches[index]) row.classList.add('mismatch');
  });
  $('report').replaceChildren(summary, table);
});

showTask(0);
