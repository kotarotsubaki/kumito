/*
 * Why: `check`/`build` must call the U5 build session and `dev` the U6 dev server,
 * which do not exist yet (REQ-022, OQ-3). The handoff lives in `config/` so U5/U6 can
 * import these types along the AGENTS.md direction (`session -> config`,
 * `dev -> config`); importing from `cli.ts` would reverse it.
 *
 * How: `importEntry` loads `../<kind>/index.<ext>` through a computed URL, so `tsc`
 * neither type-checks the absent module nor rewrites the specifier, and the same code
 * works from `src/` (type stripping, `.ts`) and `dist/` (compiled, `.js`).
 *
 * Contract (the interface U5/U6 implement; also written in the PR description):
 * - H-1 Session entry: module `src/session/index.ts` (built `dist/session/index.js`),
 *   named export `runSession(command: 'check' | 'build', config: EffectiveConfig,
 *   format: 'text' | 'json'): SessionResult | Promise<SessionResult>`.
 *   The session may write progress to stderr only; stdout belongs to the CLI. A stderr
 *   write that fails, awaited or not, also after runSession settled, makes the run an
 *   I/O fault (cli.ts C-6).
 * - H-2 Dev entry: module `src/dev/index.ts` (built `dist/dev/index.js`), named export
 *   `runDev(configArg: string | undefined, port: number):
 *   'pass' | 'fail' | 'error' | Promise<'pass' | 'fail' | 'error'>`. `configArg` is the
 *   `--config` value exactly as typed (undefined when absent); the working directory
 *   is `process.cwd()`; U6 loads and reloads the config with `loadConfig` itself.
 * - H-3 SessionResult: `error: true` marks a fault, a refused concurrent build or an
 *   input-change abort (exit 2). A `config/invalid` or `internal/fault` diagnostic also
 *   means `error`; otherwise the outcome is `fail` when any diagnostic exists, else
 *   `pass`. Diagnostics may come in any order; the CLI sorts them.
 * - H-4 The CLI (not this module) validates the entry: the export must be a function
 *   and its settled value must match H-1/H-2; absence, a throw or any other shape is an
 *   internal fault, never `pass` (REQ-022).
 */

import type { Diagnostic } from '../types.ts';

export type SessionResult = { diagnostics: Diagnostic[]; error: boolean };
export type ConfigFile = { name: string; size: number; mtimeMs: number };
export type SessionContext = { configFile: ConfigFile; signal: AbortSignal };
export type DevContext = { signal: AbortSignal };

/*
 * Pre: `kind` is 'session' or 'dev'.
 * Post: resolves to the namespace object of `new URL('../' + kind + '/index' + ext,
 *   import.meta.url)`, where `ext` is '.ts' when `import.meta.url` ends in '.ts', else
 *   '.js'. The namespace is returned unchecked (H-4 belongs to the caller).
 * Failure: rejects when the module is absent or throws while evaluating; nothing is
 *   written to stdout or stderr here. The caller turns the rejection into a fault.
 * Invariant: no state is kept between calls beyond Node's module cache.
 */
export async function importEntry(kind: 'session' | 'dev'): Promise<unknown> {
  const extension = import.meta.url.endsWith('.ts') ? '.ts' : '.js';
  return import(new URL(`../${kind}/index${extension}`, import.meta.url).href);
}
