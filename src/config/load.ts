/*
 * Why: Config lookup, the project root and every config failure must behave the same
 * for `check`, `build` and `dev` (U6 calls this too) (SPEC-3, SPEC-4, REQ-005).
 *
 * How: one path resolution, one read, a fatal UTF-8 decode, the iterative JSONC parser,
 * then validateConfig. Read errors are classified by error code through one exported
 * set, so the classification and its tests share it (OQ-10, C1-5).
 *
 * Contract:
 * - L-1 (lookup): the file is `path.resolve(cwd, configArg ?? 'kumito.config.jsonc')`;
 *   parent directories are never searched. The project root is its `path.dirname`,
 *   absolute and never realpath'd.
 * - L-2 (missing): a read error whose code is in MISSING_CONFIG_ERROR_CODES (ENOENT,
 *   ENOTDIR, EISDIR, ENAMETOOLONG, ELOOP, ERR_INVALID_ARG_VALUE; on Windows libuv maps the
 *   same situations to these codes) gives exactly one `config/invalid` with message
 *   `config file not found: <name>`, `<name>` being `configArg` exactly as typed (not
 *   normalized or resolved), or `kumito.config.jsonc` when absent. Never a fault.
 * - L-3 (unreadable): any other read error code (EACCES, EPERM, EIO, EMFILE, ...) gives
 *   `fault('I/O fault: cannot read the config file <basename>: <code>')`, naming the
 *   existing file relative to its project root rather than using the typed path.
 * - L-4 (content): invalid UTF-8 -> one `config/invalid` ("not valid UTF-8"); a leading
 *   BOM is dropped and accepted (OQ-6); a JSONC defect -> one `config/invalid` whose
 *   message adds `line L, column C` (positionsOf), still with `locations: []` (SPEC-7).
 * - L-5 (validation): otherwise the result of validateConfig; a file-system error it
 *   throws (only genuine I/O failures; unresolvable targets such as ELOOP are already
 *   `config/invalid` per validate.ts V-5) becomes a fault (I/O fault).
 * - L-6 (failure guarantee): never throws for file-system or content problems; never
 *   writes output; never serializes the parsed value; reads the file at most once.
 */

import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import type { Diagnostic, EffectiveConfig } from '../types.ts';
import { configInvalid, fault } from './diagnostics.ts';
import type { ConfigFile } from './handoff.ts';
import { parseJsonc } from './jsonc.ts';
import { positionsOf } from './position.ts';
import { validateConfig } from './validate.ts';

/* Error codes that mean "no config file exists or can be reached at that name" (L-2). */
export const MISSING_CONFIG_ERROR_CODES: ReadonlySet<string> = new Set<string>([
  'ENOENT',
  'ENOTDIR',
  'EISDIR',
  'ENAMETOOLONG',
  'ELOOP',
  'ERR_INVALID_ARG_VALUE',
]);

export function validationFault(error: unknown, basename: string): Diagnostic {
  throw new Error('Not implemented');
}

/*
 * Pre: `cwd` is an absolute directory path; `configArg` is the raw `--config` value
 *   (non-empty, as parseArgs guarantees) or undefined.
 * Post: exactly one of
 *   - { kind: 'ok', config }: a valid EffectiveConfig (validate.ts),
 *   - { kind: 'invalid', diagnostics }: one or more `config/invalid` (L-2, L-4, L-5),
 *   - { kind: 'fault', diagnostic }: one `internal/fault` (L-3, L-5).
 * Failure: L-6.
 */
export function loadConfig(
  configArg: string | undefined,
  cwd: string,
):
  | { kind: 'ok'; config: EffectiveConfig; configFile: ConfigFile }
  | { kind: 'invalid'; diagnostics: Diagnostic[] }
  | { kind: 'fault'; diagnostic: Diagnostic };
export function loadConfig(
  configArg: string | undefined,
  cwd: string,
):
  | { kind: 'ok'; config: EffectiveConfig }
  | { kind: 'invalid'; diagnostics: Diagnostic[] }
  | { kind: 'fault'; diagnostic: Diagnostic } {
  const name = configArg ?? 'kumito.config.jsonc';
  const absolute = resolve(cwd, name);
  let bytes: Buffer;
  try {
    bytes = readFileSync(absolute);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code ?? 'UNKNOWN';
    if (MISSING_CONFIG_ERROR_CODES.has(code)) {
      return { kind: 'invalid', diagnostics: [configInvalid(`config file not found: ${name}`)] };
    }
    return { kind: 'fault', diagnostic: fault(`I/O fault: cannot read the config file ${basename(absolute)}: ${code}`) };
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { kind: 'invalid', diagnostics: [configInvalid('config file is not valid UTF-8')] };
  }
  const parsed = parseJsonc(text);
  if (!parsed.ok) {
    const position = positionsOf(text)(parsed.offset);
    return {
      kind: 'invalid',
      diagnostics: [configInvalid(`${parsed.message} at line ${position.line}, column ${position.column}`)],
    };
  }
  try {
    const validated = validateConfig(parsed.value, dirname(absolute));
    if (validated.ok) return { kind: 'ok', config: validated.config };
    return { kind: 'invalid', diagnostics: validated.diagnostics };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code ?? 'UNKNOWN';
    return { kind: 'fault', diagnostic: fault(`I/O fault: cannot validate the config file ${basename(absolute)}: ${code}`) };
  }
}
