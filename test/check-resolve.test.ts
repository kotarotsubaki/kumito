/* TEST-26 (SPEC-32; REQ-006, REQ-007, REQ-009): level and option resolution. */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { compilePattern } from '../src/check/detector.ts';
import { resolveRules } from '../src/check/index.ts';
import { loaded } from '../src/check/registry.ts';
import { evaluate } from '../src/check/resolve.ts';
import type { Axis, EffectiveConfig, Level, Preset } from '../src/types.ts';
import { AXES, RULES, deepFreeze, effective, rawRule } from './helpers/check.ts';

const all = (level: Level) => Object.fromEntries(AXES.map((a) => [a, level])) as Record<Axis, Level>;
const PRESETS: Record<Preset, Record<Axis, Level>> = {
  'internal-docs': { html: 'standard', a11y: 'relaxed', seo: 'relaxed', css: 'standard', js: 'standard', files: 'strict', site: 'standard' },
  'public-docs': { html: 'standard', a11y: 'standard', seo: 'standard', css: 'standard', js: 'standard', files: 'strict', site: 'standard' },
  relaxed: all('relaxed'),
  strict: all('strict'),
};

const resolved = (overrides: Partial<EffectiveConfig>, id: string) => {
  const found = resolveRules(effective(overrides)).get(id);
  assert.ok(found, id);
  return found;
};

describe('axis levels of the presets (snapshot)', () => {
  for (const [preset, levels] of Object.entries(PRESETS) as [Preset, Record<Axis, Level>][]) {
    test(`${preset}: every rule takes its axis level, null where the catalog default is off`, () => {
      const map = resolveRules(effective({ preset }));
      assert.deepEqual([...map.keys()].sort(), RULES.map((r) => r.id).sort());
      for (const rule of RULES) {
        const level = rule.axis === null ? 'standard' : levels[rule.axis];
        const off = rule.levels[level] === null;
        const entry = map.get(rule.id);
        assert.equal(entry?.def.id, rule.id);
        assert.equal(entry?.level, off ? null : level, rule.id);
        if (!off) assert.deepEqual(entry?.options, rule.levels[level], rule.id);
      }
    });
  }

  for (const axis of AXES) {
    test(`levels.${axis} overrides the preset for that axis only`, () => {
      const map = resolveRules(effective({ preset: 'relaxed', levels: { [axis]: 'strict' } }));
      for (const rule of RULES) {
        if (rule.axis === null) continue;
        const level = rule.axis === axis ? 'strict' : 'relaxed';
        assert.equal(map.get(rule.id)?.level, rule.levels[level] === null ? null : level, rule.id);
      }
    });
  }
});

describe('rule values override the axis', () => {
  test('a level name raises or lowers the level of that rule only', () => {
    assert.equal(resolved({ rules: { 'css/no-qualified-type': 'strict' } }, 'css/no-qualified-type').level, 'strict');
    assert.equal(resolved({ rules: { 'css/no-qualified-type': 'strict' } }, 'css/no-important').level, 'standard');
    const lowered = resolved({ rules: { 'css/no-important': 'relaxed' } }, 'css/no-important');
    assert.deepEqual([lowered.level, lowered.options], ['relaxed', { max: 5 }]);
  });

  test('an object level selects the defaults, its options win over them', () => {
    const entry = resolved({ rules: { 'css/no-important': { level: 'relaxed', max: 2 } } }, 'css/no-important');
    assert.deepEqual([entry.level, entry.options], ['relaxed', { max: 2 }]);
  });

  test('an object without level keeps the axis level', () => {
    const entry = resolved({ rules: { 'css/selector-max-specificity': { max: '0,3,0' } } }, 'css/selector-max-specificity');
    assert.deepEqual([entry.level, entry.options], ['standard', { max: '0,3,0' }]);
  });

  test('"off" disables the rule and keeps its entry', () => {
    assert.equal(resolved({ rules: { 'css/no-important': 'off' } }, 'css/no-important').level, null);
  });

  test('an object-valued option is overlaid key by key', () => {
    const entry = resolved({ rules: { 'files/max-size': { max: { html: 1 } } } }, 'files/max-size');
    assert.deepEqual(entry.options, { max: { html: 1, css: 65536, image: 524288, font: 262144, other: 5242880 } });
  });

  test('a level and a partial object option together', () => {
    const entry = resolved({ rules: { 'files/max-size': { level: 'relaxed', max: { html: 0 } } } }, 'files/max-size');
    assert.deepEqual(entry.options, { max: { html: 0, css: 262144, image: 5242880, font: 1048576, other: 20971520 } });
  });

  test('an array-valued option replaces the default as a whole, also when empty', () => {
    const replaced = resolved({ levels: { css: 'strict' }, rules: { 'css/media-breakpoints': { allow: ['20rem'] } } }, 'css/media-breakpoints');
    assert.deepEqual(replaced.options, { allow: ['20rem'] });
    const emptied = resolved({ levels: { css: 'strict' }, rules: { 'css/media-breakpoints': { allow: [] } } }, 'css/media-breakpoints');
    assert.deepEqual(emptied.options, { allow: [] });
  });

  test('resolving never mutates the config or leaks an override into the defaults', () => {
    const rules = { 'files/max-size': { max: { html: 1 } }, 'css/media-breakpoints': { level: 'strict' as const, allow: ['20rem'] } };
    const config = deepFreeze(effective({ rules }));
    const first = resolveRules(config);
    assert.deepEqual(resolveRules(config).get('files/max-size')?.options, first.get('files/max-size')?.options);
    const clean = resolveRules(effective({ levels: { css: 'strict' } }));
    assert.deepEqual(clean.get('files/max-size')?.options, rawRule('files/max-size').levels.strict);
    assert.deepEqual(clean.get('css/media-breakpoints')?.options, rawRule('css/media-breakpoints').levels.strict);
  });

  test('core/* stay on at every preset (class L, never null)', () => {
    for (const preset of Object.keys(PRESETS) as Preset[]) {
      for (const [id, entry] of resolveRules(effective({ preset }))) {
        if (id.startsWith('core/')) assert.equal(entry.level, 'standard', `${preset} ${id}`);
      }
    }
  });

  test('returns a Map synchronously', () => {
    assert.ok(resolveRules(effective()) instanceof Map);
  });

  test('evaluate skips an invalid part and still resolves the rest', () => {
    assert.ok('registry' in loaded);
    const rules = { 'css/no-important': { level: 'loud', max: 3 }, 'files/max-pages': { max: 'x' }, 'css/no-float': 7, 'html/no-empty-href': 7 } as never;
    const result = evaluate(loaded.registry, effective({ rules }));
    assert.equal(result.resolved.size, 226);
    assert.deepEqual([result.resolved.get('css/no-important')?.level, result.resolved.get('css/no-important')?.options], ['standard', { max: 3 }]);
    assert.deepEqual(result.resolved.get('files/max-pages')?.options, rawRule('files/max-pages').levels.strict);
    assert.equal(result.resolved.get('css/no-float')?.level, null);
    assert.equal(result.resolved.get('html/no-empty-href')?.level, 'standard');
    assert.equal(result.defects.length, 4);
  });
});

describe('option matching language (REQ-009)', () => {
  const matches = (value: string, text: string) => compilePattern(value).test(text);

  const cases: [string, string[], string[]][] = [
    ['kebab', ['a', 'a-b1', 'nav-2'], ['', 'A', 'a--b', '-a', 'a-', '1a', 'a_b', 'a\n']],
    ['bem', ['block', 'block__element', 'block--mod', 'a-b__c-d--e-f'], ['a__b__c', 'a--b--c', 'a--b__c', 'A', 'a_b']],
    ['/a|b/', ['a', 'b'], ['ab', 'xa', 'bx', 'a\n', '']],
    ['/abc/', ['abc'], ['ABC', 'abcd', 'zabc', 'abc\nabc']],
    ['/\\p{L}+/', ['é', 'あい'], ['1', 'é1']],
    ['/^x$/', ['x'], ['xx']],
    ['/.{2}/', ['😀😀'], ['😀']],
  ];
  for (const [value, yes, no] of cases) {
    test(`${value} matches whole strings only`, () => {
      for (const text of yes) assert.equal(matches(value, text), true, JSON.stringify(text));
      for (const text of no) assert.equal(matches(value, text), false, JSON.stringify(text));
    });
  }

  // D4: the catalog lets the element and the modifier of bem start with a digit.
  test('bem accepts digits after __ and --, as the catalog expression does', () => {
    for (const text of ['card__1', 'card--2', 'card__1--2', 'card__1-2--3-4']) assert.equal(matches('bem', text), true, text);
    for (const text of ['card__', 'card--', 'Card', 'card__a__b', '1card', 'card__A', 'card___1']) assert.equal(matches('bem', text), false, text);
  });

  for (const value of ['/(/', '/a)(b/', '/[/', '/\\-/']) {
    test(`${value} does not compile alone with flag u, so it throws`, () => {
      assert.ok(compilePattern('/x/').test('x'), 'control: a valid value compiles');
      assert.throws(() => compilePattern(value));
    });
  }
});
