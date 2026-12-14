/**
 * Golf-ball lift and drag coefficients.
 *
 * "GA-quad" fit, documented in Golf Analytic (Caleb Bradberry, 2026) and
 * fitted to 70 published TrackMan shots: the PGA and LPGA tour averages plus
 * TrackMan's driver-optimiser rows. The same source validates the model
 * against TrackMan's published carries (driver within ~1 yard, 7-iron within
 * ~6 yards, with the iron/wedge shortfall attributed to the S cap).
 *
 *   C_D(S) = 0.1445 + 0.8832 S - 0.7669 S^2
 *   C_L(S) = 0.0598 + 1.1721 S - 0.9573 S^2
 *
 * S = omega r / U is capped at 0.60, the limit of the calibrated range.
 * Cross-checks: at S = 0.15, Crabill et al. (2018) LES gives C_D = 0.256,
 * C_L = 0.165; Bearman & Harvey (1976) give about 0.28 / 0.18.
 */
const SPIN_CAP = 0.6;

export interface AeroCoefficients {
  cd: number;
  cl: number;
}

export function aeroCoefficients(spinRatio: number): AeroCoefficients {
  const s = Math.min(Math.max(spinRatio, 0), SPIN_CAP);
  return {
    cd: 0.1445 + 0.8832 * s - 0.7669 * s * s,
    cl: 0.0598 + 1.1721 * s - 0.9573 * s * s,
  };
}

/** Exposed for diagnostics and the assumptions panel. */
export const SPIN_PARAMETER_CAP = SPIN_CAP;
