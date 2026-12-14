import { BALL, GRAVITY } from './constants';
import type { FlightState } from './forces';
import type { SurfaceProperties, SurfaceType } from './types';
import { add, cross, length, scale, v3 } from './vec3';

/**
 * Turf impact parameters. Normal restitution and friction are typical values
 * for a golf ball landing on turf; rolling resistance is calibrated so that
 * total distances match published carry-plus-roll figures. Carry is the
 * high-confidence output; bounce and roll are deliberately semi-empirical.
 */
export const SURFACES: Record<SurfaceType, SurfaceProperties> = {
  fairway: {
    restitution: 0.42,
    friction: 0.55,
    tangentialRetention: 0.6,
    rollingResistance: 0.5,
  },
  green: {
    restitution: 0.32,
    friction: 0.6,
    tangentialRetention: 0.5,
    rollingResistance: 0.7,
  },
  rough: {
    restitution: 0.22,
    friction: 0.7,
    tangentialRetention: 0.35,
    rollingResistance: 0.9,
  },
};

export interface ImpactResult {
  state: FlightState;
  rolling: boolean;
}

/**
 * Rigid-body impulse at ground contact. Normal impulse uses the coefficient
 * of restitution; tangential impulse uses Coulomb friction, capped so it can
 * never reverse the slip direction. If the post-impact vertical speed is
 * small the ball is placed into rolling without slipping.
 */
export function resolveImpact(state: FlightState, surface: SurfaceProperties): ImpactResult {
  const m = BALL.mass;
  const r = BALL.radius;
  const inertia = BALL.momentOfInertia;

  const normalSpeed = state.vel.z; // negative at impact
  const normalImpulse = -(1 + surface.restitution) * m * normalSpeed;

  const contactRadius = v3(0, 0, -r);
  const contactVelocity = add(state.vel, cross(state.spin, contactRadius));
  contactVelocity.z = 0;
  const slipSpeed = length(contactVelocity);

  let tangentialImpulse = v3();
  if (slipSpeed > 1e-6) {
    // Effective mass for a tangential impulse applied at the contact point.
    const effectiveMass = m / (1 + (m * r * r) / inertia);
    const required = effectiveMass * slipSpeed;
    const magnitude = Math.min(surface.friction * normalImpulse, required);
    tangentialImpulse = scale(contactVelocity, -magnitude / slipSpeed);
  }

  const impulse = v3(tangentialImpulse.x, tangentialImpulse.y, normalImpulse);
  const vel = add(state.vel, scale(impulse, 1 / m));
  const spin = add(state.spin, scale(cross(contactRadius, impulse), 1 / inertia));
  const pos = { ...state.pos, z: 0 };

  const rolling = vel.z < 0.4;
  if (rolling) {
    vel.z = 0;
  } else {
    // Turf deformation and grass drag absorb more horizontal energy than the
    // rigid-body impulse alone predicts. This retention factor is calibrated
    // against published carry-plus-roll totals.
    vel.x *= surface.tangentialRetention;
    vel.y *= surface.tangentialRetention;
  }

  // Treat the ball as rolling (or skidding with rolling spin) after contact.
  spin.x = -vel.y / r;
  spin.y = vel.x / r;
  spin.z = 0;

  return { state: { pos, vel, spin }, rolling };
}

/** Deceleration of a rolling ball on turf, including a small aero drag term. */
export function rollingDeceleration(
  speed: number,
  surface: SurfaceProperties,
  density: number,
): number {
  const drag = (0.5 * density * BALL.area * 0.25 * speed * speed) / BALL.mass;
  return surface.rollingResistance * GRAVITY + drag;
}
