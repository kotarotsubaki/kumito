import type { ComposeResult } from '../compose/index.ts';
import type { Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';
import type { Loaded } from './registry.ts';

export type RunChecksInput = {
  config: EffectiveConfig;
  site: SiteModel;
  compose: ComposeResult;
  siteDiagnostics: Diagnostic[];
};

export declare function runChecks(input: RunChecksInput, loaded?: Loaded): Promise<Diagnostic[]>;
