/*
 * Why: the public catalog is the single source of rule metadata for every check unit
 * (SPEC-30, SPEC-61), so no rule may be added, dropped or redefined in code.
 *
 * How: read the five category files and meta.json relative to this module (works from
 * src/ and dist/), then attach the detectors of the seven rules/<axis>/ arrays.
 *
 * Contract:
 * - G-1 (post): the registry keys are exactly the catalog rule IDs (226), each with
 *   `def.id/axis/stop/stage/defaults/optionSchema` equal to the catalog entry (`axis`
 *   null for core/*; `defaults` null = off at that level). Pending detectors do not
 *   remove an ID.
 * - G-2 (invariant): all or nothing; a partially built registry is never exposed. The
 *   registry and catalog objects are not mutated after loading.
 * - G-3 (ownership): no detector is registered for core/*, the six foundation rules
 *   (core/disable-comment, core/approval-orphan, core/foreign-directive,
 *   site/disable-unused, site/disable-reason-length, site/disable-limit) or a rule
 *   detected in src/site or src/compose (files/symlink, files/name-chars,
 *   files/windows-reserved, files/reserved-dir, files/error-page-place,
 *   files/parts-content, files/orphan-css, files/route-conflict, js/entry-policy,
 *   js/page-allow-valid, site/redirect-valid, site/redirect-chain).
 *   html/no-manual-generated-head stays registrable for #13; its detector must not
 *   re-report what src/compose already reports.
 * - G-4 (side effects): reads the catalog files only; writes nothing.
 * - G-5 (trust): the catalog is input, so the type of every required value is checked, not
 *   only its presence. A malformed value (e.g. `levels: null`) becomes one structured fault
 *   here instead of a TypeError in a later check.
 */

import type { Axis, CheckStage, Diagnostic, Level, Options, RuleDef, Stop } from '../types.ts';
import type { Detector } from './detector.ts';

export type Category = 'html' | 'css' | 'js' | 'files' | 'other';

/** One catalog rule as published (SPEC-61). `levels` value null = off at that level. */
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

/** The parsed meta.json. `dependencies` are the pins; `exampleBase` the base project. */
export type CatalogMeta = {
  schemaVersion: 1;
  dependencies: Record<string, string>;
  exampleBase: Record<string, unknown>;
  [key: string]: unknown;
};

/** `detector` absent = detection pending or owned elsewhere (G-3), never "passes". */
export type RegistryEntry = {
  def: RuleDef;
  category: Category;
  rule: CatalogRule;
  detector?: Detector;
};

export type Registry = Map<string, RegistryEntry>;
export type Loaded = { registry: Registry } | { fault: Diagnostic };
export type LoadResult = { registry: Registry; meta: CatalogMeta } | { fault: Diagnostic };
/** Returns the text of one catalog file; throws an errno error when it cannot be read. */
export type CatalogReader = (url: URL) => string;

/**
 * Pre: `catalog` is the parsed five category files; `axisArrays` the seven arrays.
 * Post: G-1, G-3. `def.check` always throws ("run through runChecks"), so a pending rule
 * can never report success.
 * Failure: throws for an entry with a missing or wrongly typed field of CatalogRule (G-5),
 * a duplicate rule ID, or a detector that is unknown, registered twice, forbidden by G-3 or
 * in the wrong directory (css.json -> css, js.json -> js, files.json -> files,
 * other.json -> site, html.json -> the rule's axis). Inputs are not mutated.
 */
export declare function buildRegistry(
  catalog: Record<Category, Catalog>,
  axisArrays: Record<Axis, Detector[]>,
): Registry;

/**
 * Post: `{ registry, meta }`: the registry of G-1 and meta.json as parsed, both from
 * `read`, which defaults to reading the file as UTF-8.
 * Failure: never throws. A read error whose `code` matches /^E[A-Z0-9]+$/ (a missing or
 * unreadable category file or meta.json) gives `{ fault: kumito/io-error }` naming the file
 * and code. Anything else gives `{ fault: kumito/internal }`: invalid JSON, a value that is
 * not of the declared type, `dependencies` or `exampleBase` missing or null in meta.json,
 * or a buildRegistry failure.
 */
export declare function loadRegistry(read?: CatalogReader): LoadResult;
/** loadRegistry() evaluated once at import: later checks do no I/O and never throw on it. */
export declare const loaded: LoadResult;
