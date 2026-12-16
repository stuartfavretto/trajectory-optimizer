import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { ShotResult } from '../physics/types';
import type { UnitSystem } from '../ui/display';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { FlightScene, type CameraView, type OptimalFlightPreview } from './FlightScene';

const VIEWS: { id: CameraView; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

interface GolfSceneProps {
  result: ShotResult;
  optimalPreview?: OptimalFlightPreview;
  showOptimal: boolean;
  onToggleOptimal: () => void;
  units: UnitSystem;
}

const GLASS =
  'border-white/10 bg-black/55 text-white/75 shadow-none backdrop-blur-md hover:bg-black/70 hover:text-white';

export function GolfScene({
  result,
  optimalPreview,
  showOptimal,
  onToggleOptimal,
  units,
}: GolfSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<FlightScene | null>(null);
  const [playing, setPlaying] = useState(true);
  const [view, setView] = useState<CameraView>('broadcast');
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(Math.max(result.totalTime, 0.01));

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new FlightScene(mount);
    scene.onProgress = (time, total) => {
      setProgress(time);
      setDuration(total);
    };
    scene.onEnd = () => setPlaying(false);
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setShot(result, units);
    setPlaying(true);
    setProgress(0);
  }, [result, units]);

  useEffect(() => {
    sceneRef.current?.setOptimal(showOptimal ? (optimalPreview ?? null) : null);
  }, [optimalPreview, showOptimal]);

  const togglePlay = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (playing) {
      scene.pause();
      setPlaying(false);
    } else {
      scene.play();
      setPlaying(true);
    }
  };

  const replay = () => {
    sceneRef.current?.replay();
    setPlaying(true);
    setProgress(0);
  };

  const chooseView = (next: CameraView) => {
    setView(next);
    sceneRef.current?.setView(next);
  };

  return (
    <Card
      className="relative h-[min(56dvh,460px)] min-h-[320px] shrink-0 overflow-hidden rounded-none border-0 bg-[#060d09] p-0 ring-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:basis-0"
      aria-label="3D ball flight"
    >
      <div
        ref={mountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      <div className="pointer-events-none absolute inset-0">
        {optimalPreview && (
          <div className="pointer-events-auto absolute top-3 left-3">
            <Toggle
              pressed={showOptimal}
              onPressedChange={onToggleOptimal}
              variant="outline"
              size="sm"
              title="Show or hide the 3D optimal flight bounds"
              className={`${GLASS} h-9 gap-2 rounded-full px-3 text-xs data-[state=on]:border-primary/50 data-[state=on]:bg-primary/20 data-[state=on]:text-primary`}
            >
              <span
                className="size-2.5 rounded-full bg-current"
                aria-hidden="true"
              />
              Optimal bounds
            </Toggle>
          </div>
        )}

        <div className="pointer-events-auto absolute top-3 right-3">
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => {
              if (value) chooseView(value as CameraView);
            }}
            variant="outline"
            size="sm"
            spacing={1}
            aria-label="Camera view"
            className="rounded-full border border-white/10 bg-black/55 p-1 backdrop-blur-md"
          >
            {VIEWS.map((option) => (
              <ToggleGroupItem
                key={option.id}
                value={option.id}
                className="h-7 rounded-full border-0 bg-transparent px-2.5 text-xs text-white/70 shadow-none hover:bg-white/10 hover:text-white data-[state=on]:bg-white/15 data-[state=on]:text-white"
              >
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div
          className="pointer-events-auto absolute inset-x-3 bottom-3 rounded-2xl border border-white/10 bg-black/60 p-2.5 shadow-2xl backdrop-blur-md"
          role="group"
          aria-label="Playback controls"
        >
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={togglePlay}
              aria-label={playing ? 'Pause animation' : 'Play animation'}
              className="size-9 shrink-0 rounded-full border-0 bg-white/10 text-white hover:bg-white/20"
            >
              {playing ? <Pause /> : <Play />}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={replay}
              aria-label="Replay animation"
              className="size-9 shrink-0 rounded-full border-0 bg-white/10 text-white hover:bg-white/20"
            >
              <RotateCcw />
            </Button>

            <Slider
              value={[Math.min(progress, duration)]}
              min={0}
              max={Math.max(duration, 0.01)}
              step={0.01}
              onValueChange={(value) => {
                const time = value[0] ?? 0;
                sceneRef.current?.seek(time);
                setProgress(time);
              }}
              aria-label="Playback position"
              className="min-w-16 flex-1 [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-primary"
            />

            <span className="w-9 shrink-0 text-right text-xs tabular-nums text-white/60">
              {progress.toFixed(1)}s
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
