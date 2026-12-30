import type { Approval, Diagnostic, EffectiveConfig } from '../types.ts';
import type { ScannedComment } from './comments.ts';
import type { Registry } from './registry.ts';

export type ValidDisable = ScannedComment & {
  file: string;
  targetLine: number;
  targetText: string;
  rules: string[];
  reason: string;
};

export declare function approvalHash(raw: string, targetLine: string): string;
export declare function approvalMatches(approval: Approval, disable: ValidDisable, rule: string): boolean;
export declare function applyDisables(
  diagnostics: Diagnostic[],
  disables: ValidDisable[],
  config: EffectiveConfig,
  registry: Registry,
): Diagnostic[];
