/*
 * Why: rules that run after composition (#7, #10 and this unit's include rules) must
 * report a node at its source file position plus every include call that brought it
 * there, while the frozen types give only a flat `Origin[]` and `includeChain: string[]`
 * (SPEC-28, REQ-016, OQ-1, OQ-5). Mapping an offset of `ComposedPage.html` back to its
 * node cannot be done from `html` alone: the composed tree is not always what `html`
 * re-parses or re-tokenizes to. A `plaintext` element followed by siblings (parse5 8.1.1
 * probe: page body `<plaintext>hello` before the layout's `<footer>after</footer>` keeps
 * the footer in the tree, but the re-parse swallows it into plaintext text), or an HTML
 * raw-text element spliced into `svg`/`math` (its raw `<` re-tokenizes as tags), change
 * the token stream, and two different trees can serialize to the same `html` with the
 * same node count. So the spans are recorded from the tree itself.
 *
 * How: composition emits one Origin per element, attribute and text node in
 * serialization order of `ComposedPage.html`. Right after taking `html` (compose.ts C-9),
 * it calls `originSpans` on the same unmutated tree; the walk follows parse5's
 * `serialize` order and output rules exactly, so each span indexes `html` without
 * re-reading it. The result travels as `Composition.spans` and `EmitResult.spans`
 * (`ComposedPage` is frozen). `locationsOf` decodes an Origin into diagnostic locations.
 * U4 maps a position in `html` (for example from html-validate) to a UTF-16 offset,
 * picks the narrowest span containing it, and calls `locationsOf` on its origin.
 *
 * Contract:
 * - O-1 (origin order): for each element in serialization order: its Origin (start-tag
 *   span; an element implied without a start tag gets its file's 1:1-1:1), then one Origin
 *   per attribute in attribute order (the attribute's span); each text node one Origin.
 *   Comments and the doctype contribute none. Every element, attribute and text node of
 *   `html` has exactly one Origin.
 * - O-2 (includeChain): one entry per include call, outermost first; each entry is
 *   `JSON.stringify([file, startLine, startColumn, endLine, endColumn])` of the calling
 *   `kumito-include` start tag, with `file` in the parse.ts P-3 form. Layout and page
 *   nodes have `[]`.
 * - O-3 (locationsOf): returns `[{ file, start, end }, ...decoded includeChain in reverse]`
 *   (the node first, then call positions innermost to outermost). Pure; never mutates
 *   the Origin. A malformed entry (not produced by this unit) throws.
 * - O-4 (originSpans): pre: `document` is a composed tree before any emission mutation and
 *   `origins` is its O-1 list. Returns exactly one span per origin, `spans[i].origin ===
 *   origins[i]` and `spans.length === origins.length` for every input; nothing is
 *   truncated, skipped or merged. Offsets are UTF-16 offsets into
 *   `html = serialize(document, { scriptingEnabled: false })` (template content included),
 *   in serialization order. `element`: `html.slice(start, end)` is the node's whole start
 *   tag `<name ...>`. `attribute`: the slice is `name="value"` as serialize writes it
 *   (namespace prefix included, the separating space excluded), inside its element's span.
 *   `text`: the slice is the node's serialized text: raw under an HTML-namespace `style`,
 *   `script`, `xmp`, `iframe`, `noembed`, `noframes` or `plaintext` parent, escaped
 *   elsewhere (a foreign `style`/`script` included); `start === end` for an empty node.
 *   Spans depend only on the tree, never on how `html` re-tokenizes or re-parses.
 *   Generated head elements are not in the tree, so they never appear. Pure; no I/O.
 * - O-5 (oracles, implementation stage; on each, O-4's length and slice equalities hold
 *   for every span): (a) page body `<plaintext>hello` in a layout slot followed by
 *   `<footer>after</footer>`: the plaintext text span slices `hello`, the footer element
 *   span slices `<footer>` with the layout's Origin, the next text span slices `after`;
 *   (b) page `<plaintext>a</plaintext><p>b`: one text span slices `a</plaintext><p>b`;
 *   (c) `<svg><kumito-include src="s"></kumito-include></svg><footer>after</footer>` with
 *   `_parts/s.html` = `<style>a<b></b></style>`: an element span for `style`, one text span
 *   slicing `a<b></b>` with the part's Origin and include chain, then the footer spans;
 *   (d) a `kumito-slot` inside `<math>` and inside `<svg>`: the page nodes' spans in place;
 *   (e) `<script><kumito-include src="x"></kumito-include></script>` in a layout: no
 *   include runs (raw text), one text span slicing the whole script text.
 */

import type { DefaultTreeAdapterMap } from 'parse5';
import type { Location, Origin } from '../types.ts';

type Document = DefaultTreeAdapterMap['document'];

/** One node's place in `ComposedPage.html` (O-4). */
export type OriginSpan = {
  kind: 'element' | 'attribute' | 'text';
  start: number;
  end: number;
  origin: Origin;
};

/** Pre: `origin` comes from a ComposedPage of composeSite. Post: O-3. */
export declare function locationsOf(origin: Origin): Location[];

/** Pre and post: O-4. Pure; no I/O; never mutates `document` or `origins`. */
export declare function originSpans(document: Document, origins: Origin[]): OriginSpan[];
