/*
 * Why: Emission and later JS and asset checks need the same site-internal string
 * literals and their exact source spans.
 *
 * How: The implementation will use acorn and the shared reference classifier, without
 * adding an AST-walk dependency.
 *
 * Contract: Literal spans include their quotes; locations use code-point columns and
 * syntax errors yield no references.
 */

import type { Location } from '../types.ts';
import type { Reference } from './references.ts';

export type JsReference = {
  value: string;
  reference: Reference;
  start: number;
  end: number;
  location: Location;
};

export declare function jsStringReferences(text: string, file: string): JsReference[];
