import { describe, expect, it } from 'vitest';
import { CLUB_PRESETS, createDefaultInput } from '../src/physics/presets';
import { optimizeShot, deliveryFor } from '../src/physics/optimizer';
import { simulate } from '../src/physics/simulate';
import type { ShotInput } from '../src/physics/types';
import { FT_TO_M, MPH_TO_MS, M_TO_YD, YD_TO_M } from '../src/physics/units';

const base = () => ({ ...createDefaultInput() });

const presetInput = (id: string): ShotInput => {
  const preset = CLUB_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return {
    ...base(),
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

const metric = (optimizer: ReturnType<typeof optimizeShot>, id: string) => {
  const found = optimizer.metrics.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing metric ${id}`);
  return found;
};

describe('ball flight optimizer', () => {
  it('produces a plausible driver window that does not lose carry', () => {
    const input = presetInput('driver');
    const result = simulate(input);
    const optimizer = optimizeShot(input, result, 'carry');

    expect(optimizer.optimalCarry).toBeGreaterThanOrEqual(result.carry - 0.25 * YD_TO_M);
    expect(metric(optimizer, 'launchAngle').optimal).toBeGreaterThan(7);
    expect(metric(optimizer, 'launchAngle').optimal).toBeLessThan(17);
    expect(metric(optimizer, 'spinRate').optimal).toBeGreaterThan(1800);
    expect(metric(optimizer, 'spinRate').optimal).toBeLessThan(3800);
    expect(optimizer.optimalAttackAngle).toBeCloseTo(input.attackAngle, 5);
    expect(optimizer.optimalSpinLoft).toBeCloseTo(
      optimizer.optimalDynamicLoft - optimizer.optimalAttackAngle,
      5,
    );
  });

  it('lifts and de-spins a low, high-spin wedge off the mockup', () => {
    const input: ShotInput = {
      ...base(),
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

    const launch = metric(optimizer, 'launchAngle');
    const spin = metric(optimizer, 'spinRate');
    const height = metric(optimizer, 'height');

    console.log(
      `wedge optimizer carry ${(result.carry * M_TO_YD).toFixed(1)} -> ${(optimizer.optimalCarry * M_TO_YD).toFixed(1)} yd, launch ${launch.optimal.toFixed(1)}, spin ${spin.optimal.toFixed(0)}, height ${(height.optimal / FT_TO_M).toFixed(0)} ft`,
    );

    expect(optimizer.optimalCarry).toBeGreaterThan(result.carry + 3 * YD_TO_M);
    expect(launch.direction).toBe('low');
    expect(spin.direction).toBe('high');
    expect(height.direction).toBe('low');
    expect(launch.optimal).toBeGreaterThan(launch.current + 1.5);
    expect(spin.optimal).toBeLessThan(spin.current - 1500);
    expect(optimizer.gaps.length).toBeGreaterThanOrEqual(3);
  });

  it('trades carry for total in the total-optimized driver window', () => {
    const input = presetInput('driver');
    const result = simulate(input);
    const carry = optimizeShot(input, result, 'carry');
    const total = optimizeShot(input, result, 'total');

    console.log(
      `driver carry-opt: ${(carry.currentCarry * M_TO_YD).toFixed(1)} -> ${(carry.optimalCarry * M_TO_YD).toFixed(1)} carry, ${(carry.optimalTotal * M_TO_YD).toFixed(1)} total; total-opt: ${(total.optimalCarry * M_TO_YD).toFixed(1)} carry, ${(total.optimalTotal * M_TO_YD).toFixed(1)} total`,
    );

    const balanced = optimizeShot(input, result, 'balanced');
    const launchOf = (optimizer: ReturnType<typeof optimizeShot>) =>
      metric(optimizer, 'launchAngle').optimal;
    const spinOf = (optimizer: ReturnType<typeof optimizeShot>) =>
      metric(optimizer, 'spinRate').optimal;

    // Carry maximises carry, total gives up carry for roll-out, and the
    // balanced mode sits between the two rather than matching either optimum.
    expect(carry.optimalCarry).toBeGreaterThan(total.optimalCarry + 0.5 * YD_TO_M);
    expect(total.optimalTotal).toBeGreaterThan(carry.optimalTotal + 0.5 * YD_TO_M);
    expect(total.optimalCarry).toBeLessThan(balanced.optimalCarry);
    expect(balanced.optimalCarry).toBeLessThan(carry.optimalCarry);
    expect(total.optimalTotal).toBeGreaterThan(balanced.optimalTotal);
    expect(balanced.optimalTotal).toBeGreaterThan(carry.optimalTotal);

    expect(launchOf(carry)).toBeGreaterThan(launchOf(balanced));
    expect(launchOf(balanced)).toBeGreaterThan(launchOf(total));
    expect(spinOf(carry)).toBeGreaterThan(spinOf(balanced));
    expect(spinOf(balanced)).toBeGreaterThan(spinOf(total));
  });

  it('orders high, mid and low trajectories by peak height', () => {
    const input = presetInput('seven-iron');
    const result = simulate(input);
    const high = optimizeShot(input, result, 'high');
    const mid = optimizeShot(input, result, 'mid');
    const low = optimizeShot(input, result, 'low');

    expect(metric(high, 'height').optimal).toBeGreaterThan(metric(mid, 'height').optimal);
    expect(metric(mid, 'height').optimal).toBeGreaterThan(metric(low, 'height').optimal);
    expect(metric(high, 'attackAngle').optimal).toBeGreaterThan(metric(low, 'attackAngle').optimal);
  });

  it('agrees with a brute-force search over dynamic loft', () => {
    const input = presetInput('driver');
    const result = simulate(input);
    const optimizer = optimizeShot(input, result, 'carry');
    const low = Math.max(4, input.clubLoft - 14);
    const high = Math.min(62, input.clubLoft + 10);

    let bruteBest = 0;
    for (let i = 0; i <= 60; i++) {
      const loft = low + ((high - low) * i) / 60;
      const delivery = deliveryFor(input, loft, input.attackAngle);
      const candidate = simulate({
        ...input,
        ballSpeed: delivery.ballSpeed,
        launchAngle: delivery.launch,
        spinRate: delivery.spin,
      });
      bruteBest = Math.max(bruteBest, candidate.carry);
    }

    expect(optimizer.optimalCarry).toBeGreaterThanOrEqual(bruteBest - 0.5 * YD_TO_M);
  });

  it('reproduces preset spin from the delivery model', () => {
    for (const preset of CLUB_PRESETS) {
      const input = presetInput(preset.id);
      const delivery = deliveryFor(input, input.dynamicLoft, input.attackAngle);
      const error = Math.abs(delivery.spin - input.spinRate) / input.spinRate;
      expect(error).toBeLessThan(0.01);
    }
  });

  it('is deterministic', () => {
    const input = presetInput('wedge');
    const result = simulate(input);
    const a = optimizeShot(input, result, 'mid');
    const b = optimizeShot(input, result, 'mid');
    expect(a.optimalCarry).toBe(b.optimalCarry);
    expect(a.optimalDynamicLoft).toBe(b.optimalDynamicLoft);
  });

  it('computes lower and upper optimal flight bounds', () => {
    const input = presetInput('driver');
    const result = simulate(input);
    const optimizer = optimizeShot(input, result, 'carry');

    expect(optimizer.optimalBounds.upper.apex).toBeGreaterThan(optimizer.optimalBounds.lower.apex);
    expect(optimizer.optimalBounds.upper.carry).toBeGreaterThanOrEqual(
      optimizer.optimalBounds.lower.carry,
    );
  });

  it('marks shots within 2 yd of target optimal despite slight metric drift', () => {
    const wedgeInput = presetInput('wedge');
    const wedgeResult = simulate(wedgeInput);
    const wedgeOpt = optimizeShot(wedgeInput, wedgeResult, 'mid');
    expect(wedgeOpt.gaps.length).toBeGreaterThan(0);
    expect(wedgeOpt.optimalCarry - wedgeOpt.currentCarry).toBeLessThanOrEqual(2 * YD_TO_M);
    expect(wedgeOpt.isOptimal).toBe(true);

    const offWedge: ShotInput = {
      ...base(),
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
    const offResult = simulate(offWedge);
    const offOpt = optimizeShot(offWedge, offResult, 'mid');
    expect(offOpt.isOptimal).toBe(false);
  });

  it('rejects optimality when a metric has a severe gap despite matching carry', () => {
    const driverInput = presetInput('driver');
    const result = simulate(driverInput);
    const opt = optimizeShot(driverInput, result, 'carry');
    const severeInput: ShotInput = {
      ...driverInput,
      launchAngle: opt.optimalInput.launchAngle - 6,
      spinRate: opt.optimalInput.spinRate * 1.9,
      ballSpeed: opt.optimalInput.ballSpeed + 6 * MPH_TO_MS,
    };
    const severeResult = simulate(severeInput);
    const severeOpt = optimizeShot(severeInput, severeResult, 'carry');
    expect(severeOpt.gaps.some((entry) => entry.severity > 1)).toBe(true);
    expect(severeOpt.isOptimal).toBe(false);
  });
});
