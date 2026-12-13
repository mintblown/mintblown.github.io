"use strict";

const cameraDistance = 180;

const vertexSource = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform vec2 resolution;
uniform vec3 camera;
uniform vec3 right;
uniform vec3 up;
uniform vec3 target;
uniform vec3 moon;
uniform vec3 physicalMoon;
uniform vec3 physicalSun;
uniform vec3 observer;
uniform vec3 moonNorth;
uniform vec3 moonPrime;
uniform vec3 orbitNormal;
uniform float span;
uniform float earthSpin;
uniform bool earthView;
uniform bool showOrbit;
uniform bool showSun;
uniform bool solarView;
uniform sampler2D earthMap;
uniform sampler2D moonMap;
out vec4 outColor;

const float pi = 3.14159265;
const float sunRadius = 695700.0 / 6378.137;
const float moonRadius = 1737.4 / 6378.137;

float sphere(vec3 eye, vec3 ray, vec3 center, float radius) {
  vec3 delta = eye - center;
  float along = dot(delta, ray);
  vec3 perpendicular = cross(delta, ray);
  float discriminant = radius * radius - dot(perpendicular, perpendicular);
  if (discriminant < 0.0) return 10000.0;
  float hit = -along - sqrt(discriminant);
  return hit >= 0.0 ? hit : 10000.0;
}

vec2 coordinates(vec3 normal, float longitude) {
  return vec2(0.5 + (atan(-normal.z, normal.x) - longitude) / (2.0 * pi),
    acos(clamp(normal.y, -1.0, 1.0)) / pi);
}

float random(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 background(vec3 direction) {
  vec2 cell = coordinates(direction, 0.0) * vec2(560.0, 280.0);
  vec2 grid = floor(cell);
  float seed = random(grid);
  float star = (1.0 - smoothstep(0.03, 0.24, length(fract(cell) - vec2(0.5))))
    * step(0.93, seed) * (0.25 + 0.7 * seed);
  return vec3(0.002, 0.004, 0.009) + star * vec3(0.62, 0.76, 1.0);
}

// Visible fraction of the finite solar disc for a surface point.
float sunlight(vec3 point, vec3 occluder, float radius) {
  vec3 towardSun = physicalSun - point;
  vec3 towardOccluder = occluder - point;
  float separation = atan(length(cross(towardSun, towardOccluder)), dot(towardSun, towardOccluder));
  float a = asin(sunRadius / length(towardSun));
  float b = asin(radius / length(towardOccluder));
  if (separation >= a + b) return 1.0;
  if (separation <= abs(a - b)) return b >= a ? 0.0 : 1.0 - b * b / (a * a);
  float aa = a * a;
  float bb = b * b;
  float dd = separation * separation;
  float x = clamp((dd + aa - bb) / (2.0 * separation * a), -1.0, 1.0);
  float y = clamp((dd + bb - aa) / (2.0 * separation * b), -1.0, 1.0);
  float area = aa * (acos(x) - x * sqrt(max(1.0 - x * x, 0.0)))
    + bb * (acos(y) - y * sqrt(max(1.0 - y * y, 0.0)));
  return clamp(1.0 - area / (pi * aa), 0.0, 1.0);
}

void main() {
  vec2 screen = (2.0 * gl_FragCoord.xy - resolution) / min(resolution.x, resolution.y);
  vec3 plane = (right * screen.x + up * screen.y) * span;
  vec3 skyRay = normalize(-camera + (right * screen.x + up * screen.y) * (solarView ? span : 0.42));
  vec3 eye = solarView ? observer : target + camera * ${cameraDistance.toFixed(1)} + plane;
  vec3 ray = solarView ? skyRay : -camera;
  float earthHit = earthView ? 10000.0 : sphere(eye, ray, vec3(0.0), 1.0);
  vec3 moonCenter = solarView ? physicalMoon : moon;
  float moonHit = sphere(eye, ray, moonCenter, moonRadius);
  vec3 color = background(skyRay);

  if (showOrbit && !earthView) {
    float denominator = dot(ray, orbitNormal);
    if (abs(denominator) > 0.001) {
      float t = -dot(eye, orbitNormal) / denominator;
      if (t > 0.0 && t < min(earthHit, moonHit)) {
        float gap = abs(length(eye + ray * t) - length(moon));
        float pixel = 2.0 * span / min(resolution.x, resolution.y);
        color = mix(color, vec3(0.075, 0.135, 0.21), 1.0 - smoothstep(pixel * 0.28, pixel * 0.85, gap));
      }
    }
  }

  if (showSun) {
    vec3 sunOffset = solarView ? physicalSun - observer : physicalSun;
    vec3 sunDirection = normalize(sunOffset);
    if (dot(sunDirection, skyRay) > 0.0) {
      float separation = length(cross(sunDirection, skyRay));
      float angularRadius = sunRadius / length(sunOffset);
      float pixelWidth = 2.0 * (solarView ? span : 0.42) / min(resolution.x, resolution.y);
      float disc = 1.0 - smoothstep(max(0.0, angularRadius - pixelWidth * 0.5),
        angularRadius + pixelWidth * 0.5, separation);
      float halo = 0.28 * exp(-separation / (3.0 * angularRadius));
      color += vec3(1.0, 0.42, 0.09) * halo;
      color = mix(color, vec3(1.0, 0.86, 0.50), disc);
    }
  }

  if (earthHit < moonHit) {
    vec3 n = normalize(eye + ray * earthHit);
    float visible = sunlight(n, physicalMoon, moonRadius);
    float daylight = max(dot(n, normalize(physicalSun - n)), 0.0) * visible * visible;
    float rim = pow(1.0 - max(dot(n, camera), 0.0), 3.0);
    color = texture(earthMap, coordinates(n, earthSpin)).rgb * (0.002 + 1.28 * daylight)
      + vec3(0.018, 0.077, 0.18) * rim * sqrt(daylight);
  } else if (moonHit < 10000.0) {
    vec3 n = normalize(eye + ray * moonHit - moonCenter);
    vec3 local = vec3(dot(n, moonPrime), dot(n, moonNorth), dot(n, cross(moonPrime, moonNorth)));
    vec3 point = physicalMoon + moonRadius * n;
    float daylight = max(dot(n, normalize(physicalSun - point)), 0.0);
    float visible = sunlight(point, vec3(0.0), 1.0);
    vec3 eclipseTint = vec3(0.038, 0.005, 0.002) * (1.0 - visible);
    color = texture(moonMap, coordinates(local, 0.0)).rgb * (0.002 + daylight * (1.6 * visible * visible + eclipseTint));
  }
  outColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

const canvas = document.querySelector("#scene");
const note = document.querySelector("#scene-note");
const play = document.querySelector("#play");
const timeInput = document.querySelector("#time");
const rate = document.querySelector("#rate");
const zoom = document.querySelector("#zoom");
const showOrbit = document.querySelector("#show-orbit");
const trueScale = document.querySelector("#true-scale");
const lit = document.querySelector("#lit");
const moonDistance = document.querySelector("#moon-distance");
const eclipse = document.querySelector("#eclipse");
const distanceFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const minTime = Date.parse("1900-01-01T00:00Z");
const maxTime = Date.parse("2100-12-31T23:59Z");
let date = new Date();
let sky;
let yaw = -0.36;
let pitch = 0.38;
let earthView = false;
let playing = false;
let frame = null;
let previous = null;
let pointer = null;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

function loadImage(path) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Textur konnte nicht geladen werden: ${path}`));
    image.src = path;
  });
}

function uploadTexture(gl, image, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
}

async function setup() {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) {
    note.textContent = "Diese Ansicht benötigt einen Browser mit aktiviertem WebGL 2.";
    return;
  }
  const program = createProgram(gl);
  const images = await Promise.all([loadImage("img/erde.png"), loadImage("img/mond.jpg")]);
  images.forEach((image, unit) => uploadTexture(gl, image, unit));
  gl.useProgram(program);
  const uniforms = Object.fromEntries([
    "resolution", "camera", "right", "up", "target", "moon", "orbitNormal",
    "span", "earthSpin", "earthView", "showOrbit", "earthMap", "moonMap",
    "physicalMoon", "physicalSun", "moonNorth", "moonPrime", "showSun", "observer", "solarView"
  ].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.uniform1i(uniforms.earthMap, 0);
  gl.uniform1i(uniforms.moonMap, 1);


  function draw() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const density = Math.min(window.devicePixelRatio || 1, 1.6, 1250 / width);
    const pixelsWide = Math.max(1, Math.round(width * density));
    const pixelsHigh = Math.max(1, Math.round(height * density));
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    gl.viewport(0, 0, canvas.width, canvas.height);

    const normal = normalize(sky.moon);
    const orbitRadius = Math.hypot(...sky.moon) * (trueScale.checked ? 1 : 0.06);
    const moon = multiply(normal, orbitRadius);
    const solarView = earthView && eclipse.textContent === "Sonnenfinsternis";
    const observer = solarView ? solarObserver(sky) : [0, 0, 0];
    const camera = solarView ? normalize(subtract(observer, sky.sun)) : earthView ? multiply(normal, -1) : [
      Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)
    ];
    const right = normalize(cross([0, 1, 0], camera));
    const up = cross(camera, right);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform3fv(uniforms.camera, camera);
    gl.uniform3fv(uniforms.right, right);
    gl.uniform3fv(uniforms.up, up);
    gl.uniform3fv(uniforms.target, earthView ? moon : [0, 0, 0]);
    gl.uniform3fv(uniforms.moon, moon);
    gl.uniform3fv(uniforms.orbitNormal, sky.orbitNormal);
    gl.uniform3fv(uniforms.physicalMoon, sky.moon);
    gl.uniform3fv(uniforms.physicalSun, sky.sun);
    gl.uniform3fv(uniforms.observer, observer);
    gl.uniform3fv(uniforms.moonNorth, sky.moonNorth);
    gl.uniform3fv(uniforms.moonPrime, sky.moonPrime);
    const fit = (orbitRadius + 0.4) * Math.max(Math.min(width, height) / width, Math.min(1, Math.abs(Math.sin(pitch)) + 0.12));
    const span = solarView ? 0.015 : earthView ? 0.47 : fit;
    gl.uniform1f(uniforms.span, span / Number(zoom.value));
    gl.uniform1f(uniforms.earthSpin, sky.earthSpin);
    gl.uniform1i(uniforms.earthView, Number(earthView));
    gl.uniform1i(uniforms.showOrbit, Number(showOrbit.checked));
    gl.uniform1i(uniforms.showSun, Number(solarView || (!earthView && !trueScale.checked)));
    gl.uniform1i(uniforms.solarView, Number(solarView));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

  }

  function updateTime() {
    sky = ephemeris(date);
    timeInput.value = date.toISOString().slice(0, 16);
    lit.textContent = `${Math.round(sky.illumination * 100)} %`;
    moonDistance.textContent = `${distanceFormat.format(Math.hypot(...sky.moon) * earthRadiusKm)} km`;
    eclipse.textContent = eclipseLabel(sky);
  }

  function tick(time) {
    if (previous !== null) {
      const dt = Math.min((time - previous) / 1000, 0.05);
      date = new Date(Math.min(maxTime, date.getTime() + dt * Number(rate.value) * 1000));
      updateTime();
    }
    previous = time;
    draw();
    if (date.getTime() >= maxTime) pause();
    else frame = requestAnimationFrame(tick);
  }

  function orient(vector) {
    const direction = normalize(vector);
    yaw = Math.atan2(direction[0], direction[2]);
    pitch = Math.max(-1.55, Math.min(1.55, Math.asin(direction[1])));
  }

  function faceSun() {
    const sun = normalize(sky.sun);
    const side = normalize(cross([0, 1, 0], sun));
    orient(sun.map((value, i) => value + 0.5 * side[i]));
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    frame = null;
    previous = null;
    play.textContent = "Umlauf starten";
  }

  function turn(dx, dy) {
    earthView = false;
    yaw -= dx;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + dy));
    draw();
  }

  play.addEventListener("click", () => {
    if (playing) pause();
    else {
      playing = true;
      play.textContent = "Pause";
      frame = requestAnimationFrame(tick);
    }
  });
  document.querySelector("#overview").addEventListener("click", () => {
    earthView = false;
    orient(sky.orbitNormal);
    zoom.value = 1;
    draw();
  });
  document.querySelector("#earth-view").addEventListener("click", () => {
    earthView = true;
    zoom.value = 1;
    draw();
  });
  document.querySelector("#sun-view").addEventListener("click", () => {
    earthView = false;
    trueScale.checked = false;
    zoom.value = 0.8;
    const sun = normalize(sky.sun);
    const side = normalize(cross([0, 1, 0], sun));
    orient(sun.map((value, i) => -value + 0.29 * side[i]));
    draw();
  });
  document.querySelector("#reset").addEventListener("click", () => {
    pause();
    date = new Date();
    updateTime();
    faceSun();
    earthView = false;
    zoom.value = 1;
    showOrbit.checked = true;
    trueScale.checked = false;
    rate.value = 21600;
    draw();
  });
  timeInput.addEventListener("input", () => {
    const timestamp = Date.parse(timeInput.value + "Z");
    if (!timeInput.validity.valid || timestamp < minTime || timestamp > maxTime || !Number.isFinite(timestamp)) return;
    pause();
    date = new Date(timestamp);
    updateTime();
    draw();
  });

  function showExample(utc, lunar) {
    pause();
    date = new Date(utc);
    updateTime();
    earthView = lunar;
    faceSun();
    trueScale.checked = false;
    zoom.value = lunar ? 1 : 1.45;
    rate.value = 900;
    draw();
  }
  document.querySelector("#solar-example").addEventListener("click", () => showExample("2024-04-08T18:17Z", false));
  document.querySelector("#lunar-example").addEventListener("click", () => showExample("2022-11-08T10:59Z", true));
  trueScale.addEventListener("change", draw);
  zoom.addEventListener("input", draw);
  showOrbit.addEventListener("change", draw);
  canvas.addEventListener("pointerdown", event => {
    if (pointer || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (pointer?.id !== event.pointerId) return;
    turn((event.clientX - pointer.x) * 0.008, (event.clientY - pointer.y) * 0.008);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener("lostpointercapture", () => { pointer = null; });
  canvas.addEventListener("keydown", event => {
    const direction = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[event.key];
    if (!direction) return;
    event.preventDefault();
    turn(...direction);
  });
  canvas.addEventListener("webglcontextlost", () => {
    pause();
    note.hidden = false;
    note.textContent = "Die Grafikverbindung wurde unterbrochen. Lade die Seite neu.";
  });
  new ResizeObserver(draw).observe(canvas);
  note.hidden = true;
  updateTime();
  faceSun();
  draw();
}

setup().catch(error => {
  note.textContent = "Die WebGL-Szene konnte nicht geladen werden.";
  console.error(error);
});
