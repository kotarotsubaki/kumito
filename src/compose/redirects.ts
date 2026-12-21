/*
 * Why: a redirect that hides a page, loops, or leads nowhere breaks visitors, and a chain
 * costs an extra hop; these are judged on the configured redirect map against the site's
 * page URLs, which only exist after site resolution (SPEC-29 (3), REQ-018).
 *
 * How: page URLs = `url` of every `page` in site.files (error pages have none, groups are
 * already removed). Sources are visited in compareCodePoints order; for each, the three
 * site/redirect-valid conditions are judged independently in order, then
 * site/redirect-chain. A target is internal unless it starts with `https://` (#3 already
 * rejected every other external form).
 *
 * Contract:
 * - D-1 (redirect-valid, cannot be turned off), one diagnostic per condition that holds:
 *   (1) collision: the source equals a page URL, for every entry whatever its target
 *   (SPEC-29 (3) names no target condition); (2) cycle: the source lies on a cycle of the
 *   graph source -> internal target when that target is itself a source (walk from the
 *   source; on the cycle when the walk returns to it; a self-redirect counts; a source
 *   that only leads into a cycle is not on it); (3) missing: an internal target that is
 *   neither a page URL nor a source. External targets are never checked for existence.
 * - D-2 (redirect-chain): the internal target differs from the source and is a source.
 *   Emitted at every level; #6/U5 drop it where the catalog level is null.
 * - D-3 (shape): stage `site`, severity `error`, one location
 *   `{ file: configFileName, start: 1:1, end: 1:1 }`, `actual` the source, `expected`
 *   null. Order: source code-point order, then D-1 (1)(2)(3), then D-2.
 * - D-4 (purity): reads only `config.redirects` and the page URLs; terminates on any
 *   graph (each walk visits a source at most once); no I/O.
 */
