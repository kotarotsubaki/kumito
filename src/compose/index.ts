/*
 * Why: U4 and U5 need one deterministic composition entry and its complete source model.
 *
 * How: The implementation will run source rules, compose pages and error pages, and
 * evaluate redirect rules behind one fault boundary.
 *
 * Contract: Composition retains the parse5 document used for emission; ComposeResult
 * preserves site file order and contains only this unit's diagnostics.
 */

import type { DefaultTreeAdapterMap } from 'parse5';
import type { ComposedPage, Diagnostic, EffectiveConfig, SiteModel, SourceFile } from '../types.ts';

type Document = DefaultTreeAdapterMap['document'];

export type Composition = {
  page: ComposedPage;
  source: SourceFile;
  document: Document;
  layouts: string[];
  parts: string[];
  title: string;
};

export type ComposeResult = {
  pages: ComposedPage[];
  compositions: Composition[];
  diagnostics: Diagnostic[];
};

export declare function composeSite(
  config: EffectiveConfig,
  configFileName: string,
  site: SiteModel,
): ComposeResult;
