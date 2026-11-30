const irPanel = document.querySelector('#ir-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const wavelength = document.querySelector('#wavelength');
const wavelengthValue = document.querySelector('#wavelength-value');
const polarization = document.querySelector('#polarization');
const irResult = document.querySelector('#ir-result');
const irPause = document.querySelector('#ir-pause');
const irContext = document.querySelector('#ir-molecule').getContext('2d');
const spectrum = document.querySelector('#spectrum');
const spectrumContext = spectrum.getContext('2d');
const format = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bands = [
  { center: 4.26, width: .10, height: 1, mode: 'asymmetric', label: 'Asymmetrische Streckschwingung' },
  { center: 14.99, width: .50, height: .72, mode: 'bend', label: 'Biegeschwingung' }
];

let irFrame;
let irTime = 0;
let irLastFrame;
let irPaused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeBand;
let strength = 0;

function profile(band, value) {
  return Math.exp(-.5 * ((value - band.center) / band.width) ** 2);
}

function updateSpectrum() {
  if (irPanel.hidden) return;
  const width = spectrum.clientWidth;
  if (!width) return;
  const height = spectrum.clientHeight;
  const density = window.devicePixelRatio || 1;
  spectrum.width = Math.round(width * density);
  spectrum.height = Math.round(height * density);
  const plot = spectrumContext;
  plot.scale(density, density);
  const left = 16;
  const right = width - 18;
  const top = 12;
  const bottom = height - 27;
  const min = Number(wavelength.min);
  const max = Number(wavelength.max);
  const x = value => left + (value - min) / (max - min) * (right - left);
  const y = intensity => bottom - intensity * (bottom - top - 10);

  plot.strokeStyle = '#809b9a';
  plot.strokeRect(left, top, right - left, bottom - top);
  plot.fillStyle = '#29474e';
  plot.font = '14px system-ui';
  plot.textAlign = 'center';
  const ticks = width < 360 ? [3, 8, 13, 18] : [3, 6, 9, 12, 15, 18];
  for (const tick of ticks) plot.fillText(tick, x(tick), height - 7);

  plot.beginPath();
  for (let pixel = 0; pixel <= Math.ceil(right - left); pixel++) {
    const fraction = Math.min(1, pixel / (right - left));
    const value = min + fraction * (max - min);
    const intensity = bands.reduce((sum, band) => sum + band.height * profile(band, value), 0);
    plot.lineTo(x(value), y(intensity));
  }
  plot.strokeStyle = '#087568';
  plot.lineWidth = 2.5;
  plot.stroke();

  const selected = x(Number(wavelength.value));
  plot.beginPath();
  plot.moveTo(selected, top);
  plot.lineTo(selected, bottom);
  plot.strokeStyle = '#a14300';
  plot.setLineDash([5, 4]);
  plot.stroke();
  spectrum.setAttribute('aria-label',
    `Schematisches CO₂-Absorptionsspektrum mit Banden bei 4,26 und 14,99 Mikrometern. Markierung bei ${format.format(wavelength.value)} Mikrometern.`);
}

function renderInfrared(now) {
  irFrame = undefined;
  const running = activeBand && !irPaused && !irPanel.hidden;
  if (running && irLastFrame !== undefined) irTime += Math.min((now - irLastFrame) / 1000, .05);
  irLastFrame = running ? now : undefined;
  const mode = activeBand?.mode === 'bend' ? polarization.value : activeBand?.mode;
  drawModel(irContext, 32, new Set(mode ? [mode] : []), irTime, strength);
  if (running) irFrame = requestAnimationFrame(renderInfrared);
}

function refreshInfrared() {
  const value = Number(wavelength.value);
  wavelengthValue.value = `${format.format(value)} µm`;
  wavelength.setAttribute('aria-valuetext', wavelengthValue.value);
  activeBand = bands.find(band => Math.abs(value - band.center) <= 2 * band.width);
  strength = activeBand ? profile(activeBand, value) : 0;
  if (activeBand) {
    irResult.textContent = activeBand.mode === 'bend'
      ? `${activeBand.label} in der ${polarization.value === 'bendY' ? 'x-y' : 'x-z'}-Ebene. Beide Biegerichtungen gehören zur selben Bande.`
      : `${activeBand.label}. Eine C–O-Bindung wird länger, während die andere kürzer wird.`;
  } else {
    irResult.textContent = Math.abs(value - 7.50) <= .05
      ? 'Die symmetrische Streckschwingung ist bei ihrem Grundübergang IR-inaktiv.'
      : 'Bei dieser Wellenlänge wird im Modell keine Grundschwingung angeregt.';
  }
  updateSpectrum();
  if (irFrame === undefined) renderInfrared(performance.now());
}

function selectTab(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
  });
  motionPanel.hidden = index !== 0;
  irPanel.hidden = index !== 1;
  if (index === 1) {
    irLastFrame = undefined;
    refreshInfrared();
  } else {
    refresh();
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(index));
  tab.addEventListener('keydown', event => {
    const target = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectTab(target);
    tabs[target].focus();
  });
});
wavelength.addEventListener('input', refreshInfrared);
polarization.addEventListener('change', refreshInfrared);
document.querySelectorAll('[data-wavelength]').forEach(button => {
  button.addEventListener('click', () => {
    wavelength.value = button.dataset.wavelength;
    refreshInfrared();
  });
});
function updateIrPause() {
  irPause.textContent = irPaused ? 'Weiter' : 'Pause';
  irPause.setAttribute('aria-pressed', String(irPaused));
}
irPause.addEventListener('click', () => {
  irPaused = !irPaused;
  irLastFrame = undefined;
  updateIrPause();
  if (irFrame === undefined) renderInfrared(performance.now());
});
window.addEventListener('resize', updateSpectrum);
updateIrPause();
