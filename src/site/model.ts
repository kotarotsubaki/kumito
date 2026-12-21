/*
 * Why: Every site-resolution stage must share one vocabulary for entries, paths and
 * diagnostics, so that a rule's location, stage and expected text cannot drift between
 * files (SPEC-13 to SPEC-20, REQ-001, REQ-016).
 *
 * How: Pure helpers over srcDir-relative `/`-separated paths and the frozen shared types.
 * EXPECTED holds each rule's catalog `spec.expected`, normalized once here: a catalog
 * text that is a quoted literal (`'…'.`) becomes the text inside the quotes, so
 * `files/parts-content` is `.html or .css` (REQ-001). Rules whose catalog value is None
 * are absent and their diagnostics carry `expected: null`.
 *
 * Contract:
 * - M-1 (paths): every `path` handled in src/site is srcDir-relative, `/`-separated, has no
 *   leading `/`, and never contains `.` or `..` segments. `base` is its last segment.
 * - M-2 (entry type): Entry.type is the type the directory listing reported; it is never
 *   refined by a later stat (owner decision C, REQ-002).
 * - M-3 (no I/O, no state): no helper performs I/O or keeps module-level mutable state;
 *   every build is a full build.
 * - M-4 (diagnostic shape): `violation` always produces severity `error`; the caller
 *   passes the catalog stage of the rule (REQ-001).
 */

import type { Diagnostic, EffectiveConfig, Location, Stage } from '../types.ts';

/** One listed, non-ignored entry. `path === base` exactly when it sits directly in srcDir. */
export type Entry = {
  path: string;
  base: string;
  type: 'file' | 'dir' | 'link';
};

export const EXPECTED = {
  'files/name-chars': 'The grammar ^[a-z0-9]+(-[a-z0-9]+)*$ (extension: ^[a-z0-9]+$).',
  'files/windows-reserved': "A name that is not a Windows device name and does not end in '.' or a space.",
  'files/reserved-dir': "No '_' prefix, except the root _parts folder.",
  'files/error-page-place': 'A file directly in the source root named 400.html to 599.html.',
  'files/parts-content': '.html or .css',
  'files/orphan-css': 'A same-named .html file in the same folder, or an entry in globalCss.',
  'files/route-conflict': 'A unique output path outside _kumito.',
} as const;

/**
 * Route-group test for one path segment.
 * Post: true exactly when `segment` matches `/^\(.*\)$/`, so `()` and `(Docs)` are groups
 * (their inner part is judged by files/name-chars). Callers decide whether the segment is
 * under the root `_parts`, where groups have no meaning (REQ-003, REQ-008).
 */
export function isGroup(segment: string): boolean {
  return /^\(.*\)$/.test(segment);
}

/**
 * Pre: `path` satisfies M-1.
 * Post: true exactly when `path` is strictly below the folder `_parts` directly in srcDir
 * (`path.startsWith('_parts/')`). `docs/_parts/x.html` and the folder `_parts` itself
 * give false (OQ-7).
 */
export function underRootParts(path: string): boolean {
  return path.startsWith('_parts/');
}

/**
 * Post: splits `base` at its last `.`. Without a `.`, `{ name: base, ext: '' }`; with one,
 * `name` is the text before it and `ext` the text after it, possibly empty (`con.` gives
 * `{ name: 'con', ext: '' }`, `.mjs` gives `{ name: '', ext: 'mjs' }`). Case is kept.
 * Callers that must tell "no dot" from "empty extension" test `base.includes('.')`.
 */
export function splitName(base: string): { name: string; ext: string } {
  const dot = base.lastIndexOf('.');
  return dot === -1 ? { name: base, ext: '' } : { name: base.slice(0, dot), ext: base.slice(dot + 1) };
}

/**
 * Whole-file anchor (REQ-016).
 * Pre: `rel` satisfies M-1.
 * Post: `{ file: config.srcDir + '/' + rel, start: 1:1, end: 1:1 }`; a fresh object.
 */
export function fileLoc(config: EffectiveConfig, rel: string): Location {
  const point = { line: 1, column: 1 };
  return { file: `${config.srcDir}/${rel}`, start: { ...point }, end: { ...point } };
}

/**
 * Builds one rule diagnostic (M-4).
 * Pre: `ruleId` is one of the 13 U2 rule IDs and `stage` its catalog stage; `message` is
 * one line; `expected` is `EXPECTED[ruleId]` or null when the catalog says None.
 * Post: severity `error`; every argument copied as given; `locations` kept in the given
 * order (the order is part of the files/route-conflict contract).
 */
export function violation(
  ruleId: string,
  stage: Stage,
  locations: Location[],
  actual: string | null,
  expected: string | null,
  message: string,
  fix: string | null,
): Diagnostic {
  return { ruleId, severity: 'error', stage, message, locations, actual, expected, fix };
}
