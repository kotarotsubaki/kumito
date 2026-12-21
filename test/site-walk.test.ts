/*
 * U2 enumeration and reading (issue #4): SPEC-13, TEST-11, REQ-002, REQ-017, REQ-018,
 * AC-2, AC-9, AC-10 and the deferred plan-review findings S1-1 (skip isolation) and S1-2
 * (an injected read failure after a successful listing).
 *
 * Every environment-dependent fixture (a link, a FIFO, an unreadable folder) lives in a
 * test of its own, so a skip there never hides a portable assertion (S1-1). No test
 * replaces a path with a link between listing and reading (owner decision C).
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs, { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, relative, sep } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { compareCodePoints, outcomeOf } from '../src/config/diagnostics.ts';
import type { Diagnostic } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { onCleanup } from './helpers/layout.ts';
import {
  U2_RULES,
  allLocationFiles,
  assertFault,
  assertRules,
  byRule,
  createOrSkip,
  makeLink,
  one,
  resolveAt,
  resolveTree,
  rulesAt,
  siteProject,
  whole,
} from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';

function paths(files: { path: string }[]): string[] {
  return files.map((f) => f.path);
}

describe('TEST-11 ignored names (SPEC-13, REQ-002, AC-2)', () => {
  test('TEST-11 .git/, .DS_Store, Thumbs.db and desktop.ini appear in neither files nor diagnostics', async (t) => {
    const r = await resolveTree(t, {
      'index.html': PAGE,
      'layout.html': OUTER,
      '.git/HEAD': 'ref: refs/heads/main\n',
      '.git/objects/Bad_Name.html': PAGE,
      '.DS_Store': new Uint8Array([0, 1, 2, 3]),
      'Thumbs.db': new Uint8Array([0xff, 0xfe]),
      'desktop.ini': '[.ShellClassInfo]\n',
      '.hidden.css': 'a{}\n',
      '.well-known/security.txt': 'x\n',
      'docs/.cache/x.js': 'x;\n',
      'docs/Thumbs.db': 'x',
      'docs/desktop.ini': 'x',
      'docs/.DS_Store': 'x',
      'docs/page.html': PAGE,
    });
    assert.deepEqual(paths(r.site.files), ['docs/page.html', 'index.html', 'layout.html']);
    assert.deepEqual(r.diagnostics, [], summarize(r.diagnostics));
  });

  test('TEST-11 ignoring is exact: thumbs.db and Desktop.ini (other case) are ordinary files', async (t) => {
    const r = await resolveTree(t, {
      'index.html': PAGE,
      'layout.html': OUTER,
      'misc/thumbs.db': 'x',
      'other/Desktop.ini': 'x',
    });
    assert.deepEqual(paths(r.site.files), ['index.html', 'layout.html', 'misc/thumbs.db', 'other/Desktop.ini']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/misc/thumbs.db'), [], 'thumbs.db is a valid, ordinary name');
    assert.deepEqual(rulesAt(r.diagnostics, 'src/other/Desktop.ini'), ['files/name-chars']);
  });

  test('TEST-11 no location of any diagnostic names an ignored entry, even when other rules fire', async (t) => {
    const r = await resolveTree(t, {
      'Bad.html': PAGE,
      '.git/Bad.html': PAGE,
      '.x/sitemap.xml': 'x',
      'x.css': 'a{}\n',
      '.y.css': 'a{}\n',
    });
    for (const file of allLocationFiles(r.diagnostics)) {
      assert.ok(!file.split('/').some((s) => s.startsWith('.') || s === 'Thumbs.db' || s === 'desktop.ini'), file);
    }
    assert.ok(!paths(r.site.files).some((p) => p.startsWith('.') || p.includes('/.')));
    assert.equal(byRule(r.diagnostics, 'files/route-conflict').length, 0, 'an ignored sitemap.xml produces no output');
  });
});

describe('TEST-11 links are reported and never followed (SPEC-13, REQ-002, AC-2)', () => {
  // Each link case is its own test: when the OS refuses a link, only that case is skipped (S1-1).
  test('TEST-11 a file symlink gives exactly one files/symlink at the link and is not in files', async (t) => {
    const { root, src } = siteProject(t, { 'real.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'link.html', makeLink(src, 'link.html', 'real.html', 'file'))) return;
    const r = await resolveAt(root);
    const d = one(r.diagnostics, 'files/symlink', 'file link');
    assert.deepEqual(d.locations, [whole('src/link.html')]);
    assert.equal(d.actual, null);
    assert.equal(d.expected, null);
    assert.equal(d.stage, 'source');
    assert.equal(d.severity, 'error');
    assert.deepEqual(paths(r.site.files), ['layout.html', 'real.html']);
    assertRules(r.diagnostics, ['files/symlink'], 'file link');
  });

  test('TEST-11 a folder link (a junction on Windows) gives one files/symlink; nothing below it is listed', async (t) => {
    const { root, src } = siteProject(t, { 'real-dir/a.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'linked-dir', makeLink(src, 'linked-dir', 'real-dir', 'dir'))) return;
    const r = await resolveAt(root);
    const d = one(r.diagnostics, 'files/symlink', 'folder link');
    assert.deepEqual(d.locations, [whole('src/linked-dir')]);
    assert.deepEqual(paths(r.site.files), ['layout.html', 'real-dir/a.html']);
    assert.ok(!allLocationFiles(r.diagnostics).some((f) => f.startsWith('src/linked-dir/')));
    assertRules(r.diagnostics, ['files/symlink'], 'folder link');
    assert.deepEqual(r.site.layoutsFor('linked-dir/a.html'), []);
  });

  test('TEST-11 a folder link that leaves srcDir is not followed (security)', async (t) => {
    const { root, src } = siteProject(t, { 'index.html': PAGE, 'layout.html': OUTER });
    mkdirSync(join(root, 'outside'), { recursive: true });
    writeFileSync(join(root, 'outside', 'Secret_Name.html'), PAGE);
    writeFileSync(join(root, 'outside', 'secret.css'), 'a{}\n');
    if (!createOrSkip(t, src, 'escape', () => fs.symlinkSync(join(root, 'outside'), join(src, 'escape'), process.platform === 'win32' ? 'junction' : 'dir'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(paths(r.site.files), ['index.html', 'layout.html']);
    assertRules(r.diagnostics, ['files/symlink'], 'escaping link');
    assert.deepEqual(one(r.diagnostics, 'files/symlink', 'escape').locations, [whole('src/escape')]);
  });

  test('TEST-11 a folder link to its own parent (a loop) is reported once and the walk ends', async (t) => {
    const { root, src } = siteProject(t, { 'index.html': PAGE, 'layout.html': OUTER, 'sub/a.html': PAGE });
    if (!createOrSkip(t, join(src, 'sub'), 'loop', () => fs.symlinkSync(src, join(src, 'sub', 'loop'), process.platform === 'win32' ? 'junction' : 'dir'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(paths(r.site.files), ['index.html', 'layout.html', 'sub/a.html']);
    assertRules(r.diagnostics, ['files/symlink'], 'loop');
    assert.deepEqual(one(r.diagnostics, 'files/symlink', 'loop').locations, [whole('src/sub/loop')]);
  });

  test('TEST-11 a dangling symlink is files/symlink, not an I/O fault', async (t) => {
    const { root, src } = siteProject(t, { 'index.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'gone.html', makeLink(src, 'gone.html', 'missing.html', 'file'))) return;
    const r = await resolveAt(root);
    assertRules(r.diagnostics, ['files/symlink'], 'dangling link');
  });

  test('a link is judged by its own name: Bad.html -> files/symlink and files/name-chars', async (t) => {
    const { root, src } = siteProject(t, { 'real.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'Bad.html', makeLink(src, 'Bad.html', 'real.html', 'file'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/Bad.html'), ['files/name-chars', 'files/symlink']);
    assert.equal(one(r.diagnostics, 'files/name-chars', 'link name').actual, 'Bad.html');
  });

  test('a link named _x gets files/reserved-dir and files/symlink, never files/name-chars', async (t) => {
    const { root, src } = siteProject(t, { 'real.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, '_x', makeLink(src, '_x', 'real.html', 'file'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_x'), ['files/reserved-dir', 'files/symlink']);
  });

  test('link.bak -> a link is never junk-exempt: files/symlink is still reported', async (t) => {
    const { root, src } = siteProject(t, { 'real.html': PAGE, 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'link.bak', makeLink(src, 'link.bak', 'real.html', 'file'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/link.bak'), ['files/symlink']);
  });

  test('a link inside the root _parts is not a file: no files/parts-content, no output, no route conflict', async (t) => {
    const { root, src } = siteProject(t, { 'real.png': 'x', 'layout.html': OUTER, '_parts/nav.html': PAGE });
    if (!createOrSkip(t, join(src, '_parts'), 'logo.png', makeLink(src, '_parts/logo.png', '../real.png', 'file'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts/logo.png'), ['files/symlink']);
    assert.equal(byRule(r.diagnostics, 'files/parts-content').length, 0);
    assert.equal(byRule(r.diagnostics, 'files/route-conflict').length, 0);
  });

  test('a link named sitemap.xml produces no output path, so no files/route-conflict', async (t) => {
    const { root, src } = siteProject(t, { 'real.xml': 'x', 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'sitemap.xml', makeLink(src, 'sitemap.xml', 'real.xml', 'file'))) return;
    const r = await resolveAt(root);
    assertRules(r.diagnostics, ['files/symlink'], 'linked sitemap');
  });
});

describe('enumeration order and contents (SPEC-13, REQ-002, REQ-017, AC-9)', () => {
  test('TEST-11 files are in code point order of the full path, not folder by folder', async (t) => {
    const r = await resolveTree(t, {
      'b.html': PAGE,
      'a/z.html': PAGE,
      'a-b.html': PAGE,
      'a.html': PAGE,
      'a0.html': PAGE,
      'layout.html': OUTER,
      'z/a/b.html': PAGE,
      'z/a-b.html': PAGE,
    });
    const got = paths(r.site.files);
    assert.deepEqual(got, ['a-b.html', 'a.html', 'a/z.html', 'a0.html', 'b.html', 'layout.html', 'z/a-b.html', 'z/a/b.html']);
    assert.deepEqual([...got].sort(compareCodePoints), got);
  });

  test('folders are not SourceFiles; only regular files are listed', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER, 'docs/guide/index.html': PAGE });
    mkdirSync(join(src, 'empty'), { recursive: true });
    const r = await resolveAt(root);
    assert.deepEqual(paths(r.site.files), ['docs/guide/index.html', 'layout.html']);
    assert.deepEqual(r.diagnostics, []);
  });

  test('an empty srcDir gives no files and no diagnostics', async (t) => {
    const r = await resolveTree(t, {});
    assert.deepEqual(r.site.files, []);
    assert.deepEqual(r.diagnostics, []);
  });

  test('AC-9 bytes are the exact content; text is strict UTF-8 for .html, .css, .js and .svg only', async (t) => {
    const BOM = new Uint8Array([0xef, 0xbb, 0xbf]);
    const tree: Record<string, string | Uint8Array> = {
      'layout.html': OUTER,
      'index.html': '<p>こんにちは 😀</p>\n',
      'index.css': 'p{color:red}\n',
      'site.js': '"use strict";\n',
      'logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>\n',
      'empty.css': '',
      'bom.html': Buffer.concat([BOM, Buffer.from('<p>x</p>\n')]),
      'bom.css': Buffer.concat([BOM, Buffer.from('a{}\n')]),
      'bad.html': new Uint8Array([0x3c, 0x70, 0x3e, 0xff, 0x3c, 0x2f, 0x70, 0x3e]),
      'bad.js': new Uint8Array([0xc3, 0x28]),
      'surrogate.svg': new Uint8Array([0xed, 0xa0, 0x80]),
      'overlong.css': new Uint8Array([0xc0, 0xaf]),
      'truncated.html': new Uint8Array([0x61, 0xe3, 0x81]),
      'logo.png': '<p>plain ascii but not text</p>',
      'data.json': '{"a":1}\n',
      'readme': 'x\n',
      'upper.HTML': '<p>x</p>\n',
      'icon.SVG': '<svg/>\n',
    };
    const r = await resolveTree(t, tree);
    const byPath = new Map(r.site.files.map((f) => [f.path, f]));
    assert.deepEqual([...byPath.keys()].sort(), Object.keys(tree).sort());
    for (const [path, content] of Object.entries(tree)) {
      const f = byPath.get(path);
      assert.ok(f !== undefined, path);
      assert.ok(f.bytes instanceof Uint8Array, `${path}: bytes is a Uint8Array`);
      assert.ok(Buffer.from(f.bytes).equals(Buffer.from(content)), `${path}: bytes equal the file content`);
    }
    const text = (p: string) => byPath.get(p)?.text;
    assert.equal(text('index.html'), '<p>こんにちは 😀</p>\n');
    assert.equal(text('index.css'), 'p{color:red}\n');
    assert.equal(text('site.js'), '"use strict";\n');
    assert.equal(text('logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n');
    assert.equal(text('empty.css'), '');
    assert.equal(text('layout.html'), OUTER);
    for (const p of ['bom.html', 'bom.css', 'bad.html', 'bad.js', 'surrogate.svg', 'overlong.css', 'truncated.html']) {
      assert.equal(text(p), null, `${p}: a BOM or invalid UTF-8 gives null`);
    }
    for (const p of ['logo.png', 'data.json', 'readme', 'upper.HTML', 'icon.SVG']) {
      assert.equal(text(p), null, `${p}: another extension gives null`);
    }
    assert.equal(byRule(r.diagnostics, 'files/utf8').length, 0, 'U2 never reports files/utf8');
  });
});

describe('runtime faults while listing (REQ-018, AC-10)', () => {
  test('a missing srcDir gives one kumito/io-error and an empty site, without rejecting', async (t) => {
    const { root } = siteProject(t, {});
    const r = await resolveAt(root, { srcDir: 'missing' });
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/io-error', 'missing srcDir');
    assert.deepEqual(r.site.files, []);
    assert.deepEqual(r.site.layoutsFor('index.html'), []);
    assert.equal(outcomeOf(r.diagnostics, false), 'error');
  });

  test('a srcDir that is a regular file gives one kumito/io-error', async (t) => {
    const { root } = siteProject(t, {});
    writeFileSync(join(root, 'plain'), 'x');
    const r = await resolveAt(root, { srcDir: 'plain' });
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/io-error', 'srcDir is a file');
    assert.deepEqual(r.site.files, []);
  });

  test(
    'AC-10 an unreadable subfolder gives kumito/io-error naming it, stage runtime, and no rejection',
    { skip: process.platform === 'win32' || process.getuid?.() === 0 ? 'chmod cannot deny reading on win32 or to root' : false },
    async (t) => {
      const { root, src } = siteProject(t, { 'index.html': PAGE, 'layout.html': OUTER, 'locked/a.html': PAGE, 'x.css': 'a{}\n' });
      chmodSync(join(src, 'locked'), 0o000);
      onCleanup(root, () => chmodSync(join(src, 'locked'), 0o755));
      const r = await resolveAt(root);
      assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
      const d = r.diagnostics[0] as Diagnostic;
      assertFault(d, 'kumito/io-error', 'locked folder');
      assert.match(d.message, /locked/);
      assert.deepEqual(r.site.files, [], 'no partial site after a fault');
      assert.equal(byRule(r.diagnostics, 'files/orphan-css').length, 0, 'no rule diagnostic on a partial tree');
    },
  );

  test(
    'a FIFO is never opened: one kumito/io-error naming it and nothing else',
    { skip: process.platform === 'win32' ? 'no FIFOs on win32' : false, timeout: 30_000 },
    async (t) => {
      const { root, src } = siteProject(t, { 'index.html': PAGE, 'layout.html': OUTER });
      const made = spawnSync('mkfifo', [join(src, 'pipe')], { encoding: 'utf8' });
      if (made.error !== undefined || made.status !== 0) {
        t.skip('mkfifo is not available');
        return;
      }
      const r = await resolveAt(root);
      assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
      const d = r.diagnostics[0] as Diagnostic;
      assertFault(d, 'kumito/io-error', 'fifo');
      assert.match(d.message, /pipe/);
      assert.deepEqual(r.site.files, []);
    },
  );
});

// ---- S1-2: deterministic read and listing faults after a successful listing ----

type Injector = (rel: string) => Error | undefined;

function errnoError(code: string, syscall = 'open'): Error {
  return Object.assign(new Error(`${code}: injected failure, ${syscall}`), { code, errno: -5, syscall });
}

function relUnder(src: string, path: unknown): string | null {
  const text = path instanceof URL ? path.pathname : typeof path === 'string' ? path : Buffer.isBuffer(path) ? path.toString() : null;
  if (text === null) return null;
  const rel = relative(src, text);
  if (rel === '') return '.';
  if (rel.startsWith('..') || rel.includes(':')) return null;
  return rel.split(sep).join('/');
}

/**
 * Replaces `fs.promises[method]` (and the live `node:fs/promises` export) for the duration
 * of `body`. For a path under `src`, `inject(rel)` may return an error to reject with;
 * otherwise the original runs. Every call under `src` is recorded in order.
 */
async function withFault<T>(
  t: TestContext,
  method: 'readFile' | 'readdir',
  src: string,
  inject: Injector,
  body: (calls: string[]) => Promise<T>,
): Promise<T> {
  const original = fs.promises[method] as (...args: unknown[]) => Promise<unknown>;
  const calls: string[] = [];
  t.mock.method(fs.promises, method, function (this: unknown, path: unknown, ...rest: unknown[]) {
    const rel = relUnder(src, path);
    if (rel !== null) {
      calls.push(rel);
      const error = inject(rel);
      if (error !== undefined) return Promise.reject(error);
    }
    return original.call(fs.promises, path, ...rest);
  });
  syncBuiltinESMExports();
  try {
    return await body(calls);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
}

describe('S1-2 injected faults after a successful listing (REQ-018, REQ-020, AC-10)', () => {
  const TREE = {
    'a.html': PAGE,
    'b.html': PAGE,
    'b.css': 'a{}\n',
    'Bad_Name.html': PAGE,
    'index.html': PAGE,
    'layout.html': OUTER,
    'z/d.html': PAGE,
    'z/e.html': PAGE,
  };

  test('AC-10 ENOENT on one listed file and EIO on another -> two kumito/io-error, empty site, no rule diagnostic', async (t) => {
    const { root, src } = siteProject(t, TREE);
    const r = await withFault(t, 'readFile', src, (rel) => (rel === 'b.html' ? errnoError('ENOENT') : rel === 'z/d.html' ? errnoError('EIO', 'read') : undefined), async (calls) => {
      const result = await resolveAt(root);
      // The injection really happened, a successful read came first, and the walk went on after the first fault.
      assert.ok(calls.includes('b.html') && calls.includes('z/d.html'), summarize(calls));
      const first = calls.indexOf('b.html');
      assert.ok(first > 0, `a successful read precedes the first fault: ${summarize(calls)}`);
      assert.ok(calls.lastIndexOf('z/e.html') > first, `z/e.html is still read after the fault: ${summarize(calls)}`);
      return result;
    });
    assert.equal(r.diagnostics.length, 2, summarize(r.diagnostics));
    for (const d of r.diagnostics) assertFault(d, 'kumito/io-error', 'injected');
    assert.equal(r.diagnostics.filter((d) => d.message.includes('b.html')).length, 1, summarize(r.diagnostics));
    assert.equal(r.diagnostics.filter((d) => d.message.includes('z/d.html')).length, 1, summarize(r.diagnostics));
    assert.deepEqual(r.site.files, []);
    for (const p of ['a.html', 'index.html', 'z/e.html', 'b.html']) assert.deepEqual(r.site.layoutsFor(p), [], p);
    for (const id of U2_RULES) assert.equal(byRule(r.diagnostics, id).length, 0, id);
    assert.equal(outcomeOf(r.diagnostics, false), 'error');
  });

  test('EIO on the root layout alone -> one fault and an empty site', async (t) => {
    const { root, src } = siteProject(t, TREE);
    const r = await withFault(t, 'readFile', src, (rel) => (rel === 'layout.html' ? errnoError('EIO', 'read') : undefined), () => resolveAt(root));
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/io-error', 'layout EIO');
    assert.match((r.diagnostics[0] as Diagnostic).message, /layout\.html/);
    assert.deepEqual(r.site.files, []);
  });

  test('EACCES, EPERM and EISDIR in different folders are all collected', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER, 'x/a.html': PAGE, 'y/b.html': PAGE, 'w/c.png': 'x', 'v/ok.html': PAGE });
    const codes: Record<string, string> = { 'x/a.html': 'EACCES', 'y/b.html': 'EPERM', 'w/c.png': 'EISDIR' };
    const r = await withFault(t, 'readFile', src, (rel) => (codes[rel] === undefined ? undefined : errnoError(codes[rel] as string)), () => resolveAt(root));
    assert.equal(r.diagnostics.length, 3, summarize(r.diagnostics));
    for (const d of r.diagnostics) assertFault(d, 'kumito/io-error', 'collected');
    for (const p of Object.keys(codes)) assert.equal(r.diagnostics.filter((d) => d.message.includes(p)).length, 1, p);
    assert.deepEqual(r.site.files, []);
  });

  test('an EIO while listing a subfolder -> one kumito/io-error naming it (every OS, no chmod)', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER, 'index.html': PAGE, 'sub/a.html': PAGE, 'z/b.html': PAGE });
    const r = await withFault(t, 'readdir', src, (rel) => (rel === 'sub' ? errnoError('EIO', 'scandir') : undefined), async (calls) => {
      const result = await resolveAt(root);
      assert.ok(calls.includes('sub'), summarize(calls));
      assert.ok(calls.includes('z'), `the walk continues after a listing fault: ${summarize(calls)}`);
      return result;
    });
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/io-error', 'readdir EIO');
    assert.match((r.diagnostics[0] as Diagnostic).message, /sub/);
    assert.deepEqual(r.site.files, []);
  });

  test('a fresh call after the injection is removed reads every file and remembers nothing', async (t) => {
    const { root, src } = siteProject(t, TREE);
    await withFault(t, 'readFile', src, (rel) => (rel === 'b.html' ? errnoError('ENOENT') : undefined), () => resolveAt(root));
    const r = await resolveAt(root);
    assert.equal(r.diagnostics.filter((d) => d.stage === 'runtime').length, 0, summarize(r.diagnostics));
    assert.deepEqual(paths(r.site.files), ['Bad_Name.html', 'a.html', 'b.css', 'b.html', 'index.html', 'layout.html', 'z/d.html', 'z/e.html']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/Bad_Name.html'), ['files/name-chars']);
  });

  test('a non-errno error (TypeError) from a read -> one kumito/internal and no rejection', async (t) => {
    const { root, src } = siteProject(t, TREE);
    const r = await withFault(t, 'readFile', src, (rel) => (rel === 'a.html' ? new TypeError('boom') : undefined), () => resolveAt(root));
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/internal', 'TypeError');
    assert.deepEqual(r.site.files, []);
    assert.equal(outcomeOf(r.diagnostics, false), 'error');
  });

  test('a Node internal code (ERR_INVALID_ARG_TYPE) is not an errno code -> kumito/internal', async (t) => {
    const { root, src } = siteProject(t, TREE);
    const odd = Object.assign(new TypeError('bad arg'), { code: 'ERR_INVALID_ARG_TYPE' });
    const r = await withFault(t, 'readFile', src, (rel) => (rel === 'a.html' ? odd : undefined), () => resolveAt(root));
    assert.equal(r.diagnostics.length, 1, summarize(r.diagnostics));
    assertFault(r.diagnostics[0] as Diagnostic, 'kumito/internal', 'ERR_ code');
  });
});

// ---- T1: every regular source file is read exactly once per resolution (REQ-017) ----

type ReadLog = { readFile: string[]; other: string[] };

/**
 * Records, for paths under `src`, every `fs.promises.readFile` call and every call of the
 * other reading entry points (`fs.promises.open`, `fs.readFileSync`, `fs.openSync`,
 * `fs.createReadStream`). The originals always run; the live ESM exports are re-synced.
 */
async function recordReads<T>(t: TestContext, src: string, body: (log: ReadLog) => Promise<T>): Promise<T> {
  const log: ReadLog = { readFile: [], other: [] };
  const spy = (target: object, method: string, into: string[]) => {
    const original = (target as Record<string, (...args: unknown[]) => unknown>)[method] as (...args: unknown[]) => unknown;
    t.mock.method(target as Record<string, (...args: unknown[]) => unknown>, method, function (this: unknown, path: unknown, ...rest: unknown[]) {
      const rel = relUnder(src, path);
      if (rel !== null) into.push(rel);
      return original.call(target, path, ...rest);
    });
  };
  spy(fs.promises, 'readFile', log.readFile);
  spy(fs.promises, 'open', log.other);
  spy(fs, 'readFileSync', log.other);
  spy(fs, 'openSync', log.other);
  spy(fs, 'createReadStream', log.other);
  syncBuiltinESMExports();
  try {
    return await body(log);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
}

function counts(list: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of list) out[p] = (out[p] ?? 0) + 1;
  return out;
}

describe('T1 bytes are read exactly once per resolution (REQ-017)', () => {
  const READ_TREE: Record<string, string | Uint8Array> = {
    'layout.html': OUTER,
    'index.html': PAGE,
    // S1-1: a part used by a page is a listed regular file and is read once like any other.
    'about.html': '<main><kumito-include src="nav"></kumito-include></main>\n',
    '_parts/nav.html': '<nav><a href="/">Home</a></nav>\n',
    'docs/a.html': PAGE,
    'docs/b.html': PAGE,
    'docs/layout.html': '<section><kumito-slot></kumito-slot></section>\n',
    'index.css': 'p{color:red}\n',
    'site.js': '"use strict";\n',
    'logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    'empty.css': '',
    '.git/HEAD': 'ref: refs/heads/main\n',
    '.DS_Store': new Uint8Array([0, 1, 2, 3]),
    'Thumbs.db': new Uint8Array([0xff]),
    'docs/desktop.ini': 'x',
    '.hidden.css': 'a{}\n',
    '.well-known/security.txt': 'x\n',
  };
  const REGULAR = ['_parts/nav.html', 'about.html', 'docs/a.html', 'docs/b.html', 'docs/layout.html', 'empty.css', 'index.css', 'index.html', 'layout.html', 'logo.png', 'site.js'];
  const ONCE = Object.fromEntries(REGULAR.map((p) => [p, 1]));

  test('AC-9 S1-1 the part _parts/nav.html is listed as a part and read exactly once per resolution, like every other regular file', async (t) => {
    const { root, src } = siteProject(t, READ_TREE);
    for (let round = 1; round <= 2; round++) {
      await recordReads(t, src, async (log) => {
        const r = await resolveAt(root);
        const nav = r.site.files.find((f) => f.path === '_parts/nav.html');
        assert.equal(nav?.kind, 'part', `round ${round}: ${summarize(r.site.files.map((f) => f.path))}`);
        assert.equal(nav?.text, READ_TREE['_parts/nav.html'], `round ${round}: the part's text is its single read`);
        assert.equal(counts(log.readFile)['_parts/nav.html'], 1, `round ${round}: ${summarize(log.readFile)}`);
        assert.deepEqual(counts(log.readFile), ONCE, `round ${round}: ${summarize(log.readFile)}`);
        assert.deepEqual(log.other, [], summarize(log.other));
      });
    }
  });

  test('REQ-017 one readFile per regular file, a shared layout included; ignored entries are never read', async (t) => {
    const { root, src } = siteProject(t, READ_TREE);
    await recordReads(t, src, async (log) => {
      const r = await resolveAt(root);
      assert.deepEqual(paths(r.site.files), REGULAR);
      assert.deepEqual(counts(log.readFile), ONCE, summarize(log.readFile));
      assert.deepEqual(log.other, [], `no second read through another API: ${summarize(log.other)}`);
      // Asking for the layout chains of pages that share layouts reads nothing more.
      for (const p of ['index.html', 'about.html', 'docs/a.html', 'docs/b.html', '_parts/nav.html']) r.site.layoutsFor(p);
      assert.deepEqual(counts(log.readFile), ONCE, `layoutsFor reads nothing: ${summarize(log.readFile)}`);
      assert.deepEqual(log.other, [], summarize(log.other));
    });
  });

  test('REQ-017 a second resolution reads every regular file once more (fresh, not cached across calls)', async (t) => {
    const { root, src } = siteProject(t, READ_TREE);
    const first = await recordReads(t, src, async (log) => {
      await resolveAt(root);
      return counts(log.readFile);
    });
    assert.deepEqual(first, ONCE);
    writeFileSync(join(src, 'index.css'), 'p{color:blue}\n');
    const second = await recordReads(t, src, async (log) => {
      const r = await resolveAt(root);
      assert.equal(r.site.files.find((f) => f.path === 'index.css')?.text, 'p{color:blue}\n', 'the second call sees the new bytes');
      return { reads: counts(log.readFile), other: log.other };
    });
    assert.deepEqual(second.reads, ONCE);
    assert.deepEqual(second.other, []);
  });

  // Link cases live in their own tests so a refused link skips only that case (S1-1).
  test('REQ-017 a file link is never read; the real files are read once', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER, 'real.html': PAGE });
    if (!createOrSkip(t, src, 'link.html', makeLink(src, 'link.html', 'real.html', 'file'))) return;
    await recordReads(t, src, async (log) => {
      await resolveAt(root);
      assert.deepEqual(counts(log.readFile), { 'layout.html': 1, 'real.html': 1 }, summarize(log.readFile));
      assert.deepEqual(log.other, [], summarize(log.other));
    });
  });

  test('REQ-017 nothing below a folder link is read; the real folder is read once', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER, 'real-dir/a.html': PAGE });
    if (!createOrSkip(t, src, 'linked-dir', makeLink(src, 'linked-dir', 'real-dir', 'dir'))) return;
    await recordReads(t, src, async (log) => {
      await resolveAt(root);
      assert.deepEqual(counts(log.readFile), { 'layout.html': 1, 'real-dir/a.html': 1 }, summarize(log.readFile));
      assert.deepEqual(log.other, [], summarize(log.other));
    });
  });
});
