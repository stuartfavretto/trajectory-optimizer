import { useState } from 'react';
import { ChevronDown, Play, RotateCcw } from 'lucide-react';
import { CLUB_PRESETS, CLUB_TYPE_LABELS, type ClubPreset } from '../physics/presets';
import type { ClubType, ShotInput, SurfaceType } from '../physics/types';
import { C_TO_F, F_TO_C, FT_TO_M, M_TO_FT, MPH_TO_MS, MS_TO_MPH } from '../physics/units';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  FieldGroup,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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

const SECTION_LABEL =
  'mb-0 text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase data-[variant=label]:text-xs';
const PILL_ITEM =
  'h-8 rounded-full border-white/8 bg-background/40 px-3 text-xs text-muted-foreground shadow-none data-[state=on]:border-primary/50 data-[state=on]:bg-primary/15 data-[state=on]:text-primary data-[state=on]:hover:bg-primary/15 data-[state=on]:hover:text-primary';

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
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const imperial = units === 'imperial';
  const speedScale = imperial ? MS_TO_MPH : 1;
  const altitudeScale = imperial ? M_TO_FT : 1;
  const temperature = imperial ? C_TO_F(input.temperature) : input.temperature;
  const windUnit = speedUnit(units);
  const distUnit = imperial ? 'ft' : 'm';

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSimulate();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto px-4 py-4 sm:px-5">
        <FieldSet className="gap-3">
          <FieldLegend variant="label" className={SECTION_LABEL}>
            Tour presets
          </FieldLegend>
          <ToggleGroup
            type="single"
            value={presetId}
            onValueChange={(value) => {
              const preset = CLUB_PRESETS.find((entry) => entry.id === value);
              if (preset) onPreset(preset);
            }}
            variant="outline"
            size="sm"
            spacing={1}
            aria-label="Tour presets"
            className="flex flex-wrap justify-start gap-1.5"
          >
            {CLUB_PRESETS.map((preset) => (
              <ToggleGroupItem
                key={preset.id}
                value={preset.id}
                title={preset.detail}
                className={PILL_ITEM}
              >
                {preset.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        <FieldSet className="gap-4">
          <FieldLegend variant="label" className={SECTION_LABEL}>
            Club delivery
          </FieldLegend>
          <ToggleGroup
            type="single"
            value={input.clubType}
            onValueChange={(value) => {
              if (value) onChange({ clubType: value as ClubType });
            }}
            variant="outline"
            size="sm"
            spacing={1}
            aria-label="Club family"
            className="w-full rounded-full bg-muted p-1"
          >
            {CLUB_TYPES.map((type) => (
              <ToggleGroupItem
                key={type}
                value={type}
                className="h-8 flex-1 rounded-full border-0 bg-transparent text-xs text-muted-foreground shadow-none data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm"
              >
                {CLUB_TYPE_LABELS[type]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <FieldGroup className="grid grid-cols-2 items-end gap-3">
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
          </FieldGroup>
        </FieldSet>

        <FieldSet className="gap-4">
          <FieldLegend variant="label" className={SECTION_LABEL}>
            Launch conditions
          </FieldLegend>
          <FieldGroup className="grid grid-cols-2 items-end gap-3">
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
            />
          </FieldGroup>
        </FieldSet>

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-between px-0 text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase hover:bg-transparent hover:text-foreground"
            >
              Advanced
              <ChevronDown
                data-icon="inline-end"
                className={advancedOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-7 pt-3">
            <FieldSet className="gap-4">
              <FieldLegend variant="label" className={SECTION_LABEL}>
                Environment
              </FieldLegend>
              <FieldGroup className="grid grid-cols-2 items-end gap-3">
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
                />
              </FieldGroup>
            </FieldSet>

            <FieldSet className="gap-3">
              <FieldLegend variant="label" className={SECTION_LABEL}>
                Landing surface
              </FieldLegend>
              <Select
                value={input.surface}
                onValueChange={(value) => onChange({ surface: value as SurfaceType })}
              >
                <SelectTrigger
                  aria-label="Landing surface"
                  className="h-10 w-full rounded-lg border-white/10 bg-background/40 text-sm text-foreground"
                >
                  <SelectValue>
                    {SURFACES.find((surface) => surface.id === input.surface)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SURFACES.map((surface) => (
                    <SelectItem key={surface.id} value={surface.id} textValue={surface.label}>
                      <span className="flex flex-col">
                        <span className="font-medium">{surface.label}</span>
                        <span className="text-xs text-muted-foreground">{surface.hint}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldSet>
            <div className="flex flex-col gap-3">
              <NumberField
                label="Spin decay R₁"
                value={input.spinDecayR1 * 1e5}
                onChange={(value) => onChange({ spinDecayR1: value * 1e-5 })}
                unit="×10⁻⁵"
                min={0}
                max={4}
                step={0.1}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                GA-quad drag/lift coefficients · RK4 at 1 ms · ISA atmosphere with humidity ·
                Smits &amp; Smith distance-based spin decay. Bounce and roll are
                semi-empirical.
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Separator />
      <div className="flex flex-col gap-2.5 bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
        <Button type="submit" size="lg" className="h-11 w-full rounded-xl text-sm font-semibold">
          <Play data-icon="inline-start" />
          {dirty ? 'Simulate shot' : 'Re-run simulation'}
        </Button>
        {dirty && (
          <p role="status" className="text-center text-xs text-primary">
            Inputs changed — run the simulation
          </p>
        )}
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={onReset}
          className="h-11 w-full rounded-xl text-sm font-semibold"
        >
          <RotateCcw data-icon="inline-start" />
          Reset to defaults
        </Button>
      </div>
    </form>
  );
}
