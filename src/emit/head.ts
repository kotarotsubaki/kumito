/*
 * Why: every page must carry the security and identity head Kumito owns (charset, CSP,
 * referrer, canonical, Open Graph fallbacks) and the stylesheets and scripts that belong
 * to it, in one fixed order, so authors never write them and output is reproducible
 * (SPEC-25, SPEC-62, SPEC-63 (1), REQ-009, REQ-010).
 *
 * How: on the outer layout's `head` element of a composition's document (after
 * rewrite.ts W-1/W-3), create elements with the parse5 tree adapter, set attributes in the
 * order written below, insert (1)-(3) before the first child of `head` and append (5)-(7)
 * after its last child.
 *
 * Contract:
 * - H-1 (order): (1) `meta charset="utf-8"`; (2) `meta http-equiv="Content-Security-Policy"
 *   content=CSP`; (3) `meta name="referrer" content="strict-origin-when-cross-origin"`;
 *   (4) the head's existing children, unchanged and in place; (5) pages only:
 *   `link rel="canonical" href=U`, `meta property="og:url" content=U` with
 *   U = siteUrl + basePath + url; (6) pages only: `meta property="og:title"
 *   content=<title string>` when no `og:title` meta exists after merging, then
 *   `meta property="og:description" content=<content of the name=description meta>` when
 *   such a meta exists and no `og:description` does; (7) the automatic links (H-3).
 *   Error pages get (1)-(4) and (7). No text node is created between generated elements.
 * - H-2 (CSP): exactly `default-src 'self'; script-src 'self'; style-src 'self'; img-src
 *   'self' data:<A><X>; font-src 'self' data:; media-src 'self' data:<A><X>; connect-src
 *   <C>; object-src 'none'; base-uri 'none'; form-action 'self'<F><Y>` where <A> = each
 *   `config.allowExternalResources` entry preceded by one space, <F> = each
 *   `head.allowOrigins` entry preceded by one space (both `''` when empty), <X> = ` https:`
 *   iff `externalResourceOff`, <Y> = ` https:` iff `formActionOff`, <C> = `'self' https:`
 *   iff `noNetworkOff` else `'none'`. No level is resolved here.
 * - H-3 (automatic links, SPEC-25): stylesheet candidates in order: `globalCss`; the
 *   outer layout's `layout.css` (sibling of `layouts[0]`); each inner layout's
 *   `layout.css`, outer to inner; `_parts/<src>.css` for each of `parts`; the page's
 *   `X.css`. A candidate counts only when it is a `css` file of site.files with non-null
 *   text; a path already linked is skipped (first position wins). Each becomes
 *   `link rel="stylesheet" href=<hashed URL>`. Then `script defer src=<hashed URL>` for
 *   each `globalJs` (same existence test), then the page's `X.js` only when P is a `page`,
 *   `pageJs` contains P.path, and that `js` file exists with non-null text. Hashed URLs
 *   are basePath + '/_kumito/<name>.<h>.<ext>' (emit/index.ts M-4).
 * - H-4 (scope): generated elements get no Origin and never enter ComposedPage.html
 *   (compose.ts C-9). Redirect pages never pass through here.
 */
