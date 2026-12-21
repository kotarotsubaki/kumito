/*
 * Why: detection, composition and emission must see the same parse5 trees, the tokens
 * the body-context tree builder drops (doctype, `html`/`head`/`body` start tags), and
 * positions in the same form U1/U2 use, so every diagnostic and Origin agrees with the
 * source file (SPEC-22, SPEC-63 (1), REQ-002).
 *
 * How: `parseHtml(text, mode)` builds a recording `Parser` subclass (overriding
 * `onDoctype` and `onStartTag`, then delegating to `super`) with options
 * `{ scriptingEnabled: false, sourceCodeLocationInfo: true }` and feeds the whole text
 * through `tokenizer.write(text, true)`. `fragment` mode uses the subclass's
 * `getFragmentParser` with a `body` context element (pages, error pages, parts, inner
 * layouts); `document` mode uses a new instance and its `document` (outer layouts).
 * Small helpers: `walk` (tree order, descending into `template.content`), a per-call
 * offset -> Location converter built on `positionsOf`, ASCII helpers, the title string
 * and the meta key.
 *
 * Contract:
 * - P-1 (options): every parse in compose/ and emit/ goes through `parseHtml`; scripting
 *   is always disabled, so `noscript` content is elements; `template` content is reached
 *   only through `walk`, which every detection and rewrite uses.
 * - P-2 (records): the result lists, in source order, each doctype token and each start
 *   tag token named `html`, `head` or `body` (ASCII case-insensitive) with its UTF-16
 *   start/end offsets, including tokens the tree builder ignores and tokens inside
 *   `template`/`noscript`. If parse5 does not return an instance of the subclass from
 *   `getFragmentParser`, it throws (-> kumito/internal at the entry boundary), never
 *   silently records nothing.
 * - P-3 (positions): `Location.file` is `config.srcDir + '/' + path` (U2 form); lines are
 *   1-based, columns count code points, only LF ends a line (CRLF counts as its LF),
 *   `end` is the position after the last character; an element anchor is its start tag
 *   (`<` to just after `>`); a whole-file anchor is `fileLoc` (1:1-1:1). An element the
 *   parser implied without a start tag uses the whole-file anchor. The `positionsOf`
 *   table is built once per file per entry call and held in a local map, never at module
 *   level.
 * - P-4 (title string): `textContent` of the title (references already decoded by
 *   parse5), ASCII whitespace (U+0009, U+000A, U+000C, U+000D, U+0020) trimmed at both
 *   ends, each internal run of it replaced by one U+0020; U+00A0 is kept.
 * - P-5 (meta key): a meta with exactly one of `name`/`property` present and non-empty has
 *   key `name:` + ASCII-lowercased value or `property:` + value as written; any other meta
 *   has no key. The two key spaces never collide.
 * - P-6 (namespace): only HTML-namespace `title`/`meta` are titles and metas (an SVG
 *   `title` is not); `kumito-` element tests ignore the namespace.
 * - P-7 (purity): never throws on any input text other than P-2's guard; no I/O.
 */
