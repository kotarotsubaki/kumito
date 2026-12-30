/* TEST-26, TEST-29 (SPEC-33, SPEC-38; REQ-008, REQ-010 to REQ-013): validateRuleConfig. */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { validateRuleConfig } from '../src/check/index.ts';
import { configInvalid, outcomeOf } from '../src/config/diagnostics.ts';
import type { Approval, EffectiveConfig } from '../src/types.ts';
import { RULES, deepFreeze, effective } from './helpers/check.ts';
import { nestedArray, nestedObject } from './helpers/assert.ts';

const APPROVAL: Approval = { file: 'src/index.html', rule: 'css/no-important', reason: 'r', hash: `sha256:${'0'.repeat(64)}` };

type Overrides = Omit<Partial<EffectiveConfig>, 'rules'> & { rules?: Record<string, unknown> };

/** The defects of a config, each checked for the fixed `config/invalid` shape. */
function defects(overrides: Overrides) {
  const found = validateRuleConfig(effective(overrides as Partial<EffectiveConfig>));
  for (const d of found) {
    assert.deepEqual(d, configInvalid(d.message, d.actual, d.expected, d.fix));
    assert.ok(d.fix === null || !/\boff\b|disabl/i.test(d.fix), d.fix ?? '');
  }
  return found;
}

function rejects(overrides: Overrides, path: string): void {
  const found = defects(overrides);
  assert.equal(found.length, 1, `one defect for ${path}: ${found.map((d) => d.message).join(' | ')}`);
  assert.ok(found[0]?.message.startsWith(path), `${found[0]?.message} must start with ${path}`);
  assert.equal(outcomeOf(found, false), 'error');
}

const key = (id: string) => `rules[${JSON.stringify(id)}]`;

describe('valid settings give []', () => {
  const valid: [string, Overrides][] = [
    ['no rules', {}],
    ['"off", a level name, options, {} and a level only', { rules: { 'css/no-important': 'off', 'html/max-depth': 'strict', 'css/selector-max-specificity': { max: '0,3,0' }, 'html/no-empty-href': {}, 'files/max-pages': { level: 'relaxed' } } }],
    ['"off" on a rule already off at the level', { rules: { 'css/no-qualified-type': 'off' } }],
    ['a level name that enables an axis-off rule', { rules: { 'css/no-qualified-type': 'strict' } }],
    ['{ level: "strict" } on an axis-off rule', { rules: { 'css/no-qualified-type': { level: 'strict' } } }],
    ['min of seo/meta-description at strict', { rules: { 'seo/meta-description': { level: 'strict', min: 10 } } }],
    ['css/unused-class allow at css standard', { rules: { 'css/unused-class': { allow: [] } } }],
    ['the lower and upper bound of maxLevel', { rules: { 'html/heading-order': { maxLevel: 1 } } }],
    ['maxLevel 6', { rules: { 'html/heading-order': { maxLevel: 6 } } }],
    ['max 0', { rules: { 'css/no-important': { max: 0 } } }],
    ['a contrast number within bounds', { rules: { 'a11y/contrast': { level: 'strict', min: 1.5 } } }],
    ['contrast 21', { rules: { 'a11y/contrast': { level: 'strict', min: 21 } } }],
    ['ecma-version 2015', { rules: { 'js/ecma-version': { version: 2015 } } }],
    ['a /.../ pattern', { rules: { 'css/class-name': { pattern: '/x+/' } } }],
    ['bem', { rules: { 'css/class-name': { pattern: 'bem' } } }],
    ['extraPatterns that compile', { rules: { 'site/secret-pattern': { extraPatterns: ['sk-[0-9]+'] } } }],
    ['form-action origins', { rules: { 'html/form-action': { allowOrigins: ['https://a.example:8443'] } } }],
  ];
  for (const [name, overrides] of valid) {
    test(name, () => {
      assert.deepEqual(defects(overrides), []);
    });
  }
});

describe('defects, each naming its key path (REQ-010, REQ-011)', () => {
  for (const id of ['x/y', '', 'css', 'CSS/no-important', 'constructor', 'toString', 'hasOwnProperty']) {
    test(`unknown rule ID ${JSON.stringify(id)}`, () => {
      rejects({ rules: { [id]: 'off' } }, key(id));
    });
  }

  test('"__proto__" is an unknown ID, not a prototype', () => {
    rejects({ rules: JSON.parse('{"__proto__":{"level":"strict"}}') as Record<string, unknown> }, key('__proto__'));
    assert.equal(({} as Record<string, unknown>).level, undefined);
  });

  for (const rule of RULES.filter((r) => r.stop === 'L')) {
    test(`class L ${rule.id} cannot be written, not even "off"`, () => {
      for (const value of ['off', 'strict', {}]) rejects({ rules: { [rule.id]: value } }, key(rule.id));
    });
  }

  for (const value of ['on', 'warn', 'Off', '', 1, 0, null, true, false, [], ['off']]) {
    test(`rule value ${JSON.stringify(value)}`, () => {
      rejects({ rules: { 'css/no-important': value } }, key('css/no-important'));
    });
  }

  for (const level of ['loud', 'off', '', 1, null, ['strict']]) {
    test(`object level ${JSON.stringify(level)}`, () => {
      rejects({ rules: { 'css/no-important': { level } } }, key('css/no-important'));
    });
  }

  const levelOff: [string, Overrides, string][] = [
    ['a level name', { rules: { 'css/no-qualified-type': 'standard' } }, 'css/no-qualified-type'],
    ['{}', { rules: { 'css/no-qualified-type': {} } }, 'css/no-qualified-type'],
    ['{ level }', { rules: { 'css/no-qualified-type': { level: 'standard' } } }, 'css/no-qualified-type'],
    ['options only', { levels: { css: 'relaxed' }, rules: { 'css/unused-class': { allow: [] } } }, 'css/unused-class'],
    ['the relaxed level name', { rules: { 'css/unused-class': 'relaxed' } }, 'css/unused-class'],
    ['{} on html/heading-h1 at html relaxed', { levels: { html: 'relaxed' }, rules: { 'html/heading-h1': {} } }, 'html/heading-h1'],
  ];
  for (const [name, overrides, id] of levelOff) {
    test(`a specification at a level that is off: ${name}`, () => {
      rejects(overrides, key(id));
    });
  }

  // S1-1 and resolve.ts V-2: an inactive level does not hide an option defect.
  for (const [name, value] of [
    ['an unknown option', { level: 'standard', typo: true }],
    ['an unknown option and no level', { typo: true }],
  ] as const) {
    test(`a level that is off and ${name} give two defects`, () => {
      const found = defects({ rules: { 'css/no-qualified-type': value } });
      assert.equal(found.length, 2, found.map((d) => d.message).join(' | '));
      const messages = found.map((d) => d.message);
      assert.ok(messages.every((m) => m.startsWith(key('css/no-qualified-type'))), messages.join(' | '));
      assert.equal(messages.filter((m) => m.startsWith(`${key('css/no-qualified-type')}.typo`)).length, 1, messages.join(' | '));
    });
  }

  test('a level that is off and a mistyped option give the level defect and the option defect', () => {
    const found = defects({ levels: { css: 'relaxed' }, rules: { 'css/unused-class': { allow: 'x' } } });
    const messages = found.map((d) => d.message);
    assert.equal(found.length, 2, messages.join(' | '));
    assert.equal(messages.filter((m) => m.startsWith(`${key('css/unused-class')}.allow`)).length, 1, messages.join(' | '));
  });

  const options: [string, string, Record<string, unknown>][] = [
    ['an unknown option', 'css/no-important', { nope: 1 }],
    ['constructor as an option', 'css/no-important', { constructor: 1 }],
    ['an option of a rule without options', 'css/no-float', { level: 'strict', max: 1 }],
    ['min of seo/meta-description at standard', 'seo/meta-description', { level: 'standard', min: 1 }],
    ['css/unit pxAllow at standard', 'css/unit', { pxAllow: ['margin'] }],
    ['css/z-index max at strict', 'css/z-index', { level: 'strict', max: 1 }],
    ['a string for an integer', 'css/no-important', { max: '1' }],
    ['a fraction for an integer', 'css/no-important', { max: 1.5 }],
    ['a negative integer', 'css/no-important', { max: -1 }],
    ['below minimum', 'html/heading-order', { maxLevel: 0 }],
    ['above maximum', 'html/heading-order', { maxLevel: 7 }],
    ['a number below the minimum', 'a11y/contrast', { level: 'strict', min: 0.9 }],
    ['a number above the maximum', 'a11y/contrast', { level: 'strict', min: 21.1 }],
    ['a value outside an enum', 'js/ecma-version', { version: 2014 }],
    ['a string for a numeric enum', 'js/ecma-version', { version: '2015' }],
    ['an enum item', 'css/color-format', { allow: ['hex', 'nope'] }],
    ['a non-array', 'css/unknown-property', { allow: 'x' }],
    ['a non-string item', 'css/unknown-property', { allow: [1] }],
    ['an empty item with minLength 1', 'files/junk', { allow: [''] }],
    ['duplicate items with uniqueItems', 'css/layer-required', { level: 'strict', order: ['a', 'a'] }],
    ['an empty array with minItems 1', 'css/layer-required', { level: 'strict', order: [] }],
    ['a name outside anyOf', 'css/class-name', { pattern: 'camel' }],
    ['an empty /.../', 'css/class-name', { pattern: '//' }],
    ['a non-compiling pattern', 'css/class-name', { pattern: '/(/' }],
    ['a pattern that only compiles once wrapped', 'css/class-name', { pattern: '/a)(b/' }],
    ['a non-compiling extraPatterns entry', 'site/secret-pattern', { extraPatterns: ['ok', '('] }],
    ['an http origin', 'html/form-action', { allowOrigins: ['http://a.example'] }],
    ['a non-object for an object option', 'files/max-size', { max: 1 }],
    ['an unknown key in an object option', 'files/max-size', { max: { video: 1 } }],
    ['a wrong type in an object option', 'files/max-size', { max: { html: '1' } }],
    ['null as an option value', 'css/no-important', { max: null }],
    ['a 10,000-deep option value', 'css/no-important', { max: nestedArray(10000) }],
    ['a 10,000-deep unknown option', 'css/no-important', { deep: nestedObject(10000) }],
  ];
  for (const [name, id, value] of options) {
    test(`${name}: ${id}`, () => {
      const [option] = Object.keys(value).filter((k) => k !== 'level');
      rejects({ rules: { [id]: value } }, `${key(id)}.${option}`);
    });
  }
});

describe('html/lang at strict needs lang (REQ-012)', () => {
  const invalid: [string, Overrides][] = [
    ['levels.html strict', { levels: { html: 'strict' }, lang: null }],
    ['preset strict', { preset: 'strict', lang: null }],
    ['the rule level', { rules: { 'html/lang': 'strict' }, lang: null }],
    ['an object level', { rules: { 'html/lang': { level: 'strict' } }, lang: null }],
  ];
  for (const [name, overrides] of invalid) {
    test(`${name} without lang`, () => {
      rejects(overrides, 'lang');
    });
  }

  const valid: [string, Overrides][] = [
    ['standard without lang', { lang: null }],
    ['the rule lowered below a strict axis', { levels: { html: 'strict' }, rules: { 'html/lang': 'standard' }, lang: null }],
    ['the rule off', { levels: { html: 'strict' }, rules: { 'html/lang': 'off' }, lang: null }],
    ['strict with lang', { levels: { html: 'strict' }, lang: 'ja' }],
  ];
  for (const [name, overrides] of valid) {
    test(`${name} is valid`, () => {
      assert.deepEqual(defects(overrides), []);
    });
  }
});

describe('approvals name a class C rule (REQ-013)', () => {
  for (const rule of ['x/y', '', 'constructor', '__proto__', 'html/no-script-element', 'core/disable-comment', 'files/max-pages', 'site/disable-unused']) {
    test(`approvals[0].rule ${JSON.stringify(rule)} is invalid`, () => {
      rejects({ approvals: [{ ...APPROVAL, rule }] }, 'approvals[0].rule');
    });
  }

  test('a C rule passes without any matching comment, also when it is off', () => {
    assert.deepEqual(defects({ approvals: [APPROVAL] }), []);
    assert.deepEqual(defects({ approvals: [APPROVAL], rules: { 'css/no-important': 'off' } }), []);
  });

  test('the index of the offending approval is reported', () => {
    rejects({ approvals: [APPROVAL, { ...APPROVAL, rule: 'x/y' }] }, 'approvals[1].rule');
  });
});

describe('several defects, order and purity', () => {
  test('rule keys by code point, then lang, then approvals by index; none hides another', () => {
    const found = defects({
      levels: { html: 'strict' },
      lang: null,
      rules: { 'x/y': 'loud', 'css/no-important': 'loud', 'css/no-float': { level: 'loud', nope: 1 } },
      approvals: [{ ...APPROVAL, rule: 'x/y' }, APPROVAL, { ...APPROVAL, rule: 'files/max-pages' }],
    });
    const paths = [`${key('css/no-float')}`, `${key('css/no-float')}`, key('css/no-important'), key('x/y'), 'lang', 'approvals[0].rule', 'approvals[2].rule'];
    assert.equal(found.length, paths.length, found.map((d) => d.message).join(' | '));
    paths.forEach((path, i) => assert.ok(found[i]?.message.startsWith(path), `${i}: ${found[i]?.message}`));
  });

  test('the same input gives identical diagnostics and is not mutated', () => {
    const config = deepFreeze(
      effective({ rules: { 'x/y': 'off', 'files/max-size': { max: { html: -1 } } } as never, approvals: [{ ...APPROVAL, rule: 'x/y' }] }),
    );
    const before = structuredClone(config);
    const first = validateRuleConfig(config);
    assert.equal(first.length, 3);
    assert.deepEqual(validateRuleConfig(config), first);
    assert.deepEqual(config, before);
  });
});
