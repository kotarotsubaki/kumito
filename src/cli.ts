#!/usr/bin/env node
/*
 * Why: `kumito` is read by humans and by an AI that fixes the source from its output, so
 * arguments, reports and exit codes are a strict public contract (SPEC-2, SPEC-5 to
 * SPEC-7, SPEC-10). Ctrl+C must end the command with exit 2 promptly even while a write
 * to an unread pipe is blocked, on every CI platform; Windows pipe writes can be
 * synchronous, so a single process cannot guarantee that (REQ-018).
 *
 * How: two processes.
 * - The supervisor (the process the user starts) installs the SIGINT handler first,
 *   spawns one helper Node process with inherited stdio, and only maps the helper's exit
 *   to its own. It never writes to stdout or stderr, so nothing can block its handler.
 * - The helper parses arguments, loads the config, calls the U5 session or U6 dev entry
 *   (src/config/handoff.ts) and writes the single report or line.
 * The helper is started as `node --input-type=module --eval <HELPER> -- <cli URL>
 * ...argv`; no marker option or environment variable selects it.
 *
 * Exit protocol: the helper exits 100/101/102 for outcome pass/fail/error; the
 * supervisor maps them to 0/1/2, and any other helper code or a signal to 2.
 *
 * Handoff (U5/U6 implement this; details in src/config/handoff.ts H-1 to H-4):
 * - `check`/`build`: `runSession(command, effectiveConfig, format)` exported from
 *   `src/session/index.ts` (`dist/session/index.js`), returning
 *   `{ diagnostics: Diagnostic[], error: boolean }` or a promise of it.
 * - `dev`: `runDev(configArgAsTyped | undefined, port)` exported from `src/dev/index.ts`
 *   (`dist/dev/index.js`), returning 'pass' | 'fail' | 'error' or a promise of it.
 * - An absent entry, a non-function export, a throw or a malformed result is an
 *   internal fault (exit 2), never `pass` (REQ-022).
 *
 * Invariants:
 * - C-1: importing this module has no side effect; only `import.meta.main` runs
 *   `supervise(process.argv.slice(2))`.
 * - C-2: the exit code and `result` always agree: pass/fail/error <-> 0/1/2. A report with
 *   `result: "pass"` is never followed by exit 2; a failed write is never followed by 0.
 * - C-3: stdout receives at most one report; with `--format json` at most one JSON value
 *   (possibly cut off by Ctrl+C), never a second one. Progress and details go to stderr.
 * - C-4: argument errors, help, version and every `dev` path never print JSON on stdout.
 * - C-5: no raw stack trace is ever written to stdout.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { Writable } from 'node:stream';
import { escapeArg, fault, outcomeOf, renderJson, renderText, sortDiagnostics } from './config/diagnostics.ts';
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
const HELPER = `
const [url, ...argv] = process.argv.slice(1);
try {
  const cli = await import(url);
  await cli.helper(argv);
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

async function writeAndExit(stream: Writable, text: string, code: number): Promise<void> {
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = (failed: boolean): void => {
      if (settled) return;
      settled = true;
      stream.off('error', onError);
      process.exit(failed ? 102 : code);
      resolve();
    };
    const onError = (): void => done(true);
    stream.once('error', onError);
    try {
      stream.write(text, (error?: Error | null) => done(error !== undefined && error !== null));
    } catch {
      done(true);
    }
  });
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
 * The process the user starts (REQ-018).
 * Pre: called once per process; `options.execPath` exists for tests only (a missing path
 *   simulates a helper that cannot start); the shipped entry passes none.
 * Post: the SIGINT handler is installed before the helper is spawned with
 *   `spawn(execPath ?? process.execPath, ['--input-type=module', '--eval', HELPER, '--',
 *   import.meta.url, ...argv], { stdio: 'inherit', windowsHide: true })`. On helper exit:
 *   100/101/102 -> process.exit(0/1/2); any other code or a signal -> process.exit(2).
 *   Returns `{ interrupt }`, the same function the SIGINT handler runs.
 * interrupt(): idempotent; kills the helper with SIGKILL (TerminateProcess on Windows,
 *   effective while it is blocked in a write) and calls process.exit(2) at once without
 *   waiting for the helper.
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
    try {
      child?.kill('SIGKILL');
    } finally {
      process.exit(2);
    }
  };
  process.once('SIGINT', interrupt);
  try {
    child = spawn(
      options?.execPath ?? process.execPath,
      ['--input-type=module', '--eval', HELPER, '--', import.meta.url, ...argv],
      { stdio: 'inherit', windowsHide: true },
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
 * Runs in the helper process; installs no SIGINT handler (the supervisor kills it).
 * Write discipline: every stdout/stderr write is one `write(text, callback)`, and
 * process.exit(code) runs only after that callback ran or the stream emitted 'error', so
 * no output is cut off by an early exit. A failed write (an 'error' event such as EPIPE,
 * or a callback error) on any path (help, version, argument error, dev line, report)
 * makes the exit 102, overriding 100/101, and nothing more is written to that stream
 * (SPEC-6 I/O fault, S1-6). Waiting for the callback never delays Ctrl+C: the
 * supervisor kills the helper whatever it is waiting for.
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
 *   outcome error, session not called. ok -> importEntry('session') and
 *   `await runSession(command, config, format)`; any H-4 violation -> one
 *   `internal fault: ...` diagnostic, outcome error.
 *   C-6 stderr settle (REQ-019, S2-1, S1-5): a `process.stderr` 'error' listener,
 *   installed at startup, records failures (and keeps a broken stderr from crashing the
 *   helper). Guarantees, whatever technique is used:
 *   - every stderr write the run attempted, awaited by the session or not, including
 *     one issued or failing after runSession settled (a delayed callback, a late write
 *     while the report is backpressured), is settled against the outcome: a failed one
 *     adds `fault('I/O fault: writing to stderr failed')`, the outcome becomes error, and
 *     the exit is never 100/101;
 *   - the outcome and the report agree (C-2): a complete pass/fail report is never
 *     followed by 102 because of stderr; a failed stderr write yields an `error` report
 *     or no report, with exit 102 (REQ-019);
 *   - only attempted writes count: the helper writes no probe to stderr, and a closed
 *     stderr that nothing wrote to never turns a passing run into a fault (exit 100);
 *   - at most one report, and Ctrl+C stays prompt while writes settle (supervisor kill).
 *   The technique is the implementer's and is recorded in the PR; one probe write plus a
 *   single setImmediate turn is known not to meet these guarantees.
 *   Report: sortDiagnostics, renderJson/renderText per --format, one stdout write whose
 *   callback is awaited, exit 100/101/102 from outcomeOf. At most one report
 *   (`reportStarted`). A stdout error (EPIPE, ...) or callback error -> exit 102 and
 *   nothing more on stdout.
 * - dev: importEntry('dev') and `await runDev(config, port)`, outcome mapped to
 *   100/101/102. Absence, a throw or another value -> one stderr line
 *   `kumito: dev server is not available: <escaped reason>`, 102. Never JSON on stdout.
 * - Unexpected exception (top-level try, uncaughtException, unhandledRejection): for
 *   check/build before the report started, one report in that --format with one
 *   internal fault and outcome error; on every other path nothing on stdout. Details go
 *   to stderr as one escaped line; exit 102 (C-4, C-5).
 * Failure: never rejects to its caller; every path ends in process.exit.
 */
export async function helper(argv: string[], signal?: AbortSignal): Promise<void> {
  let current: ParsedArgs | undefined;
  let reportStarted = false;
  let stderrMonitor: StderrMonitor | undefined;

  const emitReport = async (
    command: 'check' | 'build',
    initialDiagnostics: Diagnostic[],
    initialError: boolean,
  ): Promise<void> => {
    let diagnostics = initialDiagnostics;
    let error = initialError;
    if (stderrMonitor !== undefined) {
      await stderrMonitor.settle();
      if (stderrMonitor.failed) {
        diagnostics = [...diagnostics, fault('I/O fault: writing to stderr failed')];
        error = true;
      }
    }
    const sorted = sortDiagnostics(diagnostics);
    const outcome = outcomeOf(sorted, error);
    const text = command === 'check' || command === 'build'
      ? current !== undefined && (current.kind === 'check' || current.kind === 'build') && current.format === 'json'
        ? renderJson(command, packageVersion(), outcome, sorted)
        : renderText(sorted)
      : renderText(sorted);
    await writeAndExit(process.stdout, text, outcome === 'pass' ? 100 : outcome === 'fail' ? 101 : 102);
  };

  const unexpected = (reason: unknown): void => {
    if (reportStarted) return;
    if (current !== undefined && (current.kind === 'check' || current.kind === 'build')) {
      reportStarted = true;
      void emitReport(current.kind, [fault(`internal fault: ${reasonOf(reason)}`)], true).catch(() => process.exit(102));
      return;
    }
    process.exit(102);
  };
  process.on('uncaughtException', unexpected);
  process.on('unhandledRejection', unexpected);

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
        const outcome = await entry.runDev(parsed.config, parsed.port);
        if (outcome !== 'pass' && outcome !== 'fail' && outcome !== 'error') throw new Error('runDev returned a malformed outcome');
        process.exit(outcome === 'pass' ? 100 : outcome === 'fail' ? 101 : 102);
      } catch (error) {
        await writeAndExit(process.stderr, `kumito: dev server is not available: ${escapeArg(reasonOf(error), 128)}\n`, 102);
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
        const entry = await importEntry('session') as Record<string, unknown>;
        if (typeof entry.runSession !== 'function') throw new Error('runSession is not exported as a function');
        const result = await entry.runSession(parsed.kind, loaded.config, parsed.format) as SessionResult | null;
        if (result === null || typeof result !== 'object' || !Array.isArray(result.diagnostics) || typeof result.error !== 'boolean') {
          throw new Error('runSession returned a malformed result');
        }
        diagnostics = result.diagnostics;
        error = result.error;
      } catch (cause) {
        diagnostics = [fault(`internal fault: ${reasonOf(cause)}`)];
        error = true;
      }
    }
    if (reportStarted) return;
    reportStarted = true;
    await emitReport(parsed.kind, diagnostics, error);
  } catch (error) {
    unexpected(error);
  }
}

if (import.meta.main) supervise(process.argv.slice(2));
