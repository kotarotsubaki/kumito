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
 *   `ioError('I/O fault: cannot read the config file <basename>: <code>')`
 *   (`kumito/io-error`), naming the existing file relative to its project root rather
 *   than using the typed path. The `statSync` taken immediately before the read is
 *   classified exactly like the read (same catch, same code set).
 * - L-4 (content): invalid UTF-8 -> one `config/invalid` ("not valid UTF-8"); a leading
 *   BOM is dropped and accepted (OQ-6); a JSONC defect -> one `config/invalid` whose
 *   message adds `line L, column C` (positionsOf), still with `locations: []` (SPEC-7).
 * - L-5 (validation): otherwise the result of validateConfig; a file-system error it
 *   throws (only genuine I/O failures; unresolvable targets such as ELOOP are already
 *   `config/invalid` per validate.ts V-5) becomes `ioError` (I/O fault); any other
 *   exception (a TypeError, a bug) becomes `internalError` (`kumito/internal`); see
 *   `validationFault`.
 * - L-7 (handoff): on success the result carries `configFile = { name, size, mtimeMs }`:
 *   `name` is the config file path relative to `config.projectRoot` with '/' separators
 *   (the project root is the file's own directory, so it is the file's basename);
 *   `size` and `mtimeMs` come from the one `statSync` taken immediately before the single
 *   read. The bytes are not handed over; the session must not open the file again (H-1).
 * - L-6 (failure guarantee): never throws for file-system or content problems; never
 *   writes output; never serializes the parsed value; reads the file at most once.
 */

import { readFileSync, statSync } from 'node:fs';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import type { Diagnostic, EffectiveConfig } from '../types.ts';
import { configInvalid, escapeArg, internalError, ioError } from './diagnostics.ts';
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

/*
 * Why: "validation threw" can be a real filesystem failure (the environment's fault) or a
 * bug in this tool; SPEC-31 gives them different IDs and the ID must not depend on
 * message text (REQ-002, REQ-003).
 * Contract: Pre: `error` is whatever `validateConfig` threw; `basename` is the config
 *   file's basename. Post: an `Error` whose `code` is a string matching /^E[A-Z0-9]+$/
 *   (errno style: EACCES, EIO, EMFILE; Node `ERR_*` codes do not match) gives
 *   `ioError('I/O fault: cannot validate the config file <basename>: <code>')`; anything
 *   else (a TypeError, a non-Error, an `ERR_*` code) gives
 *   `internalError('internal fault: cannot validate the config file <basename>: <reason>')`.
 *   Pure; never throws.
 */
export function validationFault(error: unknown, basename: string): Diagnostic {
  const code = error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined;
  if (typeof code === 'string' && /^E[A-Z0-9]+$/.test(code)) {
    return ioError(`I/O fault: cannot validate the config file ${basename}: ${code}`);
  }
  const reason = error instanceof Error ? error.message : String(error);
  return internalError(`internal fault: cannot validate the config file ${basename}: ${escapeArg(reason, 128)}`);
}

/*
 * Pre: `cwd` is an absolute directory path; `configArg` is the raw `--config` value
 *   (non-empty, as parseArgs guarantees) or undefined.
 * Post: exactly one of
 *   - { kind: 'ok', config, configFile }: a valid EffectiveConfig (validate.ts) and the
 *     L-7 `configFile` of the same successful call,
 *   - { kind: 'invalid', diagnostics }: one or more `config/invalid` (L-2, L-4, L-5),
 *   - { kind: 'fault', diagnostic }: one runtime diagnostic, `kumito/io-error` or
 *     `kumito/internal` (L-3, L-5).
 * Invariant: `EffectiveConfig` keeps exactly its existing keys (src/types.ts unchanged).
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
  | { kind: 'ok'; config: EffectiveConfig; configFile: ConfigFile }
  | { kind: 'invalid'; diagnostics: Diagnostic[] }
  | { kind: 'fault'; diagnostic: Diagnostic } {
  const name = configArg ?? 'kumito.config.jsonc';
  const absolute = resolve(cwd, name);
  const projectRoot = dirname(absolute);
  let bytes: Buffer;
  let configFile: ConfigFile;
  try {
    const stat = statSync(absolute);
    bytes = readFileSync(absolute);
    configFile = {
      name: relative(projectRoot, absolute).split(sep).join('/'),
      size: stat.size,
      mtimeMs: stat.mtimeMs,
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code ?? 'UNKNOWN';
    if (MISSING_CONFIG_ERROR_CODES.has(code)) {
      return { kind: 'invalid', diagnostics: [configInvalid(`config file not found: ${name}`)] };
    }
    return { kind: 'fault', diagnostic: ioError(`I/O fault: cannot read the config file ${basename(absolute)}: ${code}`) };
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
    const validated = validateConfig(parsed.value, projectRoot);
    if (validated.ok) return { kind: 'ok', config: validated.config, configFile };
    return { kind: 'invalid', diagnostics: validated.diagnostics };
  } catch (error) {
    return { kind: 'fault', diagnostic: validationFault(error, basename(absolute)) };
  }
}
