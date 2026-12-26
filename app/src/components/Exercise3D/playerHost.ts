import type { CameraPreset, ExercisePlayer, Mistake } from '../../player';

export interface ManifestEntry {
  id: string;
  slug: string;
  rig: string;
  fps: number;
  hasGym3d: boolean;
  equipment: string[];
  muscles: { name: string; share: number }[];
  mistakes: { id: string; region: string; label: string }[];
  hasGuides: string[];
}

export type ManifestMap = Record<string, ManifestEntry>;

const DATA_BASE = './3d';

let manifestPromise: Promise<ManifestMap> | null = null;
let playerModulePromise: Promise<typeof import('../../player')> | null = null;
let singletonPlayer: ExercisePlayer | null = null;
let singletonCanvas: HTMLCanvasElement | null = null;
let currentOwner: symbol | null = null;
let contextLostListeners = new Set<() => void>();
let contextRestoredListeners = new Set<() => void>();

export function loadManifest(): Promise<ManifestMap> {
  if (!manifestPromise) {
    manifestPromise = import('../../data/model3d-manifest.json').then(
      (mod) => mod.default as ManifestMap,
    );
  }
  return manifestPromise;
}

export function loadPlayerModule() {
  if (!playerModulePromise) {
    playerModulePromise = import('../../player');
  }
  return playerModulePromise;
}

/** Prefetch a clip & its rig/equipment in background (used by workout mode for next exercise). */
export async function prefetchExercise3D(exerciseId: string): Promise<void> {
  try {
    const manifest = await loadManifest();
    const entry = manifest[exerciseId];
    if (!entry) return;
    if (singletonPlayer) {
      const clip = await singletonPlayer.library.clip(entry.slug, 'male');
      const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header;
      await Promise.all([
        singletonPlayer.library.rig(rig),
        prop ? singletonPlayer.library.equipment(prop) : null,
        stationary ? singletonPlayer.library.equipment(stationary) : null,
        ...[...pieces.map(([name]) => name), ...rigid].map((n) =>
          singletonPlayer!.library.equipment(n),
        ),
      ]);
    } else {
      await fetch(`${DATA_BASE}/clips/${entry.slug}-male.bin`);
    }
  } catch {
    // Prefetch is best-effort
  }
}

export async function acquirePlayer(
  container: HTMLElement,
  owner: symbol,
  hooks?: { onContextLost?: () => void; onContextRestored?: () => void },
): Promise<ExercisePlayer> {
  const { ExercisePlayer } = await loadPlayerModule();

  if (hooks?.onContextLost) contextLostListeners.add(hooks.onContextLost);
  if (hooks?.onContextRestored) contextRestoredListeners.add(hooks.onContextRestored);

  if (!singletonCanvas) {
    singletonCanvas = document.createElement('canvas');
    singletonCanvas.className = 'ex3d-canvas';
  }

  if (!singletonPlayer) {
    singletonPlayer = new ExercisePlayer(singletonCanvas, {
      data: DATA_BASE,
      accent: 0xe6f05a,
      synergist: 0x38bdf8,
      background: null,
      onContextLost: () => contextLostListeners.forEach((fn) => fn()),
      onContextRestored: () => contextRestoredListeners.forEach((fn) => fn()),
    });
  }

  currentOwner = owner;
  if (singletonCanvas.parentElement !== container) {
    container.appendChild(singletonCanvas);
  }
  singletonPlayer.setSuspended(document.hidden);
  return singletonPlayer;
}

export function releasePlayer(
  owner: symbol,
  hooks?: { onContextLost?: () => void; onContextRestored?: () => void },
): void {
  if (hooks?.onContextLost) contextLostListeners.delete(hooks.onContextLost);
  if (hooks?.onContextRestored) contextRestoredListeners.delete(hooks.onContextRestored);

  if (currentOwner === owner) {
    currentOwner = null;
    if (singletonPlayer) {
      singletonPlayer.clearClip();
      singletonPlayer.setSuspended(true);
    }
    singletonCanvas?.remove();
  }
}

export function isOwner(owner: symbol): boolean {
  return currentOwner === owner;
}

export function getActiveCanvasCount(): number {
  return singletonCanvas ? 1 : 0;
}

export function disposeSingletonPlayer(): void {
  if (singletonPlayer) {
    singletonPlayer.dispose();
    singletonPlayer = null;
  }
  singletonCanvas?.remove();
  singletonCanvas = null;
  currentOwner = null;
}

export type { CameraPreset, Mistake };
