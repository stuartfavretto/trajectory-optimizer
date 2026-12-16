import { useMemo, useState, type CSSProperties } from 'react';
import { cn } from 'cn';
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
import { BottomDock, type MobileView } from './ui/BottomDock';
import { OptimizerPanel } from './ui/OptimizerPanel';
import { ResultPanel } from './ui/ResultPanel';
import { SetupSidebar } from './ui/SetupSidebar';
import type { SettingsTab } from './ui/ShotForm';
import type { UnitSystem } from './ui/display';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';

const initialInput = createDefaultInput();
const initialResult = simulate(initialInput);

function App() {
  const [units, setUnits] = useState<UnitSystem>('imperial');
  const [input, setInput] = useState<ShotInput>(initialInput);
  const [simulatedInput, setSimulatedInput] = useState<ShotInput>(initialInput);
  const [result, setResult] = useState<ShotResult>(initialResult);
  const [presetId, setPresetId] = useState('driver');
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<OptimizerMode>('carry');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('presets');
  const [resultsOpen, setResultsOpen] = useState(true);
  const [mobileView, setMobileView] = useState<MobileView>('scene');
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 1280,
  );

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

  const applyPreset = (preset: ClubPreset, showPresetTab = false) => {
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
    if (showPresetTab) setSettingsTab('presets');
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
    setSettingsTab('presets');
  };

  return (
    <TooltipProvider>
      <div className="flex h-dvh w-full flex-col overflow-hidden bg-background [--dock-height:64px] md:[--dock-height:89px]">
        <SidebarProvider
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          style={{ '--sidebar-width': '350px' } as CSSProperties}
          className="h-[calc(100dvh-var(--dock-height))] min-h-0 w-full overflow-hidden"
        >
          <SetupSidebar
            input={input}
            units={units}
            presetId={presetId}
            dirty={dirty}
            tab={settingsTab}
            onUnitsChange={setUnits}
            onChange={update}
            onPreset={applyPreset}
            onTabChange={setSettingsTab}
            onSimulate={runSimulation}
            onReset={reset}
          />

          <SidebarInset className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
                <section
                  aria-label="Trajectory view"
                  className={cn(
                    'relative min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
                    mobileView === 'scene' ? 'flex' : 'hidden md:flex',
                  )}
                >
                  <GolfScene
                    result={result}
                    optimalPreview={optimalPreview}
                    units={units}
                  />
                </section>

                <section
                  aria-label="Optimizer view"
                  className={cn(
                    'min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-background',
                    mobileView === 'optimizer' ? 'flex' : 'hidden md:flex',
                  )}
                >
                  <OptimizerPanel
                    input={simulatedInput}
                    optimizer={optimizer}
                    units={units}
                    mode={mode}
                    onModeChange={setMode}
                  />
                </section>
              </div>

              <div
                className={cn(
                  'shrink-0 overflow-hidden transition-[height] duration-300 ease-out motion-reduce:transition-none',
                  mobileView === 'scene' ? 'block' : 'hidden md:block',
                  resultsOpen ? 'h-[164px]' : 'h-0',
                )}
                aria-hidden={!resultsOpen}
                inert={!resultsOpen}
              >
                <div
                  className={cn(
                    'transition-opacity duration-300 ease-out motion-reduce:transition-none',
                    resultsOpen ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  <ResultPanel result={result} units={units} />
                </div>
              </div>
            </div>
          </SidebarInset>

          <BottomDock
            presetId={presetId}
            onPreset={(preset) => applyPreset(preset, true)}
            resultsOpen={resultsOpen}
            onResultsToggle={() => setResultsOpen((open) => !open)}
            mobileView={mobileView}
            onMobileViewChange={setMobileView}
          />
        </SidebarProvider>
      </div>
    </TooltipProvider>
  );
}

export default App;
