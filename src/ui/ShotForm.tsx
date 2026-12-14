import { CLUB_PRESETS, CLUB_TYPE_LABELS, type ClubPreset } from '../physics/presets';
import type { ClubType, ShotInput, SurfaceType } from '../physics/types';
import { C_TO_F, F_TO_C, FT_TO_M, M_TO_FT, MPH_TO_MS, MS_TO_MPH } from '../physics/units';
import { speedUnit, tempUnit, type UnitSystem } from './display';
import { NumberField } from './NumberField';

interface ShotFormProps {
  input: ShotInput;
  units: UnitSystem;
  presetId: string;
  dirty: boolean;
  onChange: (patch: Partial<ShotInput>) => void;
  onPreset: (preset: ClubPreset) => void;
  onSimulate: () => void;
  onReset: () => void;
}

const SURFACES: { id: SurfaceType; label: string; hint: string }[] = [
  { id: 'fairway', label: 'Fairway', hint: 'Normal run-out' },
  { id: 'green', label: 'Green', hint: 'Soft, quick stop' },
  { id: 'rough', label: 'Rough', hint: 'Thick, short run' },
];

const PA_PER_INHG = 3386.389;

const CLUB_TYPES: ClubType[] = ['driver', 'iron', 'wedge'];

export function ShotForm({
  input,
  units,
  presetId,
  dirty,
  onChange,
  onPreset,
  onSimulate,
  onReset,
}: ShotFormProps) {
  const imperial = units === 'imperial';
  const speedScale = imperial ? MS_TO_MPH : 1;
  const altitudeScale = imperial ? M_TO_FT : 1;
  const temperature = imperial ? C_TO_F(input.temperature) : input.temperature;
  const windUnit = speedUnit(units);
  const distUnit = imperial ? 'ft' : 'm';

  return (
    <form
      className="form-body"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSimulate();
      }}
    >
      <div className="form-scroll">
      <section className="form-section">
        <div className="section-label">Tour presets</div>
        <div className="preset-chips">
          {CLUB_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`chip${presetId === preset.id ? ' active' : ''}`}
              title={preset.detail}
              onClick={() => onPreset(preset)}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </section>

      <section className="form-section">
        <div className="section-label">Club delivery</div>
        <div className="segmented club-types" role="group" aria-label="Club family">
          {CLUB_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={input.clubType === type ? 'active' : ''}
              onClick={() => onChange({ clubType: type })}
              aria-pressed={input.clubType === type}
            >
              <span>{CLUB_TYPE_LABELS[type]}</span>
            </button>
          ))}
        </div>
        <div className="field-grid">
          <NumberField
            label="Club speed"
            value={input.clubSpeed * speedScale}
            onChange={(value) =>
              onChange({ clubSpeed: imperial ? value * MPH_TO_MS : value })
            }
            unit={speedUnit(units)}
            min={imperial ? 40 : 18}
            max={imperial ? 150 : 67}
            step={1}
          />
          <NumberField
            label="Attack angle"
            value={input.attackAngle}
            onChange={(value) => onChange({ attackAngle: value })}
            unit="°"
            min={-12}
            max={8}
            step={0.1}
            hint="+ up"
          />
          <NumberField
            label="Dynamic loft"
            value={input.dynamicLoft}
            onChange={(value) => onChange({ dynamicLoft: value })}
            unit="°"
            min={0}
            max={70}
            step={0.1}
          />
          <NumberField
            label="Club loft"
            value={input.clubLoft}
            onChange={(value) => onChange({ clubLoft: value })}
            unit="°"
            min={4}
            max={64}
            step={0.5}
          />
        </div>
        <div className="derived-line">
          <span>Spin loft</span>
          <strong>{(input.dynamicLoft - input.attackAngle).toFixed(1)}°</strong>
        </div>
      </section>

      <section className="form-section">
        <div className="section-label">Launch conditions</div>
        <div className="field-grid">
          <NumberField
            label="Ball speed"
            value={input.ballSpeed * speedScale}
            onChange={(value) => onChange({ ballSpeed: imperial ? value * MPH_TO_MS : value })}
            unit={speedUnit(units)}
            min={imperial ? 60 : 27}
            max={imperial ? 220 : 100}
            step={1}
            wide
          />
          <NumberField
            label="Launch angle"
            value={input.launchAngle}
            onChange={(value) => onChange({ launchAngle: value })}
            unit="°"
            min={0}
            max={45}
            step={0.1}
          />
          <NumberField
            label="Start direction"
            value={input.launchDirection}
            onChange={(value) => onChange({ launchDirection: value })}
            unit="°"
            min={-45}
            max={45}
            step={0.1}
          />
          <NumberField
            label="Spin rate"
            value={input.spinRate}
            onChange={(value) => onChange({ spinRate: value })}
            unit="rpm"
            min={0}
            max={12000}
            step={1}
          />
          <NumberField
            label="Spin-axis tilt"
            value={input.spinAxis}
            onChange={(value) => onChange({ spinAxis: value })}
            unit="°"
            min={-30}
            max={30}
            step={0.1}
            hint="+ curves right"
          />
        </div>
      </section>

      <section className="form-section">
        <div className="section-label">Environment</div>
        <div className="field-grid">
          <NumberField
            label="Wind speed"
            value={input.windSpeed * speedScale}
            onChange={(value) => onChange({ windSpeed: imperial ? value * MPH_TO_MS : value })}
            unit={windUnit}
            min={0}
            max={imperial ? 45 : 20}
            step={1}
          />
          <NumberField
            label="Wind from"
            value={input.windDirection}
            onChange={(value) => onChange({ windDirection: value })}
            unit="°"
            min={0}
            max={360}
            step={5}
            hint="0° head · 90° right"
          />
          <NumberField
            label="Temperature"
            value={temperature}
            onChange={(value) => onChange({ temperature: imperial ? F_TO_C(value) : value })}
            unit={tempUnit(units)}
            min={imperial ? 20 : -10}
            max={imperial ? 115 : 46}
            step={1}
          />
          <NumberField
            label="Altitude"
            value={input.altitude * altitudeScale}
            onChange={(value) =>
              onChange({ altitude: imperial ? value * FT_TO_M : value })
            }
            unit={distUnit}
            min={imperial ? -500 : -150}
            max={imperial ? 10000 : 3000}
            step={50}
          />
          <NumberField
            label="Humidity"
            value={input.humidity * 100}
            onChange={(value) => onChange({ humidity: value / 100 })}
            unit="%"
            min={0}
            max={100}
            step={1}
          />
          <NumberField
            label="Pressure"
            value={
              imperial
                ? (input.pressure ?? 101325) / PA_PER_INHG
                : (input.pressure ?? 101325) / 100
            }
            onChange={(value) =>
              onChange({ pressure: imperial ? value * PA_PER_INHG : value * 100 })
            }
            unit={imperial ? 'inHg' : 'hPa'}
            min={imperial ? 25 : 850}
            max={imperial ? 35 : 1080}
            step={imperial ? 0.01 : 1}
            decimals={imperial ? 2 : 0}
            hint="sea level"
          />
        </div>
      </section>

      <section className="form-section">
        <div className="section-label">Landing surface</div>
        <div className="segmented" role="group" aria-label="Landing surface">
          {SURFACES.map((surface) => (
            <button
              key={surface.id}
              type="button"
              className={input.surface === surface.id ? 'active' : ''}
              onClick={() => onChange({ surface: surface.id })}
              aria-pressed={input.surface === surface.id}
            >
              <span>{surface.label}</span>
              <small>{surface.hint}</small>
            </button>
          ))}
        </div>
      </section>

      <details className="advanced">
        <summary>Advanced model</summary>
        <div className="advanced-body">
          <NumberField
            label="Spin decay R₁"
            value={input.spinDecayR1 * 1e5}
            onChange={(value) => onChange({ spinDecayR1: value * 1e-5 })}
            unit="×10⁻⁵"
            min={0}
            max={4}
            step={0.1}
          />
          <p className="model-note">
            GA-quad drag/lift coefficients · RK4 at 1 ms · ISA atmosphere with
            humidity · Smits &amp; Smith distance-based spin decay. Bounce and
            roll are semi-empirical.
          </p>
        </div>
      </details>
      </div>

      <div className="form-actions">
        <button type="submit" className="simulate">
          <span className="simulate-icon" aria-hidden="true">
            ▶
          </span>
          {dirty ? 'Simulate shot' : 'Re-run simulation'}
        </button>
        {dirty && <div className="dirty-note">Inputs changed — run the simulation</div>}
        <button type="button" className="reset" onClick={onReset}>
          Reset to defaults
        </button>
      </div>
    </form>
  );
}
