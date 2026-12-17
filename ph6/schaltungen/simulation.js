// Anschlüsse im Uhrzeigersinn ab rechts.
const directions = [[1,0],[0,1],[-1,0],[0,-1]];
const lampColors = {
  lamp: '#ffcd32', red: '#ff4949', yellow: '#ffda19', green: '#31d57b'
};
const parts = {
  wire: ['Leiter', [0,2]],
  bend: ['Ecke 90°', [0,1]],
  lamp: ['Glühlampe', [0,2]],
  red: ['Rot', [0,2]],
  yellow: ['Gelb', [0,2]],
  green: ['Grün', [0,2]],
  switch: ['Schalter', [0,2]],
  change: ['Umschalter', [2,3,1]],
  cross: ['Kreuzung', [0,2,1,3]],
  junction: ['Verbindung', [0,2,1,3]],
  tee: ['Abzweig rechts', [0,3,1]],
  teeLeft: ['Abzweig links', [1,2,3]],
  battery: ['Batterie', [0,2]]
};

function simulate(board) {
  const ports = new Map();
  const lamps = [];
  const voltages = new Map();
  const lit = new Set();
  const result = status => ({status, voltages, lit});
  let plus, minus;
  // Alle durch ideale Leiter verbundenen Anschlüsse haben dasselbe Potential.
  function root(node) {
    if (node.parent) node.parent = root(node.parent);
    return node.parent || node;
  }
  for (const [key, {type,rot,on}] of board) {
    function group(sides) {
      const node = {edges: []};
      for (const side of sides) ports.set(key + ':' + (rot+side)%4, node);
      return node;
    }
    switch (type) {
      case 'battery': plus = group([2]); minus = group([0]); break;
      case 'cross': group([0,2]); group([1,3]); break;
      case 'switch': if (on) group([0,2]); break;
      case 'change': group([2,on ? 1 : 3]); break;
      default:
        if (lampColors[type]) lamps.push({key, left:group([2]), right:group([0])});
        else group(parts[type][1]);
    }
  }
  if (!plus) return result('Setze eine Batterie ein.');
  const connected = new Set();
  for (const [id, node] of ports) {
    const [key, side] = id.split(':');
    const [q,r] = key.split(',').map(Number);
    const [dq,dr] = directions[side];
    const other = ports.get([q+dq,r+dr] + ':' + (+side+2)%4);
    if (!other) continue;
    connected.add(id);
    if (root(node) !== root(other)) root(node).parent = root(other);
  }
  plus = root(plus);
  minus = root(minus);
  if (plus === minus) return result('Kurzschluss! Öffne den direkten Weg zwischen den Polen.');
  // Jede Lampe verbindet zwei Potentiale mit dem gleichen Modellwiderstand.
  for (const {left,right} of lamps) {
    const a = root(left), b = root(right);
    if (a === b) continue;
    a.edges.push(b);
    b.edges.push(a);
  }
  const network = new Set([plus]);
  for (const node of network) {
    for (const other of node.edges) network.add(other);
  }
  if (!network.has(minus)) return result('Stromkreis offen');
  plus.v = 1;
  minus.v = 0;
  // Knotenregel mit festen Polspannungen. Das reduzierte System ist positiv definit.
  const unknown = [...network].filter(n => n !== plus && n !== minus);
  const size = unknown.length;
  unknown.forEach((node,i) => node.index = i);
  const matrix = unknown.map((node,i) => {
    const row = new Float64Array(size+1);
    for (const other of node.edges) {
      row[i]++;
      if (other.index !== undefined) row[other.index]--;
      else row[size] += other.v;
    }
    return row;
  });
  for (let i=0; i<size; i++) {
    for (let j=i+1; j<size; j++) {
      const factor = matrix[j][i]/matrix[i][i];
      if (!factor) continue;
      for (let k=i; k<=size; k++) matrix[j][k] -= factor * matrix[i][k];
    }
  }
  for (let i=size-1; i>=0; i--) {
    let v = matrix[i][size];
    for (let j=i+1; j<size; j++) v -= matrix[i][j]*unknown[j].v;
    unknown[i].v = v/matrix[i][i];
  }
  for (const id of connected) {
    const node = root(ports.get(id));
    if (network.has(node)) voltages.set(id,node.v);
  }
  for (const {key,left,right} of lamps) {
    const a = root(left), b = root(right);
    if (network.has(a) && Math.abs(a.v-b.v)>1e-9) lit.add(key);
  }
  const count = lit.size;
  return result('Geschlossen · ' + (count===1 ? '1 Lampe leuchtet' : count+' Lampen leuchten'));
}
