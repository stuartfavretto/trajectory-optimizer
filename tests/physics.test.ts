import { describe, expect, it } from 'vitest';
import { buildAtmosphere } from '../src/physics/atmosphere';
import { impactRetention, SURFACES } from '../src/physics/impact';
import { createDefaultInput } from '../src/physics/presets';
import { simulate } from '../src/physics/simulate';
import { MPH_TO_MS, YD_TO_M } from '../src/physics/units';

const base = () => ({ ...createDefaultInput() });

describe('atmosphere', () => {
  it('matches sea-level density within a realistic range', () => {
    const atm = buildAtmosphere({ ...base(), temperature: 15, humidity: 0, altitude: 0 });
    expect(atm.density).toBeGreaterThan(1.22);
    expect(atm.density).toBeLessThan(1.24);
    expect(atm.pressure).toBeCloseTo(101325, 0);
  });

  it('thins with altitude', () => {
    const low = buildAtmosphere({ ...base(), altitude: 0 });
    const high = buildAtmosphere({ ...base(), altitude: 1500 });
    expect(high.density).toBeLessThan(low.density);
  });
});

describe('integrator and forces', () => {
  it('reproduces the analytic vacuum range', () => {
    const speed = 50;
    const result = simulate({
      ...base(),
      ballSpeed: speed,
      launchAngle: 45,
      spinRate: 0,
      spinAxis: 0,
      airDensityOverride: 0,
      dt: 0.0005,
    });
    const expected = (speed * speed) / 9.80665;
    expect(result.carry).toBeCloseTo(expected, 1);
  });

  it('produces upward Magnus force with backspin', () => {
    const withSpin = simulate({ ...base(), spinRate: 2686 });
    const noSpin = simulate({ ...base(), spinRate: 0 });
    expect(withSpin.apex).toBeGreaterThan(noSpin.apex);
  });

  it('converges as the timestep is halved', () => {
    const coarse = simulate({ ...base(), dt: 0.001 });
    const fine = simulate({ ...base(), dt: 0.0005 });
    expect(Math.abs(coarse.carry - fine.carry)).toBeLessThan(0.05);
  });
});

describe('radar benchmark shots', () => {
  it('driver', () => {
    const r = simulate({
      ...base(),
      ballSpeed: 167 * MPH_TO_MS,
      launchAngle: 10.9,
      spinRate: 2686,
    });
    console.log(
      `driver carry ${(r.carry / YD_TO_M).toFixed(1)} yd, total ${(r.total / YD_TO_M).toFixed(1)} yd, apex ${(r.apex / YD_TO_M).toFixed(1)} yd, flight ${r.flightTime.toFixed(2)} s, descent ${r.descentAngle.toFixed(1)} deg`,
    );
    // Published TrackMan carry for these launch conditions: 275.2 yd.
    expect(r.carry / YD_TO_M).toBeGreaterThan(270);
    expect(r.carry / YD_TO_M).toBeLessThan(281);
    expect(r.apex / YD_TO_M).toBeGreaterThan(32);
    expect(r.apex / YD_TO_M).toBeLessThan(35);
  });

  it('7-iron', () => {
    const r = simulate({
      ...base(),
      ballSpeed: 120 * MPH_TO_MS,
      launchAngle: 16.3,
      spinRate: 7097,
    });
    console.log(
      `7i carry ${(r.carry / YD_TO_M).toFixed(1)} yd, total ${(r.total / YD_TO_M).toFixed(1)} yd, apex ${(r.apex / YD_TO_M).toFixed(1)} yd, flight ${r.flightTime.toFixed(2)} s, descent ${r.descentAngle.toFixed(1)} deg`,
    );
    expect(r.carry / YD_TO_M).toBeGreaterThan(160);
    expect(r.carry / YD_TO_M).toBeLessThan(175);
  });

  it('pitching wedge', () => {
    const r = simulate({
      ...base(),
      ballSpeed: 102 * MPH_TO_MS,
      launchAngle: 24.2,
      spinRate: 9304,
    });
    console.log(
      `PW carry ${(r.carry / YD_TO_M).toFixed(1)} yd, total ${(r.total / YD_TO_M).toFixed(1)} yd, apex ${(r.apex / YD_TO_M).toFixed(1)} yd, flight ${r.flightTime.toFixed(2)} s, descent ${r.descentAngle.toFixed(1)} deg`,
    );
    expect(r.carry / YD_TO_M).toBeGreaterThan(128);
    expect(r.carry / YD_TO_M).toBeLessThan(140);
  });

  it('spin-axis tilt curves the ball right', () => {
    const straight = simulate({ ...base(), ballSpeed: 167 * MPH_TO_MS, launchAngle: 10.9, spinRate: 2686 });
    const fade = simulate({
      ...base(),
      ballSpeed: 167 * MPH_TO_MS,
      launchAngle: 10.9,
      spinRate: 2686,
      spinAxis: 5,
    });
    expect(fade.side).toBeGreaterThan(8);
    expect(fade.side).toBeLessThan(14);
    expect(Math.abs(fade.side - straight.side)).toBeGreaterThan(8);
  });

  it('headwind shortens the shot and altitude lengthens it', () => {
    const still = simulate({ ...base(), ballSpeed: 167 * MPH_TO_MS, launchAngle: 10.9, spinRate: 2686 });
    const headwind = simulate({
      ...base(),
      ballSpeed: 167 * MPH_TO_MS,
      launchAngle: 10.9,
      spinRate: 2686,
      windSpeed: 10 * MPH_TO_MS,
      windDirection: 0,
    });
    const altitude = simulate({
      ...base(),
      ballSpeed: 167 * MPH_TO_MS,
      launchAngle: 10.9,
      spinRate: 2686,
      altitude: 1500,
    });
    expect(headwind.carry).toBeLessThan(still.carry);
    expect(altitude.carry).toBeGreaterThan(still.carry);
  });

  it('loses spin through the flight', () => {
    const r = simulate({ ...base(), ballSpeed: 167 * MPH_TO_MS, launchAngle: 10.9, spinRate: 2686 });
    expect(r.landingSpin).toBeLessThan(r.launchSpin);
    expect(r.landingSpin).toBeGreaterThan(r.launchSpin * 0.7);
  });

  it('lower pressure lengthens the shot', () => {
    const standard = simulate({ ...base(), pressure: 101325 });
    const low = simulate({ ...base(), pressure: 95000 });
    expect(low.carry).toBeGreaterThan(standard.carry);
  });

  it('rough reduces the roll-out', () => {
    const fairway = simulate({ ...base(), surface: 'fairway' });
    const rough = simulate({ ...base(), surface: 'rough' });
    expect(rough.roll).toBeLessThan(fairway.roll);
    expect(rough.total).toBeLessThan(fairway.total);
  });

  it('retains more forward speed on shallower turf landings', () => {
    const fairway = SURFACES.fairway;
    expect(impactRetention(28, fairway)).toBeGreaterThan(impactRetention(48, fairway));
    expect(impactRetention(37.5, fairway)).toBeCloseTo(fairway.tangentialRetention, 6);
    expect(impactRetention(20, fairway)).toBe(impactRetention(25, fairway));
  });

  it('start direction sends the ball to the right', () => {
    const r = simulate({ ...base(), launchDirection: 5 });
    expect(r.side).toBeGreaterThan(10);
  });

  it('reports ground-contact and rest points consistently', () => {
    const r = simulate({ ...base() });
    expect(r.landing.z).toBe(0);
    expect(r.rest.z).toBe(0);
    expect(r.total).toBeGreaterThanOrEqual(r.carry);
    expect(r.roll).toBeCloseTo(r.total - r.carry, 6);
  });

  it('handles flat and downward launch angles at ground level', () => {
    for (const launchAngle of [0, -5]) {
      const r = simulate({ ...base(), launchAngle, spinRate: 0 });
      expect(r.flightTime).toBeLessThan(0.05);
      expect(Number.isFinite(r.total)).toBe(true);
      expect(r.total).toBeGreaterThanOrEqual(0);
    }
  });
});
