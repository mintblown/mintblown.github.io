"use strict";

const tau = 2 * Math.PI;
const earthRadiusKm = 6378.137;
const moonRadius = 1737.4 / earthRadiusKm;
const sunRadius = 695700 / earthRadiusKm;

const multiply = (vector, scale) => vector.map(value => value * scale);
const subtract = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = vector => multiply(vector, 1 / Math.hypot(...vector));
const displayVector = ({ x, y, z }) => [x, z, -y];

function ephemeris(date) {
  const rotation = Astronomy.Rotation_EQJ_EQD(date);
  const rotate = vector => displayVector(Astronomy.RotateVector(rotation, vector));
  const auInEarthRadii = Astronomy.KM_PER_AU / earthRadiusKm;
  const state = Astronomy.GeoMoonState(date);
  const moon = multiply(rotate(state), auInEarthRadii);
  const velocity = rotate(new Astronomy.Vector(state.vx, state.vy, state.vz, state.t));
  const sun = multiply(rotate(Astronomy.GeoVector(Astronomy.Body.Sun, date, false)), auInEarthRadii);

  // The lunar prime meridian starts at the equatorial node for zero IAU spin.
  const lunarAxis = Astronomy.RotationAxis(Astronomy.Body.Moon, date);
  const moonNorth = rotate(lunarAxis.north);
  const ra = lunarAxis.ra * tau / 24;
  const lunarNode = rotate(new Astronomy.Vector(-Math.sin(ra), Math.cos(ra), 0, state.t));
  const lunarEast = cross(moonNorth, lunarNode);
  const spin = lunarAxis.spin * tau / 360;
  const moonPrime = lunarNode.map((value, i) => value * Math.cos(spin) + lunarEast[i] * Math.sin(spin));

  return {
    moon, sun, moonNorth, moonPrime,
    orbitNormal: normalize(cross(moon, velocity)),
    earthSpin: Astronomy.SiderealTime(date) * tau / 24,
    illumination: Astronomy.Illumination(Astronomy.Body.Moon, date).phase_fraction
  };
}

function shadowAt(source, occluder, radius, target) {
  const axis = normalize(subtract(occluder, source));
  const targetOffset = subtract(target, occluder);
  const depth = dot(targetOffset, axis);
  const sourceDistance = Math.hypot(...subtract(occluder, source));
  return {
    depth,
    axisDistance: Math.hypot(...cross(targetOffset, axis)),
    penumbra: radius + depth * (sunRadius + radius) / sourceDistance,
    umbra: radius - depth * (sunRadius - radius) / sourceDistance
  };
}

function eclipseLabel({ sun, moon }) {
  const lunar = shadowAt(sun, [0, 0, 0], 1, moon);
  if (lunar.depth > 0 && lunar.axisDistance < lunar.penumbra + moonRadius) {
    if (lunar.axisDistance + moonRadius < lunar.umbra) return "Totale Mondfinsternis";
    if (lunar.axisDistance < lunar.umbra + moonRadius) return "Partielle Mondfinsternis";
    return "Halbschatten-Mondfinsternis";
  }
  const solar = shadowAt(sun, moon, moonRadius, [0, 0, 0]);
  if (solar.depth > 0 && solar.axisDistance < 1 + solar.penumbra) return "Sonnenfinsternis";
  return "Keine Finsternis";
}

function solarObserver({ sun, moon }) {
  const axis = normalize(subtract(moon, sun));
  const along = dot(moon, axis);
  const closest = subtract(moon, multiply(axis, along));
  const distance = Math.hypot(...closest);
  if (distance < 1) return subtract(closest, multiply(axis, Math.sqrt(1 - distance ** 2)));

  // When only the penumbra reaches Earth, look from just inside the daylit limb.
  return normalize(subtract(closest, multiply(axis, 0.0001)));
}
