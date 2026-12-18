const byId = id => document.getElementById(id);
const code = byId('java');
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

function highlight(parent, fragment) {
  for (const token of fragment.split(/(\/\/.*|"[^"]*"|System\.out\.println|-?\d+|\w+|\+\+|==|<=|[+*=<%])/)) {
    let entry = explanations[token];
    if (token.startsWith('//')) entry = ['comment', 'Java überspringt diesen Kommentar.'];
    if (token.startsWith('"')) entry = ['string', 'Die Zeichen zwischen den Anführungszeichen werden ausgegeben.'];
    if (/^-?\d+$/.test(token)) entry = ['number', 'Eine ganze Zahl im Quellcode.'];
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

const explanations = {
  public: ['keyword', 'Andere Klassen dürfen darauf zugreifen.'],
  class: ['keyword', 'Hier beginnt die Definition einer Klasse.'],
  Main: ['type', 'Main ist der Name der Klasse.'],
  static: ['keyword', 'Java kann main ohne ein Objekt der Klasse aufrufen.'],
  void: ['type', 'Die Methode gibt keinen Wert zurück.'],
  main: ['method', 'Hier beginnt die Programmausführung.'],
  String: ['type', 'String steht für eine Zeichenkette.'],
  args: ['variable', 'Hier stehen die beim Start übergebenen Argumente.'],
  int: ['type', 'Eine Variable für ganze Zahlen.'],
  boolean: ['type', 'Ein Wahrheitswert kann true oder false sein.'],
  n: ['variable', 'Die Zahl, die wir untersuchen.'],
  istPrimzahl: ['variable', 'Wir starten mit true. Ein Gegenbeispiel setzt den Wert dauerhaft auf false.'],
  teiler: ['variable', 'Mit dieser Zahl testen wir gerade die Teilbarkeit.'],
  true: ['keyword', 'Der Wahrheitswert „wahr“.'],
  false: ['keyword', 'Der Wahrheitswert „falsch“.'],
  if: ['keyword', 'Nur bei wahrer Bedingung wird der folgende Block ausgeführt.'],
  else: ['keyword', 'Dieser Block läuft bei falscher Bedingung.'],
  while: ['keyword', 'Vor jedem Durchlauf prüft Java die Bedingung erneut.'],
  '=': ['operator', 'Speichert den rechten Wert in der linken Variablen.'],
  '<': ['operator', 'Ist die linke Zahl kleiner als die rechte?'],
  '*': ['operator', 'Die Multiplikation von teiler mit sich selbst ergibt sein Quadrat.'],
  '<=': ['operator', 'Kleiner oder gleich. So wird auch die exakte Quadratwurzel geprüft.'],
  '%': ['operator', 'Modulo liefert den Rest der Division. Bei Rest 0 geht die Division auf.'],
  '==': ['operator', 'Vergleicht zwei Werte auf Gleichheit.'],
  '++': ['operator', 'Erhöht teiler um 1.'],
  '+': ['operator', 'Verbindet hier die Zahl mit dem Text.'],
  'System.out.println': ['method', 'Gibt den Inhalt der Klammern als Zeile auf der Konsole aus.']
};

// Zeilennummern beziehen sich auf das Java-Beispiel ab „public class Main“.
function trace(n) {
  const steps = [];
  let istPrimzahl, teiler;
  function record(line, message) {
    steps.push({line, message, values: [steps.length + 1, n, istPrimzahl, teiler]});
  }
  record(3, 'Die Variable n erhält den Wert ' + n + '.');
  istPrimzahl = true;
  record(4, 'Wir nehmen zunächst an, dass ' + n + ' eine Primzahl ist.');
  record(7, n + ' < 2 ist ' + (n < 2 ? 'wahr. Der if-Block läuft.' : 'falsch. Wir überspringen den if-Block.'));
  if (n < 2) {
    istPrimzahl = false;
    record(8, 'Zahlen unter 2 sind keine Primzahlen. Wir setzen istPrimzahl auf false.');
  }
  teiler = 2;
  record(12, 'Wir beginnen mit dem kleinsten möglichen Teiler größer als 1.');
  while (teiler * teiler <= n) {
    record(13, teiler + ' · ' + teiler + ' ≤ ' + n + ' ist wahr. Wir prüfen die Teilbarkeit.');
    const rest = n % teiler;
    record(14, n + ' % ' + teiler + ' ergibt ' + rest + '. ' +
      (rest === 0 ? 'Der Rest ist 0. Wir haben einen Teiler gefunden.' : 'Der Rest ist ungleich 0. Wir überspringen die Zuweisung.'));
    if (rest === 0) {
      istPrimzahl = false;
      record(15, 'Wir weisen false zu. Die Schleife läuft bis zur nächsten Prüfung weiter.');
    }
    teiler++;
    record(17, 'teiler steigt von ' + (teiler - 1) + ' auf ' + teiler + '. Jetzt prüfen wir wieder die Schleifenbedingung.');
  }
  record(13, teiler + ' · ' + teiler + ' = ' + teiler * teiler + ' ist größer als ' + n + '. Die Schleifenbedingung ist falsch.');
  record(20, 'istPrimzahl ist ' + istPrimzahl + '. Java führt den ' + (istPrimzahl ? 'if' : 'else') + '-Block aus.');
  record(istPrimzahl ? 21 : 23, 'Konsolenausgabe\n' + n + (istPrimzahl ? ' ist eine Primzahl.' : ' ist keine Primzahl.'));
  return steps;
}

const source = code.textContent;
const start = byId('start');
const log = byId('log');
let lines, steps;
function render(count) {
  const current = steps[count - 1];
  lines.forEach((line, i) => line.classList.toggle('active', i + 1 === current?.line));
  byId('step').textContent = 'Schritt ' + count + ' von ' + steps.length;
  byId('info').textContent = current?.message ?? 'Mit „Weiter“ startest du das Programm.';
  byId('back').disabled = byId('reset').disabled = count === 0;
  byId('next').disabled = count === steps.length;
  while (log.rows.length > count) log.deleteRow(-1);
  while (log.rows.length < count) {
    const step = steps[log.rows.length];
    const row = log.insertRow();
    for (const value of step.values) row.insertCell().textContent = value ?? '–';
  }
  log.parentElement.parentElement.scrollTop = log.offsetHeight;
  const pre = code.parentElement;
  const active = lines[current?.line - 1];
  pre.scrollTop = active ? active.offsetTop - pre.clientHeight / 2 : 0;
}

function init() {
  steps = trace(Number(start.value));
  lines = source.replace('n = 23', 'n = ' + start.value).split('\n').map(text => {
    const line = document.createElement('span');
    line.className = 'line';
    highlight(line, text);
    return line;
  });
  code.replaceChildren(...lines);
  render(0);
}
start.onchange = init;
byId('next').onclick = () => render(log.rows.length + 1);
byId('back').onclick = () => render(log.rows.length - 1);
byId('reset').onclick = () => render(0);
init();
