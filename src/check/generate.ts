/*
 * Why: the committed rule documents and Schema `rules` property must not drift from the
 * public catalog (SPEC-38, SPEC-61).
 *
 * How: pure renderers from the registry/catalog; `node src/check/generate.ts`
 * (`import.meta.main`) is the only writer, of docs/rules/*.md and the Schema.
 *
 * Contract:
 * - N-1 (determinism): equal catalog gives byte-equal output; LF only; running the
 *   script twice leaves no diff.
 * - N-2 (scope): only the Schema `rules` value changes; all other bytes are unchanged.
 * - N-3 (import): importing this module performs no write.
 */

import type { Category, Registry } from './registry.ts';

/**
 * Post: the document of one category, rules in catalog order, each with ID, axis, stop
 * class, stage, per-level defaults, options, summary, non-null `spec` items and examples;
 * one trailing newline. Failure: throws if the catalog did not load.
 */
export declare function renderRuleDocs(category: Category): string;
/**
 * Post: `{ type: 'object', additionalProperties: false, properties }` with one key per
 * class C and O rule in code-point order (no class L), each `"off"`, a level name, or an
 * object of optional `level` plus that rule's options with no other key. Compiles in Ajv
 * strict mode. Level-dependent constraints are runtime-only (resolve.ts V-2).
 */
export declare function rulesSchema(registry: Registry): Record<string, unknown>;
/**
 * Pre: `text` is the Schema with a `"rules": ` property followed by `"approvals"`.
 * Post: `text` with only that value replaced by `rules`; idempotent.
 * Failure: throws when either marker is missing; nothing is guessed.
 */
export declare function spliceRulesSchema(text: string, rules: Record<string, unknown>): string;
