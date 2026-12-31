import type { Detector } from '../../detector.ts';

// Why: the files rule unit registers here, so registry.ts is never edited by it.
// Contract: entries follow the detector contract in ../../detector.ts (D-1 to D-6).
// Empty means detector pending, not unknown or disabled.
export const detectors: Detector[] = [];
