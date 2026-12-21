/*
 * Why: Every emitted page needs the exact generated head, CSP and automatic asset links.
 *
 * How: This module will construct parse5 elements in specification order from HeadArgs,
 * merged metadata, composition parts and hashed CSS and JS URLs.
 *
 * Contract: Generated elements have no intervening whitespace; error pages omit
 * canonical and Open Graph fallbacks, and redirect pages bypass this module.
 */
