import type { ShotResult } from '../physics/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <Card
      className="h-[132px] w-[176px] shrink-0 items-center justify-center gap-1 rounded-[14px] bg-card p-4 text-center shadow-none ring-0"
      aria-label={`${label}: ${value} ${unit}`}
    >
      <CardHeader className="flex w-full flex-col items-center gap-1 p-0">
        <CardDescription className="text-base leading-6 font-normal whitespace-nowrap text-foreground">
          {label}
        </CardDescription>
        <CardTitle className="text-[48px] leading-none font-normal tracking-[-0.02em] tabular-nums text-foreground">
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 text-sm leading-5 text-muted-foreground">
        {unit}
      </CardContent>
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
      className="h-[164px] w-full shrink-0 gap-0 rounded-none border-0 bg-background py-0 shadow-none ring-0"
      aria-label="Shot results"
    >
      <CardContent className="flex h-full flex-row gap-4 overflow-x-auto px-4 py-4">
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </CardContent>
    </Card>
  );
}
