/*
 * Why: Every site-resolution stage must share one vocabulary for entries, paths and
 * diagnostics (SPEC-13 to SPEC-20).
 *
 * How: Pure helpers operate on srcDir-relative `/`-separated paths and frozen shared
 * types. EXPECTED holds the catalog's normalized `spec.expected` texts (REQ-001).
 *
 * Contract: Entries retain the type reported by the directory listing. Locations are
 * project-root-relative and whole-file anchors are 1:1-1:1. No helper performs I/O.
 */

import type { Diagnostic, EffectiveConfig, Location, Stage } from '../types.ts';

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

export function isGroup(segment: string): boolean {
  throw new Error('Not implemented');
}

export function underRootParts(path: string): boolean {
  throw new Error('Not implemented');
}

export function splitName(base: string): { name: string; ext: string } {
  throw new Error('Not implemented');
}

export function fileLoc(config: EffectiveConfig, rel: string): Location {
  throw new Error('Not implemented');
}

export function violation(
  ruleId: string,
  stage: Stage,
  locations: Location[],
  actual: string | null,
  expected: string | null,
  message: string,
  fix: string | null,
): Diagnostic {
  throw new Error('Not implemented');
}
