/*
 * Why: Redirect collisions, cycles, missing targets and chains are composition-time
 * site diagnostics.
 *
 * How: This module will evaluate the configured redirect graph against the site's page
 * URLs in code-point source order.
 *
 * Contract: Diagnostics use the config file's 1:1 location, the redirect source as
 * actual, and the rule-specific condition order.
 */
