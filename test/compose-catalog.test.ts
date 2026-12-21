/*
 * Every catalog example of the 14 U3 rules (catalog/html.json, catalog/other.json), run
 * through the real loadConfig -> resolveSite -> emitSite chain on a scratch project.
 *
 * U3 detects unconditionally (OQ-9); the level filter that #6/U5 apply is reproduced here
 * with the catalog's own `levels` (a rule whose level is null at the configured axis level
 * is dropped), exactly as test/emit-redirects.test.ts does.
 *
 * One documented exception (OQ-10): html/no-manual-generated-head example #4 is the
 * `link rel="describedby"` case. Issue #5 defines the five generated head tags only and
 * #13 adds `describedby`; U3 asserts 0 for it, and the test also asserts the example is
 * still the describedby one, so a catalog change fails here instead of being skipped.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarize } from './helpers/assert.ts';
import { applyCatalogLevels, assertU3Shape, catalogRule, ofRule, runExample, U3_RULES } from './helpers/compose.ts';

/** Catalog examples whose count U3 does not reproduce, by rule ID and index (OQ-10, #13). */
const LEFT_TO_LATER_UNITS: Record<string, number[]> = { 'html/no-manual-generated-head': [4] };

test('catalog: the describedby exception still names the describedby example', () => {
  const ex = catalogRule('html/no-manual-generated-head').examples[4];
  assert.ok(ex, 'example #4 exists');
  assert.ok(ex.input.includes('rel="describedby"'), summarize(ex));
  assert.equal(ex.count, 1);
});

test('catalog: the 14 rules have 71 examples', () => {
  assert.equal(U3_RULES.reduce((n, id) => n + catalogRule(id).examples.length, 0), 71);
});

for (const ruleId of U3_RULES) {
  const rule = catalogRule(ruleId);
  rule.examples.forEach((example, index) => {
    test(`${ruleId} #${index}: ${example.note ?? ''}`, async (t) => {
      const run = await runExample(t, example);
      const kept = ofRule(applyCatalogLevels(run.result.diagnostics, run.config), ruleId);
      for (const d of ofRule(run.result.diagnostics, ruleId)) assertU3Shape(d, `${ruleId} #${index}`);
      const exception = LEFT_TO_LATER_UNITS[ruleId]?.includes(index) === true;
      const want = exception ? 0 : example.valid ? 0 : (example.count ?? 1);
      assert.equal(kept.length, want, `${ruleId} #${index} (${example.level}): ${summarize(kept)}`);
      if (example.valid) assert.equal(example.count ?? 0, 0);
      for (const d of run.result.diagnostics) assert.ok((U3_RULES as readonly string[]).includes(d.ruleId) || d.ruleId === 'kumito/internal', summarize(d));
      assert.equal(run.result.diagnostics.some((d) => d.ruleId === 'kumito/internal'), false, summarize(run.result.diagnostics));
    });
  });
}
