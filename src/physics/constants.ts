export const BALL = {
  mass: 0.04593,
  radius: 0.021335,
  area: Math.PI * 0.021335 ** 2,
  /** Solid-sphere approximation of a golf ball's moment of inertia. */
  momentOfInertia: 0.4 * 0.04593 * 0.021335 ** 2,
} as const;

export const GRAVITY = 9.80665;

export const ISA = {
  seaLevelPressure: 101325,
  seaLevelTemperature: 288.15,
  lapseRate: 0.0065,
  gasConstant: 287.058,
  gamma: 1.4,
} as const;

export const KELVIN_OFFSET = 273.15;

export const VISCOSITY = {
  reference: 1.716e-5,
  sutherland: 198.72,
} as const;

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
