import type { Axis, CheckStage, Diagnostic, Level, Options, RuleDef, Stop } from '../types.ts';
import type { Detector } from './detector.ts';

export type Category = 'html' | 'css' | 'js' | 'files' | 'other';

export type CatalogRule = {
  id: string;
  axis: Axis | null;
  stop: Stop;
  stage: CheckStage;
  levels: Record<Level, Options | null>;
  optionSchema: object;
  summary: string;
  spec: unknown;
  examples: unknown[];
};

export type Catalog = {
  schemaVersion: 1;
  category: Category;
  rules: CatalogRule[];
};

export type CatalogMeta = {
  schemaVersion: 1;
  dependencies: Record<string, string>;
  exampleBase: Record<string, unknown>;
  [key: string]: unknown;
};

export type RegistryEntry = {
  def: RuleDef;
  category: Category;
  rule: CatalogRule;
  detector?: Detector;
};

export type Registry = Map<string, RegistryEntry>;
export type Loaded = { registry: Registry } | { fault: Diagnostic };
export type LoadResult = { registry: Registry; meta: CatalogMeta } | { fault: Diagnostic };
export type CatalogReader = (url: URL) => string;

export declare function buildRegistry(
  catalog: Record<Category, Catalog>,
  axisArrays: Record<Axis, Detector[]>,
): Registry;

export declare function loadRegistry(read?: CatalogReader): LoadResult;
export declare const loaded: LoadResult;
