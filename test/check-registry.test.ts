/*
 * TEST-24 (SPEC-30, SPEC-61; REQ-001 to REQ-004, REQ-015): the registry is exactly the
 * catalog, its guards, the catalog-fault boundary (S1-4: meta.json too) and the generated
 * documents.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, test } from 'node:test';
import type { Detector } from '../src/check/detector.ts';
import { renderRuleDocs } from '../src/check/generate.ts';
import { resolveRules, runChecks, validateRuleConfig } from '../src/check/index.ts';
import { buildRegistry, loaded, loadRegistry, type CatalogRule, type Loaded, type Registry } from '../src/check/registry.ts';
import { resolve, validate } from '../src/check/resolve.ts';
import { outcomeOf } from '../src/config/diagnostics.ts';
import {
  AXES, CATEGORIES, RULES, directoryOf, effective, emptyAxes, inputOf, project, readCatalog,
} from './helpers/check.ts';
import { REPO, scratch } from './helpers/layout.ts';

const FOUNDATION = [
  'core/disable-comment', 'core/approval-orphan', 'core/foreign-directive',
  'site/disable-unused', 'site/disable-reason-length', 'site/disable-limit',
];
const DETECTED_ELSEWHERE = [
  'files/symlink', 'files/name-chars', 'files/windows-reserved', 'files/reserved-dir', 'files/error-page-place',
  'files/parts-content', 'files/orphan-css', 'files/route-conflict', 'js/entry-policy', 'js/page-allow-valid',
  'site/redirect-valid', 'site/redirect-chain',
];
const FORBIDDEN = [...new Set([...RULES.filter((r) => r.id.startsWith('core/')).map((r) => r.id), ...FOUNDATION, ...DETECTED_ELSEWHERE])];

const noop = (id: string): Detector => ({ id, scope: 'once', check: () => [] });

/** The control of the guard tests: the unchanged input builds, so a throw is the guard's. */
const control = () => assert.doesNotThrow(() => buildRegistry(readCatalog(), emptyAxes()));

function registryIn(value: Loaded): Registry {
  if (!('registry' in value)) assert.fail(`the catalog must load: ${value.fault.message}`);
  return value.registry;
}

describe('the packaged registry equals the catalog (TEST-24)', () => {
  test('has exactly the 226 catalog rule IDs, no more and no fewer', () => {
    const registry = registryIn(loadRegistry());
    assert.equal(RULES.length, 226);
    assert.deepEqual([...registry.keys()].sort(), RULES.map((r) => r.id).sort());
  });

  test('every id, axis, stop class, stage, per-level default, option schema and category equals the catalog', () => {
    const registry = registryIn(loadRegistry());
    for (const raw of RULES) {
      const { category, ...rule } = raw;
      const entry = registry.get(raw.id);
      assert.ok(entry, raw.id);
      assert.equal(entry.category, category, raw.id);
      assert.deepEqual(entry.rule, rule, raw.id);
      assert.deepEqual(
        { id: entry.def.id, axis: entry.def.axis, stop: entry.def.stop, stage: entry.def.stage, defaults: entry.def.defaults, optionSchema: entry.def.optionSchema },
        { id: raw.id, axis: raw.axis, stop: raw.stop, stage: raw.stage, defaults: raw.levels, optionSchema: raw.optionSchema },
        raw.id,
      );
    }
  });

  test('axis is null exactly for core/*', () => {
    for (const entry of registryIn(loadRegistry()).values()) {
      assert.equal(entry.def.axis === null, entry.def.id.startsWith('core/'), entry.def.id);
    }
  });

  test('def.check of a pending rule never reports success: it throws', () => {
    for (const entry of registryIn(loadRegistry()).values()) {
      assert.throws(() => entry.def.check({} as never, {}), /run through runChecks/, entry.def.id);
    }
  });

  test('`loaded` is the registry evaluated at import', () => {
    assert.equal(registryIn(loaded).size, 226);
  });

  test('the public functions use it', async (t) => {
    assert.deepEqual(validateRuleConfig(effective()), []);
    assert.equal(resolveRules(effective()).size, 226);
    const input = await inputOf(project(t, { 'index.html': '<title>Home</title>\n<!-- htmlhint -->\n<h1>Home</h1>\n' }));
    const diagnostics = await runChecks(input);
    assert.equal(diagnostics.filter((d) => d.ruleId === 'core/foreign-directive').length, 1);
  });
});

describe('the seven registration entry points (REQ-002)', () => {
  for (const axis of AXES) {
    test(`rules/${axis}/index.ts exports a detectors array, empty until a unit adds rule files`, async () => {
      const module = (await import(`../src/check/rules/${axis}/index.ts`)) as { detectors: Detector[] };
      assert.ok(Array.isArray(module.detectors));
      // Conditional on purpose: #7 to #10 fill their directory without editing this test.
      const files = readdirSync(join(REPO, 'src', 'check', 'rules', axis));
      if (files.join() === 'index.ts') assert.deepEqual(module.detectors, []);
      assert.doesNotThrow(() => buildRegistry(readCatalog(), { ...emptyAxes(), [axis]: module.detectors }));
    });
  }
});

describe('buildRegistry guards', () => {
  test('accepts one detector in each directory and does not mutate its inputs', () => {
    const axes = emptyAxes();
    const ids = ['html/no-empty-href', 'a11y/img-alt', 'seo/favicon', 'a11y/focus-visible', 'css/no-important', 'js/syntax', 'files/utf8', 'site/todo-marker'];
    for (const id of ids) axes[directoryOf(id)].push(noop(id));
    const catalog = readCatalog();
    const before = structuredClone(catalog);
    const counts = AXES.map((a) => axes[a].length);
    const registry = buildRegistry(catalog, axes);
    for (const id of ids) assert.equal(registry.get(id)?.detector?.id, id);
    assert.equal(registry.get('css/syntax')?.detector, undefined, 'a pending rule stays registered without a detector');
    assert.deepEqual(catalog, before);
    assert.deepEqual(AXES.map((a) => axes[a].length), counts);
  });

  test('html/no-manual-generated-head stays registrable for #13', () => {
    assert.doesNotThrow(() => buildRegistry(readCatalog(), { ...emptyAxes(), html: [noop('html/no-manual-generated-head')] }));
  });

  for (const id of FORBIDDEN) {
    test(`refuses a detector for ${id} (owned elsewhere)`, () => {
      control();
      assert.throws(() => buildRegistry(readCatalog(), { ...emptyAxes(), [directoryOf(id)]: [noop(id)] }));
    });
  }

  const wrongDirectory: [string, (typeof AXES)[number]][] = [
    ['a11y/focus-visible', 'a11y'], ['a11y/img-alt', 'html'], ['seo/favicon', 'html'], ['html/no-empty-href', 'a11y'],
    ['css/no-important', 'files'], ['js/syntax', 'css'], ['files/utf8', 'site'], ['site/todo-marker', 'files'],
  ];
  for (const [id, directory] of wrongDirectory) {
    test(`refuses ${id} in rules/${directory}/`, () => {
      control();
      assert.throws(() => buildRegistry(readCatalog(), { ...emptyAxes(), [directory]: [noop(id)] }));
    });
  }

  test('refuses an unknown detector ID and a detector registered twice', () => {
    control();
    assert.throws(() => buildRegistry(readCatalog(), { ...emptyAxes(), css: [noop('css/no-such-rule')] }));
    assert.throws(() => buildRegistry(readCatalog(), { ...emptyAxes(), css: [noop('css/no-important'), noop('css/no-important')] }));
  });

  test('refuses a duplicate catalog rule ID, within a file and across files', () => {
    control();
    const within = readCatalog();
    within.css.rules.push(within.css.rules[0] as CatalogRule);
    assert.throws(() => buildRegistry(within, emptyAxes()));
    const across = readCatalog();
    across.js.rules.push(across.css.rules[0] as CatalogRule);
    assert.throws(() => buildRegistry(across, emptyAxes()));
  });

  for (const field of ['id', 'axis', 'stop', 'stage', 'levels', 'optionSchema'] as const) {
    test(`refuses a catalog entry without "${field}"`, () => {
      control();
      const catalog = readCatalog();
      delete (catalog.files.rules[0] as Partial<CatalogRule>)[field];
      assert.throws(() => buildRegistry(catalog, emptyAxes()));
    });
  }
});

describe('catalog faults are returned, never thrown (SPEC-31)', () => {
  const real = (url: URL) => readFileSync(url, 'utf8');
  const failing = (name: string, fail: () => string) => (url: URL) => (basename(url.pathname) === name ? fail() : real(url));
  const throwing = (error: unknown) => () => {
    throw error;
  };

  function fault(value: Loaded, ruleId: string): string {
    assert.ok('fault' in value, 'expected a fault');
    assert.equal(value.fault.ruleId, ruleId);
    assert.equal(value.fault.severity, 'error');
    assert.equal(value.fault.stage, 'runtime');
    assert.deepEqual(value.fault.locations, []);
    return value.fault.message;
  }

  test('the reader is asked for the five category files and meta.json', () => {
    const asked: string[] = [];
    registryIn(loadRegistry((url) => {
      asked.push(basename(url.pathname));
      return real(url);
    }));
    for (const name of [...CATEGORIES, 'meta']) assert.ok(asked.includes(`${name}.json`), name);
  });

  for (const name of ['html.json', 'css.json', 'js.json', 'files.json', 'other.json', 'meta.json']) {
    for (const code of ['ENOENT', 'EACCES']) {
      test(`${code} on ${name} is kumito/io-error naming the file and the code`, () => {
        const error = Object.assign(new Error('nope'), { code });
        const message = fault(loadRegistry(failing(name, throwing(error))), 'kumito/io-error');
        assert.ok(message.includes(name) && message.includes(code), message);
      });
    }
  }

  const internal: [string, string, () => string][] = [
    ['invalid JSON in a category file', 'css.json', () => '{'],
    ['invalid JSON in meta.json', 'meta.json', () => ''],
    ['a rule without its levels', 'css.json', () => JSON.stringify({ schemaVersion: 1, category: 'css', rules: [{ id: 'css/x', axis: 'css', stop: 'C', stage: 'source' }] })],
    ['a duplicate rule ID', 'js.json', () => readFileSync(join(REPO, 'catalog', 'css.json'), 'utf8')],
    ['a non-errno error code', 'css.json', throwing(Object.assign(new Error('x'), { code: 'ERR_INVALID_ARG_TYPE' }))],
    ['a thrown non-Error', 'css.json', throwing('boom')],
    ['a thrown null', 'css.json', throwing(null)],
  ];
  for (const [name, file, fail] of internal) {
    test(`${name} is kumito/internal`, () => {
      fault(loadRegistry(failing(file, fail)), 'kumito/internal');
    });
  }

  // D5: meta.json is really read, not only opened.
  test('meta.json is returned as parsed, with its dependency pins and exampleBase', () => {
    const value = loadRegistry();
    assert.ok('meta' in value, 'expected meta');
    const file = JSON.parse(readFileSync(join(REPO, 'catalog', 'meta.json'), 'utf8')) as Record<string, unknown>;
    assert.deepEqual(value.meta, file);
    assert.deepEqual(value.meta.dependencies, file.dependencies);
    assert.deepEqual(value.meta.exampleBase, file.exampleBase);
    assert.ok(Object.keys(value.meta.dependencies).length > 0);
  });

  const edited = (name: string, edit: (parsed: Record<string, unknown>) => unknown) => () =>
    JSON.stringify(edit(JSON.parse(readFileSync(join(REPO, 'catalog', name), 'utf8')) as Record<string, unknown>));
  const firstRule = (change: Record<string, unknown>) => (parsed: Record<string, unknown>) => {
    const [first, ...rest] = parsed.rules as object[];
    return { ...parsed, rules: [{ ...first, ...change }, ...rest] };
  };

  // S1-4: parseable JSON with a malformed value is one structured fault.
  const malformed: [string, string, (parsed: Record<string, unknown>) => unknown][] = [
    ...['dependencies', 'exampleBase'].flatMap((field) =>
      [undefined, null, 1, []].map(
        (value) => [`${field} ${value === undefined ? 'missing' : JSON.stringify(value)}`, 'meta.json', (m: Record<string, unknown>) => ({ ...m, [field]: value })] as [string, string, (parsed: Record<string, unknown>) => unknown],
      ),
    ),
    ['a dependency pin that is not a string', 'meta.json', (m) => ({ ...m, dependencies: { parse5: 8 } })],
    ['meta.json that is null', 'meta.json', () => null],
    ['a category file that is null', 'css.json', () => null],
    ['rules that are not an array', 'css.json', (c) => ({ ...c, rules: {} })],
    ['a rule that is null', 'css.json', (c) => ({ ...c, rules: [null] })],
    ...(
      [
        ['id', 1], ['axis', 'nope'], ['stop', 'X'], ['stage', 'later'], ['levels', null], ['levels', 1],
        ['levels', { relaxed: null, standard: 1, strict: null }], ['levels', { relaxed: null, standard: null }],
        ['optionSchema', null], ['optionSchema', 'x'], ['summary', 1], ['examples', null],
      ] as const
    ).map(([field, value]) => [`a rule whose ${field} is ${JSON.stringify(value)}`, 'css.json', (c: Record<string, unknown>) => firstRule(field === 'optionSchema' ? { optionSchema: value, levels: { relaxed: {}, standard: {}, strict: {} } } : { [field]: value })(c)] as [string, string, (parsed: Record<string, unknown>) => unknown]),
  ];
  // C1-1: every nested value of a rule is checked, not only the outer containers.
  type Edit = (parsed: Record<string, unknown>) => unknown;
  type Fields = Record<string, unknown>;
  const spec: Fields = {
    targets: 'Every file.', counting: 'One per file.', normalization: null, boundary: null,
    anchor: 'The start of the file.', actual: null, expected: null, notes: [],
  };
  const example: Fields = { level: 'standard', file: 'index.html', input: '<p></p>\n', valid: true, note: 'Valid.' };
  const schema = (properties: unknown) => ({ type: 'object', properties, additionalProperties: false });
  const without = (value: Fields, key: string) => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));
  // A replaced optionSchema gets `{}` defaults, so only the schema itself can be at fault.
  const NO_OPTIONS = { relaxed: {}, standard: {}, strict: {} };
  const bare = (change: Fields): Fields => ('optionSchema' in change ? { levels: NO_OPTIONS, ...change } : change);
  const cssRule = (label: string, change: Fields): [string, string, Edit] => [label, 'css.json', firstRule(bare(change))];

  const nested: [string, string, Edit][] = [
    cssRule('an empty spec', { spec: {} }),
    ...Object.keys(spec).map((key) => cssRule(`a spec without ${key}`, { spec: without(spec, key) })),
    ...(
      [
        ['targets', 1], ['counting', {}], ['normalization', 1], ['boundary', true], ['anchor', {}],
        ['actual', 1], ['expected', {}], ['notes', 1], ['notes', [1]], ['notes', [null]],
      ] as const
    ).map(([key, value]) => cssRule(`a spec whose ${key} is ${JSON.stringify(value)}`, { spec: { ...spec, [key]: value } })),
    ...[null, 1, 'x', [], {}].map((value) => cssRule(`an example that is ${JSON.stringify(value)}`, { examples: [value] })),
    cssRule('a good example followed by a null one', { examples: [example, null] }),
    ...['level', 'file', 'valid', 'note'].map((key) => cssRule(`an example without ${key}`, { examples: [without(example, key)] })),
    cssRule('an example with neither input nor files', { examples: [without(example, 'input')] }),
    ...(
      [
        ['level', 'loose'], ['level', 1], ['file', 1], ['input', 1], ['valid', 'yes'], ['note', 1], ['count', '1'],
        ['options', 1], ['options', []], ['files', 1], ['files', []], ['config', 1], ['filesGenerated', 1], ['pad', 1],
        ['totalBytes', 'x'],
      ] as const
    ).map(([key, value]) => cssRule(`an example whose ${key} is ${JSON.stringify(value)}`, { examples: [{ ...example, [key]: value }] })),
    ...[null, 1, 'x', []].map((value) => cssRule(`optionSchema.properties ${JSON.stringify(value)}`, { optionSchema: schema(value) })),
    ...[null, 1, 'x', []].map((value) => cssRule(`an option property ${JSON.stringify(value)}`, { optionSchema: schema({ extra: value }) })),
    ...(
      [
        ['type', 1], ['items', null], ['items', 1], ['anyOf', null], ['anyOf', [null]], ['enum', null], ['enum', 'x'],
        ['properties', null], ['properties', { inner: null }], ['minimum', '1'], ['maximum', null], ['minLength', 'x'],
        ['minItems', 'x'], ['uniqueItems', 'yes'], ['pattern', 1],
      ] as const
    ).map(([key, value]) => cssRule(`an option property whose ${key} is ${JSON.stringify(value)}`, { optionSchema: schema({ extra: { [key]: value } }) })),
    cssRule('items holding a malformed keyword', { optionSchema: schema({ extra: { type: 'array', items: { enum: null } } }) }),
    cssRule('an optionSchema without type', { optionSchema: { additionalProperties: false } }),
    cssRule('an optionSchema of type array', { optionSchema: { type: 'array', additionalProperties: false } }),
    cssRule('an optionSchema without additionalProperties', { optionSchema: { type: 'object' } }),
    cssRule('an optionSchema with additionalProperties true', { optionSchema: { type: 'object', additionalProperties: true } }),
  ];

  // The control of the rows above: the well-formed values they are cut from load.
  test('a well-formed spec with null items, examples and option properties load', () => {
    const changes: Fields[] = [
      { spec },
      { examples: [example, { ...without(example, 'input'), files: { 'a.css': 'a {}\n', 'index.html': null }, count: 0 }] },
      { optionSchema: schema({ extra: { type: 'array', items: { type: 'string' } } }) },
      { optionSchema: { type: 'object', additionalProperties: false } },
    ];
    for (const change of changes) registryIn(loadRegistry(failing('css.json', edited('css.json', firstRule(bare(change))))));
  });

  // C1-2: the category header must be the one of the file name.
  const headers: [string, string, Edit][] = CATEGORIES.flatMap((category) =>
    [CATEGORIES.find((c) => c !== category), undefined, 1].map(
      (value) => [`${category}.json with category ${JSON.stringify(value)}`, `${category}.json`, (c: Fields) => ({ ...c, category: value })] as [string, string, Edit],
    ),
  );

  for (const [name, file, edit] of [...malformed, ...nested, ...headers]) {
    test(`${name} is one kumito/internal, returned by validate and never thrown`, () => {
      const broken = loadRegistry(failing(file, edited(file, edit)));
      fault(broken, 'kumito/internal');
      assert.ok('fault' in broken);
      assert.deepEqual(validate(broken, effective()), [broken.fault]);
    });
  }

  // S1-2: only a Node system error of the read is expected I/O; anything else it throws is not.
  for (const name of [...CATEGORIES, 'meta']) {
    test(`an unexpected reader exception without a code on ${name}.json is kumito/internal`, () => {
      const message = fault(loadRegistry(failing(`${name}.json`, throwing(new TypeError('reader bug')))), 'kumito/internal');
      assert.ok(message.includes(`${name}.json`), message);
    });
  }

  test('a fault is the only result of validate and runChecks, with outcome error; resolve throws', async (t) => {
    const broken = loadRegistry(failing('css.json', () => '{'));
    assert.ok('fault' in broken);
    const config = effective({ rules: { 'x/y': 'off' } });
    assert.deepEqual(validate(broken, config), [broken.fault]);
    assert.equal(outcomeOf(validate(broken, config), false), 'error');
    const input = await inputOf(project(t, { 'index.html': '<title>Home</title>\n<!-- htmlhint -->\n' }));
    assert.deepEqual(await runChecks(input, broken), [broken.fault]);
    assert.throws(() => resolve(broken, config));
  });
});

/** `read` for loadRegistry: the shipped catalog with `edit` applied to one category file. */
function catalogWith(category: (typeof CATEGORIES)[number], edit: (rules: CatalogRule[]) => CatalogRule[]) {
  return (url: URL) => {
    const text = readFileSync(url, 'utf8');
    if (basename(url.pathname) !== `${category}.json`) return text;
    const parsed = JSON.parse(text) as { rules: CatalogRule[] };
    return JSON.stringify({ ...parsed, rules: edit(parsed.rules) });
  };
}

/** Exactly one kumito/internal, no registry, returned as is by validate. */
function assertInternal(value: Loaded, config = effective()): string {
  assert.ok('fault' in value, 'expected a fault');
  assert.ok(!('registry' in value), 'no registry next to a fault');
  assert.deepEqual([value.fault.ruleId, value.fault.severity, value.fault.stage, value.fault.locations], ['kumito/internal', 'error', 'runtime', []]);
  assert.deepEqual(validate(value, config), [value.fault]);
  return value.fault.message;
}

// S1-3: a catalog that lost, renamed or gained a rule never loads as a smaller or other registry.
describe('the registry never loads without a required rule', () => {
  test('files/max-size removed: one kumito/internal, not "unknown rule" for a valid override', () => {
    const broken = loadRegistry(catalogWith('files', (rules) => rules.filter((r) => r.id !== 'files/max-size')));
    const config = effective({ rules: { 'files/max-size': { max: { html: 1 } } } });
    assert.deepEqual(validate({ registry: registryIn(loadRegistry()) }, config), [], 'control: the override is valid');
    assertInternal(broken, config);
  });

  for (const category of CATEGORIES) {
    test(`${category}.json without its first rule is kumito/internal`, () => {
      assertInternal(loadRegistry(catalogWith(category, (rules) => rules.slice(1))));
    });

    test(`${category}.json with no rules is kumito/internal`, () => {
      assertInternal(loadRegistry(catalogWith(category, () => [])));
    });
  }

  test('a renamed rule and an extra rule are kumito/internal', () => {
    const rename = (rules: CatalogRule[]) => rules.map((r) => (r.id === 'css/no-important' ? { ...r, id: 'css/no-importan' } : r));
    const extra = (rules: CatalogRule[]) => [...rules, { ...(rules[0] as CatalogRule), id: 'css/zz-extra', axis: 'css' as const }];
    assertInternal(loadRegistry(catalogWith('css', rename)));
    assertInternal(loadRegistry(catalogWith('css', extra)));
  });

  test('buildRegistry throws for a catalog with one rule less', () => {
    control();
    const catalog = readCatalog();
    catalog.files.rules = catalog.files.rules.filter((r) => r.id !== 'files/max-size');
    assert.throws(() => buildRegistry(catalog, emptyAxes()));
  });
});

// REQ-032: a malformed entry is one kumito/internal that names the category file and the rule.
describe('malformed catalog entries (REQ-032)', () => {
  type Category = (typeof CATEGORIES)[number];
  type Change = (rule: CatalogRule) => Record<string, unknown>;
  type Row = [string, Category, string, Change];

  const none = { relaxed: {}, standard: {}, strict: {} };
  const closed = (properties: unknown) => ({ type: 'object', properties, additionalProperties: false });

  /** An optionSchema fault on a rule whose defaults are all `{}`. */
  const optionSchema = (name: string, schema: unknown): Row => [name, 'css', 'css/no-important', () => ({ levels: none, optionSchema: schema })];
  const property = (name: string, fragment: unknown) => optionSchema(name, closed({ max: fragment }));
  /** A level default the rule's own optionSchema rejects. */
  const standard = (category: Category, id: string, value: unknown, level = 'standard'): Row => [
    `${id} with the ${level} default ${JSON.stringify(value)}`, category, id, (rule) => ({ levels: { ...rule.levels, [level]: value } }),
  ];

  const rows: Row[] = [
    property('an empty anyOf', { anyOf: [] }),
    property('an empty anyOf inside items', { type: 'array', items: { anyOf: [] } }),
    property('an empty anyOf inside anyOf', { anyOf: [{ anyOf: [] }] }),
    property('an empty anyOf inside nested properties', closed({ inner: { anyOf: [] } })),
    property('an empty enum', { enum: [] }),
    property('an empty enum inside items', { type: 'array', items: { enum: [] } }),
    property('the unsupported keyword maxLength', { type: 'string', maxLength: -1 }),
    property('the unsupported keyword required', { type: 'object', required: 'max' }),
    property('an unsupported keyword inside items', { type: 'array', items: { const: 'a' } }),
    property('an unsupported keyword inside anyOf', { anyOf: [{ maxItems: 1 }] }),
    property('an unsupported keyword inside nested properties', closed({ inner: { format: 'uri' } })),
    optionSchema('an unsupported keyword at the root', { ...closed({}), required: ['max'] }),

    standard('css', 'css/selector-max-specificity', { max: 42 }),
    standard('css', 'css/selector-max-specificity', { max: 42 }, 'relaxed'),
    standard('css', 'css/selector-max-specificity', { max: 42 }, 'strict'),
    standard('css', 'css/selector-max-specificity', { mx: '0,1,0' }),
    standard('css', 'css/selector-max-specificity', { max: 'a,b,c' }),
    standard('css', 'css/class-name', { pattern: '/(/' }),
    standard('css', 'css/class-name', { pattern: 'camel' }),
    standard('css', 'a11y/contrast', { min: 0.9 }, 'strict'),
    standard('css', 'a11y/contrast', { min: 21.1 }, 'strict'),
    standard('css', 'css/layer-required', { order: [] }, 'strict'),
    standard('css', 'css/layer-required', { order: ['a', 'a'] }, 'strict'),
    standard('files', 'files/max-size', { max: { html: 'x' } }),
    standard('files', 'files/max-size', { max: { video: 1 } }),
    standard('files', 'files/max-size', { max: 1 }),
    standard('html', 'html/heading-order', { maxLevel: 7 }),
    standard('js', 'js/ecma-version', { version: 2014 }),
    standard('other', 'site/secret-pattern', { extraPatterns: ['('] }),

    ...['relaxed', 'standard', 'strict'].map(
      (level): Row => [`the class L rule html/id-reference with a null ${level} default`, 'html', 'html/id-reference', (rule) => ({ levels: { ...rule.levels, [level]: null } })],
    ),
    ['the class L rule html/id-reference with an option default', 'html', 'html/id-reference', () => ({
      levels: { ...none, standard: { x: 1 } },
      optionSchema: closed({ x: { type: 'integer' } }),
    })],
    ['a core/ rule with an axis', 'other', 'core/disable-comment', () => ({ axis: 'html' })],
    ['a rule outside core/ with the axis null', 'css', 'css/no-important', () => ({ axis: null })],
    ['an option named level', 'css', 'css/no-important', () => ({ levels: none, optionSchema: closed({ level: { type: 'string' } }) })],
    ['a rule without its summary', 'files', 'files/max-size', () => ({ summary: undefined })],
    ['a rule with a wrong stage', 'js', 'js/ecma-version', () => ({ stage: 'later' })],
  ];

  for (const [name, category, id, change] of rows) {
    test(`${name}: one kumito/internal naming ${category}.json and ${id}`, () => {
      let edited = 0;
      const value = loadRegistry(catalogWith(category, (rules) =>
        rules.map((rule) => {
          if (rule.id !== id) return rule;
          edited += 1;
          return { ...rule, ...change(rule) } as CatalogRule;
        })));
      assert.equal(edited, 1, `control: ${id} is in ${category}.json`);
      const message = assertInternal(value);
      assert.ok(message.includes(`${category}.json`) && message.includes(id), message);
      assert.ok(!message.includes('meta.json'), message);
    });
  }

  test('control: the shipped catalog loads 226 entries, so every non-null default passes', () => {
    assert.equal(registryIn(loadRegistry(catalogWith('css', (rules) => rules))).size, 226);
  });
});

describe('docs/rules/ is generated from the catalog (REQ-004)', () => {
  const committed = (category: string) => readFileSync(join(REPO, 'docs', 'rules', `${category}.md`), 'utf8');

  for (const category of CATEGORIES) {
    test(`${category}.md carries the judgment specification and the example notes of its rules`, () => {
      const text = renderRuleDocs(category);
      const plain = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9 ,.'()-]+$/.test(value);
      for (const rule of readCatalog()[category].rules) {
        for (const value of Object.values(rule.spec as Record<string, unknown>)) if (plain(value)) assert.ok(text.includes(value), `${rule.id}: ${value}`);
        for (const example of rule.examples as { note: string }[]) if (plain(example.note)) assert.ok(text.includes(example.note), `${rule.id}: ${example.note}`);
      }
    });

    test(`${category}.md equals a fresh render, twice, LF only with one final newline`, () => {
      const text = renderRuleDocs(category);
      assert.equal(renderRuleDocs(category), text);
      assert.equal(committed(category), text);
      assert.ok(!text.includes('\r'));
      assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
    });

    test(`${category}.md documents every rule of the category`, () => {
      const text = renderRuleDocs(category);
      for (const rule of readCatalog()[category].rules) {
        assert.ok(text.includes(rule.id), rule.id);
        if (/^[A-Za-z0-9 ,.'()-]+$/.test(rule.summary)) assert.ok(text.includes(rule.summary), `${rule.id}: summary`);
      }
    });
  }

  test('running generate.ts in a copy writes the committed bytes, a second run changes nothing, importing writes nothing', (t) => {
    const copy = scratch(t, 'kumito-generate-');
    for (const name of ['src', 'catalog', 'schema', 'package.json']) cpSync(join(REPO, name), join(copy, name), { recursive: true });
    symlinkSync(join(REPO, 'node_modules'), join(copy, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    cpSync(join(REPO, 'docs'), join(copy, 'docs'), { recursive: true });
    const outputs = [...CATEGORIES.map((c) => join('docs', 'rules', `${c}.md`)), join('schema', 'kumito.config.schema.json')];
    const node = (args: string[]) => {
      const child = spawnSync(process.execPath, args, { cwd: copy, encoding: 'utf8' });
      assert.equal(child.status, 0, child.stderr);
    };
    for (const c of CATEGORIES) cpSync(join(REPO, 'package.json'), join(copy, 'docs', 'rules', `${c}.md`));
    node(['--input-type=module', '-e', "await import('./src/check/generate.ts')"]);
    for (const c of CATEGORIES) {
      assert.equal(readFileSync(join(copy, 'docs', 'rules', `${c}.md`), 'utf8'), readFileSync(join(REPO, 'package.json'), 'utf8'), `import wrote ${c}.md`);
    }
    for (const pass of [1, 2]) {
      node(['src/check/generate.ts']);
      for (const path of outputs) {
        assert.ok(existsSync(join(copy, path)), path);
        assert.ok(readFileSync(join(copy, path)).equals(readFileSync(join(REPO, path))), `pass ${pass}: ${path}`);
      }
    }
  });
});

describe('the hand-written option validator stays complete (REQ-015)', () => {
  test('catalog option fragments use only the keywords the runtime interprets', () => {
    const supported = new Set(['type', 'properties', 'additionalProperties', 'items', 'minLength', 'minimum', 'maximum', 'enum', 'anyOf', 'pattern', 'uniqueItems', 'minItems', 'description']);
    const walk = (fragment: Record<string, unknown>, id: string): void => {
      for (const [keyword, value] of Object.entries(fragment)) {
        assert.ok(supported.has(keyword), `${id}: ${keyword}`);
        if (keyword === 'properties') for (const child of Object.values(value as object)) walk(child as Record<string, unknown>, id);
        if (keyword === 'items') walk(value as Record<string, unknown>, id);
        if (keyword === 'anyOf') for (const child of value as Record<string, unknown>[]) walk(child, id);
      }
    };
    for (const rule of RULES) walk(rule.optionSchema as Record<string, unknown>, rule.id);
  });

  test('src/check/ imports no Schema validator and nothing downstream of it', () => {
    const root = join(REPO, 'src', 'check');
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))) {
      const imports = [...readFileSync(join(root, file), 'utf8').matchAll(/(?:from\s+|import\s*\()['"]([^'"]+)['"]/g)].map((m) => m[1] as string);
      for (const specifier of imports) assert.doesNotMatch(specifier, /^ajv|\/(?:session|emit|dev|internal)\//, `${file}: ${specifier}`);
    }
  });
});
