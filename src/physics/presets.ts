import type { ClubType, ShotInput } from './types';
import { MPH_TO_MS } from './units';

export const DEFAULT_INPUT: ShotInput = {
  ballSpeed: 167 * MPH_TO_MS,
  launchAngle: 10.9,
  launchDirection: 0,
  spinRate: 2686,
  spinAxis: 0,
  clubSpeed: 113 * MPH_TO_MS,
  attackAngle: -0.9,
  dynamicLoft: 13.8,
  clubLoft: 9,
  clubType: 'driver',
  windSpeed: 0,
  windDirection: 0,
  temperature: 20,
  altitude: 0,
  humidity: 0.5,
  surface: 'fairway',
  spinDecayR1: 2e-5,
};

export function createDefaultInput(): ShotInput {
  return { ...DEFAULT_INPUT };
}

export interface ClubPreset {
  id: string;
  name: string;
  detail: string;
  ballSpeedMph: number;
  launchAngle: number;
  spinRate: number;
  clubSpeedMph: number;
  attackAngle: number;
  dynamicLoft: number;
  clubLoft: number;
  clubType: ClubType;
}

export const CLUB_TYPE_LABELS: Record<ClubType, string> = {
  driver: 'Driver',
  iron: 'Iron',
  wedge: 'Wedge',
};

/** PGA Tour launch-condition averages (TrackMan). */
export const CLUB_PRESETS: ClubPreset[] = [
  {
    id: 'driver',
    name: 'Driver',
    detail: '167 mph · 10.9° · 2,686 rpm',
    ballSpeedMph: 167,
    launchAngle: 10.9,
    spinRate: 2686,
    clubSpeedMph: 113,
    attackAngle: -0.9,
    dynamicLoft: 13.8,
    clubLoft: 9,
    clubType: 'driver',
  },
  {
    id: 'seven-iron',
    name: '7 Iron',
    detail: '120 mph · 16.3° · 7,097 rpm',
    ballSpeedMph: 120,
    launchAngle: 16.3,
    spinRate: 7097,
    clubSpeedMph: 90,
    attackAngle: -3.2,
    dynamicLoft: 24,
    clubLoft: 34,
    clubType: 'iron',
  },
  {
    id: 'wedge',
    name: 'Pitching Wedge',
    detail: '102 mph · 24.2° · 9,304 rpm',
    ballSpeedMph: 102,
    launchAngle: 24.2,
    spinRate: 9304,
    clubSpeedMph: 83,
    attackAngle: -3.9,
    dynamicLoft: 36.7,
    clubLoft: 47,
    clubType: 'wedge',
  },
];
