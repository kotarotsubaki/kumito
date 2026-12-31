/*
 * Why: the public catalog is the single source of rule metadata for every check unit
 * (SPEC-30, SPEC-61), so no rule may be added, dropped or redefined in code.
 *
 * How: read the five category files and meta.json relative to this module (works from
 * src/ and dist/), then attach the detectors of the seven rules/<axis>/ arrays. The
 * required rule IDs are pinned here as one SHA-256 of the sorted IDs joined by LF, so a
 * dropped or renamed row cannot load as a smaller catalog. Catalog defaults are judged by
 * the option validator of resolve.ts, so defaults and user options cannot diverge.
 *
 * Contract:
 * - G-1 (post): the registry keys are exactly the catalog rule IDs (226), each with
 *   `def.id/axis/stop/stage/defaults/optionSchema` equal to the catalog entry (`axis`
 *   null for core/*; `defaults` null = off at that level). Pending detectors do not
 *   remove an ID. A missing, renamed or extra ID is a failure of the whole load, never a
 *   registry without it: a valid override would otherwise be rejected as unknown.
 * - G-2 (invariant): all or nothing; a partially built registry is never exposed. The
 *   registry and catalog objects are not mutated after loading.
 * - G-3 (ownership): no detector is registered for core/*, the six foundation rules
 *   (core/disable-comment, core/approval-orphan, core/foreign-directive,
 *   site/disable-unused, site/disable-reason-length, site/disable-limit) or a rule
 *   detected in src/site or src/compose (files/symlink, files/name-chars,
 *   files/windows-reserved, files/reserved-dir, files/error-page-place,
 *   files/parts-content, files/orphan-css, files/route-conflict, js/entry-policy,
 *   js/page-allow-valid, site/redirect-valid, site/redirect-chain).
 *   html/no-manual-generated-head stays registrable for #13; its detector must not
 *   re-report what src/compose already reports.
 * - G-4 (side effects): reads the catalog files only; writes nothing.
 * - G-5 (malformed entry): one bad entry fails the load. An entry is malformed when it has
 *   - a missing or wrongly typed field, nested `spec` and `examples` fields included, or
 *     an ID that is already registered;
 *   - an option Schema that breaks draft 2020-12 at any depth (`properties`, `items`,
 *     `anyOf`), an empty `anyOf` or `enum`, or a keyword outside the 13 that resolve.ts
 *     interprets (type, additionalProperties, properties, items, anyOf, enum, minimum,
 *     maximum, minLength, minItems, uniqueItems, pattern, description). An unknown keyword
 *     is refused because the shipped Schema would enforce it and the runtime would not;
 *   - a non-null level default that its own optionSchema or validPatternOption rejects;
 *   - class L with anything but `{}` at a level (null would switch off a rule that is
 *     always active), an `axis` that is null without a core/ ID or the reverse, or an
 *     option named `level` (the registry adds that key).
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Axis, CheckStage, Diagnostic, Level, Options, RuleDef, Stop } from '../types.ts';
import { internalError, ioError } from '../config/diagnostics.ts';
import type { Detector } from './detector.ts';
import { validPatternOption, validSchema } from './resolve.ts';
import { detectors as html } from './rules/html/index.ts';
import { detectors as a11y } from './rules/a11y/index.ts';
import { detectors as seo } from './rules/seo/index.ts';
import { detectors as css } from './rules/css/index.ts';
import { detectors as js } from './rules/js/index.ts';
import { detectors as files } from './rules/files/index.ts';
import { detectors as site } from './rules/site/index.ts';

export type Category = 'html' | 'css' | 'js' | 'files' | 'other';

export type CatalogRule = {
  id: string;
  axis: Axis | null;
  stop: Stop;
  stage: CheckStage;
  levels: Record<Level, Options | null>;
  optionSchema: object;
  summary: string;
  spec: unknown;
  examples: unknown[];
};

export type Catalog = {
  schemaVersion: 1;
  category: Category;
  rules: CatalogRule[];
};

export type RegistryEntry = {
  def: RuleDef;
  category: Category;
  rule: CatalogRule;
  detector?: Detector;
};

export type Registry = Map<string, RegistryEntry>;
export type CatalogMeta = Record<string, unknown> & {
  dependencies: Record<string, string>;
  exampleBase: Record<string, unknown>;
};
export type Loaded = { registry: Registry } | { fault: Diagnostic };
export type LoadedCatalog = { registry: Registry; meta: CatalogMeta } | { fault: Diagnostic };
export type CatalogReader = (url: URL) => string;

const CATEGORIES: Category[] = ['html', 'css', 'js', 'files', 'other'];
const AXES = new Set(['html', 'a11y', 'seo', 'css', 'js', 'files', 'site']);
const STAGES = new Set(['source', 'composed', 'site']);
const STOPS = new Set(['L', 'C', 'O']);
const LEVELS = ['relaxed', 'standard', 'strict'] as const;
const REQUIRED_IDS_HASH = '27d51f455fffd8dee0ea8da6e19efdeaa431b4317ac4707c725051a3c2c95bfe';
const DETECTED_ELSEWHERE = new Set([
  'files/symlink', 'files/name-chars', 'files/windows-reserved', 'files/reserved-dir',
  'files/error-page-place', 'files/parts-content', 'files/orphan-css', 'files/route-conflict',
  'js/entry-policy', 'js/page-allow-valid', 'site/redirect-valid', 'site/redirect-chain',
  'site/disable-unused', 'site/disable-reason-length', 'site/disable-limit',
]);

function directoryOf(rule: CatalogRule, category: Category): Axis {
  if (category === 'other') return 'site';
  if (category === 'html') return rule.axis ?? 'html';
  return category;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function nonNegativeInteger(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function validateSpec(spec: unknown): void {
  if (!object(spec)) throw new Error('catalog spec is not an object');
  for (const field of ['targets', 'counting', 'normalization', 'boundary', 'anchor', 'actual', 'expected', 'notes']) {
    if (!Object.hasOwn(spec, field)) throw new Error(`catalog spec is missing ${field}`);
  }
  for (const field of ['targets', 'counting', 'anchor']) {
    if (typeof spec[field] !== 'string') throw new Error(`catalog spec ${field} is not a string`);
  }
  for (const field of ['normalization', 'boundary', 'actual', 'expected']) {
    if (!nullableString(spec[field])) throw new Error(`catalog spec ${field} is not a string or null`);
  }
  if (!Array.isArray(spec.notes) || !spec.notes.every((note) => typeof note === 'string')) {
    throw new Error('catalog spec notes are not an array of strings');
  }
}

function repeatedContent(value: unknown): boolean {
  return typeof value === 'string' || (object(value) && typeof value.repeat === 'string' &&
    nonNegativeInteger(value.count) && (value.prefix === undefined || typeof value.prefix === 'string') &&
    (value.suffix === undefined || typeof value.suffix === 'string'));
}

function validateExample(example: unknown): void {
  if (!object(example)) throw new Error('catalog example is not an object');
  for (const field of ['level', 'file', 'valid', 'note']) {
    if (!Object.hasOwn(example, field)) throw new Error(`catalog example is missing ${field}`);
  }
  if (typeof example.level !== 'string' || !LEVELS.includes(example.level as Level)) throw new Error('invalid catalog example level');
  if (typeof example.file !== 'string' || typeof example.valid !== 'boolean' || typeof example.note !== 'string') {
    throw new Error('catalog example file, valid or note has the wrong type');
  }
  const hasInput = Object.hasOwn(example, 'input');
  const hasFiles = Object.hasOwn(example, 'files');
  if (!hasInput && !hasFiles) throw new Error('catalog example requires input or files');
  if (hasInput && !repeatedContent(example.input)) throw new Error('invalid catalog example input');
  if (hasFiles) {
    if (!object(example.files)) throw new Error('catalog example files is not an object');
    for (const content of Object.values(example.files)) {
      if (content !== null && !repeatedContent(content)) throw new Error('invalid catalog example file content');
    }
  }
  for (const field of ['options', 'config']) {
    if (Object.hasOwn(example, field) && !object(example[field])) throw new Error(`catalog example ${field} is not an object`);
  }
  if (Object.hasOwn(example, 'count') && !nonNegativeInteger(example.count)) throw new Error('invalid catalog example count');
  if (Object.hasOwn(example, 'totalBytes') && !nonNegativeInteger(example.totalBytes)) throw new Error('invalid catalog example totalBytes');
  if (Object.hasOwn(example, 'filesGenerated')) {
    const generated = example.filesGenerated;
    if (!object(generated) || typeof generated.template !== 'string' || !nonNegativeInteger(generated.count) || typeof generated.content !== 'string') {
      throw new Error('invalid catalog example filesGenerated');
    }
  }
  if (Object.hasOwn(example, 'pad')) {
    const pad = example.pad;
    if (!object(pad) || typeof pad.file !== 'string' || typeof pad.token !== 'string' || typeof pad.char !== 'string' || !nonNegativeInteger(pad.bytes)) {
      throw new Error('invalid catalog example pad');
    }
  }
}

const SCHEMA_TYPES = new Set(['string', 'integer', 'number', 'boolean', 'array', 'object']);
const SCHEMA_KEYWORDS = new Set([
  'type', 'additionalProperties', 'properties', 'items', 'anyOf', 'enum', 'minimum',
  'maximum', 'minLength', 'minItems', 'uniqueItems', 'pattern', 'description',
]);

function validateOptionSchema(schema: unknown, root = false): void {
  if (!object(schema)) throw new Error('catalog option schema is not an object');
  for (const keyword of Object.keys(schema)) {
    if (!SCHEMA_KEYWORDS.has(keyword)) throw new Error(`unsupported catalog option schema keyword: ${keyword}`);
  }
  if (root && (schema.type !== 'object' || schema.additionalProperties !== false)) {
    throw new Error('catalog optionSchema must be a closed object schema');
  }
  if (Object.hasOwn(schema, 'type') && (typeof schema.type !== 'string' || !SCHEMA_TYPES.has(schema.type))) {
    throw new Error('invalid catalog option schema type');
  }
  if (Object.hasOwn(schema, 'additionalProperties') && typeof schema.additionalProperties !== 'boolean') {
    throw new Error('invalid catalog option schema additionalProperties');
  }
  if (Object.hasOwn(schema, 'properties')) {
    if (!object(schema.properties)) throw new Error('catalog option schema properties is not an object');
    for (const property of Object.values(schema.properties)) validateOptionSchema(property);
  }
  if (Object.hasOwn(schema, 'items')) validateOptionSchema(schema.items);
  if (Object.hasOwn(schema, 'anyOf')) {
    if (!Array.isArray(schema.anyOf) || schema.anyOf.length === 0) throw new Error('catalog option schema anyOf is not a non-empty array');
    for (const part of schema.anyOf) validateOptionSchema(part);
  }
  if (Object.hasOwn(schema, 'enum') && (!Array.isArray(schema.enum) || schema.enum.length === 0)) {
    throw new Error('catalog option schema enum is not a non-empty array');
  }
  for (const field of ['minimum', 'maximum']) {
    if (Object.hasOwn(schema, field) && (typeof schema[field] !== 'number' || !Number.isFinite(schema[field]))) {
      throw new Error(`catalog option schema ${field} is not a number`);
    }
  }
  for (const field of ['minLength', 'minItems']) {
    if (Object.hasOwn(schema, field) && !nonNegativeInteger(schema[field])) throw new Error(`invalid catalog option schema ${field}`);
  }
  if (Object.hasOwn(schema, 'uniqueItems') && typeof schema.uniqueItems !== 'boolean') throw new Error('invalid catalog option schema uniqueItems');
  if (Object.hasOwn(schema, 'pattern')) {
    if (typeof schema.pattern !== 'string') throw new Error('invalid catalog option schema pattern');
    new RegExp(schema.pattern, 'u');
  }
  if (Object.hasOwn(schema, 'description') && typeof schema.description !== 'string') throw new Error('invalid catalog option schema description');
}

function validateRule(rule: CatalogRule): void {
  if (!object(rule)) throw new Error('catalog rule is not an object');
  for (const field of ['id', 'axis', 'stop', 'stage', 'levels', 'optionSchema', 'summary', 'spec', 'examples']) {
    if (!Object.hasOwn(rule, field)) throw new Error(`catalog rule is missing ${field}`);
  }
  if (typeof rule.id !== 'string') throw new Error('catalog rule id is not a string');
  if (rule.axis !== null && !AXES.has(rule.axis)) throw new Error(`invalid catalog axis: ${String(rule.axis)}`);
  if (!STOPS.has(rule.stop)) throw new Error(`invalid catalog stop class: ${String(rule.stop)}`);
  if (!STAGES.has(rule.stage)) throw new Error(`invalid catalog stage: ${String(rule.stage)}`);
  if (!object(rule.levels)) throw new Error(`catalog levels are not an object: ${rule.id}`);
  for (const level of LEVELS) {
    if (!Object.hasOwn(rule.levels, level)) throw new Error(`catalog levels are missing ${level}: ${rule.id}`);
    const defaults = rule.levels[level];
    if (defaults !== null && !object(defaults)) throw new Error(`catalog defaults are not an object: ${rule.id} ${level}`);
  }
  validateOptionSchema(rule.optionSchema, true);
  const optionSchema = rule.optionSchema as Record<string, unknown>;
  if (object(optionSchema.properties) && Object.hasOwn(optionSchema.properties, 'level')) {
    throw new Error('catalog option schema reserves the level key');
  }
  if ((rule.axis === null) !== rule.id.startsWith('core/')) {
    throw new Error('catalog axis is null exactly for core/* rules');
  }
  for (const level of LEVELS) {
    const defaults = rule.levels[level];
    if (rule.stop === 'L' && (defaults === null || Object.keys(defaults).length > 0)) {
      throw new Error(`class L rule must have empty defaults at ${level}`);
    }
    if (defaults !== null && (!validSchema(defaults, optionSchema) ||
      Object.entries(defaults).some(([name, value]) => !validPatternOption(name, value)))) {
      throw new Error(`catalog defaults do not match optionSchema: ${rule.id} ${level}`);
    }
  }
  if (typeof rule.summary !== 'string') throw new Error(`catalog summary is not a string: ${rule.id}`);
  validateSpec(rule.spec);
  if (!Array.isArray(rule.examples)) throw new Error(`catalog examples are not an array: ${rule.id}`);
  for (const example of rule.examples) validateExample(example);
}

/**
 * Pre: `catalog` is the parsed five category files; `axisArrays` the seven arrays.
 * Post: G-1, G-2, G-3. `def.check` always throws ("run through runChecks"), so a pending
 * rule can never report success.
 * Failure: throws, and returns no partial registry, for
 * - a category file without `schemaVersion` 1, its own `category` or a `rules` array;
 * - a malformed entry (G-5), with the message `catalog/<category>.json <ruleId>: <reason>`;
 * - a set of rule IDs other than the required one (G-1);
 * - a detector that is unknown, registered twice, forbidden by G-3 or in the wrong
 *   directory (css.json -> css, js.json -> js, files.json -> files, other.json -> site,
 *   html.json -> the rule's axis).
 * Inputs are not mutated.
 */
export function buildRegistry(
  catalog: Record<Category, Catalog>,
  axisArrays: Record<Axis, Detector[]>,
): Registry {
  const registry: Registry = new Map();
  const directories = new Map<string, Axis>();
  for (const category of CATEGORIES) {
    if (!object(catalog[category]) || catalog[category].schemaVersion !== 1 || catalog[category].category !== category || !Array.isArray(catalog[category].rules)) {
      throw new Error(`catalog category is malformed: ${category}`);
    }
    for (const rule of catalog[category].rules) {
      try {
        validateRule(rule);
        if (registry.has(rule.id)) throw new Error(`duplicate catalog rule: ${rule.id}`);
      } catch (error) {
        const id = object(rule) && typeof rule.id === 'string' ? rule.id : '<unknown>';
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`catalog/${category}.json ${id}: ${detail}`);
      }
      const def: RuleDef = {
        id: rule.id,
        axis: rule.axis,
        stop: rule.stop,
        stage: rule.stage,
        defaults: rule.levels,
        optionSchema: rule.optionSchema,
        check: () => {
          throw new Error(`${rule.id}: run through runChecks`);
        },
      };
      registry.set(rule.id, { def, category, rule });
      directories.set(rule.id, directoryOf(rule, category));
    }
  }

  const ids = [...registry.keys()].sort();
  const digest = createHash('sha256').update(ids.join('\n')).digest('hex');
  if (digest !== REQUIRED_IDS_HASH) throw new Error(`catalog rule IDs do not match the required set (${ids.length} IDs)`);

  const registered = new Set<string>();
  for (const axis of Object.keys(axisArrays) as Axis[]) {
    for (const detector of axisArrays[axis]) {
      const entry = registry.get(detector.id);
      if (entry === undefined) throw new Error(`unknown detector: ${detector.id}`);
      if (registered.has(detector.id)) throw new Error(`detector registered twice: ${detector.id}`);
      if (detector.id.startsWith('core/') || DETECTED_ELSEWHERE.has(detector.id)) {
        throw new Error(`detector owned elsewhere: ${detector.id}`);
      }
      if (directories.get(detector.id) !== axis) {
        throw new Error(`detector in wrong directory: ${detector.id}`);
      }
      entry.detector = detector;
      registered.add(detector.id);
    }
  }
  return registry;
}

/**
 * Post: `{ registry, meta }` (G-1) from `read`, which defaults to reading the file as UTF-8.
 * The dependency pins and `exampleBase` of meta.json are returned too.
 * Reader contract: `read(url)` returns the whole file as text. It signals an expected I/O
 * failure only by throwing an error whose string `code` is a Node system error code
 * (/^E[A-Z0-9]+$/: ENOENT, EACCES, ...); ERR_* codes are not. Only an exception thrown by
 * the `read` call itself is judged this way, never one from parsing or building.
 * Failure: never throws; exactly one fault and no registry.
 * - expected I/O failure on any of the six files -> `kumito/io-error` naming the file and
 *   the code;
 * - any other exception from `read`, invalid JSON, a malformed meta.json (`dependencies`
 *   with string values and an `exampleBase` object are required) or a buildRegistry
 *   failure -> `kumito/internal`. For a malformed entry the message names the category
 *   file and the rule ID, not the file that happened to be read last.
 */
export function loadRegistry(read: CatalogReader = (url) => readFileSync(url, 'utf8')): LoadedCatalog {
  let current = '';
  try {
    const entries = CATEGORIES.map((category) => {
      current = `${category}.json`;
      return [category, JSON.parse(read(new URL(`../../catalog/${current}`, import.meta.url))) as Catalog] as const;
    });
    current = 'meta.json';
    const parsed: unknown = JSON.parse(read(new URL(`../../catalog/${current}`, import.meta.url)));
    if (!object(parsed) || !object(parsed.dependencies) || !object(parsed.exampleBase)) {
      throw new Error('meta.json requires object dependencies and exampleBase');
    }
    for (const pin of Object.values(parsed.dependencies)) {
      if (typeof pin !== 'string') throw new Error('meta.json dependency pins must be strings');
    }
    const meta = parsed as CatalogMeta;
    let registry: Registry;
    try {
      registry = buildRegistry(Object.fromEntries(entries) as Record<Category, Catalog>, {
        html, a11y, seo, css, js, files, site,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return { fault: internalError(`internal fault: ${detail}`) };
    }
    return { registry, meta };
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    if (typeof code === 'string' && /^E[A-Z0-9]+$/.test(code)) {
      return { fault: ioError(`I/O fault: cannot read catalog/${current}: ${code}`) };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return { fault: internalError(`internal fault: cannot load catalog/${current}: ${detail}`) };
  }
}

// `loadRegistry()` evaluated once at import: later checks do no I/O and never throw on it.
export const loaded: LoadedCatalog = loadRegistry();
