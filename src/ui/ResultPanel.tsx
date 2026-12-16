import type { ShotResult } from '../physics/types';
import { Card, CardContent } from '@/components/ui/card';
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
    <Card
      size="sm"
      className="gap-1 rounded-xl bg-background/50 px-4 py-3 ring-white/5"
    >
      <span className="text-[0.68rem] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </span>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
          {value}
        </span>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
    </Card>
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
    <Card
      className="gap-4 rounded-none border-0 border-t border-white/6 bg-card px-4 py-4 ring-0 sm:px-5 sm:py-5"
      aria-label="Shot results"
    >
      <CardContent className="grid grid-cols-2 gap-2 px-0 *:last:col-span-2 sm:grid-cols-3 sm:*:last:col-span-1 xl:grid-cols-5">
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </CardContent>
    </Card>
  );
}
