/*
 * Why: the source-stage composition rules judge each file as written, once, however many
 * pages reach it, so an author sees each fault exactly once at its own position
 * (SPEC-21 to SPEC-23, SPEC-62, REQ-004, REQ-006, REQ-007, REQ-009).
 *
 * How: each HTML source file (`page`, `error-page`, `layout`, `part`) with non-null text
 * is parsed once for detection, separately from composition (fragment mode, or document
 * mode for an outer layout), and judged by the checks of its kind below. Outer layout =
 * path `layout.html`, or a `layout.html` whose parent segment isGroup and whose document
 * parse recorded an `html` start tag (the same test as U2).
 *
 * Contract (every diagnostic: severity `error`, stage `source`, anchor per parse.ts P-3):
 * - R-1 (core/include-syntax, all four kinds): one per element whose ASCII-lowercased
 *   name starts with `kumito-`, any namespace, template/noscript content included, at its
 *   start tag, however many faults it has. `kumito-include` faults: no `src`; any other
 *   attribute; any child other than whitespace-only text. `kumito-slot` faults: file not
 *   a layout; any attribute; any such child. Any other `kumito-` name is a fault.
 *   `src=""` is not this rule's fault.
 * - R-2 (core/slot-count, every layout, used or not): count `kumito-slot` elements, any
 *   namespace. 0 -> one at fileLoc, `actual` `0`; n >= 2 -> one per slot after the first,
 *   locations `[that slot, first slot]`, `actual` n as digits; `expected` `= 1`.
 * - R-3 (core/page-document, pages, error pages, parts): one per recorded doctype token
 *   and `html`/`head`/`body` start tag (parse.ts P-2), at the token. End tags alone are
 *   not reported.
 * - R-4 (head region, pages and error pages): the leading run of top-level fragment
 *   nodes that are whitespace-only text, comments, or HTML `title`/`meta`.
 * - R-5 (core/head-position): in pages and error pages, each HTML `title`/`meta` that is
 *   not a top-level node of the head region (nested, in template/noscript, or after it);
 *   in parts and inner layouts, every HTML `title`/`meta`.
 * - R-6 (core/forbidden-meta, pages and error pages): each head-region HTML `meta` in
 *   neither Form A (`name`, ASCII-lowercased non-empty and not `viewport`/`referrer`,
 *   with `content`, without `property`/`charset`/`http-equiv`) nor Form B (`property`
 *   exactly `og:title`/`og:description`/`og:image`/`og:type`, with `content`, without
 *   `name`/`charset`/`http-equiv`). html/no-manual-generated-head is never computed for
 *   pages or error pages.
 * - R-7 (core/duplicate-meta, pages and error pages): over every HTML `meta` anywhere
 *   with a key (parse.ts P-5), each later meta with an earlier meta's key gives one,
 *   locations `[that meta, first meta]`; metas other rules reject still count.
 * - R-8 (core/missing-title, core/duplicate-title, pages and error pages): over HTML
 *   `title` elements anywhere: none -> missing-title at fileLoc; the first's title string
 *   (P-4) empty -> missing-title at it; each title after the first -> duplicate-title
 *   `[that title, first title]`.
 * - R-9 (core/title-template, outer layouts): HTML `title` descendants of the `head`
 *   element: none -> one at fileLoc; each after the first -> `[that, first]`; exactly one
 *   -> count non-overlapping `%s` left to right in its decoded text (`%%s` counts 1);
 *   count != 1 -> one at the title, `actual` the count, `expected` `= 1`.
 * - R-10 (html/no-manual-generated-head, outer layouts): one per HTML descendant of
 *   `head` that is `meta[charset]`; a `link` whose ASCII-whitespace-split,
 *   ASCII-lowercased `rel` contains `canonical`; `meta[property="og:url"]` (exact); a
 *   `meta` whose ASCII-lowercased `http-equiv` is `content-security-policy`; or a `meta`
 *   whose ASCII-lowercased `name` is `referrer`. Not `describedby` (#13, OQ-10), not
 *   refresh or viewport.
 * - R-11 (order and scope): files in `site.files` order; within a file, rules in the order
 *   above and elements in tree order. A file with `text === null` gets nothing (#10
 *   reports it). No other rule ID is produced here.
 */
