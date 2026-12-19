#!/usr/bin/env node
/*
 * Why: `kumito` is read by humans and by an AI that fixes the source from its output, so
 * arguments, reports and exit codes are a strict public contract (SPEC-2, SPEC-5 to
 * SPEC-7, SPEC-10, SPEC-31). Ctrl+C / SIGTERM must end the command with exit 2 within a
 * bounded time even while a write to an unread pipe is blocked or the session ignores the
 * request, on every CI platform; Windows pipe writes can be synchronous, so a single
 * process cannot guarantee that. But killing the helper at once would leave the build
 * lock and staging directory behind, so the helper is first asked to stop cooperatively
 * and is killed only when a fixed time limit passes.
 *
 * How: two processes.
 * - The supervisor (the process the user starts) installs the SIGINT and SIGTERM handlers
 *   first, spawns one helper Node process with inherited stdio plus an IPC channel, and
 *   only maps the helper's exit to its own. It never writes to stdout or stderr, so
 *   nothing can block its handlers. On a signal it sends ONE shutdown request over IPC
 *   (not `child.kill('SIGINT')`: on Windows a signal terminates the target
 *   unconditionally, so IPC is the only portable request) and arms ONE 3000 ms timer.
 *   When the timer fires it kills the helper with SIGKILL and exits 2 without waiting for
 *   any stream. Repeated signals neither send again nor extend the timer.
 * - The helper creates one AbortController before importing any entry and aborts it on
 *   SIGINT, SIGTERM, the IPC request and IPC `disconnect` (the supervisor is gone): four
 *   triggers, one idempotent request. It parses arguments, loads the config, calls the U5
 *   session or U6 dev entry (src/config/handoff.ts) with the AbortSignal and writes the
 *   single report or line.
 * The helper is started as `node --input-type=module --eval <HELPER> -- <cli URL>
 * ...argv`; no marker option or environment variable selects it.
 *
 * Exit protocol: the helper exits 100/101/102 for outcome pass/fail/error; the
 * supervisor maps them to 0/1/2, and any other helper code or a signal to 2.
 *
 * Handoff (U5/U6 implement this; details in src/config/handoff.ts H-1 to H-5):
 * - `check`/`build`: `runSession(command, effectiveConfig, format, { configFile, signal })`
 *   exported from `src/session/index.ts` (`dist/session/index.js`), returning
 *   `{ diagnostics: Diagnostic[], error: boolean }` or a promise of it (4 arguments).
 * - `dev`: `runDev(configArgAsTyped | undefined, port, { signal })` exported from
 *   `src/dev/index.ts` (`dist/dev/index.js`), returning 'pass' | 'fail' | 'error' or a
 *   promise of it (3 arguments).
 * - An absent entry, a failed import, a non-function export, a throw or a malformed
 *   result is `kumito/internal` (exit 2), never `pass` (REQ-022).
 * - Runtime fault IDs (SPEC-31) are chosen where the failure happens: `kumito/io-error`
 *   (a config file that cannot be read, a failed stdout/stderr write) and
 *   `kumito/internal` (everything unexpected); `kumito/interrupted` marks an interrupted
 *   check/build.
 *
 * Invariants:
 * - C-1: importing this module has no side effect; only `import.meta.main` runs
 *   `supervise(process.argv.slice(2))`.
 * - C-2: the exit code and `result` always agree: pass/fail/error <-> 0/1/2. A report with
 *   `result: "pass"` is never followed by exit 2; a failed write is never followed by 0.
 *   One stated exception: an interrupted run exits with code 2 whatever was already
 *   written to stdout (a complete or cut-off report may precede it; never a second one).
 * - C-3: stdout receives at most one report; with `--format json` at most one JSON value
 *   (possibly cut off by Ctrl+C), never a second one. Progress and details go to stderr.
 * - C-4: argument errors, help, version and every `dev` path never print JSON on stdout.
 * - C-5: no raw stack trace is ever written to stdout.
 * - C-7: every terminal path ends in exactly one exit. A failure to write a best-effort
 *   terminal line (the `kumito/interrupted` line, or the escaped line of an unexpected
 *   exception on a path already exiting 102) never delays the exit or changes its code.
 *   On an ordinary path a failed stderr write is still a `kumito/io-error` and makes the
 *   exit 102 (overriding 100/101), as the helper's Write discipline states.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import { escapeArg, internalError, interrupted, ioError, outcomeOf, renderJson, renderLine, renderText, sortDiagnostics } from './config/diagnostics.ts';
import { importEntry, type SessionResult } from './config/handoff.ts';
import { loadConfig } from './config/load.ts';
import type { Diagnostic } from './types.ts';

const USAGE = `Usage:
  kumito check [--config <path>] [--format text|json]
  kumito build [--config <path>] [--format text|json]
  kumito dev [--config <path>] [--port <n>]
  kumito --help
  kumito --version

Options:
  --config <path>   Config file (default: kumito.config.jsonc in the current directory)
  --format <format> Output for check/build: text or json (default: text)
  --port <n>        Port for dev, 1-65535 (default: 3000)
  --help            Print this English usage
  --version         Print only the package version
`;
const ARG_USAGE = 'Usage: kumito check|build [--config <path>] [--format text|json] | kumito dev [--config <path>] [--port <n>] | kumito --help | kumito --version';
const INTERRUPT_LIMIT_MS = 3000;
const HELPER = `
const [url, ...argv] = process.argv.slice(1);
const controller = new AbortController();
const abort = () => controller.abort();
process.on('SIGINT', abort);
process.on('SIGTERM', abort);
process.on('message', (message) => {
  if (message?.type === 'kumito:shutdown') abort();
});
process.on('disconnect', () => {
  abort();
  setTimeout(() => process.exit(102), ${INTERRUPT_LIMIT_MS}).unref();
});
try {
  const cli = await import(url);
  await cli.helper(argv, controller.signal);
} catch {
  process.exit(102);
}
`;

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function packageVersion(): string {
  const value = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version?: unknown };
  if (typeof value.version !== 'string') throw new Error('package.json has no version');
  return value.version;
}

async function writeText(stream: Writable, text: string, native = false): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      if (ok) stream.off('error', onError);
      resolve(ok);
    };
    const onError = (): void => done(false);
    try {
      stream.once('error', onError);
      const write = (native ? Writable.prototype.write : stream.write) as (
        this: Writable,
        chunk: string,
        callback: (error?: Error | null) => void,
      ) => boolean;
      write.call(stream, text, (error?: Error | null) => done(error === undefined || error === null));
    } catch {
      done(false);
    }
  });
}

function writeLine(diagnostic: Diagnostic): Promise<boolean> {
  return writeText(process.stderr, renderLine(diagnostic), true);
}

type StderrMonitor = { readonly failed: boolean; settle(): Promise<void> };

function monitorStderr(): StderrMonitor {
  const stream = process.stderr;
  const original = stream.write.bind(stream) as (...args: any[]) => boolean;
  const completions = new Set<Promise<void>>();
  const finishes = new Set<() => void>();
  let accepting = true;
  let failed = false;
  let settled = false;
  const onError = (): void => {
    failed = true;
    for (const finish of [...finishes]) finish();
  };
  stream.on('error', onError);
  (stream as unknown as { write: (...args: any[]) => boolean }).write = (...args: any[]): boolean => {
    const callback = typeof args[args.length - 1] === 'function' ? args.pop() as (error?: Error | null) => void : undefined;
    if (!accepting) {
      if (callback !== undefined) queueMicrotask(() => callback());
      return true;
    }
    let resolveWrite!: () => void;
    const completion = new Promise<void>((resolve) => {
      resolveWrite = resolve;
    });
    completions.add(completion);
    const finish = (): void => {
      if (!completions.delete(completion)) return;
      finishes.delete(finish);
      resolveWrite();
    };
    finishes.add(finish);
    args.push((error?: Error | null) => {
      if (error !== undefined && error !== null) failed = true;
      finish();
      if (callback !== undefined) callback(error);
    });
    try {
      return original(...args);
    } catch (error) {
      failed = true;
      finish();
      throw error;
    }
  };
  return {
    get failed() {
      return failed;
    },
    async settle() {
      accepting = false;
      if (settled) return;
      settled = true;
      while (completions.size > 0) await Promise.all([...completions]);
      await new Promise<void>((resolve) => setImmediate(resolve));
    },
  };
}

export type ParsedArgs =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'error'; message: string }
  | { kind: 'check' | 'build'; config?: string; format: 'text' | 'json' }
  | { kind: 'dev'; config?: string; port: number };

/*
 * Pure (no I/O, no config read). Grammar (SPEC-2, REQ-002 to REQ-004, OQ-5, OQ-8):
 * - `[]` -> error (missing command). `['--help']` -> help; `['--version']` -> version.
 *   Any other first token starting with '-' -> error (so `--help check`,
 *   `--version --help`, `--help --help`). A first token other than check/build/dev ->
 *   unknown command.
 * - After the command, left to right: a token not starting with '-' -> extra positional;
 *   `--` or a single-dash token (e.g. `-h`) -> unknown option; else `--name` or
 *   `--name=value` (split at the first '='). Known names: config (all), format
 *   (check/build), port (dev), help (all, takes no value: `--help=x` is an error).
 *   Any other name, including `--version`, `--port` on check/build and `--format` on
 *   dev, is an unknown option for that command. A repeated name in any mix of forms is
 *   an error.
 * - Value: after '=' in `--name=value`; in `--name value` the next token unless it is
 *   absent or starts with '--'. An empty value is "an option without a value". Values
 *   are never trimmed.
 * - `--format` exactly 'text' or 'json'. `--port` matches ^[0-9]+$ with value 1..65535
 *   ('080' = 80; '0', '65536', '3.5', '1e3', '0x10', '+80', ' 80', '-1' are errors).
 * Post: the first error in token order wins. With no error and `--help` after a command
 *   the result is help. Defaults: format 'text', port 3000, config undefined.
 *   An error `message` is one English line naming the problem; echoed tokens go through
 *   escapeArg(token, 64), so the final stderr line stays one line under 1,024 bytes.
 * Failure: never throws for any string array.
 */
export function parseArgs(argv: string[]): ParsedArgs {
  const error = (message: string): ParsedArgs => ({ kind: 'error', message });
  if (argv.length === 0) return error('missing command');
  const first = argv[0] as string;
  if (argv.length === 1 && first === '--help') return { kind: 'help' };
  if (argv.length === 1 && first === '--version') return { kind: 'version' };
  if (first.startsWith('-')) return error(`global options must be used alone: ${escapeArg(first, 64)}`);
  if (first !== 'check' && first !== 'build' && first !== 'dev') return error(`unknown command ${escapeArg(first, 64)}`);

  let config: string | undefined;
  let format: 'text' | 'json' = 'text';
  let port = 3000;
  let help = false;
  const seen = new Set<string>();
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i] as string;
    if (!token.startsWith('-')) return error(`extra positional argument ${escapeArg(token, 64)}`);
    if (!token.startsWith('--') || token === '--') return error(`unknown option ${escapeArg(token, 64)}`);
    const equals = token.indexOf('=');
    const name = token.slice(2, equals === -1 ? undefined : equals);
    const allowed = name === 'config' || name === 'help' || (name === 'format' && first !== 'dev') || (name === 'port' && first === 'dev');
    if (!allowed) return error(`unknown option ${escapeArg(token, 64)}`);
    if (seen.has(name)) return error(`option given twice: --${name}`);
    seen.add(name);
    if (name === 'help') {
      if (equals !== -1) return error('--help does not take a value');
      help = true;
      continue;
    }

    let value: string;
    if (equals !== -1) value = token.slice(equals + 1);
    else {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) return error(`option without a value: --${name}`);
      value = next;
      i += 1;
    }
    if (value === '') return error(`option without a value: --${name}`);
    if (name === 'config') config = value;
    else if (name === 'format') {
      if (value !== 'text' && value !== 'json') return error(`invalid --format value ${escapeArg(value, 64)}`);
      format = value;
    } else {
      if (!/^[0-9]+$/.test(value)) return error(`invalid --port value ${escapeArg(value, 64)}`);
      const numeric = Number(value);
      if (!Number.isInteger(numeric) || numeric < 1 || numeric > 65535) return error(`invalid --port value ${escapeArg(value, 64)}`);
      port = numeric;
    }
  }
  if (help) return { kind: 'help' };
  if (first === 'dev') return config === undefined ? { kind: 'dev', port } : { kind: 'dev', config, port };
  return config === undefined ? { kind: first, format } : { kind: first, config, format };
}

/*
 * The process the user starts (REQ-010, REQ-011, REQ-016).
 * Pre: called once per process; `options.execPath` exists for tests only (a missing path
 *   simulates a helper that cannot start); `options.interruptLimitMs` is the test-only
 *   shortening of the 3000 ms limit (INTERRUPT_LIMIT_MS). The shipped entry passes
 *   neither, so the limit cannot be changed from the command line or the environment.
 * Post: the SIGINT and SIGTERM handlers (`process.on`, so a repeated signal never falls
 *   back to the default action) are installed before the helper is spawned with
 *   `spawn(execPath ?? process.execPath, ['--input-type=module', '--eval', HELPER, '--',
 *   import.meta.url, ...argv], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
 *   windowsHide: true, detached: <win32 only> })`. On helper exit: 100/101/102 -> process.exit(0/1/2); any other
 *   code or a signal -> process.exit(2) (also when interrupted, so a helper that returns
 *   `pass` after the abort gives 0, REQ-014). Returns `{ interrupt }`, the same function
 *   the signal handlers run.
 * interrupt(): idempotent (one flag), so a repeat neither sends a second request nor
 *   extends the timer. If the helper does not exist yet -> process.exit(2) at once.
 *   Otherwise it sends one `{ type: 'kumito:shutdown' }` message over IPC (a synchronous
 *   throw or an asynchronous send error is swallowed: the helper may be gone or the
 *   channel closed) and ALWAYS arms the timer. When the timer fires: kill the helper with
 *   SIGKILL (TerminateProcess on Windows, effective while it is blocked in a write or a
 *   busy loop) and process.exit(2) at once, without waiting for stdout, stderr or the
 *   helper's exit. The timer is the only thing that bounds a helper that ignores the
 *   request.
 * Failure: a synchronous spawn throw or the child 'error' event (helper cannot start,
 *   including a command line the OS refuses as too long) -> process.exit(2) at once.
 * Invariant: never writes to stdout or stderr on any path (so no write can delay exit).
 */
export function supervise(
  argv: string[],
  options?: { execPath?: string; interruptLimitMs?: number },
): { interrupt(): void } {
  let child: ChildProcess | undefined;
  let interrupted = false;
  const interrupt = (): void => {
    if (interrupted) return;
    interrupted = true;
    if (child === undefined) process.exit(2);
    const spawned = child;
    try {
      spawned.send({ type: 'kumito:shutdown' }, () => {});
    } catch {
      // The timer below is the bound even when the request cannot be sent.
    }
    setTimeout(() => {
      try {
        spawned.kill('SIGKILL');
      } finally {
        process.exit(2);
      }
    }, options?.interruptLimitMs ?? INTERRUPT_LIMIT_MS);
  };
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);
  try {
    child = spawn(
      options?.execPath ?? process.execPath,
      ['--input-type=module', '--eval', HELPER, '--', import.meta.url, ...argv],
      { stdio: ['inherit', 'inherit', 'inherit', 'ipc'], windowsHide: true, detached: process.platform === 'win32' },
    );
  } catch {
    process.exit(2);
  }
  child.once('error', () => process.exit(2));
  child.once('exit', (code) => {
    if (code === 100) process.exit(0);
    if (code === 101) process.exit(1);
    process.exit(2);
  });
  return { interrupt };
}

/*
 * Runs in the helper process (REQ-007 to REQ-009, REQ-012 to REQ-015, REQ-017).
 * `signal` is the AbortSignal of the one AbortController that the HELPER bootstrap
 * created and wired to SIGINT, SIGTERM, the IPC shutdown request and IPC `disconnect`
 * before this module was imported (so a request arriving during the import is not lost);
 * tests may pass their own (a fresh or an already aborted one). Omitted, a fresh
 * never-aborted signal is used. `helper` itself installs no process signal handler
 * (H-5: the CLI bootstrap owns them); it only listens to `signal`.
 * Write discipline: every stdout/stderr write is one `write(text, callback)`, and
 * process.exit(code) runs only after that callback ran or the stream emitted 'error', so
 * no output is cut off by an early exit (except an abort after the report started, see
 * interruption below). A failed write (an 'error' event such as EPIPE,
 * or a callback error) on any path (help, version, argument error, dev line, report)
 * makes the exit 102 (`kumito/io-error`), overriding 100/101, and nothing more is written
 * to that stream (SPEC-6 I/O fault). Waiting for the callback never delays Ctrl+C: the
 * supervisor kills the helper at its time limit whatever it is waiting for.
 * Paths (exit codes are the 100/101/102 protocol):
 * - help: English usage on stdout (three commands, --config <path>, --format text|json
 *   for check/build, --port <n> for dev, --help, --version, defaults), stderr empty, 100
 *   (102 when the stdout write fails, see Write discipline).
 * - version: `<package.json version>\n` on stdout, read at run time from
 *   new URL('../package.json', import.meta.url), 100 (102 when the write fails).
 * - error: one line `kumito: <problem>. Usage: kumito check|build [--config <path>]
 *   [--format text|json] | kumito dev [--config <path>] [--port <n>] | kumito --help |
 *   kumito --version\n` on stderr; stdout empty; no config read; 102.
 * - check/build: loadConfig(config, process.cwd()). invalid/fault -> report with
 *   outcome error, session not called. ok -> if `signal.aborted`, do not call
 *   `runSession`; else importEntry('session'), re-check `signal.aborted` after the
 *   import and immediately before the call (an abort in that window must not start the
 *   session), then `await runSession(command, config, format, { configFile, signal })`.
 *   Any H-4 violation, failed import, throw or malformed result -> one
 *   `kumito/internal` diagnostic ('internal fault: ...'), outcome error.
 *   C-6 stderr settle (REQ-019, S2-1, S1-5): a `process.stderr` 'error' listener,
 *   installed at startup, records failures (and keeps a broken stderr from crashing the
 *   helper). Guarantees, whatever technique is used:
 *   - every stderr write the run attempted, awaited by the session or not, including
 *     one issued or failing after runSession settled (a delayed callback, a late write
 *     while the report is backpressured), is settled against the outcome: a failed one
 *     adds a `kumito/io-error` diagnostic ('I/O fault: writing to stderr failed'), the
 *     outcome becomes error, and the exit is never 100/101;
 *   - the outcome and the report agree (C-2): a complete pass/fail report is never
 *     followed by 102 because of stderr; a failed stderr write yields an `error` report
 *     or no report, with exit 102 (REQ-019);
 *   - only attempted writes count: the helper writes no probe to stderr, and a closed
 *     stderr that nothing wrote to never turns a passing run into a fault (exit 100);
 *   - at most one report, and Ctrl+C stays prompt while writes settle (supervisor kill).
 *   The technique is the implementer's and is recorded in the PR; one probe write plus a
 *   single setImmediate turn is known not to meet these guarantees.
 *   Report: sortDiagnostics, renderJson/renderText per --format, one stdout write whose
 *   callback is awaited, exit 100/101/102 from outcomeOf. At most one report. A stdout
 *   error (EPIPE, ...) or callback error -> exit 102 and nothing more on stdout.
 *   Report states (#26): two flags, `reportClaimed` (a report is committed; it dedupes
 *   concurrent fault handlers) and `stdoutStarted` (set synchronously immediately before
 *   the stdout write). Ownership of the single report is decided in one synchronous
 *   stretch (no `await` in it): the normal side takes it only if no fault happened yet,
 *   the fault side takes it only if no report was claimed yet. If rendering or writing
 *   throws after the report was claimed, no second report is written: one escaped line
 *   (`kumito/internal`, or `kumito/io-error` for a failed write) goes to stderr, exit 102.
 * - interruption (SPEC-6, SPEC-7), check/build: when `signal` aborts,
 *   - report not started (`stdoutStarted` false): write nothing to stdout (also with
 *     `--format json`); wait for `runSession` to settle (the supervisor's 3000 ms SIGKILL
 *     bounds the wait); every terminal path in this window, including an
 *     uncaughtException / unhandledRejection raised by the session's own cleanup, waits
 *     the same way; then write one line `kumito/interrupted` (renderLine form, no
 *     position) to stderr, best effort (its failure changes neither the exit code nor
 *     the time limit); exit 102. If the abort came before `runSession` was called, do not
 *     call it.
 *   - report started: stop writing and exit 102 at once; never add a diagnostic, never
 *     write a second report. Nothing waits for the pending stdout callback (an unread
 *     pipe can hold it forever), so the report may be cut off; this is the one exception
 *     to the Write discipline wait above. Awaiting `writeReport` before the final exit
 *     belongs to the ordinary (non-abort) fault handling only and never delays an abort.
 * - dev: importEntry('dev'), require a function, `await runDev(config, port, { signal })`
 *   (also when already aborted: the
 *   entry sees an aborted signal on entry), outcome mapped to 100/101/102. Abort needs no
 *   special case: the helper waits for `runDev` to settle and maps its outcome (`pass`
 *   gives 100). A missing or malformed dev entry (absent module, failed import,
 *   non-function export, malformed outcome, throw) -> one stderr line in the renderLine
 *   form of `kumito/internal` with the reason escaped by `escapeArg(reason, 128)`, empty
 *   stdout, 102. Never JSON on stdout (C-4).
 * - Unexpected exception (top-level try, uncaughtException, unhandledRejection, #27):
 *   for check/build before a report was claimed, one report in that --format with one
 *   `kumito/internal` diagnostic and outcome error; on every other path nothing on
 *   stdout. The details of the exception go to stderr as ONE escaped line, written
 *   BEFORE the helper exits; a failure to write that line never delays the exit
 *   (exit 102; C-4, C-5, C-7).
 * Failure: never rejects to its caller; every path ends in process.exit.
 */
export async function helper(argv: string[], signal = new AbortController().signal): Promise<void> {
  let current: ParsedArgs | undefined;
  let faulted = false;
  let reportClaimed = false;
  let stdoutStarted = false;
  let stderrMonitor: StderrMonitor | undefined;
  let interruptedPromise: Promise<void> | undefined;
  let sessionRunning = false;
  let sessionDone: Promise<void> = Promise.resolve();
  let resolveSession: () => void = () => {};

  const exitNormal = (code: number): void => {
    if (!faulted) process.exit(code);
  };
  const writeAndExit = async (stream: Writable, text: string, code: number): Promise<void> => {
    if (!await writeText(stream, text)) process.exit(102);
    exitNormal(code);
  };
  const interruptedExit = (): Promise<void> => {
    interruptedPromise ??= (async (): Promise<void> => {
      if (stderrMonitor !== undefined) await stderrMonitor.settle();
      await writeLine(interrupted('interrupted before the command finished'));
      process.exit(102);
    })();
    return interruptedPromise;
  };

  const writeReport = async (
    command: 'check' | 'build',
    format: 'text' | 'json',
    diagnostics: Diagnostic[],
    error: boolean,
  ): Promise<number> => {
    if (signal.aborted) {
      await interruptedExit();
      return 102;
    }
    const sorted = sortDiagnostics(diagnostics);
    const outcome = outcomeOf(sorted, error);
    const text = format === 'json' ? renderJson(command, packageVersion(), outcome, sorted) : renderText(sorted);
    stdoutStarted = true;
    if (!await writeText(process.stdout, text)) {
      await writeLine(ioError('I/O fault: writing the report to stdout failed'));
      process.exit(102);
    }
    return outcome === 'pass' ? 100 : outcome === 'fail' ? 101 : 102;
  };

  const emitReport = async (
    command: 'check' | 'build',
    format: 'text' | 'json',
    initialDiagnostics: Diagnostic[],
    initialError: boolean,
  ): Promise<void> => {
    let diagnostics = initialDiagnostics;
    let error = initialError;
    if (stderrMonitor !== undefined) {
      await stderrMonitor.settle();
      if (stderrMonitor.failed) {
        diagnostics = [...diagnostics, ioError('I/O fault: writing to stderr failed')];
        error = true;
      }
    }
    if (faulted) return;
    if (signal.aborted) {
      await interruptedExit();
      return;
    }
    reportClaimed = true;
    const code = await writeReport(command, format, diagnostics, error);
    exitNormal(code);
  };

  const unexpected = async (reason: unknown): Promise<void> => {
    if (faulted) return;
    faulted = true;
    const session = current !== undefined && (current.kind === 'check' || current.kind === 'build')
      ? { command: current.kind, format: current.format }
      : undefined;
    if (session !== undefined && signal.aborted && stdoutStarted) process.exit(102);
    const owned = session !== undefined && !reportClaimed && !signal.aborted;
    if (owned) reportClaimed = true;
    try {
      await writeLine(internalError(`unexpected exception: ${escapeArg(reasonOf(reason), 128)}`));
      if (session !== undefined && signal.aborted && !stdoutStarted) {
        if (sessionRunning) await sessionDone;
        await interruptedExit();
        return;
      }
      if (owned && session !== undefined) {
        await writeReport(session.command, session.format, [internalError(`internal fault: ${reasonOf(reason)}`)], true);
      }
    } catch {
      // The terminal exit is required even when reporting the fault itself fails.
    } finally {
      process.exit(102);
    }
  };
  const onUnexpected = (reason: unknown): void => {
    void unexpected(reason);
  };
  process.on('uncaughtException', onUnexpected);
  process.on('unhandledRejection', onUnexpected);
  signal.addEventListener('abort', () => {
    if (current !== undefined && (current.kind === 'check' || current.kind === 'build') && stdoutStarted) process.exit(102);
  });

  try {
    const parsed = parseArgs(argv);
    current = parsed;
    if (parsed.kind === 'help') {
      await writeAndExit(process.stdout, USAGE, 100);
      return;
    }
    if (parsed.kind === 'version') {
      await writeAndExit(process.stdout, `${packageVersion()}\n`, 100);
      return;
    }
    if (parsed.kind === 'error') {
      await writeAndExit(process.stderr, `kumito: ${parsed.message}. ${ARG_USAGE}\n`, 102);
      return;
    }
    if (parsed.kind === 'dev') {
      try {
        const entry = await importEntry('dev') as Record<string, unknown>;
        if (typeof entry.runDev !== 'function') throw new Error('runDev is not exported as a function');
        const outcome = await entry.runDev(parsed.config, parsed.port, { signal });
        if (outcome !== 'pass' && outcome !== 'fail' && outcome !== 'error') throw new Error('runDev returned a malformed outcome');
        exitNormal(outcome === 'pass' ? 100 : outcome === 'fail' ? 101 : 102);
      } catch (error) {
        if (faulted) return;
        const diagnostic = internalError(`dev server is not available: ${escapeArg(reasonOf(error), 128)}`);
        await writeAndExit(process.stderr, renderLine(diagnostic), 102);
      }
      return;
    }

    let diagnostics: Diagnostic[] = [];
    let error = false;
    const loaded = loadConfig(parsed.config, process.cwd());
    if (loaded.kind === 'invalid') {
      diagnostics = loaded.diagnostics;
      error = true;
    } else if (loaded.kind === 'fault') {
      diagnostics = [loaded.diagnostic];
      error = true;
    } else {
      stderrMonitor = monitorStderr();
      try {
        if (!signal.aborted) {
          const entry = await importEntry('session') as Record<string, unknown>;
          if (!signal.aborted) {
            if (typeof entry.runSession !== 'function') throw new Error('runSession is not exported as a function');
            sessionDone = new Promise<void>((resolve) => {
              resolveSession = resolve;
            });
            sessionRunning = true;
            try {
              const result = await entry.runSession(parsed.kind, loaded.config, parsed.format, {
                configFile: loaded.configFile,
                signal,
              }) as SessionResult | null;
              if (result === null || typeof result !== 'object' || !Array.isArray(result.diagnostics) || typeof result.error !== 'boolean') {
                throw new Error('runSession returned a malformed result');
              }
              diagnostics = result.diagnostics;
              error = result.error;
            } finally {
              sessionRunning = false;
              resolveSession();
            }
          }
        }
      } catch (cause) {
        diagnostics = [internalError(`internal fault: ${reasonOf(cause)}`)];
        error = true;
      }
    }
    if (signal.aborted) {
      await interruptedExit();
      return;
    }
    await emitReport(parsed.kind, parsed.format, diagnostics, error);
  } catch (error) {
    await unexpected(error);
  }
}

if (import.meta.main) supervise(process.argv.slice(2));
