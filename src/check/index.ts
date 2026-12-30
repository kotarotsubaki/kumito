/*
 * Why: build and dev sessions (#11, #12) need one public entry point for validating the
 * `rules` settings, resolving levels and checking (SPEC-32, SPEC-38).
 *
 * How: bind the foundation functions of resolve.ts and engine.ts to the registry of the
 * packaged catalog (`loaded` in registry.ts). No logic of its own.
 *
 * Contract:
 * - X-1 (pre): `config` comes from a successful loadConfig.
 * - X-2 (side effects): no function here performs I/O, keeps state between calls, mutates
 *   an argument, writes to stdout/stderr or ends the process. The catalog is read once,
 *   when registry.ts is imported.
 * - X-3 (failure guarantee): importing this module never fails on a bad catalog; the
 *   fault is returned by validateRuleConfig and runChecks as one `kumito/*` diagnostic.
 */

import type { Diagnostic, EffectiveConfig, ResolvedRule } from '../types.ts';
import type { RunChecksInput } from './engine.ts';
import type { Loaded } from './registry.ts';

/**
 * Pre: X-1; a caller runs this before locking, recovery, checking or generating.
 * Post: `[]` when valid; otherwise the `config/invalid` defects of resolve.ts (V-2), the
 * same on every call. Catalog fault: exactly `[fault]`. Never throws.
 */
export declare function validateRuleConfig(config: EffectiveConfig): Diagnostic[];
/**
 * Pre: validateRuleConfig(config) returned `[]`.
 * Post: exactly one entry per catalog rule ID; `level: null` means off.
 * Failure: throws only when the catalog did not load, which the precondition excludes.
 */
export declare function resolveRules(config: EffectiveConfig): ReadonlyMap<string, ResolvedRule>;
/**
 * Pre: validateRuleConfig(input.config) returned `[]`; see engine.ts R-1 for `input`.
 * Post: engine.ts R-2 to R-10; unsorted (the caller sorts with sortDiagnostics). Never
 * rejects. `loaded` defaults to the packaged registry and exists for tests.
 */
export declare function runChecks(input: RunChecksInput, loaded?: Loaded): Promise<Diagnostic[]>;

export type { RunChecksInput } from './engine.ts';
