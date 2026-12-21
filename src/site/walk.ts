/*
 * Why: Site resolution needs a deterministic view of srcDir without following links
 * (SPEC-13, REQ-002, REQ-017, REQ-018).
 *
 * How: The walk will list directories sequentially, retain listing entry types and read
 * each regular file once. Runtime failures are returned as diagnostics.
 *
 * Contract: Ignored entries are absent, links are never followed, and results use
 * srcDir-relative `/`-separated paths. The walk writes nothing and installs no handler.
 */

import type { Diagnostic, EffectiveConfig } from '../types.ts';
import type { Entry } from './model.ts';

export type WalkResult = {
  entries: Entry[];
  files: { path: string; bytes: Uint8Array }[];
  faults: Diagnostic[];
};

export async function walk(config: EffectiveConfig): Promise<WalkResult> {
  throw new Error('Not implemented');
}
