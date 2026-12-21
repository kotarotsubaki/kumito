/*
 * Why: Site resolution needs one deterministic view of srcDir that never follows a link
 * and reads each regular file exactly once (SPEC-13, REQ-002, REQ-017, REQ-018).
 *
 * How: Sequential depth-first listing with `readdir(dir, { withFileTypes: true })`,
 * entries in compareCodePoints order of name. The Dirent's own type decides: link ->
 * recorded, never followed or read; folder -> recursed; regular file -> one `readFile`;
 * anything else (FIFO, socket, device) -> an io-error, never opened (OQ-6). `readdir` and
 * `readFile` are named imports of `node:fs/promises` called at run time, so tests can
 * replace them through `syncBuiltinESMExports()`; there is no injection parameter.
 *
 * Contract:
 * - W-1 (root): the walk starts at `join(projectRoot, ...srcDir.split('/'))`.
 * - W-2 (ignored): a name for which `isIgnoredPath` holds is skipped before its type is
 *   looked at; an ignored folder is never listed and an ignored file never read.
 * - W-3 (links, owner decision C): the type comes from the listing only, never from a
 *   following stat. A path that another process replaces with a link after the listing
 *   is outside #4's guarantee: no second lstat, no O_NOFOLLOW, no identity check. A read
 *   that then fails is an ordinary W-5 fault.
 * - W-4 (read once): every regular file is read by exactly one `readFile` call; folders,
 *   links, special and ignored entries are never read (REQ-017).
 * - W-5 (faults): an error from `readdir` or `readFile` whose `code` matches
 *   `/^E[A-Z0-9]+$/` is recorded as `ioError('I/O fault: cannot read <rel>: <code>')`
 *   (`<rel>` escaped, `.` for the root) and the walk continues with the next entry, so
 *   every fault of the run is collected. Any other error is rethrown to the entry.
 * - W-6 (side effects): reads only; writes nothing to the file system, stdout or stderr,
 *   installs no handler and keeps no state between calls.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { compareCodePoints, escapeArg, ioError } from '../config/diagnostics.ts';
import { isIgnoredPath } from '../config/validate.ts';
import type { Diagnostic, EffectiveConfig } from '../types.ts';
import type { Entry } from './model.ts';

/**
 * `entries` lists every non-ignored file, folder and link (M-1 paths) in walk order;
 * `files` holds the regular files with the bytes of their single read, in walk order
 * (the entry re-sorts by full path, because walk order puts `a/z.html` before
 * `a-b.html`); `faults` holds the W-5 and special-entry io-errors.
 */
export type WalkResult = {
  entries: Entry[];
  files: { path: string; bytes: Uint8Array }[];
  faults: Diagnostic[];
};

function errnoCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null;
  const code = error.code;
  return typeof code === 'string' && /^E[A-Z0-9]+$/.test(code) ? code : null;
}

/**
 * Pre: `config` comes from a successful loadConfig.
 * Post: W-1 to W-6. When `faults` is empty, `files` is exactly the regular files of
 * `entries`. When it is not, `entries` and `files` are partial and must not be judged.
 * Failure: resolves for every errno-coded failure (W-5); rejects only with a non-errno
 * error, which the entry turns into kumito/internal.
 */
export async function walk(config: EffectiveConfig): Promise<WalkResult> {
  const entries: Entry[] = [];
  const files: { path: string; bytes: Uint8Array }[] = [];
  const faults: Diagnostic[] = [];
  const root = join(config.projectRoot, ...config.srcDir.split('/'));

  const visit = async (absolute: string, relative: string): Promise<void> => {
    let children;
    try {
      children = await readdir(absolute, { withFileTypes: true });
    } catch (error) {
      const code = errnoCode(error);
      if (code === null) throw error;
      faults.push(ioError(`I/O fault: cannot read ${escapeArg(relative, 128)}: ${code}`));
      return;
    }
    children.sort((a, b) => compareCodePoints(a.name, b.name));
    for (const child of children) {
      if (isIgnoredPath(child.name)) continue;
      const path = relative === '.' ? child.name : `${relative}/${child.name}`;
      const full = join(absolute, child.name);
      if (child.isSymbolicLink()) {
        entries.push({ path, base: child.name, type: 'link' });
      } else if (child.isDirectory()) {
        entries.push({ path, base: child.name, type: 'dir' });
        // Decision C: replacement with a link after this listing is outside U2's guarantee.
        await visit(full, path);
      } else if (child.isFile()) {
        entries.push({ path, base: child.name, type: 'file' });
        try {
          // shortcut: a concurrent swap for a FIFO can block this read; U5 owns input changes.
          const bytes = await readFile(full);
          files.push({ path, bytes });
        } catch (error) {
          const code = errnoCode(error);
          if (code === null) throw error;
          faults.push(ioError(`I/O fault: cannot read ${escapeArg(path, 128)}: ${code}`));
        }
      } else {
        faults.push(ioError(`I/O fault: not a regular file or folder: ${escapeArg(path, 128)}`));
      }
    }
  };

  await visit(root, '.');
  return { entries, files, faults };
}
