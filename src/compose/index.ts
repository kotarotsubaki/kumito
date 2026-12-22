/*
 * Why: U4 checks the composed tree and U5 builds the output; both need one deterministic
 * composition of every page and error page, the diagnostics of the 14 rules detected in
 * this unit, and the parse5 tree that emission mutates (SPEC-21 to SPEC-24,
 * SPEC-28, SPEC-29 (3), REQ-001 to REQ-008, REQ-016, REQ-018).
 *
 * How: one synchronous pass inside a single try/catch that is the runtime-fault boundary:
 * (1) rules.ts judges every HTML source file with non-null text once (source stage);
 * (2) compose.ts composes each page and error page in `site.files` order (composed stage,
 * deduplicated across pages); (3) redirects.ts judges `config.redirects` (site stage).
 * Nothing is cached between calls; every call parses every file afresh.
 * Before (1), the call creates one source Locator (parse.ts L-1..L-5) and passes it to
 * (1) and (2), so each source file's line-start index is built at most once per call and
 * discarded when the call returns or throws (issue #41). It is a local of the call, not
 * module state, so E-5 holds; a RangeError from it is caught by the same E-4 boundary.
 *
 * Contract:
 * - E-1 (pre): `config` comes from a successful loadConfig, `configFileName` is the
 *   `configFile.name` of that same call, and `site` comes from resolveSite of the same
 *   config. Inputs are never mutated (`SourceFile.bytes`/`text` included).
 * - E-2 (post, pages): `pages[i] === compositions[i].page`. There is one entry per `page`
 *   and `error-page` file, in `site.files` order, exactly when its composition is possible:
 *   `layoutsFor(path)` is non-empty, every layout has at least one `kumito-slot`, and the
 *   page, every layout of its chain and every part it reaches have non-null `text`
 *   (REQ-002, REQ-003). A missing or cyclic include does not make composition impossible;
 *   the include is dropped and diagnosed.
 * - E-3 (post, diagnostics): only the 14 rule IDs of Issue #5: core/slot-count,
 *   core/include-syntax, core/include-missing, core/include-cycle, core/page-document,
 *   core/head-position, core/forbidden-meta, core/duplicate-meta, core/missing-title,
 *   core/duplicate-title, core/title-template, html/no-manual-generated-head,
 *   site/redirect-valid, site/redirect-chain. Each has severity `error`, the catalog stage (source for the first-stage
 *   rules, composed for include-missing/include-cycle, site for the redirect rules),
 *   `actual`/`expected` per the catalog (digits and `= 1` for slot-count and
 *   title-template, the redirect source and null for the redirect rules, null otherwise),
 *   and English `message`/`fix`; `fix` never suggests `off` or a disable comment.
 *   Order: source stage in `site.files` order, then composed stage in page order, then
 *   site stage. U3 applies no level: site/redirect-chain is emitted at every level and
 *   #6/U5 drop it where the catalog level is null (OQ-9).
 * - E-4 (failure guarantee): never throws. Any caught error gives exactly
 *   `{ pages: [], compositions: [], diagnostics: [internalError('internal fault: ' +
 *   escapeArg(reason, 128))] }`; partial results are discarded. kumito/io-error cannot
 *   occur because no I/O is performed.
 * - E-5 (side effects): no file-system, network, stdout or stderr access, no signal
 *   handler, no process termination, no module-level mutable state; two calls with equal inputs
 *   give deep-equal results and byte-equal `html`.
 */

import type { DefaultTreeAdapterMap } from 'parse5';
import { escapeArg, internalError } from '../config/diagnostics.ts';
import type { ComposedPage, Diagnostic, EffectiveConfig, SiteModel, SourceFile } from '../types.ts';
import { composePages, type TextPart } from './compose.ts';
import type { OriginSpan } from './origins.ts';
import { createLocator, type Node, type TextNode } from './parse.ts';
import { redirectDiagnostics } from './redirects.ts';
import { sourceDiagnostics } from './rules.ts';

type Document = DefaultTreeAdapterMap['document'];

/**
 * One composed page as emission needs it.
 * Invariants: `page.page === source.path`; `layouts` equals `site.layoutsFor(source.path)`
 * and is non-empty; `parts` holds `_parts/<src>.html` paths in first-appearance preorder of
 * the composed tree, each once (SPEC-25 order input); `title` is the page's title string
 * (REQ-006), `''` when the page has no title. `document` is owned by the caller after
 * return: emission mutates it, so it must not be shared between compositions, and
 * `page.html`/`page.origins` were taken before any mutation. `spans` is
 * `originSpans(document, page.origins)` taken at that same moment (origins.ts O-4):
 * `spans.length === page.origins.length` and each span indexes `page.html`.
 */
export type Composition = {
  page: ComposedPage;
  source: SourceFile;
  document: Document;
  layouts: string[];
  parts: string[];
  title: string;
  spans: OriginSpan[];
  sources: Map<Node, SourceFile>;
  textParts: Map<TextNode, TextPart[]>;
};

export type ComposeResult = {
  pages: ComposedPage[];
  compositions: Composition[];
  diagnostics: Diagnostic[];
};

/** Pre: E-1. Post: E-2, E-3. Failure: E-4. Side effects: E-5. */
export function composeSite(
  config: EffectiveConfig,
  configFileName: string,
  site: SiteModel,
): ComposeResult {
  try {
    const locate = createLocator(config);
    const source = sourceDiagnostics(locate, site);
    const composed = composePages(locate, site);
    const redirects = redirectDiagnostics(config, configFileName, site);
    return {
      pages: composed.compositions.map((composition) => composition.page),
      compositions: composed.compositions,
      diagnostics: [...source, ...composed.diagnostics, ...redirects],
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { pages: [], compositions: [], diagnostics: [internalError(`internal fault: ${escapeArg(reason, 128)}`)] };
  }
}
