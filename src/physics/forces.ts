import { aeroCoefficients } from './aerodynamics';
import { BALL, GRAVITY } from './constants';
import { cross, length, normalize, scale, sub, v3 } from './vec3';
import type { Vec3 } from './types';

export interface FlightEnvironment {
  density: number;
  viscosity: number;
  wind: Vec3;
  spinDecayR1: number;
}

export interface FlightState {
  pos: Vec3;
  vel: Vec3;
  spin: Vec3;
}

export function derivatives(state: FlightState, env: FlightEnvironment): FlightState {
  const relative = sub(state.vel, env.wind);
  const speed = length(relative);

  const acc = v3(0, 0, -GRAVITY);

  if (speed > 1e-6 && env.density > 0) {
    const spinMagnitude = length(state.spin);
    const spinRatio = (spinMagnitude * BALL.radius) / speed;
    const { cd, cl } = aeroCoefficients(spinRatio);

    const dynamicPressure = 0.5 * env.density * speed * speed;

    // Drag opposes the relative wind.
    const drag = scale(normalize(relative), -dynamicPressure * BALL.area * cd);

    // Magnus force is perpendicular to both the spin axis and the relative
    // velocity. This automatically handles spin-axis tilt and side spin.
    const liftDirection = normalize(cross(state.spin, relative));
    const lift = scale(liftDirection, dynamicPressure * BALL.area * cl);

    acc.x += (drag.x + lift.x) / BALL.mass;
    acc.y += (drag.y + lift.y) / BALL.mass;
    acc.z += (drag.z + lift.z) / BALL.mass;
  }

  // Smits & Smith (1994): spin decays with distance flown, not time.
  // d(omega)/dt = -R1 * omega * U / r. Scale by density so a vacuum test
  // correctly produces no aerodynamic spin decay.
  const decayRate =
    env.density > 0
      ? (-env.spinDecayR1 * (env.density / 1.225) * speed) / BALL.radius
      : 0;

  return {
    pos: state.vel,
    vel: acc,
    spin: scale(state.spin, decayRate),
  };
}
