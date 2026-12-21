/*
 * Why: emission rewrites site-internal JS string literals, and js/url-resource (#9) and
 * asset-reference collection (#10) judge the same literals; one extractor keeps the set
 * and the spans identical for all three (SPEC-64, REQ-014).
 *
 * How: acorn 8.19.0 `parse(text, { ecmaVersion: 'latest', sourceType: 'script',
 * locations: true })` and a small recursive walk over node objects (no acorn-walk
 * dependency), then the shared classifier.
 *
 * Contract:
 * - J-1 (targets): every `Literal` with a string value and every `TemplateLiteral` with no
 *   expressions (its quasi's cooked value), except non-computed keys of `Property`,
 *   `MethodDefinition` and `PropertyDefinition`, directive `ExpressionStatement`s, and the
 *   `source` of `ImportDeclaration`, `ExportNamedDeclaration` and `ExportAllDeclaration`
 *   (the js/url-resource targets). A literal operand of an expression (`"/x" + y`) is
 *   returned like any other literal.
 * - J-2 (filter): kept only when the value starts with `/` and not `//`; `reference` =
 *   classifyReference(value, false) (so kind `internal`, references.ts F-2).
 * - J-3 (spans): `start`/`end` are the node's UTF-16 offsets in `text`, quotes or backticks
 *   included; `location` = the same span through positionsOf(text), with `file` as given.
 *   Results are in source order.
 * - J-4 (failure): a text acorn cannot parse as a script (module syntax included) yields
 *   `[]`; never throws (js/syntax, #9, reports it). Pure; no I/O.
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

/** Pre: `file` is the Location file to report (srcDir form). Post: J-1 to J-3. Failure: J-4. */
export declare function jsStringReferences(text: string, file: string): JsReference[];
