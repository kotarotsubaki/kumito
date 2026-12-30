/*
 * Why: a stale approval must be visible after a comment, reason or target line changes.
 *
 * How: look up every configured approval among the (file, rule, reason, hash) values of all
 * valid disable comments of all sources, one per listed rule, as disable.ts matches them.
 *
 * Contract:
 * - AO-1 (post): one diagnostic per approval matching no valid comment on (file, rule,
 *   trimmed reason, hash), in array order, stage site, `locations: []`, the entry in
 *   `message`.
 * - AO-2: a matching approval is not an orphan when its target line has no violation or
 *   its rule is off (site/disable-unused reports the comment). Invalid comments and
 *   unscanned files match nothing.
 */

import type { Diagnostic, EffectiveConfig } from '../../types.ts';
import type { ValidDisable } from '../disable.ts';

/**
 * Pre: `config` is validated; `disables` holds the valid comments of every scanned file.
 * Post: AO-1, AO-2. Pure.
 */
export declare function orphanDiagnostics(config: EffectiveConfig, disables: ValidDisable[]): Diagnostic[];
