/*
 * Why: directives apply only to real HTML, CSS and JS comments, never to look-alikes in
 * strings, attribute values or raw text; and a file that does not decode or parse is not
 * scanned at all (catalog core/disable-comment, core/foreign-directive).
 *
 * How: HTML through parse5 (scripting off) recording its repaired comment data, in the
 * context compose uses: document for root `layout.html` and a group `layout.html` with an
 * `html` start tag, body fragment otherwise. CSS through the css-tree tokenizer, after
 * postcss confirms it parses, with source maps off: postcss otherwise decodes a map comment
 * while parsing and throws on one it cannot read, though the CSS is valid. JS through acorn
 * `onComment` (a hashbang is not a comment).
 * Positions are computed in one forward pass rather than by rescanning each line.
 *
 * Contract:
 * - C-1 (pre): none beyond the SourceFile type; `file` is not mutated.
 * - C-2 (post): every comment of a readable page, error-page, layout, part, css or js
 *   file, in source order. `raw` is the source slice from the opening through the closing
 *   delimiter, or EOF for an unclosed HTML comment; `body` is exactly what the parser
 *   reports, never a slice of `raw`, so every malformed form parse5 repairs into a comment
 *   (`<!x>`, `</ x>`, `<!--x--!>`, `<!--x--` at EOF) is included with its repaired text.
 *   `kind` is html, block or line; `start`/`end` index
 *   `file.text`. `startPosition`/`endPosition` are 1-based, columns count code points,
 *   and only LF or CRLF ends a line (positionsOf in src/config/position.ts).
 * - C-3 (empty result, never a throw for bad input): assets; `text === null`; CSS that
 *   postcss rejects with CssSyntaxError; JS that fails the script parse with a syntax
 *   error, unless it parses as a module with an
 *   import or export declaration (a module-only file without one, e.g. top-level await,
 *   is a js/syntax file). This holds while the css/syntax and js/syntax detectors are
 *   pending; the runner additionally skips every file they report. A CSS source-map
 *   comment is scanned like any other comment: whether its map can be read never decides
 *   whether the file parses or whether the other comments are reported.
 * - C-4 (failure): any other parser exception, such as acorn running out of stack, is
 *   rethrown and ends the run as kumito/internal (engine.ts R-9). It must not look like
 *   "no comments", which would hide directives and orphan their approvals.
 */

import { createRequire } from 'node:module';
import { parse as parseJs } from 'acorn';
import { Parser, defaultTreeAdapter, html, type DefaultTreeAdapterMap, type Token } from 'parse5';
import postcss from 'postcss';
import type { Position, SourceFile } from '../types.ts';

const { tokenize, tokenTypes } = createRequire(import.meta.url)('css-tree') as {
  tokenize(text: string, callback: (type: number, start: number, end: number) => void): void;
  tokenTypes: { Comment: number };
};

export type ScannedComment = {
  kind: 'html' | 'block' | 'line';
  start: number;
  end: number;
  startPosition: Position;
  endPosition: Position;
  raw: string;
  body: string;
};

type CommentRange = Pick<ScannedComment, 'kind' | 'start' | 'end' | 'body'>;

const OPTIONS = { scriptingEnabled: false, sourceCodeLocationInfo: true } as const;

class CommentParser extends Parser<DefaultTreeAdapterMap> {
  readonly ranges: CommentRange[] = [];
  hasHtml = false;

  override onComment(token: Token.CommentToken): void {
    const location = token.location;
    if (location) {
      this.ranges.push({ kind: 'html', start: location.startOffset, end: location.endOffset, body: token.data });
    }
    super.onComment(token);
  }

  override onStartTag(token: Token.TagToken): void {
    if (token.tagName === 'html') this.hasHtml = true;
    super.onStartTag(token);
  }
}

function documentRanges(text: string): { ranges: CommentRange[]; hasHtml: boolean } {
  const parser = new CommentParser(OPTIONS);
  parser.tokenizer.write(text, true);
  return { ranges: parser.ranges, hasHtml: parser.hasHtml };
}

function fragmentRanges(text: string): CommentRange[] {
  const parser = CommentParser.getFragmentParser(defaultTreeAdapter.createElement('body', html.NS.HTML, []), OPTIONS);
  if (!(parser instanceof CommentParser)) return [];
  parser.tokenizer.write(text, true);
  return parser.ranges;
}

function htmlRanges(file: SourceFile, text: string): CommentRange[] {
  const root = file.kind === 'layout' && file.path === 'layout.html';
  const group = file.kind === 'layout' && /(?:^|\/)\([^/]*\)\/layout\.html$/.test(file.path);
  if (root || group) {
    const parsed = documentRanges(text);
    if (root || parsed.hasHtml) return parsed.ranges;
  }
  return fragmentRanges(text);
}

function jsRanges(text: string): CommentRange[] | null {
  for (const sourceType of ['script', 'module'] as const) {
    const ranges: CommentRange[] = [];
    try {
      const tree = parseJs(text, {
        ecmaVersion: 'latest',
        sourceType,
        allowHashBang: true,
        onComment: (block, body, start, end) => ranges.push({ kind: block ? 'block' : 'line', start, end, body }),
      });
      if (sourceType === 'module' && !tree.body.some((node) => /^(?:Import|Export\w*)Declaration$/.test(node.type))) return null;
      return ranges;
    } catch (error) {
      if (!(error instanceof SyntaxError) || error.message.startsWith('Not enough stack space to parse input')) throw error;
      // Try the module grammar after a classic-script syntax failure.
    }
  }
  return null;
}

function positioned(text: string, ranges: CommentRange[]): ScannedComment[] {
  const output: ScannedComment[] = [];
  let offset = 0;
  let line = 1;
  let column = 1;
  const position = (target: number): Position => {
    if (
      target > 0 && target < text.length &&
      text.charCodeAt(target - 1) >= 0xd800 && text.charCodeAt(target - 1) <= 0xdbff &&
      text.charCodeAt(target) >= 0xdc00 && text.charCodeAt(target) <= 0xdfff
    ) target -= 1;
    while (offset < target) {
      const code = text.charCodeAt(offset);
      if (code === 10) {
        line += 1;
        column = 1;
        offset += 1;
        continue;
      }
      if (code >= 0xd800 && code <= 0xdbff && offset + 1 < target) {
        const next = text.charCodeAt(offset + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          offset += 2;
          column += 1;
          continue;
        }
      }
      offset += 1;
      column += 1;
    }
    return { line, column };
  };

  for (const range of ranges) {
    if (text.slice(range.start, range.start + 2) === '#!') continue;
    const end = Math.min(range.end, text.length);
    const startPosition = position(range.start);
    const endPosition = position(end);
    output.push({ ...range, end, startPosition, endPosition, raw: text.slice(range.start, end) });
  }
  return output;
}

/** Post: C-2, C-3. Failure: C-4. Pure. */
export function scanComments(file: SourceFile): ScannedComment[] {
  const text = file.text;
  if (text === null || file.kind === 'asset') return [];
  let ranges: CommentRange[] | null = null;
  if (file.kind === 'css') {
    try {
      postcss.parse(text, { map: false });
    } catch (error) {
      if (error instanceof postcss.CssSyntaxError) return [];
      throw error;
    }
    ranges = [];
    tokenize(text, (type, start, end) => {
      if (type === tokenTypes.Comment) ranges?.push({ kind: 'block', start, end, body: text.slice(start + 2, end - 2) });
    });
  } else if (file.kind === 'js') {
    ranges = jsRanges(text);
  } else {
    ranges = htmlRanges(file, text);
  }
  return ranges === null ? [] : positioned(text, ranges);
}
