import type { Diagnostic, EffectiveConfig, ResolvedRule } from '../types.ts';
import type { RunChecksInput } from './engine.ts';
import type { Loaded } from './registry.ts';

export declare function validateRuleConfig(config: EffectiveConfig): Diagnostic[];
export declare function resolveRules(config: EffectiveConfig): ReadonlyMap<string, ResolvedRule>;
export declare function runChecks(input: RunChecksInput, loaded?: Loaded): Promise<Diagnostic[]>;

export type { RunChecksInput } from './engine.ts';
