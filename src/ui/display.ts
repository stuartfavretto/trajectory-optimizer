import { C_TO_F, FT_TO_M, M_TO_YD, MS_TO_MPH } from '../physics/units';

export type UnitSystem = 'imperial' | 'metric';

export const speedFactor = (units: UnitSystem) => (units === 'imperial' ? MS_TO_MPH : 1);
export const distanceFactor = (units: UnitSystem) => (units === 'imperial' ? M_TO_YD : 1);
export const heightFactor = (units: UnitSystem) => (units === 'imperial' ? 1 / FT_TO_M : 1);

export const speedUnit = (units: UnitSystem) => (units === 'imperial' ? 'mph' : 'm/s');
export const distanceUnit = (units: UnitSystem) => (units === 'imperial' ? 'yd' : 'm');
export const heightUnit = (units: UnitSystem) => (units === 'imperial' ? 'ft' : 'm');
export const tempUnit = (units: UnitSystem) => (units === 'imperial' ? '°F' : '°C');

export const tempFromC = (celsius: number, units: UnitSystem) =>
  units === 'imperial' ? C_TO_F(celsius) : celsius;

export const tempToC = (value: number, units: UnitSystem) =>
  units === 'imperial' ? ((value - 32) * 5) / 9 : value;

export function format(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
