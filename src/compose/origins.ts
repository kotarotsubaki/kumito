/*
 * Why: Post-composition checks need to map generated HTML back to source and include
 * call positions.
 *
 * How: Origin lookup decodes include chains; span lookup will align the serialized HTML
 * token stream with the origins recorded during composition.
 *
 * Contract: The violating source comes first, followed by include callers from innermost
 * to outermost; origin spans use UTF-16 offsets in the composed HTML.
 */

import type { ComposedPage, Location, Origin } from '../types.ts';

export declare function locationsOf(origin: Origin): Location[];

export declare function originSpans(composed: ComposedPage): {
  kind: 'element' | 'attribute' | 'text';
  start: number;
  end: number;
  origin: Origin;
}[];
