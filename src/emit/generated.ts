/*
 * Why: crawlers need a sitemap of the public pages, and old URLs need fixed, layout-free
 * redirect pages; both are part of the output set and must match their specified bytes
 * exactly (SPEC-29 (1)(2), SPEC-63 (5)(6), REQ-017, REQ-018).
 *
 * How: plain string building, encoded as UTF-8 by the caller; no parse5 involvement.
 *
 * Contract:
 * - G-1 (sitemap entries): compositions whose source kind is `page`, excluding pages whose
 *   URL is a redirect source and pages whose merged `name:robots` meta content contains
 *   the exact, case-sensitive substring `noindex` (`NOINDEX` stays; correction table,
 *   SPEC-29 (1)); error pages are never listed. Sorted by compareCodePoints of the URL.
 * - G-2 (sitemap bytes): `<?xml version="1.0" encoding="UTF-8"?>\n<urlset
 *   xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + per entry `<url><loc>` +
 *   (siteUrl + basePath + url with `&` -> `&amp;`, `<` -> `&lt;`, `>` -> `&gt;`) +
 *   `</loc></url>\n` + `</urlset>\n`. No other element. Path `sitemap.xml`.
 * - G-3 (redirect pages): for each `config.redirects` source, in code-point order, that is
 *   not a page URL: path `source.slice(1) + 'index.html'`, bytes exactly
 *   `<!doctype html><html><head><meta charset="utf-8"><title>Moved</title><link
 *   rel="canonical" href="N"><meta http-equiv="refresh" content="0; url=N"></head><body>
 *   <p><a href="N">This page has moved.</a></p></body></html>` (one line, no whitespace
 *   between tags, no trailing newline), N = siteUrl + basePath + target for an internal
 *   target, the target as written for an external one (OQ-4, no escaping). N is the
 *   configured target, never resolved through a chain. Produced whatever the redirect
 *   diagnostics are.
 * - G-4 (purity): deterministic, no I/O, inputs not mutated.
 */
