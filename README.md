# OptiTraj

A golf-ball flight laboratory: a physically grounded flight model, 3D trajectory
analysis, and carry/roll optimization in the browser.

**Live demo:** https://stuartfavretto.github.io/trajectory-optimizer/

![OptiTraj](public/favicon.svg)

## What it does

- Simulates a shot from ball speed, launch angle, launch direction, spin rate,
  and spin-axis tilt.
- Models wind, temperature, humidity, altitude, and sea-level pressure.
- Integrates the flight with fourth-order Runge–Kutta at a 1 ms step, detects
  ground contact by bisection, then resolves bounce and roll.
- Renders the full resulting trajectory statically in a Three.js scene, with
  broadcast, side, and top-down cameras selected from a combobox and a 3D
  optimal flight bounds overlay.
- Analyses club delivery (club speed, attack angle, dynamic loft, club loft)
  with a Ball Flight Optimizer panel: carry/total summary scores plus read-only
  comparison tracks that pair each metric's current value against its optimal
  window on a real value axis.
- Summarises carry, total, apex, flight time, and descent angle in a row of
  data cards.
- Groups setup in a shadcn sidebar with **Tour Presets** (Driver, 7 Iron,
  Pitching Wedge) and **Custom** tabs, shared **Advanced** conditions, and a
  footer to run or reset the simulation. Imperial / metric display units live
  behind the sidebar header gear menu.
- Uses a bottom dock to toggle the setup sidebar and results bar, switch tour
  presets, and — on phones — switch between full-screen trajectory and
  optimizer views with the layers menu.

## Physics model

The trajectory solves the three-dimensional translational equations of motion
for a spinning sphere:

```
m dv/dt = -½ ρ A C_D |v_rel| v_rel
        + ½ ρ A C_L |v_rel| (ω̂ × v_rel)
        + m g
```

where `v_rel = v − v_wind`. Drag acts along the relative wind; the Magnus force
is perpendicular to both the spin axis and the relative velocity, which is what
produces draw and fade from spin-axis tilt.

### Lift and drag

`C_D` and `C_L` come from the **GA-quad** fit documented by Golf Analytic and
fitted to 70 published TrackMan shots:

```
C_D(S) = 0.1445 + 0.8832 S − 0.7669 S²
C_L(S) = 0.0598 + 1.1721 S − 0.9573 S²
S = ω r / |v_rel|
```

`S` is clamped to the calibrated range `0 ≤ S ≤ 0.60`. At `S = 0.15` the fit
gives `C_D = 0.256` and `C_L = 0.165`, consistent with the Crabill et al. (2018)
LES results and the Bearman & Harvey (1976) wind-tunnel data.

### Spin decay

Spin decays with distance flown rather than time, following Smits & Smith
(1994):

```
dω/dt = −R₁ (ρ/ρ₀) (|v_rel| / r) ω
```

`R₁` defaults to `2 × 10⁻⁵` and is exposed in the advanced panel.

### Atmosphere and wind

- ISA temperature lapse, pressure, and density with a humidity correction.
- Sutherland's law for dynamic viscosity.
- Constant wind vector: `0°` is a headwind, `90°` is from the right, `180°` is
  a tailwind.

### Ground contact

- Ground crossing is found by bisection on the RK4 step.
- The normal impulse uses a coefficient of restitution; the tangential impulse
  uses Coulomb friction capped at the impulse that would stop slip.
- A descent-sensitive turf-retention factor and rolling resistance model the
  energy absorbed by the fairway, green, or rough. Shallower landings keep more
  forward speed, so lower-trajectory drives run out further than steep ones.
- Carry is the high-confidence output. Bounce and roll are deliberately
  semi-empirical and should be read as calibrated estimates.

## Ball flight optimizer

`src/physics/optimizer.ts` evaluates candidate dynamic-loft deliveries using the
app's own flight model (`simulate()`) and current atmospheric/wind/surface
settings, then compares the current shot against the winning delivery across six
compared metrics: **attack angle**, **spin loft**, **ball speed**, **launch angle**,
**spin rate**, and **apex height**.

- **Optimizer panel**: the summary compares current and optimal carry/total
  distances, and the six metric tracks use fixed-width optimal bands, a white
  current-value marker, and real axis tick labels. Optimizer rows are
  read-only.
- **Modes**:
  - **Driver**: `Carry` (maximises carry), `Total` (maximises carry + roll),
    and `Carry + total` (an equal blend of carry and total, `carry + 0.5 × roll`).
    Carry targets a higher launch and more spin; total trades some carry for a
    flatter landing and extra roll-out; the blended mode sits between them.
    Switching modes therefore changes the optimal launch, spin and apex windows.
  - **Iron / Wedge**: `High`, `Mid`, and `Low` trajectory windows (targeting
    attack angle and peak height windows for the player's club speed).
- **Published TrackMan anchors**: club delivery coefficients (`launchShare`,
  `spinK`, and `targetSmash`) are calibrated to TrackMan's published standard
  assumptions (Driver 94 mph / 0° attack / 15.6° dynamic loft → 137 mph, 13.6°,
  2,772 rpm; 6-iron 80 mph / −3.2° / 22.4° → 110.4 mph, 16.9°, 5,956 rpm;
  Pitching wedge 72 mph / −3.9° / 36.7° → 85.6 mph, 26.7°, 8,408 rpm) and the
  app's PGA Tour presets.
- **Model-derived estimate**: TrackMan's exact optimizer tables are proprietary.
  The windows and carry gains shown here are physically consistent estimates
  derived from OptiTraj's flight simulation rather than TrackMan's internal data.

## Validation

With the default sea-level atmosphere (20 °C, 50 % RH, no wind), the model
reproduces published PGA Tour TrackMan averages:

| Club | Ball speed | Launch | Spin | Carry (model) | Carry (published) |
| ---- | ---------: | -----: | ---: | ------------: | ----------------: |
| Driver | 167 mph | 10.9° | 2,686 rpm | 277.6 yd | 275.2 yd |
| 7-iron | 120 mph | 16.3° | 7,097 rpm | 167.3 yd | 172 yd |
| Pitching wedge | 102 mph | 24.2° | 9,304 rpm | 134.4 yd | 136 yd |

Driver apex is 34.0 yd, flight time 6.92 s, and descent angle 38.4°. The unit
tests in `tests/physics.test.ts` cover the atmosphere, vacuum range, Magnus
direction, step-size convergence, the benchmark shots, wind/altitude effects,
spin decay, and spin-axis curvature.

## Getting started

```bash
npm install
npm run dev      # Vite dev server
npm test         # physics unit tests
npm run build    # type-check and production build
npm run lint     # Oxlint
```

The frontend uses Tailwind CSS v4 and shadcn/ui. Theme tokens live in
`src/index.css`; add components with the shadcn CLI so they keep the project's
aliases and styling conventions.

## Conventions and limitations

- World axes: `+x` downrange, `+y` right, `+z` up.
- Positive spin-axis tilt curves the ball to the right (a fade).
- The model is translational with a spin state; it does not integrate the
  ball's attitude, nor does it model dimple geometry, Reynolds-number
  transitions, or aerodynamic torque beyond spin decay.
- Wind is constant with height, the ground is flat, and the atmosphere is
  steady. There is no rain, terrain, or Coriolis effect.
- No model of this kind is literally "100 % accurate"; the goal here is
  transparent, published coefficients and agreement with radar benchmarks.

## Layout

```
src/physics/   atmosphere, aerodynamics, forces, RK4, impact, simulation, optimizer
src/scene/     Three.js flight scene and React wrapper
src/ui/        setup sidebar and form, bottom dock, optimizer panel, results, display helpers
src/components/ui/  shadcn/ui components and the read-only MetricSlider extension
tests/         benchmark, optimizer, track, and behaviour tests
```
