/*
 * Why: rules that run after composition (#7, #10 and this unit's include rules) must
 * report a node at its source file position plus every include call that brought it
 * there, while the frozen types give only a flat `Origin[]` and `includeChain: string[]`
 * (SPEC-28, REQ-016, OQ-1, OQ-5).
 *
 * How: composition emits one Origin per element, attribute and text node in
 * serialization order of `ComposedPage.html`. `originSpans` re-tokenizes that html with a
 * recording `Parser` subclass (document mode, scripting disabled) and zips its element,
 * attribute and character-run tokens with the origins in order. `locationsOf` decodes an
 * Origin into diagnostic locations.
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
 * - O-4 (originSpans): returns `{ kind, start, end, origin }[]` with UTF-16 offsets into
 *   `composed.html`, in token order: one `element` span per start-tag token followed by
 *   one `attribute` span per attribute, and one `text` span per maximal run of character
 *   tokens (a comment, doctype or tag token ends a run). Generated head elements are not
 *   in `html`, so they never appear. The zip is by token stream, so tree-builder
 *   restructuring on re-parse does not shift it. Invariant for html produced by
 *   composeSite: `originSpans(p).length === p.origins.length`.
 * - shortcut: content that re-tokenizes differently from the tree (a `plaintext`
 *   element, or a slot or include inside `svg`/`math` or a raw-text element) can
 *   misalign spans after that point; the zip stops at the shorter list. Upgrade when U4
 *   reports a real page hitting it.
 */

import type { ComposedPage, Location, Origin } from '../types.ts';

/** Pre: `origin` comes from a ComposedPage of composeSite. Post: O-3. */
export declare function locationsOf(origin: Origin): Location[];

/** Pre: `composed` comes from composeSite, unmodified. Post: O-4. Pure; no I/O. */
export declare function originSpans(composed: ComposedPage): {
  kind: 'element' | 'attribute' | 'text';
  start: number;
  end: number;
  origin: Origin;
}[];
