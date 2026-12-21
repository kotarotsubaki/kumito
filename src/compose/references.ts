/*
 * Why: U3 emission and later HTML, CSS, JS and file rules need one reference classifier.
 *
 * How: This module declares the SPEC-64 classification result, attribute table, link
 * exclusion test and srcset candidate scanner.
 *
 * Contract: Classification order and internal path splitting are shared by every caller;
 * reference spans remain offsets in the original attribute value.
 */

import type { DefaultTreeAdapterMap } from 'parse5';

type Element = DefaultTreeAdapterMap['element'];

export type RefKind = 'data' | 'external' | 'unchecked' | 'scheme' | 'same-page' | 'internal' | 'relative';

export type Reference = {
  kind: RefKind;
  value: string;
  path?: string;
  query?: string;
  fragment?: string;
  decoded?: string | null;
  linkFormFault?: boolean;
};

export declare function classifyReference(raw: string, inLinkHref: boolean): Reference;

export type RefAttribute = {
  element: string;
  attribute: string;
  mode: 'rewrite' | 'srcset' | 'og-image';
  existence: string;
  external: string | null;
  assetReference: boolean;
};

export declare const REFERENCE_ATTRIBUTES: readonly RefAttribute[];

export declare function isReferenceLink(link: Element): boolean;

export declare function srcsetUrls(value: string): { start: number; end: number }[];
