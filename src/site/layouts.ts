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

import { Parser, defaultTreeAdapter, html, type DefaultTreeAdapterMap, type Token } from 'parse5';
import { escapeArg } from '../config/diagnostics.ts';
import { positionsOf } from '../config/position.ts';
import type { Diagnostic, EffectiveConfig, SourceFile } from '../types.ts';
import { fileLoc, isGroup, violation } from './model.ts';

/**
 * `layoutsFor(p)` returns a fresh copy of the Y-5 chain for a page or error page, and `[]`
 * for any other path; it performs no I/O and no parsing (all work is done up front).
 */
export type LayoutResult = {
  layoutsFor(page: string): string[];
  diagnostics: Diagnostic[];
};

type Hit = { name: string; start: number; end: number };

class StartTagRecorder extends Parser<DefaultTreeAdapterMap> {
  readonly hits: Hit[] = [];

  override onStartTag(token: Token.TagToken): void {
    if (token.tagName === 'html' || token.tagName === 'head' || token.tagName === 'body') {
      this.hits.push({ name: token.tagName, start: token.location!.startOffset, end: token.location!.endOffset });
    }
    super.onStartTag(token);
  }
}

const PARSE_OPTIONS = { scriptingEnabled: false, sourceCodeLocationInfo: true } as const;

function documentHits(text: string): Hit[] {
  const parser = new StartTagRecorder(PARSE_OPTIONS);
  parser.tokenizer.write(text, true);
  return parser.hits;
}

function fragmentHits(text: string): Hit[] {
  const built = StartTagRecorder.getFragmentParser(
    defaultTreeAdapter.createElement('body', html.NS.HTML, []),
    PARSE_OPTIONS,
  );
  if (!(built instanceof StartTagRecorder)) throw new Error('parse5 did not construct the start-tag recorder');
  built.tokenizer.write(text, true);
  return built.hits;
}

function parent(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash === -1 ? '' : path.slice(0, slash);
}

function innerDiagnostics(config: EffectiveConfig, file: SourceFile, stored: string, bom: number): Diagnostic[] {
  const position = positionsOf(stored);
  return fragmentHits(stored.slice(bom)).map((hit) => violation(
    'core/inner-layout-document', 'source',
    [{ file: fileLoc(config, file.path).file, start: position(hit.start + bom), end: position(hit.end + bom) }],
    null, null, `Document tag in an inner layout: ${hit.name}`, null,
  ));
}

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
  const diagnostics: Diagnostic[] = [];
  const outer = new Map<string, string>();
  const inner = new Map<string, string>();
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });

  for (const file of files) {
    if (file.kind !== 'layout') continue;
    const stored = decoder.decode(file.bytes);
    const bom = stored.startsWith('\uFEFF') ? 1 : 0;
    const folder = parent(file.path);
    if (folder === '') {
      outer.set('', file.path);
      if (!documentHits(stored.slice(bom)).some((hit) => hit.name === 'html')) {
        diagnostics.push(violation(
          'core/outer-layout-document', 'source', [fileLoc(config, file.path)], null, null,
          `Root layout has no html start tag: ${escapeArg(file.path, 128)}`, null,
        ));
      }
      continue;
    }
    const group = isGroup(folder.split('/').pop() as string);
    if (group && documentHits(stored.slice(bom)).some((hit) => hit.name === 'html')) {
      outer.set(folder, file.path);
      continue;
    }
    inner.set(folder, file.path);
    diagnostics.push(...innerDiagnostics(config, file, stored, bom));
  }

  const chains = new Map<string, string[]>();
  for (const file of files) {
    if (file.kind !== 'page' && file.kind !== 'error-page') continue;
    let chain: string[] = [];
    if (file.kind === 'error-page') {
      const root = outer.get('');
      if (root !== undefined) chain = [root];
    } else {
      let folder = parent(file.path);
      let chosen: string | undefined;
      while (true) {
        if (outer.has(folder)) {
          chosen = folder;
          break;
        }
        if (folder === '') break;
        folder = parent(folder);
      }
      if (chosen !== undefined) {
        chain = [outer.get(chosen) as string];
        const inside: string[] = [];
        for (let folder = parent(file.path); folder !== chosen; folder = parent(folder)) inside.push(folder);
        inside.reverse();
        for (const folder of inside) {
          const layout = inner.get(folder);
          if (layout !== undefined) chain.push(layout);
        }
      }
    }
    if (chain.length === 0) {
      diagnostics.push(violation(
        'core/no-outer-layout', 'site', [fileLoc(config, file.path)], null, null,
        `No outer layout applies to: ${escapeArg(file.path, 128)}`, null,
      ));
    }
    chains.set(file.path, chain);
  }

  return { layoutsFor: (page: string) => [...(chains.get(page) ?? [])], diagnostics };
}
