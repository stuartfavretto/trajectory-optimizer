import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ShotResult } from '../physics/types';
import type { UnitSystem } from '../ui/display';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { FlightScene, type CameraView, type OptimalFlightPreview } from './FlightScene';

const VIEWS: { id: CameraView; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

interface GolfSceneProps {
  result: ShotResult;
  optimalPreview?: OptimalFlightPreview;
  units: UnitSystem;
}

export function GolfScene({
  result,
  optimalPreview,
  units,
}: GolfSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<FlightScene | null>(null);
  const [view, setView] = useState<CameraView>('broadcast');
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new FlightScene(mount);
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setShot(result, units);
  }, [result, units]);

  useEffect(() => {
    sceneRef.current?.setOptimal(optimalPreview ?? null);
  }, [optimalPreview]);

  const chooseView = (next: CameraView) => {
    setView(next);
    sceneRef.current?.setView(next);
    setCameraOpen(false);
  };

  const currentView = VIEWS.find((option) => option.id === view) ?? VIEWS[0];

  return (
    <Card
      className="relative size-full min-h-0 overflow-hidden rounded-none border-0 bg-[#060d09] p-0 ring-0"
      aria-label="3D ball flight"
    >
      <div
        ref={mountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      <div className="absolute top-4 left-4 z-10">
        <Popover open={cameraOpen} onOpenChange={setCameraOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              role="combobox"
              aria-expanded={cameraOpen}
              aria-label="Camera view"
              className="h-8 w-[150px] justify-between rounded-[10px] border-border bg-[#262626]/30 px-3 text-sm font-normal text-foreground shadow-none hover:bg-[#262626]/60"
            >
              {currentView.label}
              <ChevronDown
                data-icon="inline-end"
                className="size-4 text-muted-foreground"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={6}
            className="w-[150px] gap-0 rounded-[10px] border border-border bg-popover p-1 shadow-lg ring-0"
          >
            <Command shouldFilter={false} aria-label="Camera view" className="rounded-none bg-transparent p-0">
              <CommandList>
                <CommandGroup className="p-0">
                  {VIEWS.map((option) => (
                    <CommandItem
                      key={option.id}
                      value={option.label}
                      data-checked={view === option.id}
                      onSelect={() => chooseView(option.id)}
                      className="rounded-[6px] px-2 py-1.5 text-sm"
                    >
                      {option.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    </Card>
  );
}
