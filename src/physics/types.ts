export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type SurfaceType = 'fairway' | 'green' | 'rough';

export type FlightPhase = 'flight' | 'bounce' | 'roll';

export type ClubType = 'driver' | 'iron' | 'wedge';

export interface ShotInput {
  /** Ball speed at launch, m/s */
  ballSpeed: number;
  /** Launch angle above the horizon, degrees */
  launchAngle: number;
  /** Launch direction, degrees. Positive is right of the target line. */
  launchDirection: number;
  /** Spin rate, rpm */
  spinRate: number;
  /** Spin-axis tilt, degrees. Positive tilts the axis and curves the ball right. */
  spinAxis: number;
  /** Club head speed at impact, m/s. */
  clubSpeed: number;
  /** Attack angle, degrees. Positive is upward. */
  attackAngle: number;
  /** Dynamic loft at impact, degrees. */
  dynamicLoft: number;
  /** Static club loft, degrees. */
  clubLoft: number;
  /** Club family used by the ball-flight optimizer. */
  clubType: ClubType;
  /** Wind speed, m/s */
  windSpeed: number;
  /** Wind direction, degrees. 0 = headwind, 90 = from the right, 180 = tailwind. */
  windDirection: number;
  /** Air temperature at ground level, degrees Celsius */
  temperature: number;
  /** Ground elevation above sea level, metres */
  altitude: number;
  /** Relative humidity, 0..1 */
  humidity: number;
  /** Sea-level pressure override, Pa. Defaults to 101325. */
  pressure?: number;
  surface: SurfaceType;
  /**
   * Spin-decay coefficient R1 in the Smits & Smith law
   * d(omega)/dt = -R1 * omega * U / r. Default 2e-5.
   */
  spinDecayR1: number;
  /** Optional air density override, kg/m^3. Used by tests and advanced users. */
  airDensityOverride?: number;
  /** Integration step, seconds. Defaults to 1 ms. */
  dt?: number;
}

export interface TrajectorySample {
  t: number;
  pos: Vec3;
  vel: Vec3;
  spin: Vec3;
  phase: FlightPhase;
}

export interface ShotResult {
  samples: TrajectorySample[];
  /** Horizontal distance to first ground contact, metres */
  carry: number;
  /** Horizontal distance to rest, metres */
  total: number;
  /** total - carry, metres */
  roll: number;
  /** Peak height during flight, metres */
  apex: number;
  /** Time to first ground contact, seconds */
  flightTime: number;
  /** Time until the ball comes to rest, seconds */
  totalTime: number;
  /** Descent angle below horizontal at first ground contact, degrees */
  descentAngle: number;
  /** Lateral offset at rest, metres. Positive is right. */
  side: number;
  /** Speed at first ground contact, m/s */
  landingSpeed: number;
  /** Spin at first ground contact, rpm */
  landingSpin: number;
  /** Initial speed, m/s */
  launchSpeed: number;
  /** Initial spin, rpm */
  launchSpin: number;
  /** Position at first ground contact */
  landing: Vec3;
  /** Position at rest */
  rest: Vec3;
  atmosphere: {
    density: number;
    pressure: number;
    temperature: number;
    viscosity: number;
    windSpeed: number;
    windDirection: number;
  };
}

export interface SurfaceProperties {
  /** Normal coefficient of restitution */
  restitution: number;
  /** Coulomb friction coefficient during impact */
  friction: number;
  /** Fraction of horizontal speed retained through a turf impact at a 37.5° descent. */
  tangentialRetention: number;
  /** How much retention changes for flatter or steeper landings. */
  descentRetention: number;
  /** Rolling resistance coefficient */
  rollingResistance: number;
}
