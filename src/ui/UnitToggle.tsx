import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { UnitSystem } from './display';

export function UnitToggle({
  units,
  onUnitsChange,
}: {
  units: UnitSystem;
  onUnitsChange: (units: UnitSystem) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      value={units}
      onValueChange={(value) => {
        if (value) onUnitsChange(value as UnitSystem);
      }}
      size="sm"
      spacing={1}
      aria-label="Display units"
      className="rounded-full bg-muted p-1"
    >
      <ToggleGroupItem
        value="imperial"
        className="h-7 rounded-full px-2.5 text-[0.68rem] text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm sm:text-xs"
      >
        mph · yd
      </ToggleGroupItem>
      <ToggleGroupItem
        value="metric"
        className="h-7 rounded-full px-2.5 text-[0.68rem] text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm sm:text-xs"
      >
        m/s · m
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
