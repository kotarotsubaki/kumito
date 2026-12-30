import type { Diagnostic, EffectiveConfig, SourceFile } from '../../types.ts';
import type { ScannedComment } from '../comments.ts';

export declare function foreignDirectives(
  file: SourceFile,
  config: EffectiveConfig,
  comments: ScannedComment[],
): Diagnostic[];
