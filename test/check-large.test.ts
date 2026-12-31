/*
 * REQ-031 (owner decision C2-3; SPEC-31, SPEC-40): however many findings, comments,
 * upstream diagnostics or approvals there are, all are reported and none turns the run
 * into kumito/internal.
 *
 * The large inputs are prepared: they are added to the input of the base project after
 * composeSite, which is slower than linear on huge files and belongs to #5 (OQ-8). There
 * is no time assertion; a quadratic path in src/check/ shows as a run of many minutes.
 * The tests of one file run one after another, which keeps the memory bounded.
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import type { CheckContext, Detector, Finding } from '../src/check/detector.ts';
import { runChecks, type RunChecksInput } from '../src/check/index.ts';
import { outcomeOf } from '../src/config/diagnostics.ts';
import type { Approval, Diagnostic, Location, SourceFile, SourceKind } from '../src/types.ts';
import { finding, inputOf, project, registryOf, wholeFileAt } from './helpers/check.ts';
import type { Context } from './helpers/layout.ts';

const MANY = 200_000;
const PAIRS = 100_000;

/** The base input with one prepared source file added. */
async function withFile(t: Context, path: string, kind: SourceKind, text: string): Promise<RunChecksInput> {
  const input = await inputOf(project(t));
  const file: SourceFile = { path, kind, outPath: null, bytes: new TextEncoder().encode(text), text };
  return { ...input, site: { ...input.site, files: [...input.site.files, file] } };
}

const check = (input: RunChecksInput, detectors: Detector[] = []) => runChecks(input, { registry: registryOf(detectors) });

/** Exactly `count` diagnostics of `ruleId` with `severity`, and no runtime fault. */
function assertAll(found: Diagnostic[], ruleId: string, count: number, severity: Diagnostic['severity'] = 'error'): void {
  let matching = 0;
  for (const d of found) {
    if (d.stage === 'runtime') assert.fail(`${d.ruleId}: ${d.message}`);
    if (d.ruleId === ruleId && d.severity === severity) matching += 1;
  }
  assert.equal(matching, count, ruleId);
}

/** With the count of assertAll: each `actual` from 0 to MANY - 1 is there exactly once. */
function assertEveryActual(found: Diagnostic[]): void {
  const seen = new Set(found.map((d) => d.actual));
  let missing = 0;
  for (let i = 0; i < MANY; i += 1) if (!seen.has(String(i))) missing += 1;
  assert.equal(missing, 0, 'actual values missing from the result');
}

describe('200,000 comments in one file (REQ-031)', () => {
  for (const [name, path, kind, text] of [
    ['HTML on one line', '_parts/many.html', 'part', '<!--jslint-->'.repeat(MANY)],
    ['HTML one per line', '_parts/many.html', 'part', '<!--jslint-->\n'.repeat(MANY)],
    ['CSS on one line', 'many.css', 'css', '/*jslint*/'.repeat(MANY)],
    ['CSS one per line', 'many.css', 'css', '/*jslint*/\n'.repeat(MANY)],
    ['JS on one line', 'many.js', 'js', '/*jslint*/'.repeat(MANY)],
    ['JS one per line', 'many.js', 'js', '/*jslint*/\n'.repeat(MANY)],
  ] as const) {
    test(`${name}: every directive is reported and the outcome is fail`, async (t) => {
      const found = await check(await withFile(t, path, kind, text));
      assert.equal(found.length, MANY);
      assertAll(found, 'core/foreign-directive', MANY);
      assert.equal(outcomeOf(found, false), 'fail');
      const starts = new Set<string>();
      for (const d of found) starts.add(`${d.locations[0]?.start.line}:${d.locations[0]?.start.column}`);
      assert.equal(starts.size, MANY, 'one per comment');
    });
  }

  test('200,000 invalid disable comments', async (t) => {
    const found = await check(await withFile(t, '_parts/many.html', 'part', '<!kumito-disable>'.repeat(MANY)));
    assert.equal(found.length, MANY);
    assertAll(found, 'core/disable-comment', MANY);
  });
});

describe('large detector results (REQ-031)', () => {
  /** `count` findings at `path`, told apart by `actual`. */
  const many = (ctx: CheckContext, id: string, path: string, extra: Partial<Finding> = {}): Finding[] => {
    const location = wholeFileAt(ctx, path);
    return Array.from({ length: MANY }, (_, i) => finding(id, [location], { actual: String(i), ...extra }));
  };
  const cases: [string, string, Detector][] = [
    ['file scope', 'files/max-size', { id: 'files/max-size', scope: 'file', check: (ctx) => (ctx.file?.path === 'index.html' ? many(ctx, 'files/max-size', 'index.html') : []) }],
    ['page scope', 'html/single-main', { id: 'html/single-main', scope: 'page', check: (ctx) => (ctx.composed?.page === 'index.html' ? many(ctx, 'html/single-main', 'index.html') : []) }],
    ['once scope', 'site/orphan-page', { id: 'site/orphan-page', scope: 'once', check: (ctx) => many(ctx, 'site/orphan-page', 'index.html') }],
    ['an asynchronous detector', 'site/orphan-page', { id: 'site/orphan-page', scope: 'once', check: async (ctx) => many(ctx, 'site/orphan-page', 'index.html') }],
    ['a syntax gate', 'css/syntax', { id: 'css/syntax', scope: 'file', check: (ctx) => (ctx.file?.path === 'global.css' ? many(ctx, 'css/syntax', 'global.css') : []) }],
  ];
  for (const [name, id, detector] of cases) {
    test(`200,000 findings from ${name} are all returned`, async (t) => {
      const found = await check(await inputOf(project(t)), [detector]);
      assert.equal(found.length, MANY);
      assertAll(found, id, MANY);
      assertEveryActual(found);
    });
  }

  test('200,000 findings for each of two pages merge to 200,000', async (t) => {
    const detector: Detector = {
      id: 'site/orphan-page',
      scope: 'once',
      check: (ctx) => {
        const first = many(ctx, 'site/orphan-page', 'layout.html', { page: 'index.html' });
        return first.concat(many(ctx, 'site/orphan-page', 'layout.html', { page: 'two.html' }));
      },
    };
    const found = await check(await inputOf(project(t)), [detector]);
    assert.equal(found.length, MANY);
    assertAll(found, 'site/orphan-page', MANY);
    assertEveryActual(found);
  });

  test('200,000 upstream diagnostics are all returned', async (t) => {
    const input = await inputOf(project(t));
    const location: Location = { file: 'src/index.html', start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };
    const upstream = Array.from({ length: MANY }, (_, i) => finding('files/name-chars', [location], { actual: String(i) }));
    const found = await check({ ...input, siteDiagnostics: upstream });
    assert.equal(found.length, MANY);
    assertAll(found, 'files/name-chars', MANY);
    assertEveryActual(found);
  });
});

describe('many suppressions and approvals (REQ-031)', () => {
  const REASON = 'legacy anchor kept for print';
  const COMMENT = `<!-- kumito-disable-next-line html/no-empty-href -- ${REASON} -->`;
  const hashOf = (target: string) => `sha256:${createHash('sha256').update(`${COMMENT}\n${target}`, 'utf8').digest('hex')}`;

  test('200,000 violations on one target line are all pending, and none is left with the approval', async (t) => {
    const input = await withFile(t, '_parts/line.html', 'part', `${COMMENT}\n<p>x</p>\n`);
    const location: Location = { file: 'src/_parts/line.html', start: { line: 2, column: 1 }, end: { line: 2, column: 2 } };
    const detector: Detector = {
      id: 'html/no-empty-href',
      scope: 'file',
      check: (ctx) => (ctx.file?.path === '_parts/line.html' ? Array.from({ length: MANY }, () => finding('html/no-empty-href', [location])) : []),
    };
    const pending = await check(input, [detector]);
    assert.equal(pending.length, MANY);
    assertAll(pending, 'html/no-empty-href', MANY, 'pending-approval');
    const approval: Approval = { file: 'src/_parts/line.html', rule: 'html/no-empty-href', reason: REASON, hash: hashOf('<p>x</p>') };
    assert.deepEqual(pending[MANY - 1]?.approval, approval);
    assert.deepEqual(await check({ ...input, config: { ...input.config, approvals: [approval] } }, [detector]), []);
  });

  test('100,000 valid comments, targets and approvals: all unused, none stacked or orphaned', async (t) => {
    const lines: string[] = [];
    const approvals: Approval[] = [];
    for (let i = 0; i < PAIRS; i += 1) {
      const target = `<p>${i}</p>`;
      lines.push(COMMENT, target);
      approvals.push({ file: 'src/_parts/pairs.html', rule: 'html/no-empty-href', reason: REASON, hash: hashOf(target) });
    }
    const input = await withFile(t, '_parts/pairs.html', 'part', `${lines.join('\n')}\n`);
    const found = await check({ ...input, config: { ...input.config, approvals } });
    assertAll(found, 'site/disable-unused', PAIRS);
    assertAll(found, 'site/disable-limit', 2);
    assert.equal(found.length, PAIRS + 2);
  });

  test('100,000 approvals that match nothing are 100,000 orphans', async (t) => {
    const input = await inputOf(project(t));
    const approvals = Array.from({ length: PAIRS }, (_, i): Approval => ({ file: 'src/gone.html', rule: 'css/no-important', reason: `r${i}`, hash: `sha256:${'0'.repeat(64)}` }));
    const found = await check({ ...input, config: { ...input.config, approvals } });
    assert.equal(found.length, PAIRS);
    assertAll(found, 'core/approval-orphan', PAIRS);
  });
});
