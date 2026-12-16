import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from 'cn';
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
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SidebarContent, SidebarFooter } from '@/components/ui/sidebar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { speedUnit, tempUnit, type UnitSystem } from './display';
import { NumberField } from './NumberField';

export type SettingsTab = 'presets' | 'custom';

interface ShotFormProps {
  input: ShotInput;
  units: UnitSystem;
  presetId: string;
  dirty: boolean;
  tab: SettingsTab;
  onChange: (patch: Partial<ShotInput>) => void;
  onPreset: (preset: ClubPreset) => void;
  onTabChange: (tab: SettingsTab) => void;
  onSimulate: () => void;
  onReset: () => void;
}

const SURFACES: { id: SurfaceType; label: string }[] = [
  { id: 'fairway', label: 'Fairway' },
  { id: 'green', label: 'Green' },
  { id: 'rough', label: 'Rough' },
];

const PA_PER_INHG = 3386.389;

const CLUB_TYPES: ClubType[] = ['driver', 'iron', 'wedge'];

const SECTION_LABEL = 'mb-3 text-sm leading-none font-medium text-muted-foreground';
const TAB_TRIGGER =
  'h-8 rounded-[10px] text-sm font-medium text-muted-foreground shadow-none hover:text-foreground data-active:bg-card! data-active:text-foreground! data-active:shadow-none!';
const FIELD_GRID = 'grid grid-cols-2 gap-x-3 gap-y-4';

export function ShotForm({
  input,
  units,
  presetId,
  dirty,
  tab,
  onChange,
  onPreset,
  onTabChange,
  onSimulate,
  onReset,
}: ShotFormProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const surfaceId = useId();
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
      <SidebarContent className="gap-0 overflow-y-auto px-4 pt-4 pb-3">
        <Tabs
          value={tab}
          onValueChange={(value) => onTabChange(value as SettingsTab)}
          className="gap-4"
        >
          <TabsList aria-label="Setup mode" className="flex h-10 w-full rounded-[14px] bg-muted p-1 group-data-horizontal/tabs:h-10">
            <TabsTrigger value="presets" className={TAB_TRIGGER}>
              Tour Presets
            </TabsTrigger>
            <TabsTrigger value="custom" className={TAB_TRIGGER}>
              Custom
            </TabsTrigger>
          </TabsList>

          <TabsContent value="presets" className="outline-none">
            <RadioGroup
              value={presetId}
              onValueChange={(value) => {
                const preset = CLUB_PRESETS.find((entry) => entry.id === value);
                if (preset) onPreset(preset);
              }}
              aria-label="Tour presets"
              className="gap-4"
            >
              {CLUB_PRESETS.map((preset) => {
                const id = `preset-${preset.id}`;
                const checked = presetId === preset.id;
                return (
                  <FieldLabel
                    key={preset.id}
                    htmlFor={id}
                    className={cn(
                      'flex h-[52px] w-full cursor-pointer items-center gap-3 rounded-[10px] border px-4 py-0 text-base font-normal text-foreground transition-colors',
                      checked
                        ? 'border-[#f5f5f5]! bg-[#f5f5f5]/10!'
                        : 'border-border bg-transparent hover:bg-white/[0.03]',
                    )}
                  >
                    <RadioGroupItem
                      id={id}
                      value={preset.id}
                      className="border-[#3a3a3a]! bg-transparent! data-checked:border-[#f5f5f5]! data-checked:bg-[#f5f5f5]! data-checked:text-[#171717]! [&_[data-slot=radio-group-indicator]>span]:bg-card"
                    />
                    <span>{preset.name}</span>
                  </FieldLabel>
                );
              })}
            </RadioGroup>
          </TabsContent>

          <TabsContent value="custom" className="outline-none">
            <div className="flex flex-col gap-5">
              <FieldSet className="gap-0">
                <FieldLegend variant="label" className={SECTION_LABEL}>
                  Club family
                </FieldLegend>
                <Tabs
                  value={input.clubType}
                  onValueChange={(value) => onChange({ clubType: value as ClubType })}
                >
                  <TabsList
                    aria-label="Club family"
                    className="flex h-10 w-full rounded-[14px] bg-muted p-1 group-data-horizontal/tabs:h-10"
                  >
                    {CLUB_TYPES.map((type) => (
                      <TabsTrigger key={type} value={type} className={TAB_TRIGGER}>
                        {CLUB_TYPE_LABELS[type]}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </FieldSet>

              <FieldSet className="gap-0">
                <FieldLegend variant="label" className={SECTION_LABEL}>
                  Club delivery
                </FieldLegend>
                <FieldGroup className={FIELD_GRID}>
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

              <FieldSet className="gap-0">
                <FieldLegend variant="label" className={SECTION_LABEL}>
                  Launch conditions
                </FieldLegend>
                <FieldGroup className={FIELD_GRID}>
                  <NumberField
                    label="Ball speed"
                    value={input.ballSpeed * speedScale}
                    onChange={(value) =>
                      onChange({ ballSpeed: imperial ? value * MPH_TO_MS : value })
                    }
                    unit={speedUnit(units)}
                    min={imperial ? 60 : 27}
                    max={imperial ? 220 : 100}
                    step={1}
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
            </div>
          </TabsContent>
        </Tabs>

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="mt-2">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-10 w-full justify-between rounded-[10px] px-0 text-base font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              Advanced
              <ChevronDown
                data-icon="inline-end"
                className={cn('transition-transform', advancedOpen && 'rotate-180')}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-5 pt-3">
            <FieldSet className="gap-0">
              <FieldLegend variant="label" className={SECTION_LABEL}>
                Environment
              </FieldLegend>
              <FieldGroup className={FIELD_GRID}>
                <NumberField
                  label="Wind speed"
                  value={input.windSpeed * speedScale}
                  onChange={(value) =>
                    onChange({ windSpeed: imperial ? value * MPH_TO_MS : value })
                  }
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
                  onChange={(value) =>
                    onChange({ temperature: imperial ? F_TO_C(value) : value })
                  }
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

            <Field className="gap-1.5">
              <FieldLabel
                htmlFor={surfaceId}
                className="text-sm leading-none font-medium text-foreground"
              >
                Landing surface
              </FieldLabel>
              <Select
                value={input.surface}
                onValueChange={(value) => onChange({ surface: value as SurfaceType })}
              >
                <SelectTrigger
                  id={surfaceId}
                  aria-label="Landing surface"
                  className="h-8 w-full rounded-[10px] border-border bg-[#262626]/30 px-2.5 text-sm text-foreground shadow-none"
                >
                  <SelectValue>
                    {SURFACES.find((surface) => surface.id === input.surface)?.label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  sideOffset={4}
                  className="rounded-[10px] border border-border"
                >
                  <SelectGroup>
                    {SURFACES.map((surface) => (
                      <SelectItem key={surface.id} value={surface.id} textValue={surface.label}>
                        {surface.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <div className={FIELD_GRID}>
              <NumberField
                label="Spin decay R₁"
                value={input.spinDecayR1 * 1e5}
                onChange={(value) => onChange({ spinDecayR1: value * 1e-5 })}
                unit="×10⁻⁵"
                min={0}
                max={4}
                step={0.1}
              />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </SidebarContent>

      <SidebarFooter className="h-[88px] shrink-0 justify-center gap-2 px-2 py-2">
        <Button
          type="submit"
          className={cn(
            'h-8 w-full rounded-[10px] bg-[#fafafa] text-sm font-medium text-[#171717] shadow-none hover:bg-[#fafafa]/90',
            dirty && 'ring-2 ring-primary/70',
          )}
        >
          Run Simulation
        </Button>
        <span role="status" className="sr-only">
          {dirty ? 'Inputs changed — run the simulation' : ''}
        </span>
        <Button
          type="button"
          variant="secondary"
          onClick={onReset}
          className="h-8 w-full rounded-[10px] bg-secondary text-sm font-normal text-secondary-foreground shadow-none hover:bg-[#333335]"
        >
          Reset To Defaults
        </Button>
      </SidebarFooter>
    </form>
  );
}
