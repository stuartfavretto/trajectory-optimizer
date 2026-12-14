import { simulate } from './simulate';
import type { ClubType, ShotInput, ShotResult } from './types';
import { DEG } from './constants';
import { FT_TO_M, MPH_TO_MS, MS_TO_MPH, YD_TO_M } from './units';

export type OptimizerMode = 'carry' | 'total' | 'balanced' | 'high' | 'mid' | 'low';

export type TrajectoryMode = 'high' | 'mid' | 'low';

export type OptimizerMetricId =
  | 'attackAngle'
  | 'spinLoft'
  | 'ballSpeed'
  | 'launchAngle'
  | 'spinRate'
  | 'height';

export interface OptimizerMetric {
  id: OptimizerMetricId;
  /** Current shot value in SI units (degrees, m/s, rpm, metres). */
  current: number;
  /** Centre of the optimal window in the same units. */
  optimal: number;
  bandLow: number;
  bandHigh: number;
  inRange: boolean;
  direction: 'high' | 'low' | null;
  /** How far outside the window, normalised by the window half-width. */
  severity: number;
}

export interface OptimalBounds {
  lower: ShotResult;
  upper: ShotResult;
}

export interface OptimizerResult {
  mode: OptimizerMode;
  currentCarry: number;
  optimalCarry: number;
  currentTotal: number;
  optimalTotal: number;
  metrics: OptimizerMetric[];
  /** Out-of-window metrics, worst first. */
  gaps: OptimizerMetric[];
  optimalInput: ShotInput;
  optimalResult: ShotResult;
  optimalBounds: OptimalBounds;
  carryOptimal: boolean;
  totalOptimal: boolean;
  isOptimal: boolean;
  optimalAttackAngle: number;
  optimalDynamicLoft: number;
  optimalSpinLoft: number;
}

interface ClubModel {
  /** Share of launch angle explained by dynamic loft (the rest is attack angle). */
  launchShare: number;
  /** rpm per mph of club speed per unit of sin(spin loft). */
  spinK: number;
  /** Best realistic ball speed per mph of club speed. */
  targetSmash: number;
  /** Target attack angle for trajectory modes; null keeps the player's attack. */
  attackTarget: Record<TrajectoryMode, number> | null;
  /** Peak height in feet per mph of ball speed. */
  apexPerMph: number;
  /** Optimal-window tolerances. */
  tolerance: {
    attack: number;
    spinLoft: number;
    ballSpeedMph: number;
    launch: number;
    spinPct: number;
    heightPct: number;
  };
}

const CLUB_MODELS: Record<ClubType, ClubModel> = {
  driver: {
    launchShare: 0.87,
    spinK: 93.7,
    targetSmash: 1.478,
    attackTarget: null,
    apexPerMph: 0.6,
    tolerance: {
      attack: 1.5,
      spinLoft: 2,
      ballSpeedMph: 2,
      launch: 1.5,
      spinPct: 0.08,
      heightPct: 0.08,
    },
  },
  iron: {
    launchShare: 0.785,
    spinK: 172.5,
    targetSmash: 1.333,
    attackTarget: { high: -1.7, mid: -3.2, low: -4.7 },
    apexPerMph: 0.78,
    tolerance: {
      attack: 1.5,
      spinLoft: 2,
      ballSpeedMph: 2,
      launch: 1.5,
      spinPct: 0.08,
      heightPct: 0.08,
    },
  },
  wedge: {
    launchShare: 0.754,
    spinK: 172.3,
    targetSmash: 1.229,
    attackTarget: { high: -2.4, mid: -3.9, low: -5.4 },
    apexPerMph: 0.9,
    tolerance: {
      attack: 1.5,
      spinLoft: 2,
      ballSpeedMph: 2,
      launch: 1.5,
      spinPct: 0.08,
      heightPct: 0.08,
    },
  },
};

const COARSE_STEPS = 17;
const REFINE_STEPS = 9;
const COARSE_DT = 0.004;
const REFINE_DT = 0.002;
const OPTIMAL_DISTANCE_TOLERANCE_M = 2 * YD_TO_M;
const SLIGHT_GAP_SEVERITY_MAX = 1.0;

const TRAJECTORY_HEIGHT_FACTOR: Record<TrajectoryMode, number> = {
  high: 1.15,
  mid: 1,
  low: 0.85,
};

const isTrajectoryMode = (mode: OptimizerMode): mode is TrajectoryMode =>
  mode === 'high' || mode === 'mid' || mode === 'low';

export const optimizerModesFor = (clubType: ClubType): OptimizerMode[] =>
  clubType === 'driver' ? ['carry', 'total', 'balanced'] : ['high', 'mid', 'low'];

export const defaultOptimizerMode = (clubType: ClubType): OptimizerMode =>
  clubType === 'driver' ? 'carry' : 'mid';

export interface Delivery {
  dynamicLoft: number;
  attackAngle: number;
  spinLoft: number;
  launch: number;
  spin: number;
  ballSpeed: number;
}

function clubModel(clubType: ClubType): ClubModel {
  return CLUB_MODELS[clubType];
}

function targetAttackAngle(input: ShotInput, mode: OptimizerMode, model: ClubModel): number {
  if (!model.attackTarget) return input.attackAngle;
  return model.attackTarget[isTrajectoryMode(mode) ? mode : 'mid'];
}

function targetApexFeet(input: ShotInput, mode: OptimizerMode, model: ClubModel): number {
  const ballSpeedMph = input.clubSpeed * MS_TO_MPH * model.targetSmash;
  const trajectory = isTrajectoryMode(mode) ? mode : 'mid';
  return ballSpeedMph * model.apexPerMph * TRAJECTORY_HEIGHT_FACTOR[trajectory];
}

export function deliveryFor(
  input: ShotInput,
  dynamicLoft: number,
  attackAngle: number,
  ballSpeed?: number,
): Delivery {
  const model = clubModel(input.clubType);
  const spinLoft = Math.max(0, Math.min(70, dynamicLoft - attackAngle));
  const launch = model.launchShare * dynamicLoft + (1 - model.launchShare) * attackAngle;
  const spin = model.spinK * (input.clubSpeed * MS_TO_MPH) * Math.sin(spinLoft * DEG);
  const speed = ballSpeed ?? model.targetSmash * input.clubSpeed;

  return {
    dynamicLoft,
    attackAngle,
    spinLoft,
    launch,
    spin: Math.max(0, spin),
    ballSpeed: speed,
  };
}

function candidateInput(
  input: ShotInput,
  delivery: Delivery,
  dt: number | undefined,
): ShotInput {
  return {
    ...input,
    ballSpeed: delivery.ballSpeed,
    launchAngle: delivery.launch,
    launchDirection: 0,
    spinRate: delivery.spin,
    spinAxis: 0,
    attackAngle: delivery.attackAngle,
    dynamicLoft: delivery.dynamicLoft,
    dt,
  };
}

function score(result: ShotResult, mode: OptimizerMode, apexTargetFt: number): number {
  if (mode === 'total') return result.total;
  if (mode === 'balanced') return result.carry + 0.5 * result.roll;

  if (isTrajectoryMode(mode)) {
    const apexFt = result.apex / FT_TO_M;
    const missFt = Math.max(0, Math.abs(apexFt - apexTargetFt) - 4);
    return result.carry - missFt * 0.35 * YD_TO_M;
  }

  return result.carry;
}

interface Candidate {
  dynamicLoft: number;
  delivery: Delivery;
  result: ShotResult;
  score: number;
}

function evaluate(
  input: ShotInput,
  dynamicLoft: number,
  attackAngle: number,
  mode: OptimizerMode,
  apexTargetFt: number,
  dt: number,
): Candidate {
  const delivery = deliveryFor(input, dynamicLoft, attackAngle);
  const result = simulate(candidateInput(input, delivery, dt));
  return {
    dynamicLoft,
    delivery,
    result,
    score: score(result, mode, apexTargetFt),
  };
}

function bestOf(candidates: Candidate[]): Candidate {
  let best = candidates[0];
  for (const candidate of candidates) {
    if (candidate.score > best.score) best = candidate;
  }
  return best;
}

function metric(
  id: OptimizerMetricId,
  current: number,
  optimal: number,
  halfWidth: number,
): OptimizerMetric {
  const bandLow = optimal - halfWidth;
  const bandHigh = optimal + halfWidth;
  const outside =
    current > bandHigh ? current - bandHigh : current < bandLow ? bandLow - current : 0;
  const severity = outside / Math.max(halfWidth, 1e-6);

  return {
    id,
    current,
    optimal,
    bandLow,
    bandHigh,
    inRange: outside === 0,
    direction: outside === 0 ? null : current > bandHigh ? 'high' : 'low',
    severity,
  };
}

/**
 * Find the best realistic delivery for the current club speed and shot
 * environment, then compare the measured shot against it. The search runs the
 * same flight model as the rest of the app; the club coefficients are anchored
 * to TrackMan's published standard assumptions.
 */
export function optimizeShot(
  input: ShotInput,
  result: ShotResult,
  mode: OptimizerMode,
): OptimizerResult {
  const model = clubModel(input.clubType);
  const attack = targetAttackAngle(input, mode, model);
  const apexTargetFt = targetApexFeet(input, mode, model);
  const low = Math.max(4, input.clubLoft - 14);
  const high = Math.min(62, input.clubLoft + 10);

  const coarse: Candidate[] = [];
  for (let i = 0; i < COARSE_STEPS; i++) {
    const loft = low + ((high - low) * i) / (COARSE_STEPS - 1);
    coarse.push(evaluate(input, loft, attack, mode, apexTargetFt, COARSE_DT));
  }
  const coarseBest = bestOf(coarse);
  const span = (high - low) / (COARSE_STEPS - 1);

  const fine: Candidate[] = [];
  for (let i = 0; i < REFINE_STEPS; i++) {
    const loft = Math.max(
      low,
      Math.min(high, coarseBest.dynamicLoft - span + (2 * span * i) / (REFINE_STEPS - 1)),
    );
    fine.push(evaluate(input, loft, attack, mode, apexTargetFt, REFINE_DT));
  }
  const best = bestOf(fine);

  const optimalInput = candidateInput(input, best.delivery, undefined);
  const optimalResult = simulate(optimalInput);

  const currentSpinLoft = input.dynamicLoft - input.attackAngle;
  const ballSpeedTolerance = model.tolerance.ballSpeedMph * MPH_TO_MS;
  const spinTolerance = Math.max(best.delivery.spin * model.tolerance.spinPct, 150);
  const heightTolerance = Math.max(
    optimalResult.apex * model.tolerance.heightPct,
    3 * FT_TO_M,
  );

  const metrics: OptimizerMetric[] = [
    metric('attackAngle', input.attackAngle, attack, model.tolerance.attack),
    metric('spinLoft', currentSpinLoft, best.delivery.spinLoft, model.tolerance.spinLoft),
    metric('ballSpeed', result.launchSpeed, best.delivery.ballSpeed, ballSpeedTolerance),
    metric('launchAngle', input.launchAngle, best.delivery.launch, model.tolerance.launch),
    metric('spinRate', result.launchSpin, best.delivery.spin, spinTolerance),
    metric('height', result.apex, optimalResult.apex, heightTolerance),
  ];

  const gaps = metrics.filter((entry) => !entry.inRange).sort((a, b) => b.severity - a.severity);

  const lowerDelivery: Delivery = {
    ...best.delivery,
    launch: Math.max(2, best.delivery.launch - model.tolerance.launch),
    spin: Math.max(0, best.delivery.spin * (1 + model.tolerance.spinPct * 0.5)),
    ballSpeed: Math.max(10, best.delivery.ballSpeed - ballSpeedTolerance * 0.5),
  };
  const upperDelivery: Delivery = {
    ...best.delivery,
    launch: Math.min(55, best.delivery.launch + model.tolerance.launch),
    spin: Math.max(0, best.delivery.spin * (1 - model.tolerance.spinPct * 0.5)),
    ballSpeed: best.delivery.ballSpeed + ballSpeedTolerance * 0.5,
  };
  const optimalBounds: OptimalBounds = {
    lower: simulate(candidateInput(input, lowerDelivery, undefined)),
    upper: simulate(candidateInput(input, upperDelivery, undefined)),
  };

  const noSevereGaps = gaps.every((entry) => entry.severity <= SLIGHT_GAP_SEVERITY_MAX);
  const carryOptimal =
    noSevereGaps && optimalResult.carry - result.carry <= OPTIMAL_DISTANCE_TOLERANCE_M;
  const totalOptimal =
    noSevereGaps && optimalResult.total - result.total <= OPTIMAL_DISTANCE_TOLERANCE_M;
  const isOptimal =
    mode === 'total'
      ? totalOptimal
      : mode === 'balanced'
        ? carryOptimal && totalOptimal
        : carryOptimal;

  return {
    mode,
    currentCarry: result.carry,
    optimalCarry: optimalResult.carry,
    currentTotal: result.total,
    optimalTotal: optimalResult.total,
    metrics,
    gaps,
    optimalInput,
    optimalResult,
    optimalBounds,
    carryOptimal,
    totalOptimal,
    isOptimal,
    optimalAttackAngle: attack,
    optimalDynamicLoft: best.dynamicLoft,
    optimalSpinLoft: best.delivery.spinLoft,
  };
}
