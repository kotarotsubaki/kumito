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
  throw new Error('Not implemented');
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
  options?: { execPath?: string },
): { interrupt(): void } {
  throw new Error('Not implemented');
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
export async function helper(argv: string[]): Promise<void> {
  throw new Error('Not implemented');
}
