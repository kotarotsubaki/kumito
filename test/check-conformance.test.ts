/*
 * REQ-026 / REQ-019: the behavior of the pinned libraries that rules may rely on
 * (the "Conformance checks" of issue #6). These tests pin third-party behavior, so they
 * pass before any production code exists.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parse as parseJs } from 'acorn';
import { HtmlValidate } from 'html-validate';
import { visit } from 'jsonc-parser';
import stylelint from 'stylelint';
import { features } from 'web-features';

describe('html-validate isolation', () => {
  const validator = new HtmlValidate({ root: true, rules: { 'no-inline-style': 'error' } });
  const messages = (html: string) =>
    validator.validateStringSync(html).results.flatMap((r) => r.messages.map((m) => [m.ruleId, m.line, m.column, m.offset]));
  /** Comments turned into spaces, CR and LF kept, so offsets do not move. */
  const blank = (html: string) => html.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\r\n]/g, ' '));
  const body = '<p style="x:y">a</p><img><p id="a"></p><p id="a"></p>\n';

  test('only the enabled rule reports, whatever else is wrong', () => {
    assert.deepEqual([...new Set(messages(body).map((m) => m[0]))], ['no-inline-style']);
  });

  test('a raw directive comment does change the verdict (the hazard)', () => {
    assert.deepEqual(messages(`<!-- [html-validate-disable no-inline-style] -->\n${body}`), []);
  });

  for (const directive of [
    '<!-- [html-validate-disable no-inline-style] -->',
    '<!-- [html-validate-disable-next no-inline-style] -->',
    '<!-- [html-validate-disable-block no-inline-style] -->',
    '<!-- [html-validate-disable-next] -->',
    '<!--\r\n[html-validate-disable no-inline-style]\r\n-->',
  ]) {
    test(`with comments blanked, ${JSON.stringify(directive)} has no effect and positions are unchanged`, () => {
      const source = `${directive}\n${body}`;
      const blanked = blank(source);
      assert.equal(blanked.length, source.length);
      const lines = source.split('\n').length - body.split('\n').length;
      assert.deepEqual(messages(blanked), [['no-inline-style', lines + 1, 4, source.indexOf('style=')]]);
    });
  }
});

describe('Stylelint isolation', () => {
  const code = '/* stylelint-disable */\n#a { color: red !important }\n';
  const config = { rules: { 'declaration-no-important': true } };

  test('only the enabled rule reports and ignoreDisables defeats stylelint-disable', async () => {
    const result = await stylelint.lint({ code, config, ignoreDisables: true });
    assert.deepEqual(result.results[0]?.warnings.map((w) => [w.rule, w.line]), [['declaration-no-important', 2]]);
    assert.deepEqual(result.results[0]?.invalidOptionWarnings, []);
  });

  test('without ignoreDisables the comment hides the violation (the hazard)', async () => {
    const result = await stylelint.lint({ code, config });
    assert.deepEqual(result.results[0]?.warnings, []);
  });
});

test('jsonc-parser visit sees duplicate keys per object, also through comments', () => {
  const duplicates: string[] = [];
  const keys: Set<string>[] = [];
  visit('{"a":1,"b":{"a":2},/*c*/"a":3,"c":{"d":1,"\\u0064":2}}', {
    onObjectBegin: () => void keys.push(new Set()),
    onObjectEnd: () => void keys.pop(),
    onObjectProperty: (name) => {
      const seen = keys.at(-1) as Set<string>;
      if (seen.has(name)) duplicates.push(name);
      seen.add(name);
    },
  });
  assert.deepEqual(duplicates, ['a', 'd']);
});

describe('acorn', () => {
  const script = (code: string) => parseJs(code, { ecmaVersion: 'latest', sourceType: 'script' });
  const module = (code: string) => parseJs(code, { ecmaVersion: 'latest', sourceType: 'module' });

  for (const code of [
    'class A { static {} #x = 1; has(o) { return #x in o; } }',
    'a ??= b?.c;',
    'const r = /[\\p{L}--[a-z]]/v;',
    '/(?<a>x)|(?<a>y)/; const s = /(?i:a)b/;',
    '{ using x = y; }',
    'import("x");',
  ]) {
    test(`parses the newest syntax as a classic script: ${code}`, () => {
      assert.doesNotThrow(() => script(code));
    });
  }

  for (const code of ['import a from "b";', 'export const a = 1;', 'export default eval("x");', 'export * from "b";']) {
    test(`import and export are told apart by re-parsing as a module: ${code}`, () => {
      assert.throws(() => script(code), SyntaxError);
      assert.match(module(code).body[0]?.type ?? '', /^(Import|Export\w+)Declaration$/);
    });
  }

  test('an error of both parses stays an error; module-only code without import parses only as a module', () => {
    assert.throws(() => script('a +;'), SyntaxError);
    assert.throws(() => module('a +;'), SyntaxError);
    assert.throws(() => script('await x;'), SyntaxError);
    assert.deepEqual(module('await x;').body.map((n) => n.type), ['ExpressionStatement']);
  });
});

describe('web-features Baseline lookup', () => {
  const byKey = new Map<string, 'high' | 'low' | false>();
  for (const feature of Object.values(features)) {
    if (feature.kind !== 'feature') continue;
    for (const key of feature.compat_features ?? []) {
      if (!key.startsWith('css.')) continue;
      const status = feature.status.by_compat_key?.[key] ?? feature.status;
      byKey.set(key, status.baseline);
    }
  }

  test('every css compat key of every feature resolves to high, low or false', () => {
    const listed = new Set(Object.values(features).flatMap((f) => (f.kind === 'feature' ? (f.compat_features ?? []) : [])).filter((k) => k.startsWith('css.')));
    assert.ok(listed.size > 1000, `css keys: ${listed.size}`);
    for (const key of listed) {
      const value = byKey.get(key);
      assert.ok(value === 'high' || value === 'low' || value === false, `${key}: ${String(value)}`);
    }
  });

  test('all three statuses occur and an unknown key resolves to nothing', () => {
    assert.deepEqual(new Set(byKey.values()), new Set(['high', 'low', false]));
    assert.equal(byKey.get('css.properties.zoom'), 'high');
    assert.equal(byKey.get('css.properties.writing-mode.tb-rl'), false);
    assert.equal(byKey.get('css.properties.no-such-property'), undefined);
  });
});
