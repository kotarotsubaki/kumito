/*
 * Why: axis units (#7 to #10) add rules without touching the frozen shared types or the
 * registry, so this is everything they import.
 *
 * How: CheckContext is a structural superset of RuleContext; composed offsets are mapped
 * back through the #5 provenance spans (SPEC-28).
 *
 * Detector contract (engine.ts relies on it; it cannot repair a violation of it):
 * - D-1 (scope): `file` = source-stage rule, once per source file with `ctx.file`;
 *   `page` = composed-stage rule, once per composed (non-blocked) page with
 *   `ctx.composed`, `ctx.composition`, `ctx.file`; `once` = one call for folder and
 *   site rules.
 * - D-2 (input): read-only. `ctx.broken` holds the srcDir-relative paths of files that
 *   did not decode or parse; parsing detectors and reference collectors skip them. A
 *   script that parses only as a module with an import or export declaration is not in it:
 *   js/no-import has to read that file.
 *   `ctx.pages`/`ctx.compositions` hold only non-blocked pages.
 * - D-3 (post): every finding has the detector's own `ruleId`, severity `error`,
 *   `locations[0]` = primary position (project-root-relative file), limit values as unit
 *   less digits with `<= n` / `>= n`, English `message`/`fix`, and a `fix` that is null or
 *   contains neither `off` nor `disable`. Duplicate-blaming rules give
 *   [occurrence, first]; html/unique-id [occurrence, first, the rest in order].
 *   A whole-file finding (e.g. files/max-size) is located at start 1:1, end 1:1 of that
 *   file; one tied to no file (e.g. files/max-pages) has `locations: []` (SPEC-40).
 *   One finding per occurrence; a detector never merges or suppresses.
 * - D-4 (`page`): a `once` detector at the site stage that reports from composed pages
 *   sets `page` (the runner sets it for `page` scope).
 * - D-5 (`occurrence`): set it to a source-derived key when one source node can yield
 *   several findings with equal (ruleId, locations, actual, expected), e.g. the token
 *   index; set it to the composed page path for a per-page requirement
 *   (html/single-main, an html/heading-h1 deficit), even when every location is in a
 *   shared layout or part. Not for a finding about one source occurrence, and not for
 *   a11y/skip-link, which the catalog merges.
 * - D-6 (failure): a throw or rejection turns the whole run into kumito/internal.
 * - D-7 (size): a result may have any length; the runner never spreads it into call
 *   arguments (engine.ts R-10), and a detector must not do so either.
 */

import type { Composition } from '../compose/index.ts';
import type { OriginSpan } from '../compose/origins.ts';
import type { ComposedPage, Diagnostic, Location, Options, RuleContext } from '../types.ts';

/**
 * What a detector receives. `file`, `composed` and `composition` are set per D-1;
 * `resolved(id)` throws for an unknown ID and returns `level: null` for a rule that is off.
 */
export type CheckContext = RuleContext & {
  pages: ComposedPage[];
  compositions: Composition[];
  composition?: Composition;
  broken: ReadonlySet<string>;
};

/** A diagnostic plus the merge hints of D-4 and D-5, which the runner strips (R-7). */
export type Finding = Diagnostic & {
  page?: string;
  occurrence?: string;
};

/** One catalog rule's detector; `options` are the resolved options. See D-1 to D-7. */
export type Detector = {
  id: string;
  scope: 'file' | 'page' | 'once';
  check(ctx: CheckContext, options: Options): Finding[] | Promise<Finding[]>;
};

/**
 * Pre: `spans` belong to the composition whose html `start`/`end` (UTF-16, end exclusive)
 * index.
 * Post: locationsOf() of the narrowest span containing the whole range: the source
 * position first, then the include calls, innermost first (SPEC-28).
 * Compatibility case, only when no span contains the range: a serialized range may extend
 * through closing tags, which have no span of their own. The result is then locationsOf()
 * of the first span, in list order, that covers `start`: where the range begins, not its
 * full extent. It is accepted only when a span starts exactly at `end` and that span and
 * every span from the first one up to `end` have the same file and include chain.
 * Failure: throws when neither case holds; it never guesses a location.
 */
export declare function locateComposed(spans: OriginSpan[], start: number, end: number): Location[];

export { compilePattern } from './resolve.ts';
