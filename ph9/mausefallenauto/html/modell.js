"use strict";

const pivotHeight = 0.03;
const referenceLever = 0.03;
const mass = 0.24;
const wheelMassEquivalent = 0.032;
const normalForce = 0.6 * mass * 9.81;
const grip = 0.25 * normalForce;
const slide = 0.18 * normalForce;
const resistance = 0.025;
const stepTime = 1 / 240;

function createModel({ lever, radius, spool, offset }) {
  const diagonal = Math.hypot(offset, pivotHeight);
  const endAngle = Math.atan2(pivotHeight, offset);
  const initialRope = Math.hypot(offset - lever, pivotHeight);
  const ropeTravel = diagonal + lever - initialRope;
  return {
    lever, radius, spool, offset, diagonal, endAngle, initialRope, ropeTravel,
    ratio: radius / spool,
    wheelTravel: 0, distance: 0, speed: 0, rimSpeed: 0,
    slipping: false, finished: false
  };
}

function mechanism(model) {
  const { lever, offset, diagonal, endAngle, initialRope, ropeTravel, ratio, wheelTravel } = model;
  const unwound = Math.min(ropeTravel, wheelTravel / ratio);
  const ropeLength = initialRope + unwound;
  const cosine = (ropeLength ** 2 - diagonal ** 2 - lever ** 2) / (2 * diagonal * lever);
  const angle = unwound === 0 ? Math.PI : endAngle + Math.acos(Math.max(-1, Math.min(1, cosine)));
  const x = offset + lever * Math.cos(angle);
  const y = pivotHeight + lever * Math.sin(angle);

  // Compare the directions from the lever tip towards the pivot and towards the axle.
  const dot = (Math.cos(angle) * x + Math.sin(angle) * y) / ropeLength;
  const ropeAngle = Math.acos(Math.max(-1, Math.min(1, dot)));
  const angleFactor = Math.sin(ropeAngle);
  const springForce = 2 + 5 * angle / Math.PI;
  const pulling = unwound < ropeTravel - 1e-9;
  const ropeForce = pulling ? springForce * referenceLever / lever * angleFactor : 0;
  return { angle, x, y, ropeAngle, angleFactor, springForce, ropeForce, pulling };
}

function advanceModel(model) {
  const { ropeForce } = mechanism(model);
  const drive = ropeForce / model.ratio;
  const speedFree = Math.max(0, model.speed - resistance / mass * stepTime);
  const rimFree = model.rimSpeed + drive / wheelMassEquivalent * stepTime;

  // The contact impulse brings the wheel surface and vehicle to a common speed
  // if the available static friction is sufficient.
  const relative = rimFree - speedFree;
  const required = relative / (1 / mass + 1 / wheelMassEquivalent);
  const canGrip = Math.abs(required) <= grip * stepTime;
  const frictionLimit = canGrip ? grip : slide;
  const impulse = Math.sign(required) * Math.min(Math.abs(required), frictionLimit * stepTime);
  const speed = Math.max(0, speedFree + impulse / mass);
  const rimSpeed = Math.max(0, rimFree - impulse / wheelMassEquivalent);

  // At rest the available traction must first overcome rolling resistance.
  if (model.speed === 0 && model.rimSpeed === 0 && drive <= resistance) {
    model.finished = true;
    return;
  }
  model.distance += (model.speed + speed) / 2 * stepTime;
  model.wheelTravel += (model.rimSpeed + rimSpeed) / 2 * stepTime;
  model.speed = speed;
  model.rimSpeed = rimSpeed;
  model.slipping = Math.abs(rimSpeed - speed) > 0.005;
  if (speed < 0.002 && rimSpeed < 0.002 && drive <= resistance) {
    model.speed = 0;
    model.rimSpeed = 0;
    model.slipping = false;
    model.finished = true;
  }
}
