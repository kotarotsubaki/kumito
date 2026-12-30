/*
 * Why: directives apply only to real HTML, CSS and JS comments, never to look-alikes in
 * strings, attribute values or raw text; a file that does not decode or parse is not
 * scanned at all (catalog core/disable-comment, core/foreign-directive). What a comment
 * says is decided by the parser: a slice of the source keeps repaired delimiters (`--` at
 * EOF, `--!>`) and cuts names out of `<!name>` and `</ name>`, which hid directives
 * (owner decision C2-1, C2-2).
 *
 * How: HTML through a parse5 Parser subclass (scripting off) that records every comment
 * token, so no list of malformed forms is needed. The parse context is the one compose
 * uses: document for the root `layout.html` and for a group `layout.html` in which parse5,
 * in document mode, reports an `html` start tag (as src/site/layouts.ts Y-2 decides it;
 * never a text search, which would see tags inside comments and miss `<html/lang="en">`);
 * body fragment for pages, error pages, parts and inner layouts. CSS through the css-tree
 * tokenizer, after postcss confirms it parses. JS through acorn `onComment`.
 * Comments are sorted and do not overlap, so one cursor walks the text once for all
 * positions; positionsOf per comment is quadratic on one long line.
 *
 * Contract:
 * - C-1 (pre): none beyond the SourceFile type; `file` is not mutated.
 * - C-2 (post): every comment of a readable page, error-page, layout, part, css or js
 *   file, in source order. HTML that parse5 had to repair is readable and is scanned
 *   (SPEC-65 (3)); `noscript` and `template` contents are included. A hashbang is not a
 *   comment.
 * - C-3 (empty result, never a throw for bad input): assets; `text === null`; CSS that
 *   postcss rejects; JS that fails the script parse, unless it parses as a module with an
 *   import or export declaration (a module-only file without one, e.g. top-level await,
 *   is a js/syntax file). This holds while the css/syntax and js/syntax detectors are
 *   pending; the runner additionally skips every file they report.
 * - C-4 (`body`): what the parser reports, never a slice: HTML the data of the parse5
 *   comment token (`<!-- htmlhint--` at EOF, `<!-- htmlhint--!>` -> ` htmlhint`;
 *   `<!htmlhint>` -> `htmlhint`; CRLF is LF), JS the text acorn passes (also for `<!-- x`
 *   and `--> x`), CSS the token without its delimiters.
 * - C-5 (`raw`): `text.slice(start, end)`, `end` clamped to the text length (parse5 reports
 *   one more at EOF). Used only for position, delimiters, the one-line and own-line
 *   conditions and the approval hash, never to decide what a comment says.
 * - C-6 (positions): equal to positionsOf (src/config/position.ts) for the same offsets:
 *   1-based, columns count code points (a lone surrogate is one), only LF or CRLF ends a
 *   line. Total work is linear in the text plus the number of comments.
 */

import type { Position, SourceFile } from '../types.ts';

/**
 * One comment. `start`/`end` index `file.text` (UTF-16, end exclusive).
 * `kind`: `html` any comment node of an HTML file; `block` a CSS or JS comment between
 * slash-star and star-slash; `line` any other JS comment (`//`, and the script forms
 * `<!--` and `-->`). `body` per C-4, `raw` per C-5.
 */
export type ScannedComment = {
  kind: 'html' | 'block' | 'line';
  start: number;
  end: number;
  startPosition: Position;
  endPosition: Position;
  raw: string;
  body: string;
};

/**
 * Post: C-2 to C-6. Pure. The runner calls it once per file and hands the result to both
 * directive checks.
 */
export declare function scanComments(file: SourceFile): ScannedComment[];
