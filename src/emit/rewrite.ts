/*
 * Why: the site may be served under a basePath, while sources are written from `/`; and
 * disable comments are author-to-checker notes that must not ship. Both transforms must
 * touch only their targets so the output stays byte-predictable (SPEC-27, SPEC-63 (2)(3),
 * SPEC-64, REQ-012, REQ-014, REQ-015, REQ-019).
 *
 * How: HTML is edited on the composition's parse5 tree (then serialized by emit/index);
 * CSS and JS are edited as text by splicing at offsets found with postcss 8.5.34 and acorn
 * 8.19.0, applying edits from the end so earlier offsets stay valid.
 *
 * Contract:
 * - W-1 (HTML references): walk (template content included) over the REFERENCE_ATTRIBUTES
 *   rows; for `link` only when isReferenceLink. `rewrite`: when classifyReference(value,
 *   row is `a`/`area` href).kind is `internal`, insert basePath before the first
 *   non-whitespace character. `srcset`: the same for each internal srcsetUrls span.
 *   `og-image`: an internal value becomes siteUrl + basePath + value (trimmed); any other
 *   value is left as written. Nothing else is changed. With basePath `''` the insertions
 *   are no-ops but og-image still becomes siteUrl + value; no step is skipped (correction
 *   table, REQ-012).
 * - W-2 (CSS): on text t1 (after W-4), a postcss parse; in every declaration value and
 *   at-rule params (their raw form when postcss keeps one), a scanner that skips comments
 *   and strings finds each `url(` (ASCII case-insensitive, not preceded by a name
 *   character) and each string argument at the top level of `image-set(` /
 *   `-webkit-image-set(`, and inserts basePath before the leading `/` of an internal URL,
 *   quoted or unquoted. Quotes, whitespace and every other byte are kept.
 * - W-3 (JS): on t1, with jsStringReferences: set A = literals whose decoded path names
 *   something in the output set (SPEC-64 "exist in the output set of SPEC-26 or among the
 *   assets"): the URL of a page that has a composition (compose/index.ts E-2; a page with
 *   a URL but no composition, such as one whose text is null, is not in the output), an
 *   asset site path ('/' + outPath; every asset is output), or a redirect source whose
 *   redirect page is output (emit/index.ts M-3) -> basePath inserted right after the
 *   opening quote or backtick. Membership is judged on the output set, never on the
 *   source inventory (`site.files` URLs). Oracle (implementation stage): basePath
 *   `/docs`, a composable index page auto-linking global JS that contains `"/broken/"`,
 *   and `broken.html` with null text -> the output JS keeps `"/broken/"` unchanged.
 *   Set B = literals whose decoded path is a CSS/JS source site path ('/' +
 *   SourceFile.path, group segments kept) -> content becomes basePath +
 *   '/_kumito/<name>.<h>.<ext>' followed by the literal's query and fragment as written
 *   (the raw content tail when the raw content has no `\`).
 *   Hash input = t1 with A applied; output = t1 with A and B applied (emit/index M-4).
 *   Literals in neither set, and quote characters, are unchanged.
 * - W-4 (disable comments, CSS and JS): t0 = source text with every CRLF -> LF (a lone CR
 *   stays). A comment (postcss comments for CSS, including comments inside values;
 *   acorn `onComment` for JS) whose trimmed body starts with `kumito-disable` is removed;
 *   when only spaces/tabs surround it on its line, the whole line and the LF ending it go
 *   too (the preceding LF when it is the last line without one). When postcss or acorn
 *   cannot parse t0, t1 = t0 and W-2/W-3 do nothing (css/syntax, js/syntax block).
 * - W-5 (disable comments, HTML): each comment node whose trimmed data starts with
 *   `kumito-disable` is removed; when its source line held only it (judged on its own
 *   file's source text), the spaces/tabs after the previous sibling text's last LF and the
 *   leading spaces/tabs plus one LF of the next sibling text are removed too, each only
 *   when that text comes from the same source file. Other comments are kept.
 * - W-6 (positions): no transform here changes an Origin or a diagnostic location; those
 *   always refer to source text.
 * - W-7 (only disable comments go): W-4 and W-5 remove exactly the qualifying comments
 *   and the line parts they name. Every other occurrence of `kumito-disable` stays as
 *   written: element text, attribute values, CSS strings and values, JS string and
 *   template literals, comments whose trimmed body does not start with it, and asset
 *   bytes. Oracle (implementation stage): `<p>kumito-disable</p>` and JS
 *   `const label = "kumito-disable";` are output unchanged, while a
 *   `<!-- kumito-disable ... -->` line and a `// kumito-disable ...` line in the same
 *   fixture are removed with their line terminators.
 */
