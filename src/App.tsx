import { useMemo, useState } from 'react';
import { createDefaultInput, type ClubPreset } from './physics/presets';
import {
  defaultOptimizerMode,
  optimizeShot,
  type OptimizerMode,
} from './physics/optimizer';
import { simulate } from './physics/simulate';
import type { ShotInput, ShotResult } from './physics/types';
import { MPH_TO_MS } from './physics/units';
import { GolfScene } from './scene/GolfScene';
import { OptimizerPanel } from './ui/OptimizerPanel';
import { ResultPanel } from './ui/ResultPanel';
import { ShotForm } from './ui/ShotForm';
import type { UnitSystem } from './ui/display';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { TooltipProvider } from '@/components/ui/tooltip';

const initialInput = createDefaultInput();
const initialResult = simulate(initialInput);

function SetupHeading() {
  return (
    <h2 className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
      Shot setup
    </h2>
  );
}

function App() {
  const [units, setUnits] = useState<UnitSystem>('imperial');
  const [input, setInput] = useState<ShotInput>(initialInput);
  const [simulatedInput, setSimulatedInput] = useState<ShotInput>(initialInput);
  const [result, setResult] = useState<ShotResult>(initialResult);
  const [presetId, setPresetId] = useState('driver');
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<OptimizerMode>('carry');
  const [showOptimal, setShowOptimal] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);

  const optimizer = useMemo(
    () => optimizeShot(simulatedInput, result, mode),
    [simulatedInput, result, mode],
  );

  const optimalPreview = useMemo(
    () => ({
      optimal: optimizer.optimalResult,
      lower: optimizer.optimalBounds.lower,
      upper: optimizer.optimalBounds.upper,
    }),
    [optimizer],
  );

  const update = (patch: Partial<ShotInput>) => {
    setInput((previous) => ({ ...previous, ...patch }));
    setPresetId('custom');
    setDirty(true);
  };

  const applyPreset = (preset: ClubPreset) => {
    const next: ShotInput = {
      ...input,
      ballSpeed: preset.ballSpeedMph * MPH_TO_MS,
      launchAngle: preset.launchAngle,
      spinRate: preset.spinRate,
      spinAxis: 0,
      clubSpeed: preset.clubSpeedMph * MPH_TO_MS,
      attackAngle: preset.attackAngle,
      dynamicLoft: preset.dynamicLoft,
      clubLoft: preset.clubLoft,
      clubType: preset.clubType,
    };
    setInput(next);
    setSimulatedInput(next);
    setPresetId(preset.id);
    setResult(simulate(next));
    setMode(defaultOptimizerMode(preset.clubType));
    setDirty(false);
  };

  const runSimulation = () => {
    if (input.clubType !== simulatedInput.clubType) {
      setMode(defaultOptimizerMode(input.clubType));
    }
    setSimulatedInput(input);
    setResult(simulate(input));
    setDirty(false);
  };

  const reset = () => {
    const next = createDefaultInput();
    setInput(next);
    setSimulatedInput(next);
    setPresetId('driver');
    setResult(simulate(next));
    setMode(defaultOptimizerMode(next.clubType));
    setDirty(false);
  };

  const setupFormProps = {
    input,
    units,
    presetId,
    dirty,
    onChange: update,
    onPreset: applyPreset,
    onReset: reset,
  };

  return (
    <TooltipProvider>
      <div className="min-h-dvh bg-background lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
        <main className="grid min-h-0 w-full flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[340px_minmax(0,1fr)_420px]">
          <aside className="hidden min-h-0 flex-col overflow-hidden border-r border-white/6 bg-card xl:col-start-1 xl:row-start-1 xl:flex xl:h-full">
            <div className="border-b border-white/6 px-4 py-4 sm:px-5">
              <SetupHeading />
            </div>
            <ShotForm {...setupFormProps} onSimulate={runSimulation} />
          </aside>

          <div className="order-2 flex min-w-0 flex-col bg-background lg:order-none lg:col-start-1 lg:row-start-1 lg:min-h-0 lg:overflow-hidden lg:border-b-0 lg:border-r xl:col-start-2">
            <GolfScene
              result={result}
              optimalPreview={optimalPreview}
              showOptimal={showOptimal}
              onToggleOptimal={() => setShowOptimal((value) => !value)}
              units={units}
            />
            <ResultPanel result={result} units={units} />
          </div>

          <div className="order-1 min-w-0 border-b border-white/6 bg-card lg:order-none lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 xl:col-start-3">
            <OptimizerPanel
              input={simulatedInput}
              optimizer={optimizer}
              units={units}
              mode={mode}
              onModeChange={setMode}
              onUnitsChange={setUnits}
              onOpenSetup={() => setSetupOpen(true)}
            />
          </div>
        </main>

        <Sheet open={setupOpen} onOpenChange={setSetupOpen}>
          <SheetContent
            side="right"
            aria-describedby={undefined}
            className="gap-0 overflow-hidden p-0 data-[side=right]:w-[94vw] data-[side=right]:sm:max-w-md"
          >
            <SheetHeader className="border-b border-white/6 px-4 py-4 pr-12">
              <SheetTitle className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Shot setup
              </SheetTitle>
            </SheetHeader>
            <ShotForm
              {...setupFormProps}
              onSimulate={() => {
                runSimulation();
                setSetupOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}

export default App;
