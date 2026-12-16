import { cn } from 'cn';
import {
  optimizerModesFor,
  type OptimizerMetric,
  type OptimizerMode,
  type OptimizerResult,
} from '../physics/optimizer';
import type { ShotInput } from '../physics/types';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MetricSlider } from '@/components/ui/metric-slider';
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
}

const MODE_LABELS: Record<OptimizerMode, string> = {
  carry: 'Carry',
  total: 'Total',
  balanced: 'Carry + total',
  high: 'High',
  mid: 'Mid',
  low: 'Low',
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
    <div className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <span className="text-base leading-5 font-normal text-foreground">
          {spec.label}
        </span>
        <span className="text-base leading-5 font-normal tabular-nums text-foreground">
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
        className="flex justify-between px-0.5 pt-1 text-xs leading-4 tabular-nums text-muted-foreground"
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
  reached,
  highlighted,
}: {
  label: string;
  current: string;
  optimal: string;
  reached: boolean;
  highlighted: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <span
        className={cn(
          'text-base leading-5 font-normal',
          highlighted ? 'text-white/90' : 'text-foreground',
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          'text-[48px] leading-none font-normal tracking-[-0.02em] tabular-nums',
          highlighted ? 'text-white' : 'text-foreground',
        )}
      >
        {current}
      </span>
      <span
        className={cn(
          'text-[30px] leading-none font-normal tabular-nums',
          highlighted
            ? reached
              ? 'text-white/90'
              : 'text-white/70'
            : 'text-muted-foreground',
        )}
      >
        {optimal}
      </span>
    </div>
  );
}

export function OptimizerPanel({
  input,
  optimizer,
  units,
  mode,
  onModeChange,
}: OptimizerPanelProps) {
  const distUnit = distanceUnit(units);
  const distanceLabel = units === 'imperial' ? 'yds' : 'm';
  const distance = (metres: number) => format(metres * distanceFactor(units), 0);

  const carryGain = (optimizer.optimalCarry - optimizer.currentCarry) * distanceFactor(units);
  const totalGain = (optimizer.optimalTotal - optimizer.currentTotal) * distanceFactor(units);

  const showCarry = mode !== 'total';
  const showTotal = mode === 'total' || mode === 'balanced';
  const activeGain = mode === 'total' ? totalGain : carryGain;

  const modes = optimizerModesFor(input.clubType);

  const availableGain = Math.max(0, activeGain);
  const statusText = optimizer.isOptimal
    ? 'Optimal'
    : availableGain > 0.5
      ? `Not Optimal · ${format(availableGain, 0)} ${distUnit} available`
      : 'Not Optimal · delivery outside optimal window';

  return (
    <Card
      className="min-h-full gap-0 rounded-none border-0 bg-background py-0 shadow-none ring-0"
      aria-label="Ball flight optimizer"
    >
      <CardContent className="flex flex-col gap-2.5 p-4">
        <div className="flex items-center">
          <Select
            value={mode}
            onValueChange={(value) => onModeChange(value as OptimizerMode)}
          >
            <SelectTrigger
              size="sm"
              aria-label="Optimizer target"
              className="w-[150px] rounded-[10px] border-border bg-[#262626]/30 px-3 text-sm font-normal text-foreground shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              sideOffset={4}
              className="rounded-[10px] border border-border"
            >
              <SelectGroup>
                {modes.map((option) => (
                  <SelectItem key={option} value={option}>
                    {MODE_LABELS[option]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div
          className={cn(
            'flex flex-col items-center gap-2 rounded-[8px] p-4 text-center transition-colors duration-300',
            optimizer.isOptimal
              ? 'bg-linear-to-b from-brand-from to-brand-to text-white shadow-[0_20px_45px_-24px_rgba(228,92,20,0.9)]'
              : 'bg-secondary',
          )}
        >
          <div
            className={
              showCarry && showTotal
                ? 'grid w-full grid-cols-2 gap-4'
                : 'flex w-full justify-center'
            }
          >
            {showCarry && (
              <ScoreColumn
                label={`Carry Distance (${distanceLabel})`}
                current={distance(optimizer.currentCarry)}
                optimal={distance(optimizer.optimalCarry)}
                reached={optimizer.carryOptimal}
                highlighted={optimizer.isOptimal}
              />
            )}
            {showTotal && (
              <ScoreColumn
                label={`Total Distance (${distanceLabel})`}
                current={distance(optimizer.currentTotal)}
                optimal={distance(optimizer.optimalTotal)}
                reached={optimizer.totalOptimal}
                highlighted={optimizer.isOptimal}
              />
            )}
          </div>
          <p
            className={cn(
              'text-sm leading-5',
              optimizer.isOptimal ? 'text-white/75' : 'text-muted-foreground',
            )}
          >
            {statusText}
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {optimizer.metrics.map((metric) => (
            <MetricTrackRow key={metric.id} metric={metric} units={units} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
