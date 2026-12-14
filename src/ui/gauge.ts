import type { OptimizerMetric, OptimizerMetricId } from '../physics/optimizer';
import { format, heightFactor, heightUnit, speedFactor, speedUnit, type UnitSystem } from './display';

export interface MetricSpec {
  label: string;
  short: string;
  unit: (units: UnitSystem) => string;
  factor: (units: UnitSystem) => number;
  digits: number;
  /** Minimum span of the gauge in display units. */
  minSpan: number;
  /** Candidate nice tick intervals in display units, smallest first. */
  steps: (units: UnitSystem) => readonly number[];
}

export const METRIC_SPECS: Record<OptimizerMetricId, MetricSpec> = {
  attackAngle: {
    label: 'Attack angle',
    short: 'Attack',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
    minSpan: 6,
    steps: () => [1, 2, 5],
  },
  spinLoft: {
    label: 'Spin loft',
    short: 'Spin loft',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
    minSpan: 10,
    steps: () => [1, 2, 5, 10],
  },
  ballSpeed: {
    label: 'Ball speed',
    short: 'Ball',
    unit: speedUnit,
    factor: speedFactor,
    digits: 1,
    minSpan: 8,
    steps: (units) => (units === 'imperial' ? [1, 2, 5, 10, 20] : [1, 2, 5, 10]),
  },
  launchAngle: {
    label: 'Launch angle',
    short: 'Launch',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
    minSpan: 8,
    steps: () => [1, 2, 5, 10],
  },
  spinRate: {
    label: 'Spin rate',
    short: 'Spin',
    unit: () => 'rpm',
    factor: () => 1,
    digits: 0,
    minSpan: 1600,
    steps: () => [200, 400, 500, 1000, 2000],
  },
  height: {
    label: 'Peak height',
    short: 'Height',
    unit: heightUnit,
    factor: heightFactor,
    digits: 0,
    minSpan: 24,
    steps: (units) => (units === 'imperial' ? [5, 10, 15, 20, 25, 50] : [2, 5, 10, 15, 20]),
  },
};

export interface GaugeTick {
  value: number;
  label: string;
  percent: number;
  occluded: boolean;
}

export interface GaugeView {
  current: number;
  low: number;
  high: number;
  domainLow: number;
  domainHigh: number;
  currentPos: number;
  bandBottom: number;
  bandHeight: number;
  unit: string;
  ticks: GaugeTick[];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function formatTick(value: number, step: number): string {
  const clean = Math.abs(value) < 1e-9 ? 0 : value;
  const decimals = step < 1 ? 1 : 0;
  return clean.toFixed(decimals);
}

export function buildGauge(
  metric: OptimizerMetric,
  spec: MetricSpec,
  units: UnitSystem,
): GaugeView {
  const factor = spec.factor(units);
  const current = metric.current * factor;
  const low = metric.bandLow * factor;
  const high = metric.bandHigh * factor;

  const bandWidth = Math.max(high - low, 1e-6);
  const targetMinSpan = Math.max(spec.minSpan, bandWidth * 2.2);
  // Keep the optimal band >= ~18% of rail height after tick snapping so outliers pin cleanly.
  const maxSpan = Math.max(targetMinSpan, bandWidth / 0.28);

  const basePad = Math.max(bandWidth * 0.65, targetMinSpan * 0.24);
  const baseLow = low - basePad;
  const baseHigh = high + basePad;

  const margin = bandWidth * 0.25;
  let rawLow = Math.min(baseLow, current - margin);
  let rawHigh = Math.max(baseHigh, current + margin);

  if (rawHigh - rawLow > maxSpan) {
    if (current > high) {
      rawLow = baseLow;
      rawHigh = baseLow + maxSpan;
    } else if (current < low) {
      rawHigh = baseHigh;
      rawLow = baseHigh - maxSpan;
    } else {
      const center = (low + high) / 2;
      rawLow = center - maxSpan / 2;
      rawHigh = center + maxSpan / 2;
    }
  }

  if (rawHigh - rawLow < targetMinSpan) {
    const center = (rawLow + rawHigh) / 2;
    rawLow = center - targetMinSpan / 2;
    rawHigh = center + targetMinSpan / 2;
  }

  const ladder = spec.steps(units);
  let step = ladder[ladder.length - 1];
  for (const candidate of ladder) {
    const first = Math.floor(rawLow / candidate) * candidate;
    const last = Math.ceil(rawHigh / candidate) * candidate;
    const count = Math.round((last - first) / candidate) + 1;
    if (count <= 7) {
      step = candidate;
      break;
    }
  }

  const firstTick = Math.floor(rawLow / step) * step;
  const lastTick = Math.ceil(rawHigh / step) * step;
  const domainLow = firstTick - step * 0.4;
  const domainHigh = lastTick + step * 0.4;
  const span = Math.max(domainHigh - domainLow, 1e-6);

  const percent = (value: number) => clamp(((value - domainLow) / span) * 100, 0, 100);
  const currentPos = clamp(percent(current), 4, 96);

  const ticks: GaugeTick[] = [];
  const count = Math.round((lastTick - firstTick) / step) + 1;
  for (let i = 0; i < count; i++) {
    const value = firstTick + i * step;
    const pct = percent(value);
    ticks.push({
      value,
      label: formatTick(value, step),
      percent: pct,
      occluded: Math.abs(pct - currentPos) < 8,
    });
  }

  return {
    current,
    low,
    high,
    domainLow,
    domainHigh,
    currentPos,
    bandBottom: percent(low),
    bandHeight: percent(high) - percent(low),
    unit: spec.unit(units),
    ticks,
  };
}

export function formatGaugeValue(value: number, spec: MetricSpec): string {
  const clean = Math.abs(value) < 0.05 && spec.digits > 0 ? 0 : value;
  if (Math.abs(clean) >= 1000) return Math.round(clean).toString();
  return format(clean, spec.digits);
}
