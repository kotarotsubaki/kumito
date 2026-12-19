/*
 * Why: Every command reports through one diagnostics model. The report must be
 * byte-deterministic whatever order diagnostics were produced in (SPEC-9, TEST-7),
 * its outcome must agree with the exit code (SPEC-5/6), and its JSON and text forms
 * are a public contract read by tools and by an AI (SPEC-7, SPEC-10).
 *
 * How: Pure functions over Diagnostic values: a total order, an outcome mapping, two
 * renderers that rebuild every object in contract key order (so producer extras never
 * leak), constructors for config errors and faults, and an argv echo escaper.
 *
 * Contract (shared by all functions below):
 * - D-1 (purity): inputs are never mutated; no I/O; same input -> same output bytes.
 * - D-2 (fault id): faults use ruleId `internal/fault`, stage `runtime`, no locations.
 *   It is a diagnostic id, not a catalog rule (OQ-1; reported on #3 as a gap).
 */

import type { Diagnostic } from '../types.ts';

/*
 * Post: negative / 0 / positive as `a` sorts before / equal to / after `b` in Unicode
 * code point order (not UTF-16 unit order): '\u{FF5E}' < '\u{1F600}'. A lone surrogate
 * compares as its own code unit value. 0 only for equal strings.
 */
export function compareCodePoints(a: string, b: string): number {
  const left = a[Symbol.iterator]();
  const right = b[Symbol.iterator]();
  while (true) {
    const aNext = left.next();
    const bNext = right.next();
    if (aNext.done || bNext.done) {
      if (aNext.done && bNext.done) return 0;
      return aNext.done ? -1 : 1;
    }
    const aPoint = aNext.value.codePointAt(0) as number;
    const bPoint = bNext.value.codePointAt(0) as number;
    if (aPoint !== bPoint) return aPoint < bPoint ? -1 : 1;
  }
}

function compareNumbers(a: number, b: number): number {
  return a === b ? 0 : a < b ? -1 : 1;
}

function compareNullable(a: string | null, b: string | null): number {
  if (a === null || b === null) {
    if (a === b) return 0;
    return a === null ? -1 : 1;
  }
  return compareCodePoints(a, b);
}

function compareLocations(a: Diagnostic['locations'][number], b: Diagnostic['locations'][number]): number {
  let result = compareCodePoints(a.file, b.file);
  if (result !== 0) return result;
  result = compareNumbers(a.start.line, b.start.line);
  if (result !== 0) return result;
  result = compareNumbers(a.start.column, b.start.column);
  if (result !== 0) return result;
  result = compareNumbers(a.end.line, b.end.line);
  if (result !== 0) return result;
  return compareNumbers(a.end.column, b.end.column);
}

/*
 * Post (SPEC-9, REQ-017): a total order. Keys, in order, strings by compareCodePoints:
 *   1. first location `file` (a diagnostic without locations sorts first)
 *   2. first location start.line, 3. start.column, 4. ruleId, 5. message,
 *   6. first location end.line, 7. end.column,
 *   8. second and later locations pairwise by file, start.line, start.column,
 *      end.line, end.column; when all compared keys tie, the shorter list first,
 *   9. tie-breaks: severity, stage, actual, expected, fix (null before any string),
 *      approval (absent first, then file, rule, reason, hash).
 * Invariant: returns 0 only for diagnostics equal in every field above, so the sorted
 *   output never depends on production order.
 */
export function compareDiagnostics(a: Diagnostic, b: Diagnostic): number {
  const aFirst = a.locations[0];
  const bFirst = b.locations[0];
  let result = 0;
  if (aFirst === undefined || bFirst === undefined) {
    if (aFirst !== bFirst) return aFirst === undefined ? -1 : 1;
  } else {
    result = compareCodePoints(aFirst.file, bFirst.file);
    if (result !== 0) return result;
    result = compareNumbers(aFirst.start.line, bFirst.start.line);
    if (result !== 0) return result;
    result = compareNumbers(aFirst.start.column, bFirst.start.column);
    if (result !== 0) return result;
  }
  result = compareCodePoints(a.ruleId, b.ruleId);
  if (result !== 0) return result;
  result = compareCodePoints(a.message, b.message);
  if (result !== 0) return result;
  if (aFirst !== undefined && bFirst !== undefined) {
    result = compareNumbers(aFirst.end.line, bFirst.end.line);
    if (result !== 0) return result;
    result = compareNumbers(aFirst.end.column, bFirst.end.column);
    if (result !== 0) return result;
  }
  const common = Math.min(a.locations.length, b.locations.length);
  for (let i = 1; i < common; i += 1) {
    result = compareLocations(a.locations[i] as Diagnostic['locations'][number], b.locations[i] as Diagnostic['locations'][number]);
    if (result !== 0) return result;
  }
  result = compareNumbers(a.locations.length, b.locations.length);
  if (result !== 0) return result;
  result = compareCodePoints(a.severity, b.severity);
  if (result !== 0) return result;
  result = compareCodePoints(a.stage, b.stage);
  if (result !== 0) return result;
  result = compareNullable(a.actual, b.actual);
  if (result !== 0) return result;
  result = compareNullable(a.expected, b.expected);
  if (result !== 0) return result;
  result = compareNullable(a.fix, b.fix);
  if (result !== 0) return result;
  if (a.approval === undefined || b.approval === undefined) {
    if (a.approval === b.approval) return 0;
    return a.approval === undefined ? -1 : 1;
  }
  for (const key of ['file', 'rule', 'reason', 'hash'] as const) {
    result = compareCodePoints(a.approval[key], b.approval[key]);
    if (result !== 0) return result;
  }
  return 0;
}

/* Post: a new array sorted by compareDiagnostics; `list` itself is unchanged (D-1). */
export function sortDiagnostics(list: Diagnostic[]): Diagnostic[] {
  return [...list].sort(compareDiagnostics);
}

/*
 * Why: every runtime fault (SPEC-31 `kumito/*` IDs) must end the command with exit 2
 * even when a session forgets to set `SessionResult.error`; deriving that from the
 * diagnostic's stage keeps the rule in one place.
 * Post (SPEC-5/6, SPEC-31, REQ-005): 'error' when `error` is true, or any diagnostic has
 * ruleId `config/invalid`, or any diagnostic has stage `runtime`; else 'fail' when any
 * diagnostic exists (severity `error` or `pending-approval`); else 'pass'. So a runtime
 * diagnostic gives 'error' (exit 2) even with `error: false`. The CLI maps
 * pass/fail/error one-to-one to exit 0/1/2. Pure; never throws.
 */
export function outcomeOf(diagnostics: Diagnostic[], error: boolean): 'pass' | 'fail' | 'error' {
  if (error || diagnostics.some((d) => d.ruleId === 'config/invalid' || d.ruleId === 'internal/fault')) return 'error';
  return diagnostics.length === 0 ? 'pass' : 'fail';
}

/*
 * Pre: `sortedDiagnostics` is already sorted (sortDiagnostics); `version` is the
 *   package.json version read at run time.
 * Post (SPEC-7, REQ-014): returns exactly `JSON.stringify(value, null, 2) + '\n'` for one
 *   value with keys in this order: schemaVersion (1), tool ('kumito'), version, command,
 *   result (= outcome), summary { errors, pendingApprovals } (counts by severity),
 *   diagnostics. Each diagnostic is rebuilt as ruleId, severity, stage, message,
 *   locations [{ file, start { line, column }, end { line, column } }], actual,
 *   expected, fix, and `approval { file, rule, reason, hash }` only when severity is
 *   'pending-approval'. Keys outside this list are never emitted.
 */
export function renderJson(
  command: 'check' | 'build',
  version: string,
  outcome: 'pass' | 'fail' | 'error',
  sortedDiagnostics: Diagnostic[],
): string {
  const diagnostics = sortedDiagnostics.map((d) => ({
    ruleId: d.ruleId,
    severity: d.severity,
    stage: d.stage,
    message: d.message,
    locations: d.locations.map((location) => ({
      file: location.file,
      start: { line: location.start.line, column: location.start.column },
      end: { line: location.end.line, column: location.end.column },
    })),
    actual: d.actual,
    expected: d.expected,
    fix: d.fix,
    ...(d.severity === 'pending-approval' && d.approval !== undefined
      ? {
          approval: {
            file: d.approval.file,
            rule: d.approval.rule,
            reason: d.approval.reason,
            hash: d.approval.hash,
          },
        }
      : {}),
  }));
  const errors = sortedDiagnostics.filter((d) => d.severity === 'error').length;
  const value = {
    schemaVersion: 1,
    tool: 'kumito',
    version,
    command,
    result: outcome,
    summary: { errors, pendingApprovals: sortedDiagnostics.length - errors },
    diagnostics,
  };
  return `${JSON.stringify(value, null, 2)}\n`;
}

/*
 * Pre: `sortedDiagnostics` is already sorted.
 * Post (SPEC-10, REQ-015): per diagnostic one record line
 *   `<file>:<line>:<column> <severity> <ruleId> <message>` from the first location, or
 *   `kumito: <severity> <ruleId> <message>` without one; then, only for non-null values
 *   and in this order, `  expected: …`, `  actual: …`, `  fix: …`. The last line is
 *   always `N errors, M pending approvals` (counts by severity, fixed wording, also for
 *   0). Every line ends with '\n'.
 * Invariant (OQ-7): CR, LF, U+2028 and U+2029 inside file, message, expected, actual and
 *   fix are written as `\r`, `\n`, `\u2028`, `\u2029`, so a value never adds or splits a
 *   line.
 */
export function renderText(sortedDiagnostics: Diagnostic[]): string {
  const escape = (value: string): string =>
    value.replaceAll('\r', '\\r').replaceAll('\n', '\\n').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  const lines: string[] = [];
  let errors = 0;
  let pending = 0;
  for (const d of sortedDiagnostics) {
    if (d.severity === 'error') errors += 1;
    else pending += 1;
    const first = d.locations[0];
    lines.push(
      first === undefined
        ? `kumito: ${d.severity} ${d.ruleId} ${escape(d.message)}`
        : `${escape(first.file)}:${first.start.line}:${first.start.column} ${d.severity} ${d.ruleId} ${escape(d.message)}`,
    );
    if (d.expected !== null) lines.push(`  expected: ${escape(d.expected)}`);
    if (d.actual !== null) lines.push(`  actual: ${escape(d.actual)}`);
    if (d.fix !== null) lines.push(`  fix: ${escape(d.fix)}`);
  }
  lines.push(`${errors} errors, ${pending} pending approvals`);
  return `${lines.join('\n')}\n`;
}

/*
 * Why: the argument-error line echoes an untrusted argv token and must stay one short
 *   line (REQ-003), so it can neither split nor fill a pipe on its own.
 * Pre: `max` is a positive integer.
 * Post: `value` cut to at most `max` code points (with '…' appended when cut), then
 *   JSON.stringify'd (escaping C0 controls, '"', '\' and lone surrogates), with
 *   U+007F–U+009F, U+2028 and U+2029 additionally written as `\uXXXX`.
 * Invariant: for every input the result contains no line terminator or control
 *   character and is at most `6 * max + 3` UTF-16 units long.
 */
export function escapeArg(value: string, max: number): string {
  const characters: string[] = [];
  let truncated = false;
  for (const character of value) {
    if (characters.length === max) {
      truncated = true;
      break;
    }
    characters.push(character);
  }
  const cut = characters.join('') + (truncated ? '…' : '');
  return JSON.stringify(cut).replace(/[\u007f-\u009f\u2028\u2029]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/*
 * Post (REQ-011): { ruleId: 'config/invalid', severity: 'error', stage: 'config',
 *   message, locations: [], actual, expected, fix }, each omitted argument as null.
 *   Callers start `message` with the key path (e.g. `globalCss[0]`).
 */
export function configInvalid(
  message: string,
  actual?: string | null,
  expected?: string | null,
  fix?: string | null,
): Diagnostic {
  return {
    ruleId: 'config/invalid',
    severity: 'error',
    stage: 'config',
    message,
    locations: [],
    actual: actual ?? null,
    expected: expected ?? null,
    fix: fix ?? null,
  };
}

/*
 * Transitional (REQ-001): removed by the implementation step; call sites move to
 * ioError / internalError by cause, never by a global rename.
 * Post (REQ-019, D-2): { ruleId: 'internal/fault', severity: 'error', stage: 'runtime',
 *   message, locations: [], actual: null, expected: null, fix: null }.
 *   Callers start `message` with 'I/O fault: ' or 'internal fault: '.
 */
export function fault(message: string): Diagnostic {
  return {
    ruleId: 'internal/fault',
    severity: 'error',
    stage: 'runtime',
    message,
    locations: [],
    actual: null,
    expected: null,
    fix: null,
  };
}

/*
 * Why: SPEC-31 gives runtime faults distinct IDs so an AI reading the output can tell "the
 * environment failed" from "the tool is wrong" from "the user stopped it". The caller
 * knows the cause at the place of failure, so the ID is chosen by picking the
 * constructor; it is never derived from message text (REQ-001 to REQ-004). These three
 * constructors replace `fault()` (`internal/fault` is removed).
 *
 * Contract (shared by ioError, internalError and interrupted):
 * - Pre: `message` is one line of text (callers start it with 'I/O fault: ' or
 *   'internal fault: ' where the old text fits; existing message texts are kept).
 * - Post: { ruleId, severity: 'error', stage: 'runtime', message, locations: [],
 *   actual: null, expected: null, fix: null } with ruleId `kumito/io-error`,
 *   `kumito/internal` and `kumito/interrupted` respectively. A new object per call.
 * - Failure: none; pure, never throws.
 * - ioError: the configuration file cannot be read (other than "not found"), a
 *   filesystem failure during configuration validation, a failed write to stderr or
 *   stdout. internalError: a missing session/dev entry, a failed import, an export that
 *   is not a function, a malformed returned value, any unexpected exception or
 *   rejection (also a non-filesystem exception during validation). interrupted: Ctrl+C
 *   or SIGTERM ended the command before the report started (cli.ts C-2 exception).
 */
export function ioError(message: string): Diagnostic {
  throw new Error('Not implemented');
}

export function internalError(message: string): Diagnostic {
  throw new Error('Not implemented');
}

export function interrupted(message: string): Diagnostic {
  throw new Error('Not implemented');
}

/*
 * Why: a stderr line for a fault that has no report (dev, an interruption, a failed
 * report) must have the same shape as one line of `renderText`, without inventing a
 * second format (SPEC-10); the `N errors, M pending approvals` summary belongs to a
 * report, not to a single line.
 * How: shares the module-level escape of `renderText`, so `renderText` stays byte-identical.
 * Contract: Post: `kumito: <severity> <ruleId> <escaped message>\n`, the SPEC-10 form of
 * a diagnostic without a position, exactly one line, no summary line; CR, LF, U+2028 and
 * U+2029 in `message` are escaped, never raw. Pure; never throws for a well-formed
 * Diagnostic.
 */
export function renderLine(d: Diagnostic): string {
  throw new Error('Not implemented');
}
