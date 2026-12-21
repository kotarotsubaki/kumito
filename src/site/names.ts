/*
 * Why: Source names become URLs and output paths, so invalid or non-portable names must
 * be diagnosed before routes are computed (SPEC-14, REQ-003 to REQ-005).
 *
 * How: Three independent pure checks over one entry. Neither rule suppresses another; an
 * entry may get any combination of them.
 *
 * Contract:
 * - N-1 (files/name-chars): skipped when `base` starts with `_` (owner decision).
 *   A folder is judged by its whole name, except a group folder outside the root
 *   `_parts`, which is judged by its inner part; any `.` in a folder name violates, so
 *   `v1.0`, `()`, `(Docs)` and `_parts/(g)` fail. A file or link is split by
 *   `splitName`: the name must match `^[a-z0-9]+(-[a-z0-9]+)*$` and, when a `.` is
 *   present, the extension must match `^[a-z0-9]+$` (non-empty). A link is judged by its
 *   own name like a file, since its target is unknown. At most one per entry; `actual`
 *   is `base`.
 * - N-2 (files/windows-reserved): every entry, `_` names and group folders included. The
 *   stem (whole name for a folder, text before the last `.` otherwise) matched against
 *   `/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i` (ASCII folding only), or, independently,
 *   `base` ending in `.` or U+0020 only (tab, U+00A0, U+3000 do not count). At most one
 *   per entry even when both hold; `actual` is `base`.
 * - N-3 (files/reserved-dir): `base` starts with `_`, except a folder at depth 1 named
 *   exactly `_parts`. Entries below a reported folder are judged on their own; `actual`
 *   is the srcDir-relative path.
 * - N-4 (anchor): every diagnostic has stage `source` and one location, `fileLoc` of the
 *   entry's own path (REQ-016).
 */

import { escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig } from '../types.ts';
import { EXPECTED, fileLoc, isGroup, splitName, underRootParts, violation, type Entry } from './model.ts';

const GRAMMAR = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EXTENSION = /^[a-z0-9]+$/;
const WINDOWS = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Pre: `entry` is a listed, non-ignored entry (M-1); `junkMatched` is true only for a
 * regular file that classify.isJunkMatched accepted, never for a folder or link (REQ-007).
 * Post: `[]` when `junkMatched`; otherwise the N-1 to N-3 diagnostics in the order
 * name-chars, windows-reserved, reserved-dir. Pure; never throws for any string `base`.
 */
export function nameDiagnostics(
  config: EffectiveConfig,
  entry: Entry,
  junkMatched: boolean,
): Diagnostic[] {
  if (junkMatched && entry.type === 'file') return [];
  const diagnostics: Diagnostic[] = [];
  const location = fileLoc(config, entry.path);
  const escaped = escapeArg(entry.path, 128);
  let validName = true;
  if (!entry.base.startsWith('_')) {
    if (entry.type === 'dir') {
      const candidate = isGroup(entry.base) && !underRootParts(entry.path)
        ? entry.base.slice(1, -1)
        : entry.base;
      validName = GRAMMAR.test(candidate);
    } else {
      const { name, ext } = splitName(entry.base);
      validName = GRAMMAR.test(name) && (!entry.base.includes('.') || EXTENSION.test(ext));
    }
  }
  if (!validName) {
    diagnostics.push(violation(
      'files/name-chars', 'source', [location], entry.base, EXPECTED['files/name-chars'],
      `Invalid source name: ${escaped}`, null,
    ));
  }
  const stem = entry.type === 'dir' ? entry.base : splitName(entry.base).name;
  if (WINDOWS.test(stem) || /[. ]$/.test(entry.base)) {
    diagnostics.push(violation(
      'files/windows-reserved', 'source', [location], entry.base, EXPECTED['files/windows-reserved'],
      `Windows-reserved source name: ${escaped}`, null,
    ));
  }
  const rootParts = entry.type === 'dir' && entry.path === entry.base && entry.base === '_parts';
  if (entry.base.startsWith('_') && !rootParts) {
    diagnostics.push(violation(
      'files/reserved-dir', 'source', [location], entry.path, EXPECTED['files/reserved-dir'],
      `Reserved source name: ${escaped}`, null,
    ));
  }
  return diagnostics;
}
