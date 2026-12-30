import type { Diagnostic, EffectiveConfig, ResolvedRule } from '../types.ts';
import type { Loaded, Registry } from './registry.ts';

export type Evaluation = {
  resolved: ReadonlyMap<string, ResolvedRule>;
  defects: Diagnostic[];
};

export declare function evaluate(registry: Registry, config: EffectiveConfig): Evaluation;
export declare function validate(loaded: Loaded, config: EffectiveConfig): Diagnostic[];
export declare function resolve(loaded: Loaded, config: EffectiveConfig): ReadonlyMap<string, ResolvedRule>;
export declare function compilePattern(value: string): RegExp;
