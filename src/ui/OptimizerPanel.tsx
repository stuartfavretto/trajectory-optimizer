import { SlidersHorizontal } from 'lucide-react';
import { cn } from 'cn';
import {
  optimizerModesFor,
  type OptimizerMetric,
  type OptimizerMode,
  type OptimizerResult,
} from '../physics/optimizer';
import type { ShotInput } from '../physics/types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { MetricSlider } from '@/components/ui/metric-slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { UnitToggle } from './UnitToggle';
import { distanceFactor, distanceUnit, format, type UnitSystem } from './display';
import {
  buildTrack,
  formatMetricValue,
  formatTrackValue,
  METRIC_SPECS,
} from './track';

interface OptimizerPanelProps {
  input: ShotInput;
  optimizer: OptimizerResult;
  units: UnitSystem;
  mode: OptimizerMode;
  onModeChange: (mode: OptimizerMode) => void;
  onUnitsChange: (units: UnitSystem) => void;
  onOpenSetup: () => void;
}

const MODE_LABELS: Record<OptimizerMode, string> = {
  carry: 'Carry',
  total: 'Total',
  balanced: 'Carry + total',
  high: 'High',
  mid: 'Mid',
  low: 'Low',
};

const MODE_HINTS: Record<OptimizerMode, string> = {
  carry: 'Maximise carry distance',
  total: 'Maximise carry plus roll',
  balanced: 'Balance carry and total',
  high: 'High trajectory window',
  mid: 'Mid trajectory window',
  low: 'Low trajectory window',
};

function MetricTrackRow({ metric, units }: { metric: OptimizerMetric; units: UnitSystem }) {
  const spec = METRIC_SPECS[metric.id];
  const view = buildTrack(metric, spec, units);
  const currentText = formatMetricValue(view.current, spec, units);
  const optimalText = `${formatTrackValue(view.low, spec)}–${formatMetricValue(view.high, spec, units)}`;
  const stateText = metric.inRange
    ? 'inside the optimal window'
    : `${metric.direction === 'high' ? 'above' : 'below'} the optimal window`;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-base font-normal tracking-tight text-foreground sm:text-[1.05rem]">
          {spec.label}
        </span>
        <span className="text-base font-medium tabular-nums text-foreground sm:text-[1.05rem]">
          {currentText}
        </span>
      </div>
      <div
        role="img"
        title={`Current ${currentText} · Optimal ${optimalText}`}
        aria-label={`${spec.label}: current ${currentText}, optimal ${optimalText}, ${stateText}`}
      >
        <MetricSlider
          marker={view.marker}
          bandStart={view.bandStart}
          bandEnd={view.bandEnd}
          inRange={metric.inRange}
        />
      </div>
      <div
        className="flex justify-between px-0.5 text-xs tabular-nums text-muted-foreground"
        aria-hidden="true"
      >
        {view.ticks.map((tick, index) => (
          <span key={index}>{formatTrackValue(tick, spec)}</span>
        ))}
      </div>
    </div>
  );
}

function ScoreColumn({
  label,
  current,
  optimal,
  unit,
  reached,
}: {
  label: string;
  current: string;
  optimal: string;
  unit: string;
  reached: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <span className="text-sm font-medium text-white/90 sm:text-base">{label}</span>
      <span className="mt-1.5 text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums text-white sm:text-6xl">
        {current}
      </span>
      <span
        className={cn(
          'mt-3 text-2xl leading-none font-medium tabular-nums text-white/90 sm:mt-4 sm:text-[1.8rem]',
          !reached && 'text-white/70',
        )}
      >
        {optimal}
      </span>
      <span className="mt-1.5 text-sm text-white/80 sm:text-base">{unit}</span>
    </div>
  );
}

export function OptimizerPanel({
  input,
  optimizer,
  units,
  mode,
  onModeChange,
  onUnitsChange,
  onOpenSetup,
}: OptimizerPanelProps) {
  const distUnit = distanceUnit(units);
  const distance = (metres: number) => format(metres * distanceFactor(units), 0);

  const carryGain = (optimizer.optimalCarry - optimizer.currentCarry) * distanceFactor(units);
  const totalGain = (optimizer.optimalTotal - optimizer.currentTotal) * distanceFactor(units);

  const showCarry = mode !== 'total';
  const showTotal = mode === 'total' || mode === 'balanced';
  const activeGain = mode === 'total' ? totalGain : carryGain;

  const modes = optimizerModesFor(input.clubType);

  const availableGain = Math.max(0, activeGain);
  const notOptimalStatus =
    availableGain > 0.5
      ? `Not Optimal · ${format(availableGain, 0)} ${distUnit} available`
      : 'Not Optimal · delivery outside optimal window';

  return (
    <Card
      className="gap-0 overflow-hidden rounded-none border-0 bg-card py-0 shadow-none"
      aria-label="Ball flight optimizer"
    >
      <CardHeader className="gap-4 px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
            Ball flight optimizer
          </CardTitle>
          <div className="flex items-center gap-1.5">
            <UnitToggle units={units} onUnitsChange={onUnitsChange} />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={onOpenSetup}
              aria-label="Open shot setup"
              title="Shot setup"
              className="rounded-full border-white/10 bg-background/40 xl:hidden"
            >
              <SlidersHorizontal />
            </Button>
          </div>
        </div>
        <ToggleGroup
          type="single"
          value={mode}
          onValueChange={(value) => {
            if (value) onModeChange(value as OptimizerMode);
          }}
          variant="outline"
          size="sm"
          spacing={1}
          aria-label="Optimizer target"
          className="w-full rounded-full bg-muted p-1"
        >
          {modes.map((option) => (
            <ToggleGroupItem
              key={option}
              value={option}
              title={MODE_HINTS[option]}
              className="h-8 flex-1 rounded-full border-0 bg-transparent px-2 text-xs font-medium text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary data-[state=on]:hover:text-primary-foreground"
            >
              {MODE_LABELS[option]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardHeader>

      <CardContent className="flex flex-col gap-7 px-4 pb-6 sm:px-6 sm:pb-7">
        <div
          className={cn(
            'relative overflow-hidden rounded-2xl border px-4 py-6 text-white shadow-lg transition-colors duration-300 sm:px-6',
            optimizer.isOptimal
              ? 'border-transparent bg-linear-to-b from-brand-from to-brand-to shadow-[0_20px_45px_-24px_rgba(228,92,20,0.9)]'
              : 'border-white/6 bg-secondary',
          )}
        >
          <div
            className={cn(
              'grid gap-6',
              showCarry && showTotal ? 'grid-cols-2' : 'mx-auto max-w-64 grid-cols-1',
            )}
          >
            {showCarry && (
              <ScoreColumn
                label="Carry Distance"
                current={distance(optimizer.currentCarry)}
                optimal={distance(optimizer.optimalCarry)}
                unit={distUnit}
                reached={optimizer.carryOptimal}
              />
            )}
            {showTotal && (
              <ScoreColumn
                label="Total Distance"
                current={distance(optimizer.currentTotal)}
                optimal={distance(optimizer.optimalTotal)}
                unit={distUnit}
                reached={optimizer.totalOptimal}
              />
            )}
          </div>
          {!optimizer.isOptimal && (
            <p className="mt-5 text-center text-sm text-white/60">{notOptimalStatus}</p>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {optimizer.metrics.map((metric) => (
            <MetricTrackRow key={metric.id} metric={metric} units={units} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
