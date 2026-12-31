/*
 * TEST-29 (SPEC-38, SPEC-11; REQ-011, REQ-014): the generated `rules` Schema and the full
 * runtime validation (loadConfig, then validateRuleConfig) return the same verdict
 * wherever the Schema can express the constraint; runtime-only cases are separate.
 */

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { rulesSchema, spliceRulesSchema } from '../src/check/generate.ts';
import { validateRuleConfig } from '../src/check/index.ts';
import { loaded, type Registry } from '../src/check/registry.ts';
import { loadConfig } from '../src/config/load.ts';
import type { Level, Options } from '../src/types.ts';
import { RULES, project, type RawRule } from './helpers/check.ts';
import type { Context } from './helpers/layout.ts';
import { REPO } from './helpers/layout.ts';

const TEXT = readFileSync(join(REPO, 'schema', 'kumito.config.schema.json'), 'utf8');
const LEVELS: Level[] = ['relaxed', 'standard', 'strict'];

function registry(): Registry {
  if (!('registry' in loaded)) assert.fail('the catalog must load');
  return loaded.registry;
}

let compiled: ((value: unknown) => boolean) | undefined;
function schemaAccepts(rules: Record<string, unknown>): boolean {
  if (compiled === undefined) {
    const validate = new Ajv2020({ strict: true, allErrors: true }).compile(JSON.parse(TEXT) as object);
    compiled = (value) => validate(value) === true;
  }
  return compiled({ siteUrl: 'https://example.com', lang: 'en', rules });
}

/** The full runtime verdict: the real loadConfig on a project file, then validateRuleConfig. */
function runtime(t: Context) {
  const root = project(t);
  const path = join(root, 'kumito.config.jsonc');
  const base = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  const accepts = (rules: Record<string, unknown>): boolean => {
    writeFileSync(path, JSON.stringify({ ...base, preset: 'internal-docs', rules }));
    const result = loadConfig(undefined, root);
    // Every value here is a string or an object, so a loader rejection must not pass as a verdict.
    if (result.kind !== 'ok') assert.fail(`the shallow loader accepts ${JSON.stringify(rules)}`);
    return validateRuleConfig(result.config).length === 0;
  };
  const agree = (rules: Record<string, unknown>, expected: boolean): void => {
    assert.equal(schemaAccepts(rules), expected, `Schema: ${JSON.stringify(rules)}`);
    assert.equal(accepts(rules), expected, `runtime: ${JSON.stringify(rules)}`);
  };
  return { accepts, agree };
}

/** A value the option fragment rejects: the wrong type, or a string outside an enum. */
function wrongType(fragment: { type?: string; enum?: unknown[] }): unknown {
  if (fragment.type === 'string') return 1;
  if (fragment.type === undefined) return 'no-such-value';
  return 'x';
}

describe('the generated rules property', () => {
  const stoppable = RULES.filter((r) => r.stop !== 'L').map((r) => r.id).sort();

  test('has one key per class C and O rule in code-point order, no class L, and is closed', () => {
    const rules = rulesSchema(registry()) as { type: string; additionalProperties: boolean; properties: Record<string, unknown> };
    assert.equal(rules.type, 'object');
    assert.equal(rules.additionalProperties, false);
    assert.deepEqual(Object.keys(rules.properties), stoppable);
  });

  test('is what the committed Schema holds, and splicing it again changes no byte', () => {
    assert.deepEqual(JSON.parse(TEXT).properties.rules, rulesSchema(registry()));
    assert.equal(spliceRulesSchema(TEXT, rulesSchema(registry())), TEXT);
  });

  test('splice replaces only the rules value and keeps every other byte', () => {
    const text = '{\n  "a": 1,\n  "rules": {"old":true},\n  "approvals":   [ 2 ]\n}\n';
    const once = spliceRulesSchema(text, { type: 'object' });
    assert.ok(once.startsWith('{\n  "a": 1,\n  "rules": '), once);
    assert.ok(once.endsWith('\n  "approvals":   [ 2 ]\n}\n'), once);
    assert.deepEqual(JSON.parse(once), { a: 1, rules: { type: 'object' }, approvals: [2] });
    assert.equal(spliceRulesSchema(once, { type: 'object' }), once);
  });

  for (const [name, text] of [['no rules key', '{"approvals": []}'], ['no approvals key', '{"rules": {}}'], ['empty text', '']] as const) {
    test(`splice throws on ${name} instead of guessing`, () => {
      assert.doesNotThrow(() => spliceRulesSchema('{"rules": {}, "approvals": []}', {}), 'control');
      assert.throws(() => spliceRulesSchema(text, {}));
    });
  }
});

describe('every registered class C and O rule, Schema against runtime', () => {
  for (const rule of RULES.filter((r) => r.stop !== 'L')) {
    test(rule.id, (t) => matrix(t, rule));
  }

  function matrix(t: Context, rule: RawRule): void {
    const { accepts: runtimeAccepts, agree } = runtime(t);
    const id = rule.id;
    const axis = rule.axis as NonNullable<RawRule['axis']>;
    const axisLevel: Level = axis === 'a11y' || axis === 'seo' ? 'relaxed' : axis === 'files' ? 'strict' : 'standard';
    const properties = (rule.optionSchema as { properties?: Record<string, { type?: string; enum?: unknown[] }> }).properties ?? {};

    agree({ [id]: 'off' }, true);
    for (const level of LEVELS) {
      const defaults = rule.levels[level];
      if (defaults === null) {
        // Runtime-only: the Schema cannot know the level of an axis.
        assert.equal(schemaAccepts({ [id]: level }), true, `${id} ${level}`);
        assert.equal(runtimeAccepts({ [id]: level }), false, `${id} ${level}`);
        continue;
      }
      agree({ [id]: level }, true);
      agree({ [id]: { level } }, true);
      agree({ [id]: { level, ...(defaults as Options) } }, true);
      for (const [name, fragment] of Object.entries(properties)) {
        if (!(name in defaults)) continue;
        agree({ [id]: { level, [name]: wrongType(fragment) } }, false);
        // wrongType gives an enum-only fragment a string (a bad member); a boolean is a type no catalog enum holds.
        if (fragment.enum !== undefined) agree({ [id]: { level, [name]: true } }, false);
      }
    }
    for (const name of Object.keys(properties)) {
      for (const level of LEVELS) {
        const defaults = rule.levels[level];
        if (defaults === null || name in defaults) continue;
        const sample = (LEVELS.map((l) => rule.levels[l]).find((d) => d !== null && name in d) as Options)[name];
        assert.equal(schemaAccepts({ [id]: { level, [name]: sample } }), true, `${id}.${name} at ${level}`);
        assert.equal(runtimeAccepts({ [id]: { level, [name]: sample } }), false, `${id}.${name} at ${level}`);
      }
    }
    agree({ [id]: { level: 'loud' } }, false);
    agree({ [id]: { noSuchOption: 1 } }, false);
    agree({ [id]: 'loud' }, false);
    assert.equal(schemaAccepts({ [id]: {} }), true, `${id} {}`);
    assert.equal(runtimeAccepts({ [id]: {} }), rule.levels[axisLevel] !== null, `${id} {}`);
  }

  test('no class L rule is accepted by either, in any form', (t) => {
    const { agree } = runtime(t);
    const forms = ['off', {}, ...LEVELS, ...LEVELS.map((level) => ({ level }))];
    for (const rule of RULES.filter((r) => r.stop === 'L')) {
      for (const value of forms) agree({ [rule.id]: value }, false);
    }
  });
});

describe('after shallow loading (TEST-29)', () => {
  function load(t: Context, config: Record<string, unknown>) {
    const result = loadConfig(undefined, project(t, {}, config));
    assert.equal(result.kind, 'ok', 'the shallow loader accepts it');
    return result.kind === 'ok' ? result.config : assert.fail();
  }

  for (const [name, rules] of [
    ['an unknown rule ID', { 'x/y': 'off' }],
    ['an invalid level name on a known configurable ID', { 'css/no-important': 'loud' }],
    ['an invalid object level on a known configurable ID', { 'css/no-important': { level: 'loud' } }],
  ] as const) {
    test(`${name} passes loadConfig and fails the Schema and validateRuleConfig`, (t) => {
      const config = load(t, { rules });
      assert.equal(schemaAccepts(rules), false);
      assert.equal(validateRuleConfig(config).length, 1);
    });
  }

  for (const rule of ['x/y', 'html/no-script-element', 'files/max-pages', 'css/no-important']) {
    test(`approval rule ${rule}: only class C passes`, (t) => {
      const config = load(t, { approvals: [{ file: 'src/index.html', rule, reason: 'r', hash: `sha256:${'a'.repeat(64)}` }] });
      const found = validateRuleConfig(config);
      assert.equal(found.length, rule === 'css/no-important' ? 0 : 1);
      if (found[0] !== undefined) {
        assert.equal(found[0].ruleId, 'config/invalid');
        assert.ok(found[0].message.startsWith('approvals[0].rule'), found[0].message);
      }
    });
  }
});
