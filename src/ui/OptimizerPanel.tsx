import {
  optimizerModesFor,
  type OptimizerMetric,
  type OptimizerMode,
  type OptimizerResult,
} from '../physics/optimizer';
import type { ShotInput } from '../physics/types';
import { distanceFactor, distanceUnit, format, type UnitSystem } from './display';
import { buildGauge, formatGaugeValue, METRIC_SPECS, type MetricSpec } from './gauge';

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

const MODE_HINTS: Record<OptimizerMode, string> = {
  carry: 'Maximise carry distance',
  total: 'Maximise carry plus roll',
  balanced: 'Balance carry and total',
  high: 'High trajectory window',
  mid: 'Mid trajectory window',
  low: 'Low trajectory window',
};

function withUnit(value: number, spec: MetricSpec, units: UnitSystem): string {
  const unit = spec.unit(units);
  return `${format(value, spec.digits)}${unit === '°' ? '' : ' '}${unit}`;
}

function MetricTrack({ metric, units }: { metric: OptimizerMetric; units: UnitSystem }) {
  const spec = METRIC_SPECS[metric.id];
  const view = buildGauge(metric, spec, units);
  const optimalText = `${format(view.low, spec.digits)}–${format(view.high, spec.digits)}${view.unit === '°' ? '' : ' '}${view.unit}`;
  const tooltip = `Current ${withUnit(view.current, spec, units)} · Optimal ${optimalText}`;

  return (
    <div className={`metric${metric.inRange ? ' ok' : ' off'}`} title={tooltip}>
      <span className="metric-label">{spec.short}</span>
      <div
        className="metric-plot"
        role="img"
        aria-label={`${spec.label}: current ${withUnit(view.current, spec, units)}, optimal ${optimalText}`}
      >
        <div className="metric-rail">
          <span
            className="metric-band"
            style={{ bottom: `${view.bandBottom}%`, height: `${Math.max(view.bandHeight, 1.5)}%` }}
          />
          {view.ticks.map((tick) => (
            <span
              key={tick.value}
              className="metric-tick"
              style={{ bottom: `${tick.percent}%` }}
            />
          ))}
        </div>
        <div className="metric-scale" aria-hidden="true">
          {view.ticks.map(
            (tick) =>
              !tick.occluded && (
                <span
                  key={tick.value}
                  className="metric-tick-label"
                  style={{ bottom: `${tick.percent}%` }}
                >
                  {tick.label}
                </span>
              ),
          )}
          <span className="metric-callout" style={{ bottom: `${view.currentPos}%` }}>
            {formatGaugeValue(view.current, spec)}
          </span>
        </div>
      </div>
      <span className="metric-unit">{view.unit}</span>
    </div>
  );
}

function gapText(metric: OptimizerMetric, units: UnitSystem): string {
  const spec = METRIC_SPECS[metric.id];
  const factor = spec.factor(units);
  const outside =
    metric.direction === 'high'
      ? metric.current - metric.bandHigh
      : metric.bandLow - metric.current;

  return `${spec.label} ${withUnit(Math.abs(outside) * factor, spec, units)} ${metric.direction}`;
}

export function OptimizerPanel({
  input,
  optimizer,
  units,
  mode,
  onModeChange,
}: OptimizerPanelProps) {
  const distUnit = distanceUnit(units);
  const distance = (metres: number) => format(metres * distanceFactor(units), 0);

  const carryGain = (optimizer.optimalCarry - optimizer.currentCarry) * distanceFactor(units);
  const totalGain = (optimizer.optimalTotal - optimizer.currentTotal) * distanceFactor(units);

  const showCarry = mode !== 'total';
  const showTotal = mode === 'total' || mode === 'balanced';
  const activeGain = mode === 'total' ? totalGain : carryGain;
  const activeMetricWord = mode === 'total' ? 'total' : 'carry';

  const modes = optimizerModesFor(input.clubType);

  const gaps = optimizer.gaps.slice(0, 2).map((metric) => gapText(metric, units));
  const gapPhrase =
    gaps.length === 0
      ? ''
      : gaps.length === 1
        ? gaps[0]
        : `${gaps[0]} and ${gaps[1][0].toLowerCase()}${gaps[1].slice(1)}`;
  const insight = optimizer.isOptimal
    ? gaps.length === 0
      ? 'Inside every optimal window — this flight is close to the best this club speed allows.'
      : `Optimal ${activeMetricWord} achieved — minor delivery drift isn't costing meaningful distance.`
    : `${gapPhrase}${
        activeGain > 0.5
          ? ` — costing about ${format(activeGain, 0)} ${distUnit} of ${activeMetricWord}.`
          : '.'
      }`;

  const gainLabel = (gain: number, optimal: boolean) =>
    optimal
      ? 'Optimal'
      : gain > 0.5
        ? `+${format(gain, 0)} ${distUnit} available`
        : Math.abs(gain) <= 0.5
          ? 'Already maximised'
          : `${format(gain, 0)} ${distUnit} carry trade`;

  return (
    <section className="optimizer card" aria-label="Ball flight optimizer">
      <header className="optimizer-head">
        <span className="optimizer-eyebrow">Ball flight optimizer</span>
        <div className="optimizer-modes" role="group" aria-label="Optimizer target">
          {modes.map((option) => (
            <button
              key={option}
              type="button"
              className={mode === option ? 'active' : ''}
              onClick={() => onModeChange(option)}
              aria-pressed={mode === option}
              title={MODE_HINTS[option]}
            >
              {MODE_LABELS[option]}
            </button>
          ))}
        </div>
      </header>

      <div className="optimizer-body">
        <div className={`optimizer-score${showCarry && showTotal ? '' : ' single'}`}>
          {showCarry && (
            <div className={`score${optimizer.carryOptimal ? ' optimal' : ''}`}>
              <span className="score-label">Carry</span>
              <div className="score-values">
                <span className="score-now">{distance(optimizer.currentCarry)}</span>
                <span className="score-arrow">→</span>
                <span className="score-opt">{distance(optimizer.optimalCarry)}</span>
                <span className="score-unit">{distUnit}</span>
              </div>
              <span className="score-delta">{gainLabel(carryGain, optimizer.carryOptimal)}</span>
            </div>
          )}
          {showTotal && (
            <div className={`score${optimizer.totalOptimal ? ' optimal' : ''}`}>
              <span className="score-label">Total</span>
              <div className="score-values">
                <span className="score-now">{distance(optimizer.currentTotal)}</span>
                <span className="score-arrow">→</span>
                <span className="score-opt">{distance(optimizer.optimalTotal)}</span>
                <span className="score-unit">{distUnit}</span>
              </div>
              <span className="score-delta">{gainLabel(totalGain, optimizer.totalOptimal)}</span>
            </div>
          )}
        </div>

        <div className="metric-tracks">
          {optimizer.metrics.map((metric) => (
            <MetricTrack key={metric.id} metric={metric} units={units} />
          ))}
        </div>

        <p className={`optimizer-insight${optimizer.isOptimal ? ' all-good' : ''}`}>{insight}</p>

        <div className="optimizer-legend">
          <span className="legend-item">
            <span className="legend-band" /> Optimal window
          </span>
          <span className="legend-item">
            <span className="legend-marker" /> This shot
          </span>
        </div>
      </div>
    </section>
  );
}
