import { describe, expect, it } from 'vitest';
import { optimizeShot } from '../src/physics/optimizer';
import { CLUB_PRESETS, createDefaultInput } from '../src/physics/presets';
import { simulate } from '../src/physics/simulate';
import type { ShotInput } from '../src/physics/types';
import { MPH_TO_MS } from '../src/physics/units';
import { buildGauge, formatGaugeValue, METRIC_SPECS } from '../src/ui/gauge';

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

describe('optimizer gauge axis ticks', () => {
  it('generates clean, monotonic y-axis ticks for all metrics in imperial and metric', () => {
    const input = presetInput('driver');
    const result = simulate(input);
    const optimizer = optimizeShot(input, result, 'carry');

    for (const units of ['imperial', 'metric'] as const) {
      for (const metric of optimizer.metrics) {
        const spec = METRIC_SPECS[metric.id];
        const view = buildGauge(metric, spec, units);

        expect(view.ticks.length).toBeGreaterThanOrEqual(3);
        expect(view.ticks.length).toBeLessThanOrEqual(7);
        expect(view.bandHeight).toBeGreaterThan(10);
        expect(view.bandBottom).toBeGreaterThanOrEqual(0);
        expect(view.bandBottom + view.bandHeight).toBeLessThanOrEqual(100);

        for (let i = 1; i < view.ticks.length; i++) {
          expect(view.ticks[i].value).toBeGreaterThan(view.ticks[i - 1].value);
          expect(view.ticks[i].percent).toBeGreaterThan(view.ticks[i - 1].percent);
        }

        for (const tick of view.ticks) {
          expect(tick.percent).toBeGreaterThan(0);
          expect(tick.percent).toBeLessThan(100);
          expect(tick.label).not.toBe('-0');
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

    const view = buildGauge(spinMetric, METRIC_SPECS.spinRate, 'imperial');
    expect(view.bandHeight).toBeGreaterThanOrEqual(15);
    expect(view.currentPos).toBeGreaterThanOrEqual(90);
    expect(view.currentPos).toBeLessThanOrEqual(96);
    expect(formatGaugeValue(view.current, METRIC_SPECS.spinRate)).toBe('12103');
  });
});
