/*
 * Why: U3, U4 and U5 need one deterministic SiteModel and all U2 diagnostics before
 * composition or output begins (SPEC-13 to SPEC-20, REQ-001, REQ-018).
 *
 * How: walk -> (faults short-circuit) -> names and files/symlink per entry -> classify
 * (then sort files) -> ownership -> layouts -> routes, inside one try/catch that is the
 * runtime-fault boundary. Sequential awaits only, so I/O order is stable.
 *
 * Contract:
 * - S-1 (pre): `config` comes from a successful loadConfig and `configFileName` is the
 *   `configFile.name` of the same call.
 * - S-2 (post, success): `site.files` holds exactly the regular files found, sorted by
 *   compareCodePoints of path; `diagnostics` holds only the 13 U2 rule IDs, severity
 *   `error`, catalog stages, in production order (the CLI sorts). Every link gets exactly
 *   one files/symlink at its own path and is subject to the name rules; links are never
 *   junk-matched (REQ-007).
 * - S-3 (fault short-circuit, REQ-018): if the walk recorded any kumito/io-error, the
 *   result is `{ files: [], layoutsFor: () => [] }` plus those faults only; no rule is
 *   judged on a partial tree. Outcome `error`.
 * - S-4 (failure guarantee): never rejects. A caught error whose `code` matches
 *   `/^E[A-Z0-9]+$/` gives one `ioError('I/O fault: …')`; any other gives one
 *   `internalError('internal fault: ' + escapeArg(reason, 128))`; either with the empty
 *   site of S-3. The ID is chosen at the failure site, never from message text.
 * - S-5 (side effects): reads srcDir only; never opens or stats configFileName (it is
 *   only a location `file`); writes nothing to the file system, stdout or stderr;
 *   installs no signal handler; never calls process.exit; keeps no state between calls,
 *   so a second call reads every file again (REQ-017).
 * - S-6 (non-goals): no basePath, no rule-level resolution beyond the files/junk
 *   exemption, no llms.txt reservation, no abort handling (U5 owns signals).
 */

import type { Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';

export type SiteResult = {
  site: SiteModel;
  diagnostics: Diagnostic[];
};

/** The single U2 entry (REQ-001). See S-1 to S-6. */
export async function resolveSite(
  config: EffectiveConfig,
  configFileName: string,
): Promise<SiteResult> {
  throw new Error('Not implemented');
}
