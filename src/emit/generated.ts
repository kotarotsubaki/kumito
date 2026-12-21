/*
 * Why: The output set includes byte-exact sitemap and redirect artifacts in addition to
 * composed pages and assets.
 *
 * How: This module will generate sitemap entries and one-step redirect documents in
 * code-point order.
 *
 * Contract: Sitemap and redirect bytes match their specified forms exactly, including
 * escaping, line endings and the absence of a redirect trailing newline.
 */
