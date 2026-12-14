export const MPH_TO_MS = 0.44704;
export const MS_TO_MPH = 1 / MPH_TO_MS;
export const YD_TO_M = 0.9144;
export const M_TO_YD = 1 / YD_TO_M;
export const FT_TO_M = 0.3048;
export const M_TO_FT = 1 / FT_TO_M;
export const IN_TO_M = 0.0254;

export const RPM_TO_RADS = (2 * Math.PI) / 60;
export const RADS_TO_RPM = 60 / (2 * Math.PI);

export const C_TO_F = (c: number) => (c * 9) / 5 + 32;
export const F_TO_C = (f: number) => ((f - 32) * 5) / 9;
