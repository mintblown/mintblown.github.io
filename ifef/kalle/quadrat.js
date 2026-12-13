const byId = id => document.getElementById(id);
const code = byId('java');
const explanations = {
  public: ['keyword', '„Öffentlich“ bedeutet, dass auch andere Klassen diese Methode aufrufen dürfen.'],
  void: ['type', 'Die Methode gibt keinen Wert zurück. Sie bewegt Kalle.'],
  quadrat: ['method', 'quadrat ist der Name der Methode. Eine Methode fasst mehrere Anweisungen zusammen. Die erste Zeile heißt Methodenkopf.'],
  double: ['type', 'Der Datentyp double erlaubt auch Zahlen mit Nachkommastellen.'],
  breite: ['variable', 'Der Parameter breite gibt die Seitenlänge in Zentimetern an. Beim Aufruf quadrat(40) bekommt er den Wert 40.'],
  this: ['keyword', 'this steht für das aktuelle Roboterobjekt. Hier ist das Kalle. Der Punkt verbindet das Objekt mit dem Namen der Methode.'],
  for: ['keyword', 'Die for-Schleife ist kopfgesteuert. Java prüft die Bedingung vor jedem Durchlauf. Hier sind es drei Durchläufe.'],
  int: ['type', 'Der Datentyp int steht für ganze Zahlen.'],
  i: ['variable', 'Die Zählvariable i zählt die fertigen Durchläufe. Sie startet bei 0.'],
  '=': ['operator', 'Die Zuweisung gibt i den Startwert 0. Das passiert nur einmal.'],
  '<': ['operator', 'Der Vergleich prüft, ob i kleiner als 3 ist. Bei 3 endet die Schleife.'],
  '++': ['operator', 'Inkrementieren heißt, den Wert um 1 zu erhöhen. Das passiert nach jedem Durchlauf.'],
  '/': ['operator', 'Der Schrägstrich steht für Division. 40 geteilt durch 2 ergibt 20.'],
  '0': ['number', '0 ist der Startwert der Zählvariable i.'],
  '3': ['number', 'Bei 3 endet die Schleife. Kalle fährt die Seiten bei i gleich 0, 1 und 2.'],
  '2': ['number', 'Kalle fährt die halbe Seitenlänge, also 20 cm.'],
  '90': ['number', '90 Grad sind eine Vierteldrehung nach links.'],
  '180': ['number', '180 Grad sind eine halbe Drehung.']
};

const hint = byId('hint');
let anchor;
function hideHint() {
  if (anchor) anchor.removeAttribute('aria-describedby');
  anchor = null;
  hint.hidden = true;
}
function showHint(button, message) {
  hideHint();
  anchor = button;
  hint.textContent = message;
  hint.hidden = false;
  button.setAttribute('aria-describedby', 'hint');
  const box = button.getBoundingClientRect();
  const left = Math.min(box.left, document.documentElement.clientWidth - hint.offsetWidth - 12);
  hint.style.left = Math.max(12, left) + 'px';
  hint.style.top = (box.top > hint.offsetHeight + 12 ? box.top - hint.offsetHeight : box.bottom) + 'px';
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') hideHint();
});
document.addEventListener('pointerdown', event => {
  if (event.target !== anchor && event.target !== hint) hideHint();
});
window.addEventListener('resize', hideHint);
window.addEventListener('scroll', hideHint, true);
hint.onmouseleave = hideHint;

function highlight(parent, fragment, source) {
  for (const token of fragment.split(/(\w+|\+\+|[=</])/)) {
    let entry = explanations[token];
    if (token === 'fahre') {
      entry = ['method', source.includes('/2') ? 'Kalle fährt eine halbe Seite vorwärts, also 20 cm.' : 'Kalle fährt eine ganze Seite vorwärts, also 40 cm.'];
    }
    if (token === 'drehe') {
      entry = ['method', 'Kalle dreht sich auf der Stelle um ' + (source.includes('180') ? 180 : 90) + '° nach links.'];
    }
    if (!entry) {
      parent.append(token);
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = entry[0];
    button.textContent = token;
    button.onmouseenter = button.onfocus = button.onclick = () => showHint(button, entry[1]);
    button.onmouseleave = event => {
      if (anchor === button && event.relatedTarget !== hint && document.activeElement !== button) hideHint();
    };
    button.onblur = () => { if (anchor === button) hideHint(); };
    parent.append(button);
  }
}

const parts = new Map();
const lines = code.textContent.split('\n').map(text => {
  const line = document.createElement('span');
  line.className = 'line';
  text.split(/(int i = 0|i < 3|i\+\+)/).forEach((fragment, index) => {
    if (index % 2 === 0) return highlight(line, fragment, text);
    const part = document.createElement('span');
    part.className = 'part';
    parts.set(fragment, part);
    highlight(part, fragment, text);
    line.append(part);
  });
  return line;
});
code.replaceChildren(...lines);

const steps = [];
let points = '140,140';
let angle = 0;
function step(line, message, counter, part) {
  steps.push({line, message, counter, part, points, angle});
}
function drive(line, destination, message, counter) {
  points += ' ' + destination;
  step(line, message, counter);
}
function turn(line, counter, degrees = 90) {
  angle = (angle + degrees) % 360;
  const direction = ['oben', 'links', 'unten', 'rechts'][angle / 90];
  step(line, 'Kalle dreht sich um ' + degrees + '° nach links. Jetzt schaut er nach ' + direction + '.', counter);
}

step(0, 'Der Parameter breite bekommt den Wert 40. Kalle steht in der Mitte und schaut nach oben.');
drive(1, '140,40', '40 geteilt durch 2 ergibt 20. Kalle fährt 20 cm bis zur Mitte der oberen Seite.');
turn(2);
drive(3, '40,40', 'Kalle fährt 20 cm bis zur linken oberen Ecke. Die halbe obere Seite ist geschafft.');
step(4, 'Initialisierung. Die Zählvariable i startet bei 0.', 0, 'int i = 0');
const corners = ['40,240', '240,240', '240,40'];
for (let i = 0; i < 3; i++) {
  step(4, i + ' ist kleiner als 3. Die Bedingung ist wahr. Durchlauf ' + (i + 1) + ' beginnt.', i, 'i < 3');
  turn(5, i);
  drive(6, corners[i], 'Kalle fährt 40 cm. Damit ist die ' + ['linke', 'untere', 'rechte'][i] + ' Seite fertig.', i);
  step(4, 'Der Durchlauf ist zu Ende. i++ erhöht i von ' + i + ' auf ' + (i + 1) + '.', i + 1, 'i++');
}
step(4, '3 ist nicht kleiner als 3. Die Bedingung ist falsch. Java überspringt den Schleifenrumpf und verlässt die Schleife.', 3, 'i < 3');
turn(8);
drive(9, '140,40', 'Kalle fährt die letzten 20 cm der oberen Seite. Das Quadrat ist geschlossen.');
turn(10);
drive(11, '140,140', 'Kalle fährt 20 cm zurück in die Mitte. Er schaut noch nach unten.');
turn(12, undefined, 180);
step(13, 'Die Methode endet. Kalle steht wieder am Start und schaut in dieselbe Richtung wie zu Beginn.');

let current = 0;
function show(index) {
  current = index;
  const state = steps[index];
  lines.forEach((line, n) => line.classList.toggle('active', n === state.line && !state.part));
  parts.forEach((element, part) => element.classList.toggle('active', part === state.part));
  byId('weg').setAttribute('points', state.points);
  const position = state.points.split(' ').pop();
  byId('kalle').setAttribute('transform', 'translate(' + position + ') rotate(' + -state.angle + ')');
  byId('step').textContent = 'Schritt ' + (index + 1) + ' von ' + steps.length +
    (state.counter === undefined ? '' : ' · i = ' + state.counter);
  byId('info').textContent = state.message;
  byId('back').disabled = byId('reset').disabled = index === 0;
  byId('next').disabled = index === steps.length - 1;
}
byId('next').onclick = () => show(current + 1);
byId('back').onclick = () => show(current - 1);
byId('reset').onclick = () => show(0);
show(0);
