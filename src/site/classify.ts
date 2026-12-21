/*
 * Why: Later units need one stable kind, URL, output path and content for each source
 * file (SPEC-15, SPEC-16, REQ-006 to REQ-008, REQ-017).
 *
 * How: Pure classification of walked files into SourceFile values, recording the two
 * placement rules and the junk-matched set that names and routes consult.
 *
 * Contract:
 * - C-1 (kind), by the exact, case-sensitive extension: `html` -> `part` under the root
 *   `_parts/`, else `layout` for base `layout.html`, else `error-page` at depth 1 for
 *   `/^[0-9]{3}\.html$/` valued 400 to 599, else `page`; `css` -> `css`; `js` -> `js`;
 *   anything else -> `asset` (`a.HTML`, `app.JS`, `.mjs`, `.ts`, no extension).
 *   `docs/_parts/` is an ordinary folder (OQ-7).
 * - C-2 (files/error-page-place): a file outside the root `_parts` whose base matches
 *   `/^[0-9]{3}\.html$/` and that is not an error page; it stays a `page`. `actual` is
 *   the path.
 * - C-3 (files/parts-content): a file under the root `_parts/` whose extension is not
 *   exactly `html` or `css`. `actual` is `'.' + ext`, or `''` when `base` has no `.`.
 * - C-4 (junk, REQ-007): junk-matched files skip C-2 and C-3 and are returned in
 *   `junkMatched`; they are still classified and listed normally. Invariant: a file of
 *   kind css, js, page, error-page, layout or part can never be junk-matched (each junk
 *   suffix changes the extension), so ownership and layouts need no junk input.
 * - C-5 (url, outPath, REQ-008): computed on the path with every group segment removed
 *   (never under the root `_parts`, never the file-name segment); no `basePath`. A page
 *   gets `url` `/<dir>/` and `outPath` `<dir>/index.html` for `index.html`, otherwise
 *   `/<d/x>/` and `<d/x>/index.html` (the root index gives `/` and `index.html`). An
 *   error page and an asset get `outPath` equal to the group-removed path and no `url`
 *   property. layout, part, css and js get `outPath: null` and no `url` property.
 * - C-6 (content, REQ-017): `bytes` is the walk's buffer, not copied or re-read. For the
 *   exact extensions html, css, js and svg, `text` is the fatal UTF-8 decoding, `null`
 *   on invalid UTF-8 or a leading BOM; for any other extension `text` is `null`.
 * - C-7: inputs are not mutated; stage of C-2 and C-3 is `source`, location `fileLoc`.
 */

import { escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, SourceFile, SourceKind } from '../types.ts';
import { EXPECTED, fileLoc, isGroup, splitName, underRootParts, violation } from './model.ts';

/** `files` keeps input order; `junkMatched` holds srcDir-relative paths (C-4). */
export type ClassificationResult = {
  files: SourceFile[];
  diagnostics: Diagnostic[];
  junkMatched: Set<string>;
};

/**
 * Pre: `path` is a regular file's srcDir-relative path (M-1). Callers never ask for a
 * folder or a link: those are never junk-matched (REQ-007).
 * Post: true exactly when all hold: `base` ends, ASCII case-insensitively, in `~`,
 * `.swp`, `.bak`, `.orig` or `.tmp`; `config.rules['files/junk'] !== 'off'`; and `path`
 * is not an exact entry of that rule's object `allow` array (a missing or non-array
 * `allow` counts as `[]`). Pure; does not resolve rule levels (that is U4a).
 */
export function isJunkMatched(config: EffectiveConfig, path: string): boolean {
  const base = path.split('/').pop() as string;
  if (!/(~|\.swp|\.bak|\.orig|\.tmp)$/i.test(base)) return false;
  const rule = config.rules['files/junk'];
  if (rule === 'off') return false;
  const allow = typeof rule === 'object' && rule !== null && !Array.isArray(rule)
    ? (rule as { allow?: unknown }).allow
    : undefined;
  return !Array.isArray(allow) || !allow.includes(path);
}

function decodedText(ext: string, bytes: Uint8Array): string | null {
  if (!['html', 'css', 'js', 'svg'].includes(ext)) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    return text.startsWith('\uFEFF') ? null : text;
  } catch {
    return null;
  }
}

/**
 * Pre: `inputs` are the walk's regular files, each path unique (M-1).
 * Post: C-1 to C-7, one SourceFile per input. Pure; throws only on a programming error.
 */
export function classifyFiles(
  config: EffectiveConfig,
  inputs: readonly { path: string; bytes: Uint8Array }[],
): ClassificationResult {
  const files: SourceFile[] = [];
  const diagnostics: Diagnostic[] = [];
  const junkMatched = new Set<string>();

  for (const input of inputs) {
    const { path, bytes } = input;
    const base = path.split('/').pop() as string;
    const { name, ext } = splitName(base);
    const junk = isJunkMatched(config, path);
    if (junk) junkMatched.add(path);
    let kind: SourceKind;
    if (ext === 'html') {
      if (underRootParts(path)) kind = 'part';
      else if (base === 'layout.html') kind = 'layout';
      else if (!path.includes('/') && /^[0-9]{3}$/.test(name) && Number(name) >= 400 && Number(name) <= 599) kind = 'error-page';
      else kind = 'page';
    } else if (ext === 'css') kind = 'css';
    else if (ext === 'js') kind = 'js';
    else kind = 'asset';

    const location = fileLoc(config, path);
    if (!junk && ext === 'html' && !underRootParts(path) && /^[0-9]{3}\.html$/.test(base) && kind !== 'error-page') {
      diagnostics.push(violation(
        'files/error-page-place', 'source', [location], path, EXPECTED['files/error-page-place'],
        `Misplaced error page: ${escapeArg(path, 128)}`, null,
      ));
    }
    if (!junk && underRootParts(path) && ext !== 'html' && ext !== 'css') {
      diagnostics.push(violation(
        'files/parts-content', 'source', [location], base.includes('.') ? `.${ext}` : '', EXPECTED['files/parts-content'],
        `Unsupported file in _parts: ${escapeArg(path, 128)}`, null,
      ));
    }

    const segments = path.split('/');
    const routed = underRootParts(path)
      ? path
      : segments.filter((segment, index) => index === segments.length - 1 || !isGroup(segment)).join('/');
    let url: string | undefined;
    let outPath: string | null = null;
    if (kind === 'page') {
      if (routed === 'index.html' || routed.endsWith('/index.html')) {
        outPath = routed;
        if (routed === 'index.html') url = '/';
        else url = `/${routed.slice(0, routed.lastIndexOf('/'))}/`;
      } else {
        const stem = routed.slice(0, -'.html'.length);
        url = `/${stem}/`;
        outPath = `${stem}/index.html`;
      }
    } else if (kind === 'error-page' || kind === 'asset') {
      outPath = routed;
    }
    files.push({ path, kind, ...(url === undefined ? {} : { url }), outPath, bytes, text: decodedText(ext, bytes) });
  }
  return { files, diagnostics, junkMatched };
}
