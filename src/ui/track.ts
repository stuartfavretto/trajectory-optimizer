import type { OptimizerMetric, OptimizerMetricId } from '../physics/optimizer';
import { format, heightFactor, heightUnit, speedFactor, speedUnit, type UnitSystem } from './display';

export interface MetricSpec {
  label: string;
  unit: (units: UnitSystem) => string;
  factor: (units: UnitSystem) => number;
  digits: number;
}

export const METRIC_SPECS: Record<OptimizerMetricId, MetricSpec> = {
  attackAngle: {
    label: 'Attack Angle',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
  },
  spinLoft: {
    label: 'Spin Loft',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
  },
  ballSpeed: {
    label: 'Ball Speed',
    unit: speedUnit,
    factor: speedFactor,
    digits: 1,
  },
  launchAngle: {
    label: 'Launch Angle',
    unit: () => '°',
    factor: () => 1,
    digits: 1,
  },
  spinRate: {
    label: 'Spin Rate',
    unit: () => 'rpm',
    factor: () => 1,
    digits: 0,
  },
  height: {
    label: 'Apex Height',
    unit: heightUnit,
    factor: heightFactor,
    digits: 0,
  },
};

export interface TrackView {
  /** Current shot value in display units. */
  current: number;
  /** Optimal window in display units. */
  low: number;
  high: number;
  /** Visible axis bounds in display units. */
  axisMin: number;
  axisMax: number;
  /** Five evenly spaced axis tick values in display units. */
  ticks: number[];
  /** Marker position as a percentage from the left of the track. */
  marker: number;
  bandStart: number;
  bandEnd: number;
  unit: string;
}

/** Every optimal band is rendered at this fixed share of the rail width. */
export const BAND_WIDTH_PERCENT = 34;
const EDGE_PERCENT = 4;
const TICK_COUNT = 5;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Position the current shot and its optimal window on a comparison rail.
 *
 * The visible axis is scaled around each metric's optimal window so that every
 * orange band is exactly the same width. The window shifts toward the current
 * shot where there is room, keeping a little axis beyond both; extreme
 * outliers pin the marker at the edge while the band keeps its full width.
 */
export function buildTrack(
  metric: OptimizerMetric,
  spec: MetricSpec,
  units: UnitSystem,
): TrackView {
  const factor = spec.factor(units);
  const current = metric.current * factor;
  const low = metric.bandLow * factor;
  const high = metric.bandHigh * factor;

  const bandWidth = Math.max(high - low, 1e-6);
  const axisSpan = bandWidth / (BAND_WIDTH_PERCENT / 100);
  const bandCenter = (low + high) / 2;
  const deltaPercent = ((current - bandCenter) / axisSpan) * 100;

  const minBandCenter = EDGE_PERCENT + BAND_WIDTH_PERCENT / 2;
  const maxBandCenter = 100 - EDGE_PERCENT - BAND_WIDTH_PERCENT / 2;
  const lower = Math.max(minBandCenter, EDGE_PERCENT - deltaPercent);
  const upper = Math.min(maxBandCenter, 100 - EDGE_PERCENT - deltaPercent);

  let bandCenterPercent: number;
  if (lower <= upper) {
    bandCenterPercent = clamp(50, lower, upper);
  } else {
    bandCenterPercent = deltaPercent > 0 ? minBandCenter : maxBandCenter;
  }

  const axisMin = bandCenter - (bandCenterPercent / 100) * axisSpan;
  const axisMax = axisMin + axisSpan;
  const percent = (value: number) => ((value - axisMin) / axisSpan) * 100;

  const ticks = Array.from(
    { length: TICK_COUNT },
    (_, index) => axisMin + (axisSpan * index) / (TICK_COUNT - 1),
  );

  return {
    current,
    low,
    high,
    axisMin,
    axisMax,
    ticks,
    marker: clamp(percent(current), EDGE_PERCENT, 100 - EDGE_PERCENT),
    bandStart: bandCenterPercent - BAND_WIDTH_PERCENT / 2,
    bandEnd: bandCenterPercent + BAND_WIDTH_PERCENT / 2,
    unit: spec.unit(units),
  };
}

export function formatTrackValue(value: number, spec: MetricSpec): string {
  const clean = Math.abs(value) < 0.5 * 10 ** -spec.digits && spec.digits > 0 ? 0 : value;
  return format(clean, spec.digits);
}

export function formatMetricValue(value: number, spec: MetricSpec, units: UnitSystem): string {
  const unit = spec.unit(units);
  return `${formatTrackValue(value, spec)}${unit === '°' ? '' : ' '}${unit}`;
}
