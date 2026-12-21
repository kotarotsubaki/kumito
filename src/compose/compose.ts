/*
 * Why: Pages and error pages need deterministic layout, slot, include, title and meta
 * composition with provenance.
 *
 * How: This module will assemble each page in memory, expand includes, merge head
 * content, and retain an Origin for every element, attribute and text node.
 *
 * Contract: No kumito element remains, serialization preserves source references, and
 * impossible compositions produce no ComposedPage.
 */
