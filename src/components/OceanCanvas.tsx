import { useEffect, useRef } from 'react';
import { OceanScene, type SceneLayout } from '../art/scene';

interface Props {
  depth: number;
  durationMs: number;
  layout: SceneLayout;
  reduceMotion: boolean;
  /** Bump `n` to trigger a one-shot effect. */
  pulse: { kind: 'correct' | 'wrong'; n: number } | null;
}

/** Decorative, non-interactive ocean scene behind the UI. */
export function OceanCanvas({ depth, durationMs, layout, reduceMotion, pulse }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<OceanScene | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      scene.current = new OceanScene(ref.current);
    } catch {
      scene.current = null; // Without canvas support the game stays playable on the fallback background.
    }
    return () => {
      scene.current?.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.setReduceMotion(reduceMotion), [reduceMotion]);
  useEffect(() => scene.current?.setLayout(layout), [layout]);
  useEffect(() => scene.current?.setDepth(depth, durationMs), [depth, durationMs]);
  useEffect(() => {
    if (pulse) scene.current?.pulse(pulse.kind);
  }, [pulse]);

  return <canvas ref={ref} className="ocean" aria-hidden="true" />;
}
