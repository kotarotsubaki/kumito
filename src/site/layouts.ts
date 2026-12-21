/*
 * Why: Every page needs its applicable outer-to-inner layout chain, and document tags in
 * inner layouts must be diagnosed (SPEC-18, SPEC-19, REQ-012 to REQ-014).
 *
 * How: parse5 8.1.1 drives the tokenizer through its real tree builder. A Parser
 * subclass, StartTagRecorder, overrides `onStartTag` to record `html`, `head` and `body`
 * start-tag tokens with their offsets before the tree builder may drop them. Document
 * mode decides "has an `<html>` start tag"; fragment mode in a `body` context scans inner
 * layouts. Chains come from pure folder indexing.
 *
 * Contract:
 * - Y-1 (decoding, OQ-5, OQ-13): `stored` is the lenient UTF-8 decoding of `bytes` with
 *   the BOM kept; parse5 sees `stored` without a leading U+FEFF; every position is
 *   computed on `stored` with positionsOf (code-point columns, only LF ends a line), the
 *   parse offset shifted by the BOM. Never reads the file again (REQ-017).
 * - Y-2 (has `<html>`, REQ-012): true when document-mode tokenizing (scripting disabled)
 *   yields an `html` start-tag token anywhere; comments, RCDATA, RAWTEXT and implied tags
 *   never count. The `html` element's source location is not used (attempt-3 S1-1).
 * - Y-3 (kinds): `layout.html` at depth 1 is the root outer layout, even without
 *   `<html>`, in which case it gets one core/outer-layout-document at 1:1, stage
 *   `source`. A `layout.html` whose parent segment is a group is that group's outer
 *   layout when Y-2 holds, else inner. Every other `layout.html` is inner.
 * - Y-4 (core/inner-layout-document, REQ-013): one diagnostic per recorded `html`,
 *   `head` or `body` start tag of an inner layout, stage `source`, from the tag's `<` to
 *   just after its `>`, `actual` and `expected` null.
 * - Y-5 (chain, REQ-014): for a page in folder D (groups kept), the first folder F from D
 *   up to srcDir holding an outer layout decides: that layout, then the inner layouts of
 *   the folders strictly below F down to D, outer to inner. An error page gets
 *   `['layout.html']` when the root layout exists. A page or error page with no outer
 *   layout gets one core/no-outer-layout at the page, 1:1, stage `site`, and chain `[]`.
 * - Y-6 (hook guard): if `getFragmentParser` ever stops returning a StartTagRecorder, the
 *   scan throws a non-errno Error (-> kumito/internal) instead of silently finding no
 *   tags. parse5 is pinned and test/repository.test.ts guards the pin.
 */

import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';

/**
 * `layoutsFor(p)` returns a fresh copy of the Y-5 chain for a page or error page, and `[]`
 * for any other path; it performs no I/O and no parsing (all work is done up front).
 */
export type LayoutResult = {
  layoutsFor(page: string): string[];
  diagnostics: Diagnostic[];
};

/**
 * Pre: `files` is the complete classified list of one fault-free walk; each layout's
 * `bytes` is its single read.
 * Post: Y-1 to Y-6; diagnostics in order: outer-layout-document, inner-layout-document
 * (by layout path, then tag order), no-outer-layout (by page path). Inputs not mutated.
 */
export function resolveLayouts(
  config: EffectiveConfig,
  files: readonly SourceFile[],
): LayoutResult {
  throw new Error('Not implemented');
}
