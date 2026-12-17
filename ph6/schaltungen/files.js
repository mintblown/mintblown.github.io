function serializePlan() {
  const pieces = Array.from(board, ([key,{type,rot,on}]) => {
    const [x,y] = key.split(',').map(Number);
    return {x,y,type,rot,on};
  });
  return JSON.stringify({version:1,pieces}, null, 2);
}

function parsePlan(text) {
  const plan = JSON.parse(text);
  if (plan?.version !== 1 || !Array.isArray(plan.pieces) || plan.pieces.length > cells.size) {
    throw new Error('Unbekanntes Format');
  }
  const next = new Map();
  let batteries = 0;
  for (const {x,y,type,rot,on} of plan.pieces) {
    const key = x+','+y;
    if (!Number.isInteger(x) || !Number.isInteger(y) || !cells.has(key) || next.has(key) ||
        typeof type !== 'string' || !Object.hasOwn(parts,type) ||
        !Number.isInteger(rot) || rot < 0 || rot > 3 || typeof on !== 'boolean') {
      throw new Error('Ungültiges Bauteil');
    }
    if (type === 'battery' && ++batteries > 1) throw new Error('Mehrere Batterien');
    next.set(key,{type,rot,on});
  }
  return next;
}

el('exportPlan').onclick = () => {
  const url = URL.createObjectURL(new Blob([serializePlan()], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'schaltplan.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  el('fileStatus').textContent = 'Download gestartet.';
};

el('importPlan').onclick = () => el('planFile').click();
el('planFile').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  let next;
  try {
    next = parsePlan(await file.text());
  } catch {
    el('fileStatus').textContent = 'Ungültiger Schaltplan. Wähle eine JSON-Datei aus diesem Baukasten.';
    return;
  }
  save();
  board = next;
  resetSelection();
  render();
  el('fileStatus').textContent = 'Schaltplan geladen.';
};
