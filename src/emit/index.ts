/*
 * Why: U5 needs the complete deterministic output set and all composition diagnostics
 * from one in-memory entry.
 *
 * How: The implementation will compose once, process references and hashed assets, and
 * generate HTML and artifacts behind one fault boundary.
 *
 * Contract: Output paths are outDir-relative and exclude basePath; files are sorted in
 * code-point order and no filesystem, network or console I/O occurs.
 */

import type { ComposedPage, Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';

export type HeadArgs = {
  allowOrigins: string[];
  externalResourceOff: boolean;
  formActionOff: boolean;
  noNetworkOff: boolean;
};

export type OutputFile = {
  path: string;
  bytes: Uint8Array;
};

export type EmitResult = {
  pages: ComposedPage[];
  diagnostics: Diagnostic[];
  files: OutputFile[];
};

export declare function emitSite(
  config: EffectiveConfig,
  configFileName: string,
  site: SiteModel,
  head: HeadArgs,
): EmitResult;
