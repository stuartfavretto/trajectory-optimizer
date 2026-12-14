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
import './App.css';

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
  const [showOptimal, setShowOptimal] = useState(true);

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

  return (
    <div className="app">
      <div className="layout">
        <aside className="sidebar card">
          <div className="sidebar-head">
            <h2>Shot setup</h2>
            <div className="unit-toggle" role="group" aria-label="Display units">
              <button
                type="button"
                className={units === 'imperial' ? 'active' : ''}
                onClick={() => setUnits('imperial')}
              >
                mph · yd
              </button>
              <button
                type="button"
                className={units === 'metric' ? 'active' : ''}
                onClick={() => setUnits('metric')}
              >
                m/s · m
              </button>
            </div>
          </div>
          <ShotForm
            input={input}
            units={units}
            presetId={presetId}
            dirty={dirty}
            onChange={update}
            onPreset={applyPreset}
            onSimulate={runSimulation}
            onReset={reset}
          />
        </aside>

        <main className="main">
          <GolfScene
            result={result}
            optimalPreview={optimalPreview}
            showOptimal={showOptimal}
            onToggleOptimal={() => setShowOptimal((value) => !value)}
            units={units}
          />
          <OptimizerPanel
            input={simulatedInput}
            optimizer={optimizer}
            units={units}
            mode={mode}
            onModeChange={setMode}
          />
          <ResultPanel result={result} units={units} />
        </main>
      </div>
    </div>
  );
}

export default App;
