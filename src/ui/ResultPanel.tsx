import type { ShotResult } from '../physics/types';
import {
  distanceFactor,
  distanceUnit,
  format,
  heightFactor,
  heightUnit,
  type UnitSystem,
} from './display';

interface ResultPanelProps {
  result: ShotResult;
  units: UnitSystem;
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-unit">{unit}</span>
    </div>
  );
}

export function ResultPanel({ result, units }: ResultPanelProps) {
  const unit = distanceUnit(units);
  const distance = (metres: number) => format(metres * distanceFactor(units), 0);
  const height = (metres: number) => format(metres * heightFactor(units), 0);

  const stats = [
    { label: 'Carry', value: distance(result.carry), unit },
    { label: 'Total', value: distance(result.total), unit },
    { label: 'Apex', value: height(result.apex), unit: heightUnit(units) },
    { label: 'Flight Time', value: format(result.flightTime, 2), unit: 's' },
    { label: 'Descent', value: format(result.descentAngle, 1), unit: '°' },
  ];

  return (
    <section className="results card" aria-label="Shot results">
      <div className="stat-cards">
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </div>
    </section>
  );
}
