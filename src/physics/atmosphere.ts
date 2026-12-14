import { GRAVITY, ISA, KELVIN_OFFSET, VISCOSITY } from './constants';
import type { ShotInput, Vec3 } from './types';

export interface Atmosphere {
  density: number;
  pressure: number;
  temperature: number;
  viscosity: number;
  wind: Vec3;
}

/**
 * International Standard Atmosphere with a ground-temperature offset and
 * humidity correction, plus a constant wind vector.
 *
 * Pressure follows the polytropic form p = p0 (T / T0)^(g / (R L)), so the
 * surface pressure always matches the requested sea-level value while the
 * lapse rate still applies with altitude.
 */
export function buildAtmosphere(input: ShotInput): Atmosphere {
  const h = input.altitude;
  const t0 = input.temperature + KELVIN_OFFSET;
  const temperature = Math.max(120, t0 - ISA.lapseRate * h);
  const p0 = input.pressure ?? ISA.seaLevelPressure;

  const exponent = GRAVITY / (ISA.gasConstant * ISA.lapseRate);
  const pressure =
    p0 * Math.pow(temperature / t0, exponent);

  // Tetens saturation vapour pressure (Pa), then virtual temperature.
  const saturation = 610.78 * Math.exp((17.27 * input.temperature) / (input.temperature + 237.3));
  const vapour = Math.max(0, Math.min(1, input.humidity)) * saturation;
  const virtualTemperature = temperature / (1 - 0.378 * (vapour / pressure));
  const density = pressure / (ISA.gasConstant * virtualTemperature);

  const viscosity =
    VISCOSITY.reference *
    Math.pow(temperature / 273.15, 1.5) *
    ((273.15 + VISCOSITY.sutherland) / (temperature + VISCOSITY.sutherland));

  // Wind direction is where the wind comes FROM, measured clockwise from the
  // target line: 0 deg = headwind, 90 deg = from the right, 180 deg = tailwind.
  const angle = input.windDirection * (Math.PI / 180);
  const wind: Vec3 = {
    x: -input.windSpeed * Math.cos(angle),
    y: -input.windSpeed * Math.sin(angle),
    z: 0,
  };

  return { density, pressure, temperature, viscosity, wind };
}
