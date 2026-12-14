import type { FlightState } from './forces';
import type { Vec3 } from './types';

type Derivative = (state: FlightState) => FlightState;

const combine = (a: FlightState, b: FlightState, scale: number): FlightState => ({
  pos: {
    x: a.pos.x + b.pos.x * scale,
    y: a.pos.y + b.pos.y * scale,
    z: a.pos.z + b.pos.z * scale,
  },
  vel: {
    x: a.vel.x + b.vel.x * scale,
    y: a.vel.y + b.vel.y * scale,
    z: a.vel.z + b.vel.z * scale,
  },
  spin: {
    x: a.spin.x + b.spin.x * scale,
    y: a.spin.y + b.spin.y * scale,
    z: a.spin.z + b.spin.z * scale,
  },
});

/** Fourth-order Runge-Kutta step for the 9-component flight state. */
export function rk4(state: FlightState, dt: number, deriv: Derivative): FlightState {
  const k1 = deriv(state);
  const k2 = deriv(combine(state, k1, dt / 2));
  const k3 = deriv(combine(state, k2, dt / 2));
  const k4 = deriv(combine(state, k3, dt));

  const weighted: FlightState = {
    pos: {
      x: (k1.pos.x + 2 * k2.pos.x + 2 * k3.pos.x + k4.pos.x) / 6,
      y: (k1.pos.y + 2 * k2.pos.y + 2 * k3.pos.y + k4.pos.y) / 6,
      z: (k1.pos.z + 2 * k2.pos.z + 2 * k3.pos.z + k4.pos.z) / 6,
    },
    vel: {
      x: (k1.vel.x + 2 * k2.vel.x + 2 * k3.vel.x + k4.vel.x) / 6,
      y: (k1.vel.y + 2 * k2.vel.y + 2 * k3.vel.y + k4.vel.y) / 6,
      z: (k1.vel.z + 2 * k2.vel.z + 2 * k3.vel.z + k4.vel.z) / 6,
    },
    spin: {
      x: (k1.spin.x + 2 * k2.spin.x + 2 * k3.spin.x + k4.spin.x) / 6,
      y: (k1.spin.y + 2 * k2.spin.y + 2 * k3.spin.y + k4.spin.y) / 6,
      z: (k1.spin.z + 2 * k2.spin.z + 2 * k3.spin.z + k4.spin.z) / 6,
    },
  };

  return combine(state, weighted, dt);
}

export function cloneState(state: FlightState): FlightState {
  return {
    pos: { ...state.pos },
    vel: { ...state.vel },
    spin: { ...state.spin },
  };
}

export function magnitude(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}
