import { buildAtmosphere } from './atmosphere';
import { BALL, DEG, RAD } from './constants';
import { derivatives, type FlightEnvironment, type FlightState } from './forces';
import { resolveImpact, rollingDeceleration, SURFACES } from './impact';
import { cloneState, magnitude, rk4 } from './integrator';
import type { FlightPhase, ShotInput, ShotResult, TrajectorySample, Vec3 } from './types';
import { v3 } from './vec3';

const MAX_TIME = 45;
const SAMPLE_INTERVAL = 0.01;
const MAX_BOUNCES = 24;

export function launchState(input: ShotInput): FlightState {
  const angle = input.launchAngle * DEG;
  const direction = input.launchDirection * DEG;
  const horizontal = input.ballSpeed * Math.cos(angle);

  const vel: Vec3 = {
    x: horizontal * Math.cos(direction),
    y: horizontal * Math.sin(direction),
    z: input.ballSpeed * Math.sin(angle),
  };

  // Backspin about -y; positive spin-axis tilt rotates the axis so the Magnus
  // force gains a +y (right) component, producing a fade.
  const spinMagnitude = input.spinRate * ((2 * Math.PI) / 60);
  const tilt = input.spinAxis * DEG;
  const spin: Vec3 = {
    x: 0,
    y: -spinMagnitude * Math.cos(tilt),
    z: spinMagnitude * Math.sin(tilt),
  };

  return { pos: v3(0, 0, 1e-6), vel, spin };
}

export function simulate(input: ShotInput): ShotResult {
  const dt = input.dt ?? 0.001;
  const atmosphere = buildAtmosphere(input);
  const surface = SURFACES[input.surface];

  const env: FlightEnvironment = {
    density: input.airDensityOverride ?? atmosphere.density,
    viscosity: atmosphere.viscosity,
    wind: atmosphere.wind,
    spinDecayR1: input.spinDecayR1,
  };

  const derivative = (state: FlightState) => derivatives(state, env);

  let state = launchState(input);
  let t = 0;
  let phase: FlightPhase = 'flight';
  let landed = false;
  let apex = 0;
  let carry = 0;
  let flightTime = 0;
  let landingSpeed = 0;
  let landingSpin = 0;
  let descentAngle = 0;
  let bounces = 0;
  let landing = v3();
  let rest = v3();

  const samples: TrajectorySample[] = [];
  let lastSampleTime = -Infinity;

  const pushSample = (force = false) => {
    if (!force && t - lastSampleTime < SAMPLE_INTERVAL) return;
    samples.push({
      t,
      pos: { ...state.pos },
      vel: { ...state.vel },
      spin: { ...state.spin },
      phase,
    });
    lastSampleTime = t;
  };

  pushSample(true);

  while (t < MAX_TIME && phase !== 'roll') {
    const next = rk4(state, dt, derivative);

    if (next.pos.z <= 0 && state.pos.z > 0) {
      // Refine the ground-crossing time with a bisection on the RK4 step.
      let lo = 0;
      let hi = dt;
      for (let i = 0; i < 32; i++) {
        const mid = (lo + hi) / 2;
        const trial = rk4(state, mid, derivative);
        if (trial.pos.z > 0) lo = mid;
        else hi = mid;
      }
      const step = (lo + hi) / 2;
      state = rk4(state, step, derivative);
      t += step;
      state.pos.z = 0;

      if (!landed) {
        landed = true;
        carry = Math.hypot(state.pos.x, state.pos.y);
        landing = { ...state.pos };
        flightTime = t;
        landingSpeed = magnitude(state.vel);
        landingSpin = (magnitude(state.spin) * 60) / (2 * Math.PI);
        const horizontalSpeed = Math.hypot(state.vel.x, state.vel.y);
        descentAngle = Math.atan2(-state.vel.z, horizontalSpeed) * RAD;
        phase = 'bounce';
      }

      pushSample(true);

      const impact = resolveImpact(state, surface);
      state = impact.state;
      pushSample(true);

      if (impact.rolling) {
        phase = 'roll';
      } else if (++bounces > MAX_BOUNCES) {
        state.vel.z = 0;
        state.spin.x = -state.vel.y / BALL.radius;
        state.spin.y = state.vel.x / BALL.radius;
        state.spin.z = 0;
        phase = 'roll';
      }
      continue;
    }

    state = next;
    t += dt;
    if (!landed) apex = Math.max(apex, state.pos.z);
    pushSample();
  }

  if (phase === 'roll') {
    const rollStep = 0.005;
    while (t < MAX_TIME) {
      const speed = Math.hypot(state.vel.x, state.vel.y);
      if (speed < 0.05) break;

      const deceleration = rollingDeceleration(speed, surface, env.density);
      const nextSpeed = Math.max(0, speed - deceleration * rollStep);
      const factor = speed > 0 ? nextSpeed / speed : 0;

      state.vel.x *= factor;
      state.vel.y *= factor;
      state.pos.x += state.vel.x * rollStep;
      state.pos.y += state.vel.y * rollStep;
      state.spin.x = -state.vel.y / BALL.radius;
      state.spin.y = state.vel.x / BALL.radius;
      state.spin.z = 0;

      t += rollStep;
      pushSample();
    }
  }

  state = cloneState(state);
  state.pos.z = 0;
  t = Math.min(t, MAX_TIME);
  pushSample(true);
  rest = { ...state.pos, z: 0 };

  const total = Math.hypot(state.pos.x, state.pos.y);

  return {
    samples,
    carry,
    total,
    roll: Math.max(0, total - carry),
    apex,
    flightTime,
    totalTime: t,
    descentAngle,
    side: state.pos.y,
    landingSpeed,
    landingSpin,
    launchSpeed: input.ballSpeed,
    launchSpin: input.spinRate,
    landing,
    rest,
    atmosphere: {
      density: env.density,
      pressure: atmosphere.pressure,
      temperature: atmosphere.temperature,
      viscosity: atmosphere.viscosity,
      windSpeed: input.windSpeed,
      windDirection: input.windDirection,
    },
  };
}
