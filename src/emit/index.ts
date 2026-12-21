/*
 * Why: U5 needs, from one in-memory call, the complete output set of a site (pages, error
 * pages, hashed CSS and JS, assets, sitemap, redirect pages) together with the
 * composition diagnostics, so `check` and `build` judge exactly what would be written
 * (SPEC-25 to SPEC-27, SPEC-29, SPEC-62 to SPEC-64, REQ-001, REQ-009 to REQ-012,
 * REQ-014, REQ-015, REQ-017 to REQ-019).
 *
 * How: inside one try/catch: composeSite once -> CSS/JS text processing (CRLF -> LF,
 * disable-comment removal, basePath rewrite, hashing, JS hashed-URL substitution) ->
 * per composition: HTML reference rewrite, disable-comment removal and generated head
 * on the parse5 tree, then serialize -> assets -> sitemap and redirect pages -> sort.
 *
 * Contract:
 * - M-1 (pre): as composeSite E-1, plus `head` already resolved from levels by the
 *   caller (this unit resolves no level; tests pass it directly).
 * - M-2 (post, pass-through): `pages` and `diagnostics` are exactly composeSite's, same
 *   order; emission adds no rule diagnostic. `spans[i]` is `compositions[i].spans`, the
 *   offset map of `pages[i].html` (origins.ts O-4), so `spans.length === pages.length`.
 * - M-3 (post, output set, SPEC-26): `files` holds exactly: the HTML of every
 *   composition at `source.outPath`; `sitemap.xml`; one redirect page per redirect
 *   source that is not a page URL; every `asset` at its `outPath` with its source bytes;
 *   every CSS/JS file auto-linked from at least one composition; and, transitively, every
 *   CSS/JS file whose source site path a string literal of output JS names. CSS and JS are
 *   never present at their source paths. Paths are outDir-relative, '/'-separated, contain
 *   no basePath, are unique, and are sorted by compareCodePoints. Path conflicts with U2
 *   routes are files/route-conflict (U2) and are not re-detected.
 * - M-4 (hashing, SPEC-26): a CSS/JS file is named `_kumito/<base without ext>.<h>.<ext>`
 *   where `<h>` is the first 16 lowercase hex digits of SHA-256 over its UTF-8 text after
 *   basePath rewriting and before hashed-URL substitution. Equal name and bytes share one
 *   file; equal name with different bytes throws `hash collision: <path>` inside the
 *   boundary (-> M-5). `createHash` is looked up from `node:crypto` at call time.
 * - M-5 (failure guarantee): never throws. Any caught error gives exactly `{ pages: [],
 *   diagnostics: [internalError('internal fault: ' + escapeArg(reason, 128))], files: [],
 *   spans: [] }`; nothing partial is returned. A composeSite fault is returned as is.
 * - M-6 (side effects): as composeSite E-5; `node:crypto` is the only Node built-in used.
 *   Two calls with equal inputs give byte-equal `files`.
 */

import type { OriginSpan } from '../compose/origins.ts';
import type { ComposedPage, Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';

/**
 * Head arguments (SPEC-62, OQ-12). `allowOrigins` is `<F>`'s source list (`[]` when
 * html/form-action is off or has none), in configuration order. `noNetworkOff` decides
 * `<C>` completely: true when js/no-network resolves to off (value `"off"` or a level
 * whose default is null). The three `*Off` flags mean "the resolved level is off".
 */
export type HeadArgs = {
  allowOrigins: string[];
  externalResourceOff: boolean;
  formActionOff: boolean;
  noNetworkOff: boolean;
};

/** `path` is outDir-relative without basePath; `bytes` are the exact file contents. */
export type OutputFile = {
  path: string;
  bytes: Uint8Array;
};

export type EmitResult = {
  pages: ComposedPage[];
  diagnostics: Diagnostic[];
  files: OutputFile[];
  spans: OriginSpan[][];
};

/** Pre: M-1. Post: M-2 to M-4. Failure: M-5. Side effects: M-6. */
export declare function emitSite(
  config: EffectiveConfig,
  configFileName: string,
  site: SiteModel,
  head: HeadArgs,
): EmitResult;
