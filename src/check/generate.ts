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

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loaded, type Category, type Registry } from './registry.ts';

const CATEGORIES: Category[] = ['html', 'css', 'js', 'files', 'other'];
const LEVELS = ['relaxed', 'standard', 'strict'];

function registryOf(): Registry {
  if ('fault' in loaded) throw new Error(loaded.fault.message);
  return loaded.registry;
}

/**
 * Post: the document of one category, rules in catalog order, each with ID, axis, stop
 * class, stage, per-level defaults, options, summary, non-null `spec` items and examples
 * (level, valid, count, note); one trailing newline. Failure: throws if the catalog did
 * not load.
 */
export function renderRuleDocs(category: Category): string {
  const lines = [`# ${category} rules`, ''];
  for (const entry of registryOf().values()) {
    if (entry.category !== category) continue;
    const rule = entry.rule;
    lines.push(
      `## ${rule.id}`, '',
      `- Axis: ${rule.axis ?? 'core'}`,
      `- Stop class: ${rule.stop}`,
      `- Check stage: ${rule.stage}`, '',
      rule.summary, '',
      '### Level defaults', '',
      '```json', JSON.stringify(rule.levels, null, 2), '```', '',
      '### Options', '',
      '```json', JSON.stringify(rule.optionSchema, null, 2), '```', '',
      '### Judgment specification', '',
    );
    if (typeof rule.spec === 'object' && rule.spec !== null) {
      for (const [name, value] of Object.entries(rule.spec)) {
        if (value !== null) lines.push(`- **${name}**: ${typeof value === 'string' ? value : JSON.stringify(value)}`);
      }
    }
    lines.push('', '### Examples', '', '```json', JSON.stringify(rule.examples, null, 2), '```', '');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

/**
 * Post: `{ type: 'object', additionalProperties: false, properties }` with one key per
 * class C and O rule in code-point order (no class L), each `"off"`, a level name, or an
 * object of optional `level` plus that rule's options with no other key. Compiles in Ajv
 * strict mode. Level-dependent constraints are runtime-only (resolve.ts V-2).
 */
export function rulesSchema(registry: Registry): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const ids = [...registry.keys()].filter((id) => registry.get(id)?.def.stop !== 'L').sort();
  for (const id of ids) {
    const entry = registry.get(id);
    if (entry === undefined) continue;
    const fragment = entry.def.optionSchema as { properties?: Record<string, unknown> };
    properties[id] = {
      anyOf: [
        { enum: ['off', ...LEVELS] },
        {
          type: 'object',
          additionalProperties: false,
          properties: {
            level: { type: 'string', enum: LEVELS },
            ...structuredClone(fragment.properties ?? {}),
          },
        },
      ],
    };
  }
  return { type: 'object', additionalProperties: false, properties };
}

/**
 * Pre: `text` is the Schema with a `"rules": ` property followed by `"approvals"`.
 * Post: `text` with only that value replaced by `rules`; idempotent.
 * Failure: throws when either marker is missing; nothing is guessed.
 */
export function spliceRulesSchema(text: string, rules: Record<string, unknown>): string {
  const marker = '"rules": ';
  const markerAt = text.indexOf(marker);
  if (markerAt < 0) throw new Error('Schema rules property not found');
  const start = markerAt + marker.length;
  const approvalsAt = text.indexOf('"approvals"', start);
  if (approvalsAt < 0) throw new Error('Schema approvals property not found');
  const comma = text.lastIndexOf(',', approvalsAt);
  if (comma < start) throw new Error('Schema rules value not found');
  let end = comma;
  while (end > start && /\s/.test(text[end - 1] as string)) end -= 1;
  const lineStart = text.lastIndexOf('\n', markerAt) + 1;
  const indentation = /^[ \t]*/.exec(text.slice(lineStart, markerAt))?.[0] ?? '';
  const rendered = JSON.stringify(rules, null, 2).replaceAll('\n', `\n${indentation}`);
  return text.slice(0, start) + rendered + text.slice(end);
}

if (import.meta.main) {
  const registry = registryOf();
  const docs = new URL('../../docs/rules/', import.meta.url);
  mkdirSync(docs, { recursive: true });
  for (const category of CATEGORIES) {
    writeFileSync(new URL(`${category}.md`, docs), renderRuleDocs(category), 'utf8');
  }
  const schema = new URL('../../schema/kumito.config.schema.json', import.meta.url);
  const text = readFileSync(schema, 'utf8');
  writeFileSync(schema, spliceRulesSchema(text, rulesSchema(registry)), 'utf8');
}
