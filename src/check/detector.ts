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
 *   did not decode or parse; parsing detectors and reference collectors skip them.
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
 */

import type { Composition } from '../compose/index.ts';
import { locationsOf, type OriginSpan } from '../compose/origins.ts';
import type { ComposedPage, Diagnostic, Location, Options, RuleContext } from '../types.ts';

export type CheckContext = RuleContext & {
  pages: ComposedPage[];
  compositions: Composition[];
  composition?: Composition;
  broken: ReadonlySet<string>;
};

export type Finding = Diagnostic & {
  page?: string;
  occurrence?: string;
};

export type Detector = {
  id: string;
  scope: 'file' | 'page' | 'once';
  check(ctx: CheckContext, options: Options): Finding[] | Promise<Finding[]>;
};

/**
 * Pre: `spans` belong to the composition whose html `start`/`end` (UTF-16, end exclusive)
 * index.
 * Post: the source position first, then the include calls, innermost first (SPEC-28), of
 * - the narrowest span containing the whole range, whatever other spans the range covers;
 * - only when no span contains the whole range, the narrowest span containing `start`,
 *   provided every span the range covers has the same file and include chain. Closing tags
 *   have no span, so a serialized element range may extend past its opening-tag span; it is
 *   located where it begins. What follows the range plays no role: the last paragraph of a
 *   page maps to the page although layout markup comes next.
 * Failure: when no span contains the whole range, throws if no span contains `start` or if
 * the covered spans come from different sources; it never guesses a location.
 */
export function locateComposed(spans: OriginSpan[], start: number, end: number): Location[] {
  let found: OriginSpan | undefined;
  for (const span of spans) {
    if (span.start <= start && span.end >= end && (found === undefined || span.end - span.start < found.end - found.start)) {
      found = span;
    }
  }
  if (found !== undefined) return locationsOf(found.origin);

  // A serialized range can include closing tags, which have no spans of their own. Accept
  // it only when every covered span has the same source.
  const source = (span: OriginSpan) => JSON.stringify([span.origin.file, span.origin.includeChain]);
  const first = spans.find((span) => span.start <= start && span.end > start);
  if (first !== undefined) {
    const boundary = spans.find((span) => span.start === end && source(span) === source(first));
    const covered = spans.filter((span) => span.start >= first.start && span.start < end);
    if (boundary !== undefined && covered.every((span) => source(span) === source(first))) {
      return locationsOf(first.origin);
    }
  }
  throw new Error(`no origin span contains ${start}..${end}`);
}

export { compilePattern } from './resolve.ts';
