import { describe, expect, it } from 'vitest';
import { optimizeShot } from '../src/physics/optimizer';
import { CLUB_PRESETS, createDefaultInput } from '../src/physics/presets';
import { simulate } from '../src/physics/simulate';
import type { ShotInput } from '../src/physics/types';
import { MPH_TO_MS } from '../src/physics/units';
import {
  BAND_WIDTH_PERCENT,
  buildTrack,
  formatTrackValue,
  METRIC_SPECS,
} from '../src/ui/track';

const presetInput = (id: string): ShotInput => {
  const preset = CLUB_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return {
    ...createDefaultInput(),
    ballSpeed: preset.ballSpeedMph * MPH_TO_MS,
    launchAngle: preset.launchAngle,
    spinRate: preset.spinRate,
    spinAxis: 0,
    clubSpeed: preset.clubSpeedMph * MPH_TO_MS,
    attackAngle: preset.attackAngle,
    dynamicLoft: preset.dynamicLoft,
    clubLoft: preset.clubLoft,
    clubType: preset.clubType,
  };
};

describe('optimizer comparison tracks', () => {
  it('positions the marker and optimal band inside the rail for every metric and unit system', () => {
    const input = presetInput('driver');
    const result = simulate(input);

    for (const units of ['imperial', 'metric'] as const) {
      for (const mode of ['carry', 'total', 'balanced'] as const) {
        const optimizer = optimizeShot(input, result, mode);
        for (const metric of optimizer.metrics) {
          const spec = METRIC_SPECS[metric.id];
          const view = buildTrack(metric, spec, units);

          expect(view.marker).toBeGreaterThanOrEqual(4);
          expect(view.marker).toBeLessThanOrEqual(96);
          expect(view.bandStart).toBeGreaterThanOrEqual(4);
          expect(view.bandEnd).toBeLessThanOrEqual(96);
          expect(view.bandEnd - view.bandStart).toBeCloseTo(BAND_WIDTH_PERCENT, 6);
          expect(view.axisMin).toBeLessThan(view.low);
          expect(view.axisMax).toBeGreaterThan(view.high);
          expect(Number.isFinite(view.current)).toBe(true);
          expect(Number.isFinite(view.low)).toBe(true);
          expect(Number.isFinite(view.high)).toBe(true);
          expect(view.ticks).toHaveLength(5);
          expect(view.ticks[0]).toBeCloseTo(view.axisMin, 6);
          expect(view.ticks[4]).toBeCloseTo(view.axisMax, 6);
          for (let index = 1; index < view.ticks.length; index++) {
            expect(view.ticks[index]).toBeGreaterThan(view.ticks[index - 1]);
          }
          const labels = view.ticks.map((tick) => formatTrackValue(tick, spec));
          expect(new Set(labels).size).toBe(labels.length);
        }
      }
    }
  });

  it('pins extreme outliers without collapsing the optimal band', () => {
    const input: ShotInput = {
      ...createDefaultInput(),
      ballSpeed: 86.6 * MPH_TO_MS,
      launchAngle: 22.6,
      spinRate: 12103,
      spinAxis: 0,
      clubSpeed: 73.5 * MPH_TO_MS,
      attackAngle: -4.1,
      dynamicLoft: 36.6,
      clubLoft: 47,
      clubType: 'wedge',
    };
    const result = simulate(input);
    const optimizer = optimizeShot(input, result, 'mid');
    const spinMetric = optimizer.metrics.find((entry) => entry.id === 'spinRate');
    if (!spinMetric) throw new Error('missing spinRate metric');

    const view = buildTrack(spinMetric, METRIC_SPECS.spinRate, 'imperial');
    expect(view.bandEnd - view.bandStart).toBeCloseTo(BAND_WIDTH_PERCENT, 6);
    expect(view.bandStart).toBeGreaterThanOrEqual(4);
    expect(view.bandEnd).toBeLessThanOrEqual(96);
    expect(view.marker).toBe(96);
    expect(formatTrackValue(view.current, METRIC_SPECS.spinRate)).toBe('12,103');
  });
});
