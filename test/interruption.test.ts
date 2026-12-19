/*
 * Issue #28, section 3: interruption (SPEC-6, SPEC-7) as a bounded cooperative shutdown.
 * REQ-010 to REQ-017, REQ-026; deferred plan-review findings S1-3 to S1-6 and S3-1.
 *
 * How the tests drive and observe the commands:
 * - The supervisor runs inside test/helpers/supervise-entry.ts, which calls the same
 *   `interrupt()` the SIGINT and SIGTERM handlers call when a trigger file appears (the
 *   Windows-safe path: a signal sent to another process terminates it there). The real
 *   signals are sent on macOS and Linux only.
 * - Every wait is for a marker file the stand-in writes (ready / observed / stopped /
 *   flushed ...), never for a fixed time. The only time the tests spend is the time a
 *   test of a TIME LIMIT is about (the limit shortened through KUMITO_TEST_LIMIT_MS).
 * - The end of a command is the supervisor's `exit`, not the close of a pipe.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { describe, test } from 'node:test';
import { check, summarize } from './helpers/assert.ts';
import {
  BLOCKING_SESSION,
  COOPERATIVE_DEV,
  COOPERATIVE_SESSION,
  IGNORING_DEV,
  IGNORING_SESSION,
  REPO,
  childEnv,
  linesOf,
  messagesIn,
  minimalProject,
  parseReport,
  scratchProject,
  sourceLayout,
  waitForFile,
  waitForMarker,
  waitGone,
  type Context,
  type Layout,
} from './helpers/layout.ts';
import { delay, spawnCollected, within, type Collected, type StreamName } from './helpers/process.ts';

const ENTRY = join(REPO, 'test', 'helpers', 'supervise-entry.ts');
const HELPER_ENTRY = join(REPO, 'test', 'helpers', 'helper-entry.ts');
const SETTLE_MS = 60_000;
/** A limit so long that only a cooperative stop can end the run well before it. */
const LONG_LIMIT_MS = 20_000;
/** What "well before the limit" means for a cooperative stop. */
const PROMPT_MS = 5_000;

const INTERRUPTED_LINE = /^kumito: error kumito\/interrupted \S[^\n]*\n$/;

type Supervised = { run: Collected; dir: string; fire(n?: number): number };

/** Starts `kumito <args>` under the supervisor entry; `fire(n)` is the n-th interrupt request. */
function supervised(
  t: Context,
  layout: Layout,
  dir: string,
  args: string[],
  opts: { limitMs?: number; env?: NodeJS.ProcessEnv; hold?: StreamName[]; close?: StreamName[] } = {},
): Supervised {
  const trigger = join(dir, 'trigger');
  const env = childEnv({ KUMITO_TEST_LIMIT_MS: String(opts.limitMs ?? LONG_LIMIT_MS), ...opts.env });
  const run = spawnCollected(process.execPath, [ENTRY, layout.cliUrl, trigger, '-', ...args], { cwd: dir, env }, { hold: opts.hold, close: opts.close });
  t.after(() => {
    run.child.kill('SIGKILL');
    try {
      process.kill(Number(readFileSync(join(dir, 'pid'), 'utf8')), 'SIGKILL');
    } catch {
      // no helper, or already gone
    }
  });
  const fire = (n = 1): number => {
    const at = performance.now();
    writeFileSync(n === 1 ? trigger : `${trigger}.${n}`, '');
    return at;
  };
  return { run, dir, fire };
}

/** Waits until `ms` have passed since `since` (a performance.now() reading): the deadline oracle, not a readiness assumption. */
async function untilElapsed(since: number, ms: number): Promise<void> {
  while (performance.now() - since < ms) await delay(10);
}

/** Waits for the stand-in's `ready`, requests an interrupt, and returns the exit and the time it took. */
async function interruptAfterReady(s: Supervised): Promise<{ code: number | null; took: number; stdout: string; stderr: string; sent: number }> {
  await waitForFile(join(s.dir, 'ready'), s.run);
  const sent = s.fire();
  const exit = await within(s.run.exited, SETTLE_MS, 'exit');
  const r = await s.run.finish(SETTLE_MS);
  return { code: exit.code, took: exit.at - sent, stdout: r.stdout, stderr: r.stderr, sent };
}

describe('cooperative interruption of check and build (REQ-010, REQ-013, REQ-026)', { timeout: 300_000 }, () => {
  for (const args of [['check', '--format', 'json'], ['check'], ['build'], ['build', '--format', 'json']]) {
    test(`${args.join(' ')}: the session sees the signal and stops -> exit 2, empty stdout, one kumito/interrupted line, well before the limit`, async (t) => {
      const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
      const dir = scratchProject(t, minimalProject());
      const s = supervised(t, layout, dir, args);
      const r = await interruptAfterReady(s);
      assert.equal(r.code, 2, r.stderr);
      assert.equal(r.stdout, '', 'nothing on stdout, also with --format json');
      assert.equal(existsSync(join(dir, 'observed')), true, 'the session observed the abort');
      assert.equal(existsSync(join(dir, 'stopped')), true, 'the session finished its stop');
      assert.match(r.stderr, INTERRUPTED_LINE);
      assert.equal(linesOf(r.stderr).length, 1);
      check(r.took < PROMPT_MS, () => `ended in ${Math.round(r.took)} ms, the limit is ${LONG_LIMIT_MS} ms`);
    });
  }

  test('the helper receives exactly one shutdown request over IPC and ends by itself (no SIGKILL)', async (t) => {
    const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check']);
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2);
    assert.equal(messagesIn(dir).length, 1, summarize(messagesIn(dir)));
    assert.equal(await waitGone(Number(readFileSync(join(dir, 'pid'), 'utf8'))), true, 'the helper is gone');
  });

  test('the abort stays idempotent when the supervisor is asked twice: one request, one stop', async (t) => {
    const sendLog = join(scratchProject(t, {}), 'sends.log');
    const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check'], { env: { KUMITO_TEST_SEND_LOG: sendLog } });
    await waitForFile(join(dir, 'ready'), s.run);
    s.fire(1);
    s.fire(2);
    const exit = await within(s.run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    const r = await s.run.finish(SETTLE_MS);
    assert.equal(r.stdout, '');
    assert.equal(linesOf(r.stderr).length, 1, summarize(r.stderr));
    assert.equal(linesOf(readFileSync(sendLog, 'utf8')).length, 1, 'the supervisor sent exactly one request');
  });
});

describe('the time limit: a session that ignores the signal is killed at the limit (REQ-010, REQ-011, REQ-026)', { timeout: 300_000 }, () => {
  const LIMIT = 1500;

  for (const [name, session] of [['a pending promise', IGNORING_SESSION], ['a blocked event loop', BLOCKING_SESSION]] as const) {
    test(`${name}: exit 2 at about the limit, the helper is killed, the supervisor writes nothing`, async (t) => {
      const layout = sourceLayout(t, { session });
      const dir = scratchProject(t, minimalProject());
      const s = supervised(t, layout, dir, ['check', '--format', 'json'], { limitMs: LIMIT });
      const r = await interruptAfterReady(s);
      assert.equal(r.code, 2);
      check(r.took >= LIMIT - 50, () => `not before the limit: ${Math.round(r.took)} ms`);
      check(r.took < LIMIT + 5000, () => `at about the limit: ${Math.round(r.took)} ms`);
      assert.equal(r.stdout, '');
      assert.equal(r.stderr, '', 'a killed helper wrote nothing and the supervisor never writes');
      assert.equal(await waitGone(Number(readFileSync(join(dir, 'pid'), 'utf8'))), true, 'the helper was killed');
    });
  }

  test('repeated requests do not send a second message and do not extend the limit', async (t) => {
    const limit = 3000;
    const dirOfLog = scratchProject(t, {});
    const sendLog = join(dirOfLog, 'sends.log');
    const layout = sourceLayout(t, { session: IGNORING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check'], { limitMs: limit, env: { KUMITO_TEST_SEND_LOG: sendLog } });
    await waitForFile(join(dir, 'ready'), s.run);
    const first = s.fire(1);
    await waitForFile(join(dir, 'messages.jsonl'), s.run);
    await untilElapsed(first, 1200); // measured from the acknowledged first request: the second must come well inside its window
    const second = s.fire(2);
    const exit = await within(s.run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    const took = exit.at - first;
    check(took >= limit - 50, () => `not before the limit: ${Math.round(took)} ms`);
    check(took < second - first + limit - 300, () => `a restarted timer would end at ${Math.round(second - first + limit)} ms; took ${Math.round(took)} ms`);
    assert.equal(messagesIn(dir).length, 1, 'the helper received one request');
    assert.equal(linesOf(readFileSync(sendLog, 'utf8')).length, 1, 'the supervisor sent one request');
    await s.run.finish(SETTLE_MS);
  });

  for (const mode of ['throw', 'async-error', 'closed'] as const) {
    test(`S1-5: the IPC send fails (${mode}) with the helper alive: the timer still ends the run at the limit`, async (t) => {
      const layout = sourceLayout(t, { session: IGNORING_SESSION });
      const dir = scratchProject(t, minimalProject());
      const s = supervised(t, layout, dir, ['check', '--format', 'json'], { limitMs: LIMIT, env: { KUMITO_TEST_SEND: mode } });
      const r = await interruptAfterReady(s);
      assert.equal(r.code, 2);
      check(r.took >= LIMIT - 50, () => `not before the limit: ${Math.round(r.took)} ms`);
      check(r.took < LIMIT + 5000, () => `at about the limit: ${Math.round(r.took)} ms`);
      assert.equal(messagesIn(dir).length, 0, 'the helper never got the request');
      assert.equal(r.stdout, '');
      assert.equal(r.stderr, '');
    });
  }

  test('S1-5: a failed send followed by a repeated request does not extend the limit', async (t) => {
    const limit = 2500;
    const layout = sourceLayout(t, { session: IGNORING_SESSION });
    const dir = scratchProject(t, minimalProject());
    const sendLog = join(scratchProject(t, {}), 'sends.log');
    const s = supervised(t, layout, dir, ['check'], { limitMs: limit, env: { KUMITO_TEST_SEND: 'throw', KUMITO_TEST_SEND_LOG: sendLog } });
    await waitForFile(join(dir, 'ready'), s.run);
    const first = s.fire(1);
    await waitForFile(sendLog, s.run); // the supervisor acted on the first request (its send threw)
    await untilElapsed(first, 1000);
    const second = s.fire(2);
    const exit = await within(s.run.exited, SETTLE_MS, 'exit');
    assert.equal(exit.code, 2);
    const took = exit.at - first;
    check(took >= limit - 50, () => `not before the limit: ${Math.round(took)} ms`);
    check(took < second - first + limit - 300, () => `a restarted timer would end at ${Math.round(second - first + limit)} ms; took ${Math.round(took)} ms`);
    await s.run.finish(SETTLE_MS);
  });
});

describe('report states (REQ-013, REQ-026)', { timeout: 300_000 }, () => {
  // The marker `report-write-started` is written at the moment the helper starts its stdout write.
  const BIG_REPORT_SESSION = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const diagnostics = [];
  for (let i = 0; i < 20000; i += 1) {
    diagnostics.push({ ruleId: 'css/no-important', severity: 'error', stage: 'source', message: 'x'.repeat(100) + i, locations: [{ file: 'src/f' + String(i).padStart(6, '0') + '.css', start: { line: 1, column: 1 }, end: { line: 1, column: 2 } }], actual: null, expected: null, fix: null });
  }
  writeFileSync(join(config.projectRoot, 'pid'), String(process.pid));
  const original = process.stdout.write;
  process.stdout.write = function (...args) {
    writeFileSync(join(config.projectRoot, 'ready'), '');
    return original.apply(this, args);
  };
  return { diagnostics, error: false };
}
`;

  test('interrupted while a large report is blocked on an unread pipe: exit 2, at most one partial JSON value, no second report, no added diagnostic', async (t) => {
    const layout = sourceLayout(t, { session: BIG_REPORT_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json'], { limitMs: 4000, hold: ['stdout', 'stderr'] });
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2);
    // On Windows the write itself blocks the helper, so only the supervisor's kill ends it there.
    if (process.platform !== 'win32') check(r.took < 2500, () => `stop writing and exit at once, took ${Math.round(r.took)} ms`);
    check(r.stdout === '' || r.stdout.startsWith('{\n  "schemaVersion": 1,'), () => summarize(r.stdout.slice(0, 60)));
    const end = r.stdout.indexOf('\n}\n');
    check(end === -1 || end === r.stdout.length - 3, () => 'at most one JSON value');
    check(r.stdout === '' || end === -1, () => 'the report was cut short, so it is not a complete value');
    assert.doesNotMatch(r.stderr, /kumito\/interrupted/, 'a started report gets no interrupted diagnostic');
  });

  test('S1-6: interrupted right after a complete report was written (marker `flushed`): exactly that one report, exit 2', async (t) => {
    for (const result of [{ diagnostics: [], error: false }, { diagnostics: [], error: true }]) {
      const session = `
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  writeFileSync(join(root, 'pid'), String(process.pid));
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => {
    const callback = rest.find((x) => typeof x === 'function');
    original(chunk, (failure) => {
      writeFileSync(join(root, 'ready'), '');
      writeFileSync(join(root, 'flushed'), '');
      const timer = setInterval(() => {
        if (!existsSync(join(root, 'release'))) return;
        clearInterval(timer);
        callback?.(failure);
      }, 10);
    });
    return true;
  };
  return ${JSON.stringify(result)};
}`;
      const layout = sourceLayout(t, { session });
      const dir = scratchProject(t, minimalProject());
      const s = supervised(t, layout, dir, ['check', '--format', 'json']);
      const r = await interruptAfterReady(s);
      assert.equal(r.code, 2, `result ${summarize(result)}: ${r.stdout}${r.stderr}`);
      check(r.took < PROMPT_MS, () => `the helper did not wait for the held callback: ${Math.round(r.took)} ms`);
      const report = parseReport(r.stdout);
      assert.equal(report.result, result.error ? 'error' : 'pass', 'the one report is the one that was written');
      assert.doesNotMatch(r.stderr, /kumito\/interrupted/, 'the report had started: no added diagnostic');
    }
  });

  test('S3-1: the fault side owns the report, the interrupt arrives while its write is held: at most one report, exit 2', async (t) => {
    const session = `
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;
  writeFileSync(join(root, 'pid'), String(process.pid));
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk, ...rest) => {
    const callback = rest.find((x) => typeof x === 'function');
    writeFileSync(join(root, 'ready'), '');
    const timer = setInterval(() => {
      if (!existsSync(join(root, 'release'))) return;
      clearInterval(timer);
      original(chunk, (failure) => callback?.(failure));
    }, 10);
    return true;
  };
  setImmediate(() => { throw new Error('first line\\nsecond line'); });
  return new Promise(() => { setInterval(() => {}, 1000); });
}`;
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json']);
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2, r.stdout + r.stderr);
    check(r.took < PROMPT_MS, () => `exit at once, not at the limit: ${Math.round(r.took)} ms`);
    check(r.stdout === '' || parseReport(r.stdout).result === 'error', () => `at most one report, never a pass: ${summarize(r.stdout.slice(0, 80))}`);
  });
});

describe('an abort before runSession is called (REQ-013, S1-4)', { timeout: 300_000 }, () => {
  const helperRun = (layout: Layout, dir: string, args: string[]): Collected =>
    spawnCollected(process.execPath, [HELPER_ENTRY, layout.cliUrl, 'aborted', ...args], { cwd: dir, env: childEnv() });

  for (const format of ['json', 'text'] as const) {
    test(`a helper whose signal is already aborted never calls runSession (${format}): empty stdout, one kumito/interrupted line, exit code 102 (command exit 2)`, async (t) => {
      const layout = sourceLayout(t);
      const dir = scratchProject(t, minimalProject());
      const r = await helperRun(layout, dir, ['check', '--format', format]).finish(SETTLE_MS);
      assert.equal(r.code, 102, r.stderr);
      assert.equal(r.stdout, '');
      assert.match(r.stderr, INTERRUPTED_LINE);
      assert.deepEqual(layout.calls('session'), [], 'runSession was not called');
    });
  }

  test('an abort before the report wins even over a config error: empty stdout, one kumito/interrupted line, exit code 102', async (t) => {
    const layout = sourceLayout(t);
    const dir = scratchProject(t, {});
    const r = await helperRun(layout, dir, ['check', '--format', 'json']).finish(SETTLE_MS);
    assert.equal(r.code, 102);
    assert.equal(r.stdout, '', 'the report has not started, so nothing goes to stdout after an abort');
    assert.match(r.stderr, INTERRUPTED_LINE);
  });

  test('S1-4: an abort that arrives while the session module is being imported does not start runSession', async (t) => {
    const session = `
import { appendFileSync, writeFileSync } from 'node:fs';
let seen = false;
process.on('message', () => { seen = true; });
writeFileSync('importing', '');
while (!seen) await new Promise((resolve) => setTimeout(resolve, 5));
export function runSession(command, config, format, context) {
  appendFileSync('called', 'x');
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json']);
    await waitForFile(join(dir, 'importing'), s.run);
    s.fire();
    const exit = await within(s.run.exited, SETTLE_MS, 'exit');
    const r = await s.run.finish(SETTLE_MS);
    assert.equal(exit.code, 2, r.stderr);
    assert.equal(existsSync(join(dir, 'called')), false, 'runSession was not called after the abort');
    assert.equal(r.stdout, '');
    assert.match(r.stderr, INTERRUPTED_LINE);
  });

  test('S1-4 (dev): an abort that arrives while the dev module is being imported: runDev is skipped (exit 2) or called with an aborted signal and mapped as usual', async (t) => {
    const dev = `
import { appendFileSync, writeFileSync } from 'node:fs';
let seen = false;
process.on('message', () => { seen = true; });
writeFileSync('importing', '');
while (!seen) await new Promise((resolve) => setTimeout(resolve, 5));
export function runDev(configArg, port, context) {
  appendFileSync('called', String(context.signal.aborted));
  return 'pass';
}
`;
    const layout = sourceLayout(t, { dev });
    const dir = scratchProject(t, {});
    const s = supervised(t, layout, dir, ['dev']);
    await waitForFile(join(dir, 'importing'), s.run);
    s.fire();
    const exit = await within(s.run.exited, SETTLE_MS, 'exit');
    const r = await s.run.finish(SETTLE_MS);
    assert.equal(r.stdout, '', 'dev never writes JSON');
    if (existsSync(join(dir, 'called'))) {
      assert.equal(readFileSync(join(dir, 'called'), 'utf8'), 'true', 'the entry sees an aborted signal');
      assert.equal(exit.code, 0, 'a pass after abort gives exit 0');
    } else {
      assert.equal(exit.code, 2, 'not called: the interrupted exit');
    }
  });
});

describe('S1-3: a fault during the session\'s own stop waits for it and still ends as interrupted (REQ-013)', { timeout: 300_000 }, () => {
  const SESSION = (fault: string) => `
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export async function runSession(command, config, format, context) {
  const root = config.projectRoot;
  writeFileSync(join(root, 'pid'), String(process.pid));
  writeFileSync(join(root, 'ready'), '');
  await new Promise((resolve) => context.signal.addEventListener('abort', resolve, { once: true }));
  writeFileSync(join(root, 'observed'), '');
  await new Promise((resolve) => {
    // Registered after the CLI's own handlers, so it runs once they have taken their first step.
    process.once('${fault === 'rejection' ? 'unhandledRejection' : 'uncaughtException'}', () => {
      writeFileSync(join(root, 'fault-seen'), '');
      resolve();
    });
    ${fault === 'rejection' ? "Promise.reject(new Error('cleanup failed\\\\nbadly'));" : "setImmediate(() => { throw new Error('cleanup failed\\\\nbadly'); });"}
  });
  // The cleanup is still running: it ends only when the test says so.
  await new Promise((resolve) => {
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      // Still waiting after many event-loop turns past the fault: the checkpoint the test waits for.
      if (ticks === 20) writeFileSync(join(root, 'cleanup-waiting'), '');
      if (existsSync(join(root, 'finish-cleanup'))) { clearInterval(timer); resolve(); }
    }, 10);
  });
  writeFileSync(join(root, 'stopped'), '');
  return { diagnostics: [], error: false };
}`;

  for (const fault of ['exception', 'rejection']) {
    for (const format of ['json', 'text'] as const) {
      test(`an unhandled ${fault} raised while the session cleans up (${format}): the helper waits for the session, stdout stays empty, one kumito/interrupted line, exit 2`, async (t) => {
        const layout = sourceLayout(t, { session: SESSION(fault) });
        const dir = scratchProject(t, minimalProject());
        const s = supervised(t, layout, dir, ['check', '--format', format]);
        await waitForFile(join(dir, 'ready'), s.run);
        const sent = s.fire();
        await waitForFile(join(dir, 'fault-seen'), s.run);
        await waitForFile(join(dir, 'cleanup-waiting'), s.run); // fails at once if the helper left before the session settled
        let exited = false;
        void s.run.exited.then(() => {
          exited = true;
        });
        await delay(0);
        assert.equal(exited, false, 'the helper waits for the running session after the fault');
        writeFileSync(join(dir, 'finish-cleanup'), '');
        const exit = await within(s.run.exited, SETTLE_MS, 'exit');
        const r = { ...(await s.run.finish(SETTLE_MS)), took: exit.at - sent };
        assert.equal(r.code, 2, r.stdout + r.stderr);
        assert.equal(r.stdout, '', 'no report, not even an error report, after an abort before the report');
        assert.equal(existsSync(join(dir, 'stopped')), true, 'the helper waited for runSession to settle');
        const interrupted = linesOf(r.stderr).filter((line) => line.startsWith('kumito: error kumito/interrupted '));
        assert.equal(interrupted.length, 1, summarize(r.stderr));
        check(linesOf(r.stderr).every((line) => line.startsWith('kumito: error kumito/')), () => `only diagnostic lines: ${summarize(r.stderr)}`);
        check(r.took < PROMPT_MS + 1000, () => `ended in ${Math.round(r.took)} ms`);
      });
    }
  }
});

describe('dev after an abort (REQ-007, REQ-014, REQ-026)', { timeout: 300_000 }, () => {
  test('a dev entry that returns pass when aborted: exit 0, empty stdout, before the limit', async (t) => {
    const layout = sourceLayout(t, { dev: COOPERATIVE_DEV });
    const dir = scratchProject(t, {});
    const s = supervised(t, layout, dir, ['dev']);
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, '');
    assert.equal(existsSync(join(dir, 'observed')), true);
    check(r.took < PROMPT_MS, () => `ended in ${Math.round(r.took)} ms`);
  });

  for (const [outcome, code] of [['fail', 1], ['error', 2]] as const) {
    test(`a dev entry that returns ${outcome} when aborted: exit ${code}`, async (t) => {
      const dev = COOPERATIVE_DEV.replace("return 'pass';", `return '${outcome}';`);
      const layout = sourceLayout(t, { dev });
      const dir = scratchProject(t, {});
      const s = supervised(t, layout, dir, ['dev']);
      const r = await interruptAfterReady(s);
      assert.equal(r.code, code);
      assert.equal(r.stdout, '');
    });
  }

  test('a dev entry that never returns: exit 2 at the limit, the helper is killed', async (t) => {
    const limit = 1500;
    const layout = sourceLayout(t, { dev: IGNORING_DEV });
    const dir = scratchProject(t, {});
    const s = supervised(t, layout, dir, ['dev'], { limitMs: limit });
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2);
    check(r.took >= limit - 50, () => `not before the limit: ${Math.round(r.took)} ms`);
    check(r.took < limit + 5000, () => `at about the limit: ${Math.round(r.took)} ms`);
    assert.equal(r.stdout, '');
    assert.equal(await waitGone(Number(readFileSync(join(dir, 'pid'), 'utf8'))), true);
  });
});

describe('the interrupted line is best effort (REQ-015)', { timeout: 300_000 }, () => {
  test('a closed stderr: the exit code stays 2 and the stop is not delayed', async (t) => {
    const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json'], { close: ['stderr'] });
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
    assert.equal(existsSync(join(dir, 'observed')), true);
    check(r.took < PROMPT_MS, () => `ended in ${Math.round(r.took)} ms`);
  });

  test('a stderr write that never completes does not change the exit code and does not extend the limit', async (t) => {
    const limit = 2000;
    const session = COOPERATIVE_SESSION.replace(
      "writeFileSync(join(root, 'stopped'), '');",
      "writeFileSync(join(root, 'stopped'), '');\n  process.stderr._write = () => { writeFileSync(join(root, 'write-hung'), ''); };",
    );
    const layout = sourceLayout(t, { session });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json'], { limitMs: limit });
    const r = await interruptAfterReady(s);
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
    check(r.took < limit + 5000, () => `bounded by the limit: ${Math.round(r.took)} ms`);
  });
});

describe('supervisor loss (REQ-012)', { timeout: 300_000 }, () => {
  test('killing the supervisor makes the helper see disconnect, abort and end', async (t) => {
    const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
    const dir = scratchProject(t, minimalProject());
    const s = supervised(t, layout, dir, ['check', '--format', 'json']);
    await waitForFile(join(dir, 'ready'), s.run);
    const pid = Number(readFileSync(join(dir, 'pid'), 'utf8'));
    s.run.child.kill('SIGKILL');
    // On Windows libuv puts the helper in a kill-on-close job object, so the OS ends it with the supervisor and it never sees the disconnect.
    if (process.platform !== 'win32') await waitForMarker(join(dir, 'observed')); // the helper's own marker: the killed supervisor's exit is no reason to give up
    assert.equal(await waitGone(pid), true, 'the helper ended after the supervisor was killed');
    assert.equal(messagesIn(dir).length, 0, 'no request was sent');
  });
});

describe('real signals to the supervisor (REQ-010, REQ-012, REQ-026)', { timeout: 300_000 }, () => {
  const SKIP = process.platform === 'win32' ? 'a signal sent to another process terminates it on Windows; the same interrupt() path is driven by the trigger file above' : false;

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    for (const target of ['the supervisor pid only', 'the whole process group'] as const) {
      test(`${signal} to ${target}: exit 2, empty stdout, the session stopped, one kumito/interrupted line`, { skip: SKIP }, async (t) => {
        const layout = sourceLayout(t, { session: COOPERATIVE_SESSION });
        const dir = scratchProject(t, minimalProject());
        const group = target === 'the whole process group';
        const run = spawnCollected(process.execPath, [layout.cli, 'check', '--format', 'json'], { cwd: dir, env: childEnv(), detached: group });
        const pid = run.child.pid as number;
        t.after(() => {
          try {
            process.kill(group ? -pid : pid, 'SIGKILL');
          } catch {
            // gone
          }
          try {
            process.kill(Number(readFileSync(join(dir, 'pid'), 'utf8')), 'SIGKILL');
          } catch {
            // gone
          }
        });
        await waitForFile(join(dir, 'ready'), run);
        const sent = performance.now();
        process.kill(group ? -pid : pid, signal);
        const exit = await within(run.exited, SETTLE_MS, 'exit');
        const r = await run.finish(SETTLE_MS);
        assert.equal(exit.code, 2, `code ${exit.code} signal ${exit.signal}: ${r.stderr}`);
        assert.equal(r.stdout, '');
        assert.equal(existsSync(join(dir, 'observed')), true, 'the session observed the abort');
        assert.match(r.stderr, INTERRUPTED_LINE);
        assert.equal(linesOf(r.stderr).length, 1);
        check(exit.at - sent < PROMPT_MS, () => `ended in ${Math.round(exit.at - sent)} ms (the limit is 3000 ms)`);
      });
    }
  }

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    test(`${signal} during dev: the entry returns pass -> exit 0`, { skip: SKIP }, async (t) => {
      const layout = sourceLayout(t, { dev: COOPERATIVE_DEV });
      const dir = scratchProject(t, {});
      const run = spawnCollected(process.execPath, [layout.cli, 'dev'], { cwd: dir, env: childEnv() });
      t.after(() => run.child.kill('SIGKILL'));
      await waitForFile(join(dir, 'ready'), run);
      run.child.kill(signal);
      const exit = await within(run.exited, SETTLE_MS, 'exit');
      const r = await run.finish(SETTLE_MS);
      assert.equal(exit.code, 0, `code ${exit.code} signal ${exit.signal}: ${r.stderr}`);
      assert.equal(r.stdout, '');
    });
  }
});
