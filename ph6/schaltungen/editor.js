const el = id => document.getElementById(id);
const grid = el('board');
let board = new Map(), selected = null, tool = null, rotation = 0;
const historyStack = [];
const point = (side, distance=35) => directions[side].map(value => value*distance);
const cells = new Map();
for (let row=0; row<7; row++) {
  for (let col=0; col<11; col++) {
    cells.set(String([col,row]), [58+70*col,46+70*row]);
  }
}
function add(x,y,type,rot=0,on=false) {
  board.set(String([x,y]),{type,rot,on});
}
function simpleCircuit() {
  add(2,1,'bend'); add(8,1,'bend',1);
  add(2,5,'bend',3); add(8,5,'bend',2);
  for (const x of [3,4,6,7]) {
    add(x,1,'wire');
    add(x,5,'wire');
  }
  for (const y of [2,3,4]) {
    add(8,y,'wire',1);
    if (y!==3) add(2,y,'wire',1);
  }
  add(5,1,'lamp');
  add(2,3,'switch',1,true);
  add(5,5,'battery');
}
function example() {
  board = new Map();
  // Lampenreihe mit getrennten Knoten zwischen Rot und Gelb.
  add(1,3,'tee'); add(2,3,'red'); add(3,3,'teeLeft');
  add(4,3,'bend'); add(5,3,'yellow'); add(6,3,'junction');
  add(7,3,'green'); add(8,3,'bend',1);

  // Oberer Umschalter zwischen dem Pluspol und dem Knoten bei Grün.
  add(1,0,'bend'); add(2,0,'wire'); add(3,0,'wire'); add(4,0,'bend',1);
  add(1,1,'wire',1); add(1,2,'wire',1);
  add(3,1,'bend'); add(3,2,'wire',1); add(4,1,'change',0,true);
  add(4,2,'bend',3); add(5,2,'wire'); add(6,2,'bend',1);

  // Die waagerechte Leitung kreuzt zwei senkrechte Leitungen ohne Kontakt.
  add(3,4,'bend',3); add(4,4,'cross'); add(5,4,'wire');
  add(6,4,'cross'); add(7,4,'tee',1); add(8,4,'bend',2);
  add(6,5,'bend',3); add(7,5,'change',0,true);

  add(1,4,'wire',1); add(1,5,'wire',1); add(1,6,'bend',3);
  add(2,6,'battery'); add(3,6,'wire'); add(4,5,'wire',1);
  add(4,6,'tee',3); add(5,6,'wire'); add(6,6,'wire'); add(7,6,'bend',2);
}
function color(v) {
  const stops = [[35,91,224],[146,69,174],[223,53,53]];
  const i = v<.5 ? 0 : 1;
  return 'rgb('+stops[i].map((c,k) => Math.round(c+(2*v-i)*(stops[i+1][k]-c)))+')';
}
const inactive = '#53616b';
function symbol({type,rot,on}, key, voltages, litKeys) {
  let drawing = '';
  const paints = {};
  const active = side => voltages?.has(key+':'+(side+rot)%4);
  for (const side of parts[type][1]) {
    const potential = voltages?.get(key+':'+(side+rot)%4);
    paints[side] = potential === undefined ? inactive : color(potential);
  }
  function line(a,b,paint,width=5) {
    drawing += `<path d="M${a}L${b}" stroke="${paint}" stroke-width="${width}"/>`;
  }
  function dot(p,r,fill,stroke='none') {
    drawing += `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>`;
  }
  function arm(side,start=0) { line(point(side,start),point(side,35.4),paints[side]); }
  if (type==='battery') {
    arm(2,6); arm(0,6);
    line([-6,-18],[-6,18],color(1),4); line([6,-10],[6,10],color(0),7);
    line([-24,-13],[-14,-13],color(1),3); line([-19,-18],[-19,-8],color(1),3);
    line([14,-13],[24,-13],color(0),3);
  } else if (lampColors[type]) {
    const lit = litKeys?.has(key);
    const tint = lampColors[type];
    if (lit) dot([0,0],30,tint+'66');
    arm(0,16); arm(2,16);
    const fill = type==='lamp' ? 'white' : tint+(key ? '38' : 'cc');
    dot([0,0],17,lit ? tint : fill,'#38414b');
    line([-11,-11],[11,11],'#38414b',3); line([11,-11],[-11,11],'#38414b',3);
  } else if (type==='switch' || type==='change') {
    const end = type==='switch' ? 0 : (on ? 1 : 3);
    for (const side of parts[type][1]) arm(side,15);
    const tip = type==='switch' && !on ? [10,-17] : point(end,15);
    line(point(2,15),tip,paints[2],4);
    for (const side of parts[type][1]) dot(point(side,15),4,'white',paints[side]);
    if (type==='change') {
      dot(point(2,15),5,paints[2]);
      drawing += `<text transform="translate(-21 -16) rotate(${-rot*90})" text-anchor="middle" dominant-baseline="central" font-size="17" font-weight="bold" fill="#29353b">E</text>`;
    }
  } else if (type==='cross') {
    arm(1); arm(3);
    line([-14,0],[14,0],'white',12);
    arm(0); arm(2);
  } else {
    for (const side of parts[type][1]) arm(side);
    if (type==='tee'||type==='teeLeft'||type==='junction') dot([0,0],7,paints[parts[type][1].find(active)] || inactive);
  }
  return `<g class="symbol" transform="rotate(${rot*90})" stroke-linecap="round">${drawing}</g>`;
}
function icon(piece) {
  return '<svg viewBox="-40 -40 80 80" aria-hidden="true">'+symbol(piece)+'</svg>';
}
for (const [type,[name]] of Object.entries(parts)) {
  const button = document.createElement('button');
  button.dataset.type = type;
  button.dataset.rotation = '0';
  button.innerHTML = icon({type,rot:0,on:false})+name;
  el('parts').append(button);
}
const tips = {
  wire:'Der Leiter verbindet zwei gegenüberliegende Seiten. Durch ihn kann Strom fließen.',
  bend:'Die Ecke verbindet zwei benachbarte Seiten. So biegt die Leitung um 90° ab.',
  lamp:'Wenn Strom durch die Glühlampe fließt, wird ihr Draht heiß und leuchtet.',
  red:'Diese Lampe leuchtet rot, wenn Strom durch sie fließt.',
  yellow:'Diese Lampe leuchtet gelb, wenn Strom durch sie fließt.',
  green:'Diese Lampe leuchtet grün, wenn Strom durch sie fließt.',
  switch:'Der Schalter öffnet oder schließt den Stromweg. Tippe ihn an, um ihn umzuschalten.',
  change:'Der Umschalter verbindet den Eingang E mit einem von zwei Ausgängen. Tippe ihn an, um den Ausgang zu wechseln.',
  cross:'Die Leitungen kreuzen sich ohne Kontakt. Der Strom kann hier nicht von einer Leitung zur anderen wechseln.',
  junction:'Der Punkt zeigt, dass alle vier Anschlüsse miteinander verbunden sind. Hier kann sich der Strom aufteilen.',
  tee:'Der Punkt verbindet drei Anschlüsse. In der Grundstellung zweigt die Leitung nach rechts ab.',
  teeLeft:'Der Punkt verbindet drei Anschlüsse. In der Grundstellung zweigt die Leitung nach links ab.',
  battery:'Die Batterie liefert 4,5 V Spannung. Der lange Strich steht für den Pluspol, der kurze für den Minuspol.'
};
function explain(type, piece) {
  let text = tips[type];
  if (piece && type==='switch') {
    text += piece.on ? ' Jetzt ist er geschlossen.' : ' Jetzt ist er offen.';
  }
  if (piece && type==='change') {
    const side = ['rechts','unten','links','oben'];
    const output = (piece.rot + (piece.on ? 1 : 3)) % 4;
    text += ' E liegt ' + side[(piece.rot+2)%4] + ' und ist mit dem Ausgang ' + side[output] + ' verbunden.';
  }
  return text;
}
function render() {
  const types = new Set([...board.values()].map(item => item.type));
  const hasSignals = ['red','yellow','green','change'].every(type => types.has(type));
  el('ampelHint').hidden = !hasSignals;
  el('simpleHint').hidden = hasSignals || !types.has('switch') || !types.has('lamp');
  const {status,voltages,lit} = simulate(board);
  const signals = ['red','yellow','green'].filter(type =>
    [...lit].some(key => board.get(key).type===type));
  el('status').textContent = signals.length ? status+' · '+signals.map(type => parts[type][0]).join(' + ') : status;
  const piece = board.get(selected);
  const type = tool || piece?.type;
  el('rotate').disabled = !type;
  el('toggle').disabled = !['switch','change'].includes(piece?.type);
  el('remove').disabled = !piece;
  el('undo').disabled = !historyStack.length;
  el('clear').disabled = !board.size;
  el('help').textContent = type ? parts[type][0]+' · '+explain(type,piece) :
    'Wähle ein Bauteil im Raster, um es zu drehen oder zu entfernen.';
  for (const button of el('parts').children) {
    button.title = tips[button.dataset.type];
    const active = tool===button.dataset.type;
    button.setAttribute('aria-pressed',active);
    const rot = active ? rotation : 0;
    if (button.dataset.rotation !== String(rot)) {
      button.firstElementChild.outerHTML = icon({type:button.dataset.type,rot,on:false});
      button.dataset.rotation = rot;
    }
  }
  const focusKey = document.activeElement?.dataset.key;
  let html = '';
  for (const [key,[x,y]] of cells) {
    const item = board.get(key);
    const name = item ? parts[item.type][0] : 'Freies Feld';
    const hint = item ? explain(item.type,item) : '';
    html += `<g transform="translate(${x} ${y})"><rect x="-35" y="-35" width="70" height="70" class="cell${selected===key?' selected':''}" data-key="${key}" role="button" tabindex="0" aria-label="${name} ${key}" aria-description="${hint}">${item ? `<title>${name} · ${hint}</title>` : ''}</rect>${item ? symbol(item,key,voltages,lit) : ''}</g>`;
  }
  grid.innerHTML = html;
  if (focusKey) grid.querySelector('[data-key="'+focusKey+'"]').focus({preventScroll:true});
}
function save() {
  historyStack.push(new Map(board));
  if (historyStack.length>80) historyStack.shift();
}
function resetSelection() { selected = tool = null; rotation = 0; }
function place(key,item,from) {
  if (key===from) return;
  save();
  if (from) board.delete(from);
  if (item.type==='battery') {
    for (const [old,piece] of board) if (piece.type==='battery') board.delete(old);
  }
  board.set(key,item);
  resetSelection();
  selected = key;
  render();
}
function edit(change) {
  save();
  const piece = board.get(selected);
  board.set(selected,{...piece,...change});
  render();
}
function activate(key) {
  if (tool) return place(key,{type:tool,rot:rotation,on:false});
  const item = board.get(key);
  selected = item ? key : null;
  if (['switch','change'].includes(item?.type)) edit({on:!item.on});
  else render();
}
el('rotate').onclick = () => {
  if (tool) { rotation=(rotation+1)%4; render(); }
  else edit({rot:(board.get(selected).rot+1)%4});
};
el('toggle').onclick = () => edit({on:!board.get(selected).on});
el('remove').onclick = () => { save(); board.delete(selected); resetSelection(); render(); };
el('clear').onclick = () => { save(); board.clear(); resetSelection(); render(); };
el('example').onclick = () => { save(); example(); resetSelection(); render(); };
el('undo').onclick = () => { board=historyStack.pop(); resetSelection(); render(); };

let drag;
const bench = document.querySelector('.bench');
bench.addEventListener('pointerdown', event => {
  if (event.button!==0 || !event.isPrimary) return;
  const button = event.target.closest('[data-type]');
  const from = event.target.dataset.key;
  const item = button ? {type:button.dataset.type,rot:button.dataset.type===tool?rotation:0,on:false} : board.get(from);
  if (item) drag={item,from,x:event.clientX,y:event.clientY,id:event.pointerId};
});
function endDrag() {
  drag?.ghost?.remove();
  grid.querySelector('.target')?.classList.remove('target');
  drag=null;
}
window.addEventListener('pointermove', event => {
  if (drag?.id!==event.pointerId) return;
  const {clientX:x,clientY:y}=event;
  if (!drag.ghost) {
    if (Math.hypot(x-drag.x,y-drag.y)<6) return;
    bench.setPointerCapture(event.pointerId);
    drag.ghost=document.createElement('div');
    drag.ghost.className='ghost';
    drag.ghost.innerHTML=icon(drag.item);
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left=x+'px';
  drag.ghost.style.top=y+'px';
  grid.querySelector('.target')?.classList.remove('target');
  document.elementFromPoint(x,y)?.closest('.cell')?.classList.add('target');
});
window.addEventListener('pointerup', event => {
  if (drag?.id!==event.pointerId) return;
  const key = document.elementFromPoint(event.clientX,event.clientY)?.dataset.key;
  if (drag.ghost && key) place(key,drag.item,drag.from);
  endDrag();
});
window.addEventListener('pointercancel',endDrag);
window.addEventListener('blur',endDrag);
el('parts').onclick = event => {
  const type = event.target.closest('button')?.dataset.type;
  if (!type) return;
  selected=null;
  tool = type===tool ? null : type;
  rotation=0;
  render();
};
grid.onclick = event => { if (event.target.dataset.key) activate(event.target.dataset.key); };
document.addEventListener('keydown', event => {
  if (event.key==='Escape') { endDrag(); resetSelection(); render(); }
  if (event.target.dataset.key && ['Enter',' '].includes(event.key)) {
    event.preventDefault();
    activate(event.target.dataset.key);
  }
});
simpleCircuit();
render();
