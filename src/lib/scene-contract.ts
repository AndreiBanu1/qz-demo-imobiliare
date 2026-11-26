// The contract between ExplorerShell (main bundle) and src/three/Explorer3D (the lazily loaded `scene3d` chunk).
// Types only, so importing it never pulls 3D code into the main bundle.
import type { SceneAction, SceneState } from "@/core/scene-state";

export type SceneApi = {
  rotate(deg: number): void;
  zoom(factor: number): void;
  resetView(): void;
  /** Viewport pixels of a block ("B") or an apartment ("B-4-03"), or null if it isn't on screen. */
  screenPoint(id: string): { x: number; y: number } | null;
};

export type Explorer3DProps = {
  state: SceneState;
  dispatch: (a: SceneAction) => void;
  /** Ids that match the filters. */
  matches: Set<string>;
  reducedMotion: boolean;
  onReady: () => void;
  onError: () => void;
  onApi: (api: SceneApi) => void;
  /** Accessible name of the canvas (spec §7.3). */
  label: string;
};

export type UnitView3DProps = {
  apartmentId: string;
  reducedMotion: boolean;
  onReady: () => void;
  onError: () => void;
  /** Accessible name of the canvas. */
  label: string;
};
