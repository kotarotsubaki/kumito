/*
 * Why: broken-input follow-up (SPEC-65), cross-page merging (SPEC-40) and suppression
 * (SPEC-43 to SPEC-45) depend on order, so one runner owns all of them.
 *
 * How, sequentially:
 * 1. a runtime-stage upstream diagnostic, else a catalog fault, ends the run (R-2);
 * 2. resolve levels; drop upstream rule findings whose level is null (core/* stays on);
 * 3. take the UTF-8 set from the source model, then run the gate detectors css/syntax and
 *    js/syntax on the files outside it; `broken` is the union of the UTF-8 set and the
 *    files that fail either syntax gate;
 * 4. run enabled detectors: source, then composed per non-blocked page, then site. A
 *    `file` detector is not called for a file that R-5's encoding or syntax exclusions
 *    take from its rule. A gate detector is not run again: its step-3 findings are the
 *    result;
 * 5. drop excluded detector findings (by primary file) and set `stage` from the catalog
 *    (F `source`, P `composed`, S `site`);
 * 6. merge; 7. scan the comments of each file once, then apply the comment rules, disables
 *    and approvals (core/, disable.ts).
 * Upstream and detector findings are filtered as two separate lists, so no step has to
 * search one list for the members of another.
 *
 * Contract:
 * - R-1 (pre): `config` passed validateRuleConfig; `site`/`siteDiagnostics` come from
 *   resolveSite and `compose` from composeSite of that config.
 * - R-2 (short-circuit): runtime upstream diagnostics are returned alone and untouched;
 *   otherwise a fault is returned as `[fault]`.
 * - R-3 (read-only): inputs are never mutated, masked or replaced; every detector sees
 *   the real bytes and text. No I/O, no state between calls.
 * - R-4 (paths): file sets hold srcDir-relative `SourceFile.path`; a diagnostic's primary
 *   file (`srcDir/path`) is mapped back through fileLoc before any comparison, so a
 *   nested srcDir works. A primary file outside the map excludes nothing.
 * - R-5 (exclusion, applies to findings, by rule):
 *   UTF-8 set = .html/.css/.js/.svg with `text === null` (independent of the files/utf8
 *   detector). Such a file keeps files/utf8 and the name, placement and size findings,
 *   and loses files/final-newline, indent, line-ending, max-line-length, max-lines,
 *   no-minified, trailing-whitespace, svg-safe, content-type and every non-files
 *   detector, except js/max-bytes when the bytes are valid UTF-8 (BOM only). Upstream
 *   findings that read content (e.g. core/outer-layout-document,
 *   core/inner-layout-document) are dropped for it too. Upstream findings that do not read
 *   content stay whatever their category: js/entry-policy is decided by file name and
 *   configuration alone, so it is reported beside files/utf8, and alone while that
 *   detector is pending.
 *   A css/syntax file loses every other css.json rule (its a11y/* too). A js/syntax file
 *   loses every other js.json rule except js/entry-policy and js/page-allow-valid, which
 *   the catalog leaves unaffected. A .js file that fails the script parse but parses as a
 *   module with an import or export declaration has no js/syntax finding and keeps only
 *   js/no-import and those same two js.json rules. Other categories still run and read the
 *   text, in `file` and `once` scope alike.
 *   A file with a files/junk finding loses its other files/* findings, upstream ones
 *   included.
 * - R-6 (blocked page): a composition-preventing core/* finding (no-outer-layout,
 *   outer-layout-document, slot-count, title-template, include-syntax, include-missing,
 *   include-cycle, page-document, missing-title, duplicate-title) on the page or one of
 *   its layouts or parts: no composed-stage detector, absent from `ctx.pages` and
 *   `ctx.compositions`, still in `site.files`. (composeSite already yields no
 *   composition for a files/utf8 page, layout or part.)
 * - R-7 (merge): only findings with `page` of a rule whose catalog stage is composed or
 *   site take part (SPEC-40; two equal source-stage findings stay two even when they carry
 *   different `page` values); key = (ruleId, locations, actual, expected, occurrence). This
 *   also merges within one `once` call. Per key keep the findings of the first page that
 *   has the most, so one shared layout/part occurrence gives one diagnostic, two equal
 *   findings on one page stay two, and per-page requirements stay per page. `page` and
 *   `occurrence` are stripped from every finding. No other deduplication.
 * - R-8 (post): upstream diagnostics that survive keep their shape; no finding is
 *   reported twice by this unit; order is unspecified.
 * - R-9 (failure guarantee): never rejects. A detector throw, an unknown rule ID or a
 *   finding whose ruleId differs from its detector's yields exactly `[internalError]`;
 *   partial results are discarded.
 * - R-10 (size, REQ-031): any number of findings in one file is reported in full. No list
 *   whose length depends on the input is spread into call arguments anywhere in
 *   src/check/ (`push(...list)`, `Math.max(...list)`, `apply`): the engine's argument limit
 *   turns about 100,000 items into a RangeError, and R-9 would then replace every finding
 *   by one kumito/internal. Append in a loop; array literals `[...a, ...b]` are safe. No
 *   step is quadratic in the number of findings or comments.
 */

import type { ComposeResult } from '../compose/index.ts';
import type { Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';
import type { Loaded } from './registry.ts';

/** Everything one run reads (R-1); `siteDiagnostics` are those resolveSite returned. */
export type RunChecksInput = {
  config: EffectiveConfig;
  site: SiteModel;
  compose: ComposeResult;
  siteDiagnostics: Diagnostic[];
};

/** Pre: R-1. Post: R-2 to R-8, R-10. Failure: R-9. `loaded` defaults to registry.ts `loaded`. */
export declare function runChecks(input: RunChecksInput, loaded?: Loaded): Promise<Diagnostic[]>;
