/*
 * Why: emission (basePath rewrite) and the later HTML, CSS, JS and file rules (#7 to #10)
 * must agree on what a reference is and where it points; one shared, pure classifier and
 * one attribute table keep them from drifting (SPEC-64, REQ-013).
 *
 * How: string-prefix classification in the SPEC-64 order, an internal-path splitter with
 * UTF-8 percent-decoding, the SPEC-64 attribute table as data, the `link` exclusion test,
 * and the WHATWG srcset candidate scanner.
 *
 * Contract:
 * - F-1 (classification): `value` = `raw` with leading/trailing ASCII whitespace removed;
 *   then, first match wins, scheme names compared ASCII case-insensitively: `data:` ->
 *   `data`; `https:`, `http:` or a leading `//` -> `external`; `mailto:`/`tel:` ->
 *   `unchecked` when `inLinkHref` (the `href` of `a`/`area`), else `scheme`; any other
 *   `^[A-Za-z][A-Za-z0-9+.-]*:` -> `scheme`; leading `#` -> `same-page`; leading `/` ->
 *   `internal`; anything else (empty included) -> `relative`.
 * - F-2 (internal split): only for `internal`: `path` = `value` up to the first `?` or `#`;
 *   `query` = from that `?` up to the first `#` after it; `fragment` = from the first `#`;
 *   each `''` when absent, and `path + query + fragment === value`. `decoded` =
 *   decodeURIComponent(path), or `null` when malformed (the target cannot exist).
 *   `linkFormFault` = the path (judged on `decoded`, on `path` when `decoded` is null) has
 *   a `.` or `..` segment, or an empty segment other than the leading one and the final
 *   one after a trailing `/` (`/a//b`, `/./`, `/a/../b/` fault; `/`, `/a/` do not). Other
 *   kinds leave these fields undefined.
 * - F-3 (table): REFERENCE_ATTRIBUTES lists exactly the SPEC-64 HTML rows: `a`/`area`
 *   `href`; `img`/`source` `src` (rewrite) and `srcset` (srcset); `video` `src`/`poster`;
 *   `audio`/`track` `src`; `link` `href`; `form` `action`; `button`/`input` `formaction`;
 *   `meta` `content` (og-image, only for `property="og:image"`), each with the table's
 *   existence and external rule IDs (`null` where "not checked" / "left as written") and
 *   the asset-reference flag (`false` for the form rows only). Element and attribute
 *   names are lowercase. Nothing outside the table is a reference.
 * - F-4 (isReferenceLink): false when the ASCII-whitespace-split, ASCII-lowercased `rel`
 *   tokens contain `stylesheet`, `modulepreload` or `canonical`, or contain `preload` with
 *   `as` (trimmed, lowercased) `style`/`script` or an href path (lowercased) ending
 *   `.css`/`.js`/`.mjs`; true otherwise (`rel="icon"` is true).
 * - F-5 (srcsetUrls): the WHATWG candidate scan: skip ASCII whitespace and commas; the URL
 *   is the following run of non-whitespace; if it ends with commas, they are removed and
 *   no descriptors are parsed (the next candidate starts right after); otherwise the
 *   descriptors are skipped up to the next comma outside parentheses. Returns the URL
 *   spans `[start, end)` within `value`, in order, never overlapping.
 * - F-6 (purity): no I/O, no throw for any string input, inputs not mutated.
 */

import type { DefaultTreeAdapterMap } from 'parse5';

type Element = DefaultTreeAdapterMap['element'];

export type RefKind = 'data' | 'external' | 'unchecked' | 'scheme' | 'same-page' | 'internal' | 'relative';

/** `path`, `query`, `fragment`, `decoded`, `linkFormFault` are set only for `internal` (F-2). */
export type Reference = {
  kind: RefKind;
  value: string;
  path?: string;
  query?: string;
  fragment?: string;
  decoded?: string | null;
  linkFormFault?: boolean;
};

/** Post: F-1, F-2. Total over all strings. */
export declare function classifyReference(raw: string, inLinkHref: boolean): Reference;

/** One SPEC-64 row (F-3). `mode` is how emission rewrites the value (emit/rewrite.ts W-1). */
export type RefAttribute = {
  element: string;
  attribute: string;
  mode: 'rewrite' | 'srcset' | 'og-image';
  existence: string;
  external: string | null;
  assetReference: boolean;
};

export declare const REFERENCE_ATTRIBUTES: readonly RefAttribute[];

/** Pre: `link` is an HTML `link` element. Post: F-4. */
export declare function isReferenceLink(link: Element): boolean;

/** Post: F-5. */
export declare function srcsetUrls(value: string): { start: number; end: number }[];
