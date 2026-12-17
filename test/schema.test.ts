/*
 * TEST-9 (SPEC-11, SPEC-4): the shipped JSON Schema and the runtime validation return
 * the same verdict for every condition the Schema can express. REQ-020; plan review
 * S1-1 (Ajv strict types: no `type` arrays) and S1-7 (outDir pattern agreement); the
 * external-redirect value form conditioned on allowExternalRedirects (OQ-9).
 *
 * These tests compare verdicts only. They never compare the Schema text with a
 * generator and never assert the shape of `rules` beyond verdicts, so U4a's
 * registry-generated replacement (SPEC-38) keeps them green while verdicts agree.
 * `ajv` is a test-only devDependency.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { parse as parseJsoncLoose } from 'jsonc-parser';
import { loadConfig } from '../src/config/load.ts';
import { check, summarize } from './helpers/assert.ts';
import { APPROVAL, INVALID_CASES, SITE, VALID_CASES, writeCaseProject } from './helpers/config-cases.ts';
import { REPO, type Context } from './helpers/layout.ts';

const SCHEMA_PATH = join(REPO, 'schema', 'kumito.config.schema.json');

function loadSchema(): any {
  return JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
}

function compile(schema: unknown = loadSchema()): (value: unknown) => boolean {
  // strict: true turns every strict-mode warning into a compile error (no logging).
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  const validate = ajv.compile(schema as object);
  return (value) => validate(value) === true;
}

function runtimeAccepts(t: Context, value: unknown, files?: Record<string, string>): boolean {
  const dir = writeCaseProject(t, files === undefined ? { text: JSON.stringify(value) } : { text: JSON.stringify(value), files });
  const result = loadConfig(undefined, dir);
  check(result.kind !== 'fault', () => summarize(result));
  return result.kind === 'ok';
}

/** Every subschema object of `schema`, walked iteratively. */
function subschemas(schema: unknown): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const stack: unknown[] = [schema];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== 'object') continue;
    if (!Array.isArray(node)) out.push(node as Record<string, unknown>);
    for (const child of Object.values(node as Record<string, unknown>)) stack.push(child);
  }
  return out;
}

describe('the shipped Schema file (SPEC-11)', () => {
  test('declares draft 2020-12, a closed top level and the required siteUrl', () => {
    const schema = loadSchema();
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.equal(schema.type, 'object');
    assert.equal(schema.additionalProperties, false);
    assert.ok(Array.isArray(schema.required) && schema.required.includes('siteUrl'));
    for (const key of ['$schema', 'preset', 'levels', 'lang', 'srcDir', 'outDir', 'siteUrl', 'basePath', 'globalCss', 'globalJs', 'pageJs', 'redirects', 'allowExternalRedirects', 'allowExternalResources', 'rules', 'approvals']) {
      assert.ok(key in schema.properties, `property ${key}`);
    }
    assert.equal(Object.keys(schema.properties).length, 16, 'exactly the SPEC-4 keys');
  });

  test('compiles with ajv 2020 in strict mode, without logging a warning', (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const log = t.mock.method(console, 'log', () => {});
    assert.doesNotThrow(() => compile());
    assert.equal(warn.mock.callCount(), 0);
    assert.equal(log.mock.callCount(), 0);
  });

  test('no subschema uses a type array (S1-1); value unions are anyOf of single types', () => {
    for (const node of subschemas(loadSchema())) {
      check(!Array.isArray(node.type), () => `type array in ${summarize(node)}`);
    }
  });

  test('levels and approval items are closed objects (additionalProperties: false)', () => {
    const schema = loadSchema();
    assert.equal(schema.properties.levels.additionalProperties, false);
    assert.equal(schema.properties.approvals.items.additionalProperties, false);
  });
});

describe('TEST-9: Schema and runtime agree on every Schema-expressible case', () => {
  const accepts = compile();

  for (const c of INVALID_CASES.filter((x) => x.schema === 'reject')) {
    test(`both reject: ${c.name}`, (t) => {
      assert.ok(c.value !== undefined, 'an expressible case has a JSON value');
      assert.equal(accepts(c.value), false, 'the Schema rejects');
      assert.equal(runtimeAccepts(t, c.value, c.files), false, 'the runtime rejects');
    });
  }

  for (const c of INVALID_CASES.filter((x) => x.schema === 'runtime-only' && x.value !== undefined)) {
    test(`runtime rejects (Schema cannot express it): ${c.name}`, (t) => {
      assert.equal(runtimeAccepts(t, c.value, c.files), false, 'the runtime rejects');
    });
  }

  for (const c of VALID_CASES) {
    test(`both accept: ${c.name}`, (t) => {
      const value = c.value ?? parseJsoncLoose(c.text);
      assert.equal(accepts(value), true, 'the Schema accepts');
      const dir = writeCaseProject(t, c);
      assert.equal(loadConfig(undefined, dir).kind, 'ok', 'the runtime accepts');
    });
  }

  test('every TEST-4 case is classified: expressible ones are in the agreement set', () => {
    const test4 = INVALID_CASES.filter((c) => c.test4 === true);
    assert.equal(test4.length, 25);
    const expressible = test4.filter((c) => c.schema === 'reject').map((c) => c.name);
    for (const name of ['unknown key', 'wrong type', 'no siteUrl', 'siteUrl with a path', 'basePath', 'preset', 'levels.seo', 'levels.foo', 'numeric value in rules', 'uppercase hex', 'globalCss ["./a.css"]', 'a/../b.css', '.hidden.css', 'srcDir', '"/a//b/"', '"/a/?x"', 'key "/"', 'reason of only whitespace', 'two identical approvals']) {
      assert.ok(expressible.some((n) => n.includes(name)), name);
    }
  });
});

describe('redirect values with and without permission (OQ-9)', () => {
  // [value, in-site, external form the Schema can express (prefix https:// in any case), external valid at runtime]
  const values: [string, boolean, boolean, boolean][] = [
    ['/new/', true, false, false],
    ['/', true, false, false],
    ['/a/b/', true, false, false],
    ['https://x.org/a', false, true, true],
    ['HTTPS://x.org/a', false, true, true],
    ['Https://x.org/', false, true, true],
    ['https://example.org/a?b=1#c', false, true, true],
    ['https://x.org:8443/a', false, true, true],
    ['http://x.org/', false, false, false],
    ['https:x.org', false, false, false],
    ['https:/x.org/a', false, false, false],
    ['//x.org/', false, false, false],
    ['mailto:a@b', false, false, false],
    ['ftp://x.org/', false, false, false],
    ['garbage', false, false, false],
    ['/a//b/', false, false, false],
    ['/new', false, false, false],
    ['https:\\\\example.com/a', false, false, false],
    ['  https://example.com/a  ', false, false, false],
    // C1-9 (SPEC-11): credentials are expressible, so the Schema rejects them as the runtime does,
    // and still accepts every "@" the runtime accepts (empty userinfo, "@" after the authority).
    ['https://u:p@x.org/', false, false, false],
    ['https://user@x.org/', false, false, false],
    ['HTTPS://u:p@x.org/', false, false, false],
    ['https://:p@x.org/', false, false, false],
    ['https://u:@x.org/', false, false, false],
    ['https://u%40v@x.org/', false, false, false],
    ['https://a@b@x.org/', false, false, false],
    ['https://@x.org/', false, true, true],
    ['https://:@x.org/', false, true, true],
    ['https://x.org/a@b', false, true, true],
    ['https://x.org/a/@/', false, true, true],
    ['https://x.org/?q=a@b', false, true, true],
    ['https://x.org/#a@b', false, true, true],
    ['https://x.org\\@y.org/', false, true, true],
    // Runtime-only: the Schema sees the https:// prefix, the runtime rejects an unparsable URL.
    ['https://', false, true, false],
  ];

  const accepts = compile();
  for (const permission of [true, false, undefined]) {
    for (const [value, inSite, schemaExternal, runtimeExternal] of values) {
      test(`allowExternalRedirects ${String(permission)}: ${JSON.stringify(value)}`, (t) => {
        const config: Record<string, unknown> = { siteUrl: SITE, redirects: { '/old/': value } };
        if (permission !== undefined) config.allowExternalRedirects = permission;
        const runtimeExpected = inSite || (permission === true && runtimeExternal);
        assert.equal(runtimeAccepts(t, config), runtimeExpected, 'runtime');
        if (schemaExternal === runtimeExternal) {
          assert.equal(accepts(config), runtimeExpected, 'the Schema agrees on an expressible form');
        } else {
          // The Schema is looser than the runtime here (runtime-only condition), never stricter.
          assert.equal(accepts(config), inSite || permission === true, 'the Schema accepts the https:// prefix');
        }
      });
    }
  }

  test('allowExternalRedirects written after redirects is honoured by both', (t) => {
    const text = '{"siteUrl":"https://example.com","redirects":{"/old/":"https://x.org/a"},"allowExternalRedirects":true}';
    assert.equal(accepts(JSON.parse(text)), true);
    const dir = writeCaseProject(t, { text });
    assert.equal(loadConfig(undefined, dir).kind, 'ok');
  });
});

describe('pattern boundaries judged by both', () => {
  const accepts = compile();
  const cases: [string, Record<string, unknown>, boolean][] = [
    ['hash lowercase', { approvals: [APPROVAL] }, true],
    ['hash uppercase', { approvals: [{ ...APPROVAL, hash: APPROVAL.hash.toUpperCase().replace('SHA256', 'sha256') }] }, false],
    ['hash 63 digits', { approvals: [{ ...APPROVAL, hash: APPROVAL.hash.slice(0, -1) }] }, false],
    ['approval with an extra key', { approvals: [{ ...APPROVAL, x: '' }] }, false],
    ['approval missing rule', { approvals: [{ file: APPROVAL.file, reason: 'r', hash: APPROVAL.hash }] }, false],
    ['approval file with a dot segment', { approvals: [{ ...APPROVAL, file: 'src/./a' }] }, false],
    ['approval file hidden (form only, allowed)', { approvals: [{ ...APPROVAL, file: 'src/.hidden.css' }] }, true],
    ['approval rule any string (class checked by U4a)', { approvals: [{ ...APPROVAL, rule: 'anything' }] }, true],
    ['basePath /a', { basePath: '/a' }, true],
    ['basePath /a/b-c/d0', { basePath: '/a/b-c/d0' }, true],
    ['basePath /a/', { basePath: '/a/' }, false],
    ['basePath /a.b', { basePath: '/a.b' }, false],
    ['redirect key /a/b/', { redirects: { '/a/b/': '/' } }, true],
    ['redirect key /a.b/', { redirects: { '/a.b/': '/' } }, false],
    ['siteUrl with a port', { siteUrl: 'http://localhost:3000' }, true],
    ['siteUrl with a path', { siteUrl: 'http://localhost:3000/x' }, false],
    ['origin in resources with a port', { allowExternalResources: ['https://cdn.example.com:8443'] }, true],
    ['origin in resources http', { allowExternalResources: ['http://cdn.example.com'] }, false],
    ['origins duplicated', { allowExternalResources: ['https://a.example', 'https://a.example'] }, false],
    ['srcDir nested', { srcDir: 'sub' }, true],
    ['srcDir with a dot segment', { srcDir: 'src/.' }, false],
    ['globalCss nested', { globalCss: ['sub/c.css'] }, true],
    ['globalCss trailing slash', { globalCss: ['sub/c.css/'] }, false],
    ['globalCss Thumbs.db segment', { globalCss: ['Thumbs.db/c.css'] }, false],
    ['globalCss desktop.ini segment', { globalCss: ['desktop.ini/c.css'] }, false],
    ['globalJs nested', { globalJs: ['app.js'] }, true],
    ['pageJs duplicated (not a U1 error)', { pageJs: ['a.html', 'a.html'] }, true],
    ['pageJs with a glob', { pageJs: ['a/*/b.html'] }, false],
    ['outDir ../sibling-out', { outDir: '../sibling-out' }, true],
    ['outDir ../../x', { outDir: '../../x' }, true],
    ['outDir with .. inside', { outDir: 'x/../y' }, false],
    ['rules value string', { rules: { 'css/no-important': 'off' } }, true],
    ['rules value object', { rules: { 'css/selector-max-specificity': { max: '0,3,0' } } }, true],
    ['rules value number', { rules: { 'css/no-important': 0 } }, false],
    ['levels all axes', { levels: { html: 'relaxed', a11y: 'relaxed', seo: 'relaxed', css: 'relaxed', js: 'relaxed', files: 'relaxed', site: 'relaxed' } }, true],
    ['levels unknown axis', { levels: { core: 'strict' } }, false],
  ];
  for (const [name, extra, expected] of cases) {
    test(`${expected ? 'both accept' : 'both reject'}: ${name}`, (t) => {
      const files: Record<string, string> = {};
      if (name === 'srcDir nested') files['sub/index.html'] = 'x';
      const config = { siteUrl: SITE, ...extra };
      assert.equal(accepts(config), expected, 'Schema');
      const dir = writeCaseProject(t, { text: JSON.stringify(config), files });
      assert.equal(loadConfig(undefined, dir).kind === 'ok', expected, 'runtime');
    });
  }
});

describe('a registry-generated rules Schema keeps the agreement (REQ-020, SPEC-38 forward compatibility)', () => {
  // A copy of the shipped Schema whose `rules` gains one per-ruleId property with an
  // agreeing value type, as U4a's generator would emit. The verdict comparison must not
  // depend on the U1 shape of `rules`.
  function augmented(): unknown {
    const schema = loadSchema();
    const rules = schema.properties.rules;
    rules.properties = {
      ...(rules.properties ?? {}),
      'css/no-important': { anyOf: [{ type: 'string' }, { type: 'object' }] },
    };
    return schema;
  }

  const cases: [string, Record<string, unknown>, boolean][] = [
    ['string value', { rules: { 'css/no-important': 'off' } }, true],
    ['object value', { rules: { 'css/no-important': { level: 'strict' } } }, true],
    ['number value', { rules: { 'css/no-important': 1 } }, false],
    ['null value', { rules: { 'css/no-important': null } }, false],
    ['array value', { rules: { 'css/no-important': [] } }, false],
    ['other rule string value', { rules: { 'css/z-index': 'strict' } }, true],
  ];
  const original = compile();
  const replaced = compile(augmented());
  for (const [name, extra, expected] of cases) {
    test(`${name}: the shipped and the augmented Schema agree with the runtime`, (t) => {
      const config = { siteUrl: SITE, ...extra };
      assert.equal(original(config), expected, 'shipped Schema');
      assert.equal(replaced(config), expected, 'augmented Schema');
      assert.equal(runtimeAccepts(t, config), expected, 'runtime');
    });
  }
});

describe('rules values (S1-1)', () => {
  const accepts = compile();
  const values: [string, unknown, boolean][] = [
    ['"error" (a string; ids and levels are U4a\'s)', 'error', true],
    ['{}', {}, true],
    ['{ "level": "warn" }', { level: 'warn' }, true],
    ['1', 1, false],
    ['null', null, false],
    ['[]', [], false],
    ['true', true, false],
  ];
  for (const [name, value, expected] of values) {
    test(`rules value ${name}: ${expected ? 'both accept' : 'both reject'}`, (t) => {
      const config = { siteUrl: SITE, rules: { 'x/y': value } };
      assert.equal(accepts(config), expected, 'Schema');
      assert.equal(runtimeAccepts(t, config), expected, 'runtime');
    });
  }
});
