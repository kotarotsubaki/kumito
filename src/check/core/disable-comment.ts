import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';
import type { ValidDisable } from '../disable.ts';
import type { Registry } from '../registry.ts';

export type DisableFileResult = { diagnostics: Diagnostic[]; disables: ValidDisable[] };

export declare function scanDisableFile(
  file: SourceFile,
  config: EffectiveConfig,
  registry: Registry,
  comments: ScannedComment[],
): DisableFileResult;
