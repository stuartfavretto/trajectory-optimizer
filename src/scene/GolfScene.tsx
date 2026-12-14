import { useEffect, useRef, useState } from 'react';
import type { ShotResult } from '../physics/types';
import type { UnitSystem } from '../ui/display';
import { FlightScene, type CameraView, type OptimalFlightPreview } from './FlightScene';

const VIEWS: { id: CameraView; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

const SPEEDS = [0.25, 0.5, 1, 2];

interface GolfSceneProps {
  result: ShotResult;
  optimalPreview?: OptimalFlightPreview;
  showOptimal: boolean;
  onToggleOptimal: () => void;
  units: UnitSystem;
}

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
  const [speed, setSpeed] = useState(1);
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

  useEffect(() => {
    sceneRef.current?.setSpeed(speed);
  }, [speed]);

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
    <div className="scene-card card">
      <div className="scene-mount" ref={mountRef} />

      {optimalPreview && (
        <button
          type="button"
          className={`optimal-toggle${showOptimal ? ' active' : ''}`}
          onClick={onToggleOptimal}
          aria-pressed={showOptimal}
          title="Show or hide the 3D optimal flight bounds"
        >
          <span className="optimal-swatch" aria-hidden="true" />
          Optimal bounds
        </button>
      )}

      <div className="view-switch" role="group" aria-label="Camera view">
        {VIEWS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={view === option.id ? 'active' : ''}
            onClick={() => chooseView(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="scene-controls">
        <button
          type="button"
          className="icon-btn"
          onClick={togglePlay}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M8 5l11 7-11 7z" fill="currentColor" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={replay}
          aria-label="Replay animation"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <path
              d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"
              fill="currentColor"
            />
          </svg>
        </button>

        <input
          className="progress"
          type="range"
          min={0}
          max={Math.max(duration, 0.01)}
          step={0.01}
          value={Math.min(progress, duration)}
          onChange={(event) => {
            const time = Number.parseFloat(event.target.value);
            sceneRef.current?.seek(time);
            setProgress(time);
          }}
          aria-label="Playback position"
        />

        <span className="time">{progress.toFixed(1)}s</span>

        <div className="speed-switch" role="group" aria-label="Playback speed">
          {SPEEDS.map((option) => (
            <button
              key={option}
              type="button"
              className={speed === option ? 'active' : ''}
              onClick={() => setSpeed(option)}
            >
              {option}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
