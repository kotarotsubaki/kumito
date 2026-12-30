import type { Diagnostic, EffectiveConfig } from '../../types.ts';
import type { ValidDisable } from '../disable.ts';

export declare function orphanDiagnostics(config: EffectiveConfig, disables: ValidDisable[]): Diagnostic[];
