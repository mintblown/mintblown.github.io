const byId = id => document.getElementById(id);
const code = byId('java');
const lines = code.textContent.split('\n').map(text => {
  const line = document.createElement('span');
  line.textContent = text;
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
  const header = lines[4];
  header.textContent = header.textContent;
  if (state.part) {
    const [before, after] = header.textContent.split(state.part);
    const mark = document.createElement('mark');
    mark.className = 'active';
    mark.textContent = state.part;
    header.replaceChildren(before, mark, after);
  }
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
