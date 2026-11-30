const motionPanel = document.querySelector('#motion-panel');
const canvas = document.querySelector('#molecule');
const ctx = canvas.getContext('2d');
const controls = [...document.querySelectorAll('fieldset input')];
const counter = document.querySelector('#active');
const pause = document.querySelector('#pause');
const speed = document.querySelector('#speed');
const view = document.querySelector('#view');

let time = 0;
let lastFrame;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let frame;

function updatePause() {
  pause.textContent = paused ? 'Weiter' : 'Pause';
  pause.setAttribute('aria-pressed', String(paused));
}

function rotateY([x, y, z], angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * x + s * z, y, -s * x + c * z];
}

function rotateZ([x, y, z], angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * x - s * y, s * x + c * y, z];
}

function project(point, angle) {
  const [x, y, z] = rotateY(point, angle * Math.PI / 180);
  const tilt = .36;
  return {
    x: 340 + x,
    y: 200 - y * Math.cos(tilt) + z * Math.sin(tilt),
    depth: y * Math.sin(tilt) + z * Math.cos(tilt)
  };
}

function line(ctx, a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawAxes(ctx, angle) {
  const origin = project([0, 0, 0], angle);
  for (const [label, direction, color] of [
    ['x', [1, 0, 0], '#ffd08e'],
    ['y', [0, 1, 0], '#9df2d2'],
    ['z', [0, 0, 1], '#b3d5ff']
  ]) {
    const end = project(direction.map(value => value * 176), angle);
    line(ctx, project(direction.map(value => -value * 176), angle), origin, '#385563', 1);
    line(ctx, origin, end, color, 1.2);
    ctx.fillStyle = color;
    ctx.font = '600 18px system-ui';
    ctx.fillText(label, end.x + 7, end.y + 5);
  }
}

function drawAtom(ctx, { x, y, symbol, radius }) {
  const oxygen = symbol === 'O';
  const fill = ctx.createRadialGradient(x - radius * .32, y - radius * .35, 1, x, y, radius);
  fill.addColorStop(0, oxygen ? '#ffafa4' : '#f4f8fd');
  fill.addColorStop(1, oxygen ? '#e9575b' : '#94afc8');
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = '#172c33';
  ctx.font = 'bold 23px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, x, y);
}

function draw() {
  const enabled = new Set(controls.filter(input => input.checked).map(input => input.id));
  drawModel(ctx, Number(view.value), enabled, time);
}

function drawModel(ctx, angle, enabled, time, amplitude = 1) {
  const wave = (id, rate, size, phase = 0) =>
    enabled.has(id) ? size * amplitude * Math.sin(time * rate + phase) : 0;

  const shift = [wave('tx', 1.3, 63), wave('ty', 1.6, 48), wave('tz', 1.1, 63)];
  const turnY = enabled.has('ry') ? time * .85 : 0;
  const turnZ = enabled.has('rz') ? time * .68 : 0;
  const length = 117 + wave('symmetric', 2, 26);
  const stretch = wave('asymmetric', 2.8, 14);
  const bendY = wave('bendY', 1.55, 16);
  const bendZ = wave('bendZ', 1.55, 16, Math.PI / 3);

  // Two oxygen atoms (16 u each) balance the carbon atom (12 u).
  const atoms = [
    { symbol: 'O', radius: 30, point: [-length + stretch, bendY, bendZ] },
    { symbol: 'C', radius: 25, point: [-stretch * 8 / 3, -bendY * 8 / 3, -bendZ * 8 / 3] },
    { symbol: 'O', radius: 30, point: [length + stretch, bendY, bendZ] }
  ].map(atom => ({
    ...atom,
    ...project(rotateZ(rotateY(atom.point, turnY), turnZ).map((value, i) => value + shift[i]), angle)
  }));

  ctx.clearRect(0, 0, 680, 400);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
  drawAxes(ctx, angle);

  line(ctx, atoms[0], atoms[1], '#b6c5cb', 12);
  line(ctx, atoms[1], atoms[2], '#b6c5cb', 12);
  atoms.sort((a, b) => a.depth - b.depth).forEach(atom => drawAtom(ctx, atom));
}

function render(now) {
  frame = undefined;
  if (!motionPanel.hidden && !paused && controls.some(input => input.checked)) {
    if (lastFrame !== undefined) {
      time += Math.min((now - lastFrame) / 1000, .05) * Number(speed.value);
    }
    lastFrame = now;
    frame = requestAnimationFrame(render);
  } else {
    lastFrame = undefined;
  }
  draw();
}

function refresh() {
  const count = controls.filter(input => input.checked).length;
  counter.textContent = `${count} von 9 Komponenten aktiv`;
  if (frame === undefined) frame = requestAnimationFrame(render);
}

controls.forEach(input => input.addEventListener('change', refresh));
view.addEventListener('input', draw);
pause.addEventListener('click', () => {
  paused = !paused;
  lastFrame = undefined;
  updatePause();
  refresh();
});
document.querySelector('#reset').addEventListener('click', () => {
  controls.forEach(input => { input.checked = false; });
  time = 0;
  lastFrame = undefined;
  speed.value = speed.defaultValue;
  view.value = view.defaultValue;
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  updatePause();
  refresh();
});

updatePause();
refresh();
