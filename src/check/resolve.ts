/*
 * Why: validation and resolution must apply identical semantics (SPEC-32, SPEC-38), or a
 * config could pass validation and then run at another level.
 *
 * How: one pure evaluate() yields both the resolved map and the defects. Option values are
 * validated by a small interpreter of exactly the keywords the catalog uses (no ajv at
 * run time).
 *
 * Contract:
 * - V-1 (resolution): axis level = `levels[axis]`, else the preset table (internal-docs:
 *   html standard, a11y relaxed, seo relaxed, css standard, js standard, files strict,
 *   site standard; public-docs: the same with a11y and seo standard; relaxed, strict: all
 *   of that level). core/* report `standard`, never null. Rule level: `"off"` -> null; a
 *   level name; a valid `level` of an object; else the axis level. Level null also when
 *   the catalog default of that level is null. Options = defaults of the level overlaid
 *   with the valid options of the object: object values merge key by key, arrays and
 *   scalars replace. An invalid part is skipped so the rest still resolves.
 * - V-2 (defects): each is configInvalid with a message starting with the key path.
 *   `rules["id"]`: unknown ID; class L (also `"off"`); value not `"off"`, a level name or
 *   a plain object; invalid `level`; a level name or any object (also `{}`) while the
 *   resolved level's default is null. `rules["id"].opt`: not in optionSchema; not in the
 *   defaults of the level; fails the fragment; a `pattern`/`extraPatterns` entry that
 *   does not compile. `lang`: html/lang resolves to strict and `lang` is null.
 *   `approvals[i].rule`: not a registered class C rule. Order: rule keys by code point,
 *   `lang`, approvals by index. One defect never hides another: an option that is unknown
 *   or fails its fragment is reported even when the resolved level is off, next to the
 *   defect for that level (only "not in the defaults of the level" is not repeated per
 *   option there, because the level defect already says it).
 * - V-3 (purity): no I/O, no mutation, only own keys of `config.rules` are read (so
 *   `constructor` and `__proto__` are unknown IDs); equal inputs give equal results; no
 *   throw for any successfully loaded config.
 */

import type { Diagnostic, EffectiveConfig, ResolvedRule } from '../types.ts';
import type { Loaded, Registry } from './registry.ts';

/** Both views of one evaluation; `resolved` is complete even when `defects` is not empty. */
export type Evaluation = {
  resolved: ReadonlyMap<string, ResolvedRule>;
  defects: Diagnostic[];
};

/** Post: V-1 (one `resolved` entry per registry ID) and V-2; failure guarantee V-3. */
export declare function evaluate(registry: Registry, config: EffectiveConfig): Evaluation;
/** Post: evaluate().defects; with a `fault`, exactly `[fault]` (outcomeOf: `error`). */
export declare function validate(loaded: Loaded, config: EffectiveConfig): Diagnostic[];
/**
 * Pre: validate(loaded, config) returned `[]`.
 * Post: evaluate().resolved. Failure: throws when `loaded` is a fault (precondition).
 */
export declare function resolve(loaded: Loaded, config: EffectiveConfig): ReadonlyMap<string, ResolvedRule>;
/**
 * Post: `kebab`/`bem` -> the catalog expressions verbatim (in `bem` the element and the
 * modifier may start with a digit: `card__1`, `card--2`); `/src/` -> `src` compiled alone
 * with flag `u`, then anchored as `^(?:src)$` (whole-string match only). Allow lists are
 * not patterns: detectors compare them literally.
 * Failure: throws for a value that does not compile; evaluate() turns it into a defect.
 */
export declare function compilePattern(value: string): RegExp;
