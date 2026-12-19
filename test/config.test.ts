/*
 * TEST-3 (SPEC-3) and TEST-4 (SPEC-4): config lookup, JSONC parsing, validation,
 * defaults (SPEC-12 EffectiveConfig) and config-error reporting. REQ-005 to REQ-012,
 * REQ-019 (unreadable config). Carried findings: C1-2 (cleanup order), C1-3 (deep
 * values), C1-5 (unresolvable config names), S1-3 (drive-like outDir segments), S1-4
 * (symbolic-link loops in srcDir/globalCss).
 */

import assert from 'node:assert/strict';
import fs, { chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, parse, resolve, sep } from 'node:path';
import { describe, test } from 'node:test';
import { existsLiterally, isConfigPath, isIgnoredPath, isInside, validateConfig } from '../src/config/validate.ts';
import { MISSING_CONFIG_ERROR_CODES, loadConfig } from '../src/config/load.ts';
import { parseJsonc } from '../src/config/jsonc.ts';
import { createScanner } from 'jsonc-parser';
import type { Diagnostic, EffectiveConfig } from '../src/types.ts';
import { check, depthOf, expectKind, nestedArray, summarize, walkChain } from './helpers/assert.ts';
import {
  APPROVAL,
  CONFIG_BASE_FILES,
  HASH,
  INVALID_CASES,
  SITE,
  VALID_CASES,
  deepArrayText,
  deepObjectText,
  writeCaseProject,
  type InvalidCase,
} from './helpers/config-cases.ts';
import { FIXTURES, REPO_CLI, copyFixture, minimalProject, onCleanup, parseReport, runCli, scratchProject, sourceLayout, type Context } from './helpers/layout.ts';

function assertConfigInvalid(d: Diagnostic, context: string): void {
  check(d.ruleId === 'config/invalid', () => `${context}: ruleId ${summarize(d)}`);
  check(d.severity === 'error', () => `${context}: severity ${summarize(d)}`);
  check(d.stage === 'config', () => `${context}: stage ${summarize(d)}`);
  check(Array.isArray(d.locations) && d.locations.length === 0, () => `${context}: no locations ${summarize(d)}`);
  check(typeof d.message === 'string' && d.message.trim() !== '', () => `${context}: message ${summarize(d)}`);
  for (const field of ['actual', 'expected', 'fix'] as const) {
    check(d[field] === null || typeof d[field] === 'string', () => `${context}: ${field} ${summarize(d)}`);
  }
  check(d.approval === undefined, () => `${context}: no approval ${summarize(d)}`);
}

function expectInvalid(result: ReturnType<typeof loadConfig>, context: string): Diagnostic[] {
  const invalid = expectKind(result, 'invalid', context);
  check(invalid.diagnostics.length >= 1, () => `${context}: at least one diagnostic`);
  for (const d of invalid.diagnostics) assertConfigInvalid(d, context);
  return invalid.diagnostics;
}

function expectOk(result: ReturnType<typeof loadConfig>, context: string): EffectiveConfig {
  return expectKind(result, 'ok', context).config;
}

function expectFault(result: ReturnType<typeof loadConfig>, context: string): Diagnostic {
  const d = expectKind(result, 'fault', context).diagnostic;
  check(d.ruleId === 'kumito/io-error', () => `${context}: ${summarize(d)}`);
  check(d.severity === 'error' && d.stage === 'runtime', () => `${context}: ${summarize(d)}`);
  check(Array.isArray(d.locations) && d.locations.length === 0, () => `${context}: ${summarize(d)}`);
  check(/^I\/O fault: /.test(d.message), () => `${context}: ${summarize(d.message)}`);
  return d;
}

function namesKey(diagnostics: Diagnostic[], key: string, mode: InvalidCase['keyMode']): boolean {
  return diagnostics.some((d) => (mode === 'prefix' ? d.message.startsWith(key) : d.message.includes(key)));
}

/** Creates a symbolic link, or returns false where the platform refuses (EPERM/EACCES, e.g. Windows without the privilege). */
function trySymlink(target: string, path: string, type?: 'file' | 'dir'): boolean {
  try {
    symlinkSync(target, path, type);
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw error;
  }
}

const SYMLINK_SKIP = 'symbolic links cannot be created here (symlinkSync threw EPERM/EACCES, e.g. Windows without the symlink privilege)';

const sameDir = (a: string, b: string): boolean => realpathSync.native(a) === realpathSync.native(b);

/** Runs `check --format json` in `cwd` with the recording stand-in and asserts a config error report. */
async function expectCliConfigError(t: Context, cwd: string, args: string[] = []): Promise<Diagnostic[]> {
  const layout = sourceLayout(t);
  const r = await runCli(layout.cli, ['check', '--format', 'json', ...args], { cwd });
  check(r.code === 2, () => `exit ${r.code}; stderr ${summarize(r.stderr)}`);
  const report = parseReport(r.stdout);
  assert.equal(report.result, 'error');
  assert.equal(report.command, 'check');
  check(report.diagnostics.length >= 1, () => 'at least one diagnostic');
  for (const d of report.diagnostics) assertConfigInvalid(d, 'CLI');
  assert.deepEqual(report.summary, { errors: report.diagnostics.length, pendingApprovals: 0 });
  assert.deepEqual(layout.calls('session'), [], 'neither check nor build is performed');
  return report.diagnostics;
}

test('the config-base fixture holds the files the corpus relies on', () => {
  for (const rel of CONFIG_BASE_FILES) assert.ok(existsSync(join(FIXTURES, 'config-base', rel)), rel);
  assert.ok(!existsSync(join(FIXTURES, 'config-base', 'kumito.config.jsonc')), 'each case writes its own config');
});

describe('TEST-3: the config is never looked up in parent directories (SPEC-3)', () => {
  const child = join(FIXTURES, 'parent-only', 'child');

  test('fixture: the parent has a config, the child has none', () => {
    assert.ok(existsSync(join(FIXTURES, 'parent-only', 'kumito.config.jsonc')));
    assert.ok(!existsSync(join(child, 'kumito.config.jsonc')));
  });

  test('loadConfig in the child -> one config/invalid naming kumito.config.jsonc', () => {
    const diagnostics = expectInvalid(loadConfig(undefined, child), 'child');
    assert.equal(diagnostics.length, 1);
    assert.ok(diagnostics[0]?.message.includes('kumito.config.jsonc'), diagnostics[0]?.message);
  });

  test('kumito check in the child -> config/invalid, exit 2', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: child });
    assert.equal(r.code, 2, r.stderr);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'error');
    assert.equal(report.diagnostics.length, 1);
    assertConfigInvalid(report.diagnostics[0], 'TEST-3');
    assert.ok(report.diagnostics[0].message.includes('kumito.config.jsonc'));
    assert.deepEqual(layout.calls('session'), []);
  });

  test('kumito build (text) in the child -> exit 2 with the kumito: line', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['build'], { cwd: child });
    assert.equal(r.code, 2, r.stderr);
    assert.match(r.stdout, /^kumito: error config\/invalid .*kumito\.config\.jsonc/m);
    assert.match(r.stdout, /\n1 errors, 0 pending approvals\n$/);
  });
});

describe('TEST-4 and the requirements corpus through loadConfig (SPEC-4)', () => {
  for (const c of INVALID_CASES) {
    test(`invalid: ${c.name}`, (t) => {
      const dir = writeCaseProject(t, c);
      const diagnostics = expectInvalid(loadConfig(undefined, dir), c.name);
      if (c.key !== undefined) {
        const key = c.key;
        check(namesKey(diagnostics, key, c.keyMode), () => `${c.name}: a message ${c.keyMode === 'prefix' ? 'starts with' : 'names'} ${key}: ${summarize(diagnostics.map((d) => d.message))}`);
      }
    });
  }

  for (const c of VALID_CASES) {
    test(`valid: ${c.name}`, (t) => {
      const dir = writeCaseProject(t, c);
      expectOk(loadConfig(undefined, dir), c.name);
    });
  }

  test('the corpus holds the 25 TEST-4 cases', () => {
    assert.equal(INVALID_CASES.filter((c) => c.test4 === true).length, 25);
  });
});

describe('TEST-4 through the kumito process: only config/invalid, exit 2, the session is not called', { concurrency: 4 }, () => {
  for (const c of INVALID_CASES) {
    test(c.name, async (t) => {
      const dir = writeCaseProject(t, c);
      const diagnostics = await expectCliConfigError(t, dir);
      if (c.key !== undefined) {
        const key = c.key;
        check(namesKey(diagnostics, key, c.keyMode), () => `${c.name}: ${summarize(diagnostics.map((d) => d.message))}`);
      }
    });
  }

  test('build with a config error: exit 2, text report, session not called', async (t) => {
    const layout = sourceLayout(t);
    const dir = writeCaseProject(t, { text: '{"siteUrl":"https://example.com/docs"}' });
    const r = await runCli(layout.cli, ['build'], { cwd: dir });
    assert.equal(r.code, 2, r.stderr);
    assert.match(r.stdout, /^kumito: error config\/invalid siteUrl/m);
    assert.match(r.stdout, /\n1 errors, 0 pending approvals\n$/);
    assert.deepEqual(layout.calls('session'), []);
  });

  test('several defects are all reported, in SPEC-9 order (by ruleId, then message)', async (t) => {
    const dir = writeCaseProject(t, { text: JSON.stringify({ siteUrl: 'https://example.com/', preset: 'x', basePath: 'docs', lang: 'en_US!' }) });
    const diagnostics = await expectCliConfigError(t, dir);
    for (const key of ['siteUrl', 'preset', 'basePath', 'lang']) assert.ok(diagnostics.some((d) => d.message.startsWith(key)), key);
    const messages = diagnostics.map((d) => d.message);
    const sorted = [...messages].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    assert.deepEqual(messages, sorted, 'no locations, same ruleId: ordered by message');
  });

  test('a correct config with comments and trailing commas passes (fixture valid-commented)', async (t) => {
    const layout = sourceLayout(t);
    const cwd = join(FIXTURES, 'valid-commented');
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd });
    assert.equal(r.code, 0, r.stderr + r.stdout);
    const report = parseReport(r.stdout);
    assert.equal(report.result, 'pass');
    assert.deepEqual(report.diagnostics, []);
    const calls = layout.calls('session');
    assert.equal(calls.length, 1, 'the session is called once');
    const config = calls[0].config;
    assert.ok(sameDir(config.projectRoot, cwd));
    assert.deepEqual(config.globalCss, ['global.css']);
    assert.deepEqual(config.globalJs, ['app.js']);
    assert.deepEqual(config.levels, { css: 'strict', seo: 'standard' });
    assert.deepEqual(config.redirects, { '/old/': '/' });
    assert.deepEqual(config.rules, { 'css/no-important': 'off' });
  });

  test('every valid corpus config reaches the session with exit 0', async (t) => {
    const layout = sourceLayout(t);
    for (const c of VALID_CASES) {
      const dir = writeCaseProject(t, c);
      const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
      check(r.code === 0, () => `${c.name}: exit ${r.code} ${summarize(r.stdout)} ${summarize(r.stderr)}`);
    }
    assert.equal(layout.calls('session').length, VALID_CASES.length);
  });
});

describe('missing and unreadable config files (SPEC-3, SPEC-4, REQ-005, REQ-019, C1-5)', () => {
  test('a missing --config is named exactly as typed, not normalized', (t) => {
    const dir = scratchProject(t, minimalProject());
    for (const typed of ['./x/../k.jsonc', 'missing.jsonc', 'sub\\none.jsonc', 'a//b.jsonc', ' spaced .jsonc', 'Kumito.Config.jsonc']) {
      if (typed === 'Kumito.Config.jsonc' && existsSync(join(dir, typed))) continue; // a case-insensitive file system finds the real file
      const diagnostics = expectInvalid(loadConfig(typed, dir), typed);
      assert.equal(diagnostics.length, 1, typed);
      check(diagnostics[0]?.message.includes(typed) === true, () => `${typed}: ${summarize(diagnostics[0]?.message)}`);
    }
  });

  test('a missing --config through the process names the typed path', async (t) => {
    const dir = scratchProject(t, minimalProject());
    const diagnostics = await expectCliConfigError(t, dir, ['--config', './x/../k.jsonc']);
    assert.equal(diagnostics.length, 1);
    assert.ok(diagnostics[0]?.message.includes('./x/../k.jsonc'), diagnostics[0]?.message);
  });

  test('--config naming a directory, or a path through a regular file, is config/invalid (not a fault)', (t) => {
    const dir = scratchProject(t, { ...minimalProject(), 'conf.jsonc/inner.txt': 'x', 'file.txt': 'x' });
    for (const typed of ['conf.jsonc', 'src', 'src/index.html/k.jsonc', 'file.txt/k.jsonc']) {
      const diagnostics = expectInvalid(loadConfig(typed, dir), typed);
      assert.equal(diagnostics.length, 1, typed);
      assert.ok(diagnostics[0]?.message.includes(typed), typed);
    }
  });

  test('--config through the process: directory and path through a file', async (t) => {
    const dir = scratchProject(t, { ...minimalProject(), 'conf.jsonc/inner.txt': 'x', 'file.txt': 'x' });
    for (const typed of ['conf.jsonc', 'file.txt/k.jsonc']) {
      const diagnostics = await expectCliConfigError(t, dir, ['--config', typed]);
      assert.equal(diagnostics.length, 1, typed);
      assert.ok(diagnostics[0]?.message.includes(typed), typed);
    }
  });

  test('a 300-character basename (ENAMETOOLONG) is a missing config named as typed', async (t) => {
    const dir = scratchProject(t, minimalProject());
    const typed = 'a'.repeat(300) + '.jsonc';
    const diagnostics = expectInvalid(loadConfig(typed, dir), 'long name');
    assert.equal(diagnostics.length, 1);
    assert.ok(diagnostics[0]?.message.includes(typed), 'the full name as typed');
    const cli = await expectCliConfigError(t, dir, ['--config', typed]);
    assert.equal(cli.length, 1);
    assert.ok(cli[0]?.message.includes(typed));
    const nested = `${'b'.repeat(300)}/k.jsonc`;
    assert.ok(expectInvalid(loadConfig(nested, dir), 'long directory')[0]?.message.includes(nested));
  });

  test('a self-referencing symbolic link (ELOOP) is a missing config named as typed', async (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    if (!trySymlink('loop.jsonc', join(dir, 'loop.jsonc'), 'file')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    const diagnostics = expectInvalid(loadConfig('loop.jsonc', dir), 'loop');
    assert.equal(diagnostics.length, 1);
    assert.ok(diagnostics[0]?.message.includes('loop.jsonc'));
    const cli = await expectCliConfigError(t, dir, ['--config', 'loop.jsonc']);
    assert.equal(cli.length, 1);
    assert.ok(cli[0]?.message.includes('loop.jsonc'));
  });

  test('a default kumito.config.jsonc that is a self-referencing link is a missing config', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    if (!trySymlink('kumito.config.jsonc', join(dir, 'kumito.config.jsonc'), 'file')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    const diagnostics = expectInvalid(loadConfig(undefined, dir), 'default loop');
    assert.ok(diagnostics[0]?.message.includes('kumito.config.jsonc'));
  });

  test('a name Node rejects before asking the OS (NUL) is a missing config named as typed', (t) => {
    const dir = scratchProject(t, minimalProject());
    const typed = 'a\u0000b.jsonc';
    const diagnostics = expectInvalid(loadConfig(typed, dir), 'NUL');
    assert.equal(diagnostics.length, 1);
  });

  test('a typed name with line terminators is still one missing-config diagnostic', (t) => {
    const dir = scratchProject(t, minimalProject());
    const diagnostics = expectInvalid(loadConfig('x\ny\u2028z.jsonc', dir), 'line terminators');
    assert.equal(diagnostics.length, 1);
  });

  test('MISSING_CONFIG_ERROR_CODES is the OQ-10 set', () => {
    assert.deepEqual([...MISSING_CONFIG_ERROR_CODES].sort(), ['EISDIR', 'ELOOP', 'ENAMETOOLONG', 'ENOENT', 'ENOTDIR', 'ERR_INVALID_ARG_VALUE']);
  });

  test('read errors are classified by code: the missing set -> config/invalid, any other -> kumito/io-error', (t) => {
    const dir = scratchProject(t, minimalProject());
    const target = join(dir, 'kumito.config.jsonc');
    const original = fs.readFileSync;
    let code = '';
    const fake = function (this: unknown, file: unknown, ...rest: unknown[]): unknown {
      if (typeof file === 'string' && resolve(file) === target) {
        throw Object.assign(new Error(`${code}: simulated read error`), { code, errno: -1, syscall: 'open', path: file });
      }
      return (original as (...a: unknown[]) => unknown).call(this, file, ...rest);
    };
    (fs as { readFileSync: unknown }).readFileSync = fake;
    syncBuiltinESMExports();
    try {
      for (const missing of MISSING_CONFIG_ERROR_CODES) {
        code = missing;
        const diagnostics = expectInvalid(loadConfig(undefined, dir), missing);
        assert.equal(diagnostics.length, 1, missing);
        assert.ok(diagnostics[0]?.message.includes('kumito.config.jsonc'), missing);
      }
      for (const other of ['EACCES', 'EPERM', 'EIO', 'EMFILE', 'EBUSY']) {
        code = other;
        const d = expectFault(loadConfig(undefined, dir), other);
        assert.ok(d.message.includes(other), `${other}: ${d.message}`);
      }
    } finally {
      (fs as { readFileSync: unknown }).readFileSync = original;
      syncBuiltinESMExports();
    }
  });

  test(
    'an existing unreadable config is an I/O fault (kumito/io-error, stage runtime, exit 2)',
    { skip: process.platform === 'win32' || process.getuid?.() === 0 ? 'chmod cannot deny reading on win32 or to root' : false },
    async (t) => {
      const dir = scratchProject(t, minimalProject());
      const file = join(dir, 'kumito.config.jsonc');
      const restore = (): void => chmodSync(file, 0o644);
      onCleanup(dir, restore);
      chmodSync(file, 0o000);
      try {
        expectFault(loadConfig(undefined, dir), 'unreadable');
        const layout = sourceLayout(t);
        const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
        assert.equal(r.code, 2);
        const report = parseReport(r.stdout);
        assert.equal(report.result, 'error');
        assert.deepEqual(report.diagnostics.map((d: Diagnostic) => d.ruleId), ['kumito/io-error']);
        assert.equal(report.diagnostics[0].stage, 'runtime');
        assert.doesNotMatch(r.stdout, /\n\s+at /, 'no stack trace on stdout');
        assert.deepEqual(layout.calls('session'), []);
      } finally {
        try {
          restore();
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
    },
  );

  // C1-8 (SPEC-3): only a missing config is named as typed; an I/O fault on an existing
  // config names it relative to the project root (its directory), i.e. by its basename.
  test(
    'C1-8: an unreadable config given as a directory-qualified or absolute --config is named relative to the project root',
    { skip: process.platform === 'win32' || process.getuid?.() === 0 ? 'chmod cannot deny reading on win32 or to root' : false },
    async (t) => {
      const dir = scratchProject(t, {
        'nested-conf-dir/k.jsonc': JSON.stringify({ siteUrl: SITE }),
        'nested-conf-dir/src/index.html': 'x',
      });
      const file = join(dir, 'nested-conf-dir', 'k.jsonc');
      const restore = (): void => chmodSync(file, 0o644);
      onCleanup(dir, restore);
      chmodSync(file, 0o000);
      const assertRootRelative = (message: string, context: string): void => {
        check(message.includes('k.jsonc'), () => `${context}: names the config: ${summarize(message)}`);
        check(!message.includes('nested-conf-dir'), () => `${context}: not the typed directory: ${summarize(message)}`);
        check(!message.includes(dir), () => `${context}: not an absolute path: ${summarize(message)}`);
      };
      try {
        const layout = sourceLayout(t);
        for (const typed of ['nested-conf-dir/k.jsonc', './nested-conf-dir/k.jsonc', file]) {
          assertRootRelative(expectFault(loadConfig(typed, dir), typed).message, `loadConfig ${typed}`);
          for (const format of ['json', 'text'] as const) {
            const r = await runCli(layout.cli, ['check', '--format', format, '--config', typed], { cwd: dir });
            assert.equal(r.code, 2, `${typed} ${format}: ${r.stderr}`);
            if (format === 'json') {
              const report = parseReport(r.stdout);
              assert.equal(report.result, 'error');
              assert.deepEqual(report.diagnostics.map((d: Diagnostic) => d.ruleId), ['kumito/io-error']);
              assertRootRelative(report.diagnostics[0].message, `CLI json ${typed}`);
            } else {
              assertRootRelative(r.stdout, `CLI text ${typed}`);
            }
          }
        }
        assert.deepEqual(layout.calls('session'), []);
      } finally {
        try {
          restore();
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
    },
  );

  test(
    'C1-8: an I/O fault while validating a directory-qualified --config names the config relative to the project root',
    { skip: process.platform === 'win32' || process.getuid?.() === 0 ? 'chmod cannot deny reading on win32 or to root' : false },
    async (t) => {
      const dir = scratchProject(t, {
        'nested-conf-dir/k.jsonc': JSON.stringify({ siteUrl: SITE, globalCss: ['a.css'] }),
        'nested-conf-dir/src/a.css': 'a{}\n',
      });
      const src = join(dir, 'nested-conf-dir', 'src');
      const restore = (): void => chmodSync(src, 0o755);
      onCleanup(dir, restore);
      chmodSync(src, 0o000);
      try {
        for (const typed of ['nested-conf-dir/k.jsonc', join(dir, 'nested-conf-dir', 'k.jsonc')]) {
          const message = expectFault(loadConfig(typed, dir), typed).message;
          check(message.includes('k.jsonc'), () => `${typed}: names the config: ${summarize(message)}`);
          check(!message.includes('nested-conf-dir'), () => `${typed}: not the typed directory: ${summarize(message)}`);
          check(!message.includes(dir), () => `${typed}: not an absolute path: ${summarize(message)}`);
        }
      } finally {
        try {
          restore();
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
    },
  );

  test('C1-8: a missing directory-qualified or absolute --config is still named exactly as typed', (t) => {
    const dir = scratchProject(t, minimalProject());
    for (const typed of ['nested-conf-dir/k.jsonc', join(dir, 'nested-conf-dir', 'k.jsonc')]) {
      const diagnostics = expectInvalid(loadConfig(typed, dir), typed);
      assert.equal(diagnostics.length, 1, typed);
      check(diagnostics[0]?.message.includes(typed) === true, () => `${typed}: ${summarize(diagnostics[0]?.message)}`);
    }
  });

  test('the repository CLI reports a missing config without any stand-in', async (t) => {
    const dir = scratchProject(t, {});
    const r = await runCli(REPO_CLI, ['check', '--format', 'json'], { cwd: dir });
    assert.equal(r.code, 2);
    const report = parseReport(r.stdout);
    assert.deepEqual(report.diagnostics.map((d: Diagnostic) => d.ruleId), ['config/invalid']);
  });
});

describe('config lookup and reading (SPEC-3, REQ-005, REQ-006)', () => {
  test('the project root is the directory of --config, resolved against cwd', (t) => {
    const dir = scratchProject(t, {
      'conf/k.jsonc': JSON.stringify({ siteUrl: SITE, globalCss: ['a.css'] }),
      'conf/src/a.css': 'a{}\n',
      'src/index.html': 'x',
    });
    const config = expectOk(loadConfig('conf/k.jsonc', dir), 'relative --config');
    assert.equal(config.projectRoot, join(dir, 'conf'));
    assert.deepEqual(config.globalCss, ['a.css']);
    const abs = expectOk(loadConfig(join(dir, 'conf', 'k.jsonc'), parse(dir).root), 'absolute --config');
    assert.equal(abs.projectRoot, join(dir, 'conf'));
  });

  test('without --config, kumito.config.jsonc in cwd; projectRoot is absolute and not realpathed', (t) => {
    const dir = scratchProject(t, minimalProject());
    const config = expectOk(loadConfig(undefined, dir), 'default name');
    assert.equal(config.projectRoot, resolve(dir));
  });

  test('a config named differently in cwd is not picked up', (t) => {
    const dir = scratchProject(t, { 'kumito.config.json': JSON.stringify({ siteUrl: SITE }), 'src/index.html': 'x' });
    const diagnostics = expectInvalid(loadConfig(undefined, dir), 'kumito.config.json is not the default name');
    assert.ok(diagnostics[0]?.message.includes('kumito.config.jsonc'));
  });

  test('a UTF-8 BOM at the start is accepted (OQ-6)', (t) => {
    const dir = scratchProject(t, {
      'kumito.config.jsonc': Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('{"siteUrl":"https://example.com"}')]),
      'src/index.html': 'x',
    });
    expectOk(loadConfig(undefined, dir), 'BOM');
  });

  test('bytes that are not UTF-8 are config/invalid, not a fault', (t) => {
    for (const bytes of [
      Buffer.from([0x7b, 0x22, 0x73, 0xff, 0x22, 0x3a, 0x31, 0x7d]),
      Buffer.concat([Buffer.from('{"siteUrl":"https://example.com","lang":"'), Buffer.from([0xc3, 0x28]), Buffer.from('"}')]),
      Buffer.concat([Buffer.from('{"siteUrl":"https://example.com","lang":"'), Buffer.from([0xed, 0xa0, 0x80]), Buffer.from('"}')]),
      Buffer.concat([Buffer.from('{"siteUrl":"https://example.com"}'), Buffer.from([0xe3, 0x81])]),
    ]) {
      const dir = scratchProject(t, { 'kumito.config.jsonc': bytes, 'src/index.html': 'x' });
      assert.equal(expectInvalid(loadConfig(undefined, dir), 'invalid UTF-8').length, 1);
    }
  });

  test('an empty file and a file of only whitespace and comments are config/invalid', (t) => {
    for (const text of ['', '   \n\t', '// only a comment\n', '/* block */']) {
      const dir = scratchProject(t, { 'kumito.config.jsonc': text, 'src/index.html': 'x' });
      expectInvalid(loadConfig(undefined, dir), JSON.stringify(text));
    }
  });

  test('a JSONC defect reports line and column (code points, CRLF) in the message, with no location', (t) => {
    const lf = scratchProject(t, { 'kumito.config.jsonc': '{\n  "siteUrl": "https://example.com",\n  "preset": \n}\n', 'src/index.html': 'x' });
    const [d1] = expectInvalid(loadConfig(undefined, lf), 'LF');
    assert.match(d1?.message ?? '', /line 4, column 1\b/);
    const crlf = scratchProject(t, {
      'kumito.config.jsonc': '{\r\n "siteUrl": "https://example.com",\r\n "lang": "\u{1F600}", @}\r\n',
      'src/index.html': 'x',
    });
    const [d2] = expectInvalid(loadConfig(undefined, crlf), 'CRLF + emoji');
    assert.match(d2?.message ?? '', /line 3, column 15\b/, 'the emoji counts as one column');
  });

  test('loading never writes into the project', (t) => {
    const dir = copyFixture(t, 'valid-commented');
    const before = readFileSync(join(dir, 'kumito.config.jsonc'));
    expectOk(loadConfig(undefined, dir), 'valid-commented');
    assert.deepEqual(readFileSync(join(dir, 'kumito.config.jsonc')), before);
    assert.ok(!existsSync(join(dir, 'dist')), 'no output directory is created');
  });
});

describe('EffectiveConfig: defaults and values (SPEC-12, REQ-012)', () => {
  test('a minimal config gets every default', (t) => {
    const dir = scratchProject(t, minimalProject());
    const config = expectOk(loadConfig(undefined, dir), 'minimal');
    assert.deepEqual(config, {
      projectRoot: resolve(dir),
      srcDir: 'src',
      outDir: 'dist',
      siteUrl: SITE,
      basePath: '',
      preset: 'internal-docs',
      levels: {},
      lang: null,
      globalCss: [],
      globalJs: [],
      pageJs: [],
      redirects: {},
      allowExternalRedirects: false,
      allowExternalResources: [],
      rules: {},
      approvals: [],
    });
  });

  test('every key is carried as written; $schema is dropped; order is kept', (t) => {
    const value = (VALID_CASES.find((c) => c.name === 'every key with valid values')?.value ?? {}) as Record<string, any>;
    const dir = writeCaseProject(t, { text: JSON.stringify(value) });
    const config = expectOk(loadConfig(undefined, dir), 'every key');
    const { $schema: _dropped, ...rest } = value;
    assert.deepEqual(config, { projectRoot: resolve(dir), ...rest });
    assert.ok(!('$schema' in config));
    assert.deepEqual(config.globalCss, ['b.css', 'a.css', 'sub/c.css'], 'link order kept');
    assert.deepEqual(config.pageJs, ['index.html', 'missing.html', 'index.html'], 'pageJs duplicates are not U1 errors');
  });

  test('external redirect values are kept exactly as written (OQ-9)', (t) => {
    const redirects = { '/old/': 'https://example.org/a/../b?q=1#f', '/x/': 'https://EXAMPLE.org', '/y/': 'HTTPS://x.org/a', '/z/': '/' };
    const dir = writeCaseProject(t, { text: JSON.stringify({ siteUrl: SITE, allowExternalRedirects: true, redirects }) });
    const config = expectOk(loadConfig(undefined, dir), 'external');
    assert.deepEqual(config.redirects, redirects);
    assert.equal(config.allowExternalRedirects, true);
  });

  test('lang is kept as written (not canonicalized)', (t) => {
    const dir = writeCaseProject(t, { text: JSON.stringify({ siteUrl: SITE, lang: 'en-us' }) });
    assert.equal(expectOk(loadConfig(undefined, dir), 'lang').lang, 'en-us');
  });

  test('approvals are copied with only their four keys', (t) => {
    const dir = writeCaseProject(t, { text: JSON.stringify({ siteUrl: SITE, approvals: [APPROVAL] }) });
    const config = expectOk(loadConfig(undefined, dir), 'approvals');
    assert.deepEqual(config.approvals, [APPROVAL]);
    assert.deepEqual(Object.keys(config.approvals[0] ?? {}).sort(), ['file', 'hash', 'reason', 'rule']);
  });

  test('"__proto__" inside rules is ordinary data and pollutes nothing', (t) => {
    const dir = writeCaseProject(t, { text: '{"siteUrl":"https://example.com","rules":{"__proto__":{"polluted":true},"css/no-important":"off"}}' });
    const config = expectOk(loadConfig(undefined, dir), '__proto__');
    assert.ok(Object.prototype.hasOwnProperty.call(config.rules, '__proto__'), 'own key');
    assert.deepEqual(Object.keys(config.rules).sort(), ['__proto__', 'css/no-important']);
    assert.equal((config.rules as any).polluted, undefined);
    assert.equal(({} as any).polluted, undefined);
    assert.equal(Object.getPrototypeOf(config.rules), Object.prototype);
  });

  test('a rules value nested 4,000 and 10,000 deep is accepted and kept (C1-3)', (t) => {
    for (const depth of [4000, 10000]) {
      const dir = writeCaseProject(t, { text: `{"siteUrl":"https://example.com","rules":{"x/deep":${deepObjectText(depth)}}}` });
      const config = expectOk(loadConfig(undefined, dir), `depth ${depth}`);
      const value = config.rules['x/deep'];
      check(depthOf(value) === depth + 1, () => `depth ${depth}: got ${depthOf(value)}`);
      const { links, leaf } = walkChain(value);
      check(links === depth, () => `depth ${depth}: ${links} links`);
      check(leaf !== null && typeof leaf === 'object' && (leaf as { level?: unknown }).level === 'strict' && Object.keys(leaf).length === 1, () => `leaf ${summarize(leaf)}`);
    }
  });

  test('the 10,000-deep rules value through the process: no fault, the session receives it once', async (t) => {
    const session = `
import { appendFileSync } from 'node:fs';
function depthOf(value) {
  let max = 0;
  const stack = [[value, 0]];
  while (stack.length > 0) {
    const [node, depth] = stack.pop();
    if (node === null || typeof node !== 'object') continue;
    const here = depth + 1;
    if (here > max) max = here;
    for (const child of Object.values(node)) stack.push([child, here]);
  }
  return max;
}
export function runSession(command, config, format) {
  appendFileSync(new URL('./calls.jsonl', import.meta.url), JSON.stringify({ command, format, depth: depthOf(config.rules['x/deep']) }) + '\\n');
  return { diagnostics: [], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const dir = writeCaseProject(t, { text: `{"siteUrl":"https://example.com","rules":{"x/deep":${deepObjectText(10000)}}}` });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: dir });
    check(r.code === 0, () => `exit ${r.code}: ${summarize(r.stdout)} ${summarize(r.stderr)}`);
    assert.equal(parseReport(r.stdout).result, 'pass');
    assert.deepEqual(layout.calls('session'), [{ command: 'check', format: 'json', depth: 10001 }]);
  });
});

describe('parseJsonc (REQ-006)', () => {
  test('comments, trailing commas and nested values', () => {
    const r = parseJsonc('// a\n{ /* b */ "x": [1, 2, ], "y": {"z": "w",}, "n": null, "t": true, "f": -1.5e2, }\n');
    check(r.ok, () => summarize(r));
    assert.deepEqual(r.value, { x: [1, 2], y: { z: 'w' }, n: null, t: true, f: -150 });
  });

  test('decoded strings and escaped keys', () => {
    const r = parseJsonc('{"\\u0061b":"\\n\\u00e9\\ud83d\\ude00"}');
    check(r.ok, () => summarize(r));
    assert.deepEqual(r.value, { ab: '\n\u00e9\u{1F600}' });
  });

  test('empty containers and the empty key', () => {
    const r = parseJsonc('{"":{},"b":[],"c":[{}],"d":""}');
    check(r.ok, () => summarize(r));
    assert.deepEqual(r.value, { '': {}, b: [], c: [{}], d: '' });
  });

  test('defects carry an offset and a one-line message, and never throw', () => {
    const texts = ['', ' ', '{', '}', '[]', '{"a":1,,}', '{"a" 1}', '{"a":}', '{"a":1}{', '{"a":1,"a":2}', '{,}', '{"a":[1,]]}', 'x', '{"a":1}/*', '\u0000', '{"a":1}x', '"s"', '1', 'true', '{"a":[,1]}', '{"a":{"b":1,"b":2}}', '{"a":[{"x":1,"x":1}]}', deepArrayText(100000), '{"a":' + '['.repeat(50000)];
    for (const text of texts) {
      const r = parseJsonc(text);
      check(!r.ok, () => `${summarize(text.slice(0, 40))} should be a defect`);
      const { offset, message } = r;
      check(Number.isInteger(offset) && offset >= 0 && offset <= text.length, () => `offset ${offset}`);
      check(!/[\r\n\u2028\u2029]/.test(message), () => `one line: ${summarize(message)}`);
    }
  });

  test('a duplicate key reports the offset of the second occurrence', () => {
    const text = '{"siteUrl":"a",\n"siteUrl":"b"}';
    const r = parseJsonc(text);
    check(!r.ok, () => summarize(r));
    assert.equal(r.offset, text.lastIndexOf('"siteUrl"'));
    assert.ok(r.message.includes('siteUrl'));
  });

  test('duplicate keys are detected by decoded value at every depth', () => {
    for (const text of ['{"a":1,"\\u0061":2}', '{"x":{"y":{"z":{"k":1,"k":2}}}}', '{"x":[[{"k":1,"\\u006b":2}]]}']) {
      check(parseJsonc(text).ok === false, () => text);
    }
    check(parseJsonc('{"x":{"k":1},"y":{"k":2}}').ok, () => 'the same key in two objects is fine');
  });

  test('the key path of the containing value is named', () => {
    const cases: [string, string][] = [
      ['{"levels":{"css":"strict","css":"relaxed"}}', 'levels'],
      ['{"globalCss":["a.css",,]}', 'globalCss'],
      ['{"redirects":{"/a/":"/","/a/":"/b/"}}', 'redirects'],
    ];
    for (const [text, path] of cases) {
      const r = parseJsonc(text);
      check(!r.ok, () => text);
      check(r.message.includes(path), () => `${text}: ${r.message}`);
    }
  });

  test('"__proto__" is an ordinary own key and no prototype changes', () => {
    const r = parseJsonc('{"__proto__":{"polluted":1},"constructor":{"prototype":{"x":1}}}');
    check(r.ok, () => summarize(r));
    assert.ok(Object.prototype.hasOwnProperty.call(r.value, '__proto__'));
    assert.equal(Object.getPrototypeOf(r.value), Object.prototype);
    assert.equal(({} as any).polluted, undefined);
  });

  test('objects nested 100,000 deep parse without overflowing the stack', () => {
    const r = parseJsonc(`{"a":${deepObjectText(100000)}}`);
    check(r.ok, () => 'deep object');
    check(depthOf(r.value) === 100002, () => `depth ${depthOf(r.value)}`);
  });
});

describe('jsonc-parser token numbers the parser relies on (plan section 5 drift test)', () => {
  // jsonc.ts copies these numbers from jsonc-parser@3.3.1 lib/umd/main.d.ts, because the
  // ambient const enums SyntaxKind and ScanError cannot be used as values under
  // isolatedModules. A dependency change that renumbers them fails here.
  const SYNTAX_KIND: [string, number][] = [
    ['{', 1], ['}', 2], ['[', 3], [']', 4], [',', 5], [':', 6], ['null', 7], ['true', 8], ['false', 9],
    ['"s"', 10], ['12', 11], ['// c', 12], ['/* c */', 13], ['\n', 14], [' ', 15], ['@', 16], ['', 17],
  ];
  for (const [sample, kind] of SYNTAX_KIND) {
    test(`scanning ${JSON.stringify(sample)} gives SyntaxKind ${kind}`, () => {
      const scanner = createScanner(sample, false);
      assert.equal(scanner.scan(), kind);
    });
  }

  const SCAN_ERROR: [string, number][] = [
    ['"ok"', 0], ['/* open', 1], ['"open', 2], ['1.', 3], ['"\\u12"', 4], ['"\\x"', 5], ['"\u0001"', 6],
  ];
  for (const [sample, error] of SCAN_ERROR) {
    test(`scanning ${JSON.stringify(sample)} gives ScanError ${error}`, () => {
      const scanner = createScanner(sample, false);
      scanner.scan();
      assert.equal(scanner.getTokenError(), error);
    });
  }
});

describe('validateConfig (REQ-007 to REQ-011)', () => {
  test('reports every defect, each message starting with its key path', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const r = validateConfig({ siteUrl: SITE, preset: 'x', basePath: 'docs', lang: 'en_US!', globalCss: ['missing.css'], levels: { foo: 'strict' } }, dir);
    check(!r.ok, () => summarize(r));
    for (const d of r.diagnostics) assertConfigInvalid(d, 'multi');
    for (const key of ['preset', 'basePath', 'lang', 'globalCss[0]', 'levels.foo']) {
      check(r.diagnostics.some((d) => d.message.startsWith(key)), () => `${key}: ${summarize(r.diagnostics.map((d) => d.message))}`);
    }
  });

  test('actual is the string value for strings and the JSON type name otherwise', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const cases: [unknown, string][] = [
      ['recommended', 'recommended'],
      [1, 'number'],
      [true, 'boolean'],
      [null, 'null'],
      [['strict'], 'array'],
      [{ a: 1 }, 'object'],
    ];
    for (const [preset, actual] of cases) {
      const r = validateConfig({ siteUrl: SITE, preset }, dir);
      check(!r.ok, () => summarize(preset));
      const d = r.diagnostics.find((x) => x.message.startsWith('preset'));
      assert.equal(d?.actual, actual, summarize(preset));
      assert.equal(typeof d?.expected, 'string', 'expected describes the allowed form');
    }
  });

  test('a wrong-typed value is never traversed (a 50,000-deep lang array is fine)', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const r = validateConfig({ siteUrl: SITE, lang: nestedArray(50000) }, dir);
    check(!r.ok, () => 'deep lang is invalid');
    check(r.diagnostics.some((d) => d.message.startsWith('lang') && d.actual === 'array'), () => summarize(r.diagnostics));
  });

  test('a missing siteUrl is reported even when other keys are fine', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const r = validateConfig({ preset: 'strict' }, dir);
    check(!r.ok, () => summarize(r));
    check(r.diagnostics.some((d) => d.message.startsWith('siteUrl')), () => summarize(r.diagnostics));
  });

  test('the input is neither mutated nor retained', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const value = { siteUrl: SITE, globalCss: ['a.css'], approvals: [{ ...APPROVAL }], redirects: { '/a/': '/' } };
    const snapshot = structuredClone(value);
    const r = validateConfig(value, dir);
    assert.deepEqual(value, snapshot);
    check(r.ok, () => summarize(r));
    value.globalCss.push('b.css');
    value.approvals[0]!.reason = 'changed';
    assert.deepEqual(r.config.globalCss, ['a.css']);
    assert.equal(r.config.approvals[0]?.reason, APPROVAL.reason);
  });

  test('redirect permission is read from the final value regardless of key order', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    const ok = validateConfig({ redirects: { '/old/': 'https://example.org/' }, siteUrl: SITE, allowExternalRedirects: true }, dir);
    check(ok.ok, () => summarize(ok));
    const no = validateConfig({ redirects: { '/old/': 'https://example.org/' }, siteUrl: SITE }, dir);
    assert.equal(no.ok, false);
  });

  test('a wrong-typed allowExternalRedirects is reported once; external values are then judged without permission', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    for (const permission of ['true', 1, null, [true], { yes: true }]) {
      const r = validateConfig({ siteUrl: SITE, allowExternalRedirects: permission, redirects: { '/old/': 'https://x.org/a' } }, dir);
      check(!r.ok, () => summarize(permission));
      const own = r.diagnostics.filter((d) => d.message.startsWith('allowExternalRedirects'));
      assert.equal(own.length, 1, summarize(permission));
      check(r.diagnostics.some((d) => d.message.startsWith('redirects')), () => `external value without permission: ${summarize(r.diagnostics)}`);
    }
    const inSite = validateConfig({ siteUrl: SITE, allowExternalRedirects: 'true', redirects: { '/old/': '/new/' } }, dir);
    check(!inSite.ok, () => 'wrong type');
    assert.deepEqual(inSite.diagnostics.map((d) => d.message.split(/[.:[ ]/)[0]), ['allowExternalRedirects']);
  });

  test('approvals equal in all four fields are rejected; any difference is accepted', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    for (const field of ['file', 'rule', 'reason', 'hash'] as const) {
      const other = { ...APPROVAL, [field]: field === 'hash' ? 'sha256:' + 'e'.repeat(64) : field === 'file' ? 'src/a.css' : 'other' };
      check(validateConfig({ siteUrl: SITE, approvals: [APPROVAL, other] }, dir).ok, () => field);
    }
    assert.equal(validateConfig({ siteUrl: SITE, approvals: [APPROVAL, { ...APPROVAL }] }, dir).ok, false);
    assert.equal(HASH.length, 'sha256:'.length + 64);
  });

  test('globalCss/globalJs naming a self-referencing link, or srcDir naming one, is config/invalid at stage config (S1-4)', async (t) => {
    const dir = writeCaseProject(t, { text: JSON.stringify({ siteUrl: SITE, globalCss: ['loop.css'], globalJs: ['loop.js'] }) });
    if (!trySymlink('loop.css', join(dir, 'src', 'loop.css'), 'file') || !trySymlink('loop.js', join(dir, 'src', 'loop.js'), 'file')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    const diagnostics = expectInvalid(loadConfig(undefined, dir), 'globalCss loop');
    check(diagnostics.some((d) => d.message.startsWith('globalCss[0]')), () => summarize(diagnostics));
    check(diagnostics.some((d) => d.message.startsWith('globalJs[0]')), () => summarize(diagnostics));
    const cli = await expectCliConfigError(t, dir);
    check(cli.some((d) => d.message.startsWith('globalCss[0]')), () => summarize(cli));

    const src = writeCaseProject(t, { text: JSON.stringify({ siteUrl: SITE, srcDir: 'loopdir' }) });
    if (!trySymlink('loopdir', join(src, 'loopdir'), 'dir')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    const srcDiagnostics = expectInvalid(loadConfig(undefined, src), 'srcDir loop');
    check(srcDiagnostics.some((d) => d.message.startsWith('srcDir')), () => summarize(srcDiagnostics));
    const srcCli = await expectCliConfigError(t, src);
    check(srcCli.some((d) => d.message.startsWith('srcDir')), () => summarize(srcCli));
  });

  test('existence checks follow working links (srcDir and globalCss behind a symbolic link exist)', (t) => {
    const dir = writeCaseProject(t, { text: '{}' });
    if (!trySymlink('a.css', join(dir, 'src', 'linked.css'), 'file')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    check(validateConfig({ siteUrl: SITE, globalCss: ['linked.css'] }, dir).ok, () => 'a link to an existing file is an existing file');
  });
});

describe('config path helpers (REQ-008, REQ-009)', () => {
  test('isConfigPath', () => {
    for (const s of ['a', 'a.css', 'sub/c.css', 'a b/c', '.hidden', 'a/.b', '...', 'a..b', '\u00e9/x', 'C:', 'C:/x']) assert.equal(isConfigPath(s), true, s);
    for (const s of ['', '.', '..', './a', '/a', 'a/', 'a//b', 'a/./b', 'a/../b', '../a', 'a\\b', '\\a', 'a/..', '//', 'a/.']) assert.equal(isConfigPath(s), false, s);
  });

  test('isIgnoredPath (SPEC-13 as stated by the catalog)', () => {
    for (const s of ['.hidden.css', '.x/a.css', 'a/.b/c.css', 'Thumbs.db', 'sub/Thumbs.db', 'desktop.ini', 'a/desktop.ini/x']) assert.equal(isIgnoredPath(s), true, s);
    for (const s of ['a.css', 'x.y.css', 'sub/c.css', 'a/b.c/d', 'Thumbs.db.css', 'my-desktop.ini', 'thumbs.db', 'Desktop.ini']) assert.equal(isIgnoredPath(s), false, s);
  });

  test('isInside with POSIX separators, including the file-system root', () => {
    assert.equal(isInside('/a/b', '/a', '/'), true);
    assert.equal(isInside('/a/b/c', '/a', '/'), true);
    assert.equal(isInside('/a', '/a', '/'), false);
    assert.equal(isInside('/ab', '/a', '/'), false);
    assert.equal(isInside('/a', '/a/b', '/'), false);
    assert.equal(isInside('/a', '/', '/'), true);
    assert.equal(isInside('/', '/', '/'), false);
  });

  test('isInside with win32 separators, including drive roots (S1-3)', () => {
    assert.equal(isInside('C:\\a\\b', 'C:\\a', '\\'), true);
    assert.equal(isInside('C:\\a', 'C:\\', '\\'), true);
    assert.equal(isInside('C:\\', 'C:\\', '\\'), false);
    assert.equal(isInside('C:\\ab', 'C:\\a', '\\'), false);
    assert.equal(isInside('C:\\a', 'C:\\a', '\\'), false);
    assert.equal(isInside('D:\\a', 'C:\\', '\\'), false);
    assert.equal(isInside('D:\\project\\C:\\outside', 'D:\\project', '\\'), true, 'a drive-like segment joined under the project root');
    assert.equal(isInside('C:\\outside', 'D:\\project', '\\'), false);
    assert.equal(isInside('D:\\project', 'D:\\project\\C:', '\\'), false);
  });

  test('existsLiterally compares each name by code point (no case folding)', (t) => {
    const dir = copyFixture(t, 'config-base');
    const src = join(dir, 'src');
    assert.equal(existsLiterally(src, 'a.css', 'file'), true);
    assert.equal(existsLiterally(src, 'sub/c.css', 'file'), true);
    assert.equal(existsLiterally(src, 'sub', 'directory'), true);
    assert.equal(existsLiterally(dir, 'src', 'directory'), true);
    assert.equal(existsLiterally(src, 'A.css', 'file'), false);
    assert.equal(existsLiterally(src, 'SUB/c.css', 'file'), false);
    assert.equal(existsLiterally(dir, 'SRC', 'directory'), false);
    assert.equal(existsLiterally(src, 'sub', 'file'), false);
    assert.equal(existsLiterally(src, 'a.css', 'directory'), false);
    assert.equal(existsLiterally(src, 'missing.css', 'file'), false);
    assert.equal(existsLiterally(src, 'missing/x.css', 'file'), false);
    assert.equal(existsLiterally(src, 'a.css/x.css', 'file'), false);
  });

  test('existsLiterally does not apply Unicode normalization', (t) => {
    const dir = scratchProject(t, { 'src/caf\u00e9.css': 'a{}\n' });
    const src = join(dir, 'src');
    assert.equal(existsLiterally(src, 'caf\u00e9.css', 'file'), true);
    assert.equal(existsLiterally(src, 'cafe\u0301.css', 'file'), false);
  });

  test('existsLiterally: a self-referencing link is absent, not an error (S1-4)', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    if (!trySymlink('loop.css', join(dir, 'src', 'loop.css'), 'file')) {
      t.skip(SYMLINK_SKIP);
      return;
    }
    assert.equal(existsLiterally(join(dir, 'src'), 'loop.css', 'file'), false);
    assert.equal(existsLiterally(join(dir, 'src'), 'loop.css/x.css', 'file'), false);
  });

  test('outDir: valid and invalid forms against the project root and srcDir', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x', 'site/src/index.html': 'x' });
    mkdirSync(join(dir, 'dist'), { recursive: true });
    const ok = (extra: Record<string, unknown>) => validateConfig({ siteUrl: SITE, ...extra }, dir).ok;
    for (const outDir of ['dist', '../sibling-out', 'src-out', 'build/site', '../../x', 'srcx']) check(ok({ outDir }), () => outDir);
    check(ok({ srcDir: 'site/src', outDir: 'site/out' }), () => 'sibling of a nested srcDir');
    for (const outDir of ['..', '../..', Array(64).fill('..').join('/'), 'src', 'src/out', 'src/a/b', '/abs', 'a\\b', 'a/../b', 'dist/', '', '.', './dist', '../x/..', `../${parse(dir).base}`, `../${parse(dir).base}/src`]) {
      check(!ok({ outDir }), () => `outDir ${outDir} must be invalid`);
    }
    check(!ok({ srcDir: 'site/src', outDir: 'site' }), () => 'an ancestor of srcDir');
    check(!ok({ srcDir: 'dist' }), () => 'the default outDir equals srcDir');
    writeFileSync(join(dir, 'dist', 'index.html'), 'x');
    check(ok({ srcDir: 'dist', outDir: 'out' }), () => 'srcDir dist with another outDir');
  });

  test('outDir segments that look like drives are plain names under the project root on every OS (S1-3)', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    const root = parse(dir).root;
    const first = dir.slice(root.length).split(sep)[0] ?? 'tmp';
    const drive = process.platform === 'win32' ? root.slice(0, 2) : 'C:';
    const cases = ['C:/outside', 'C:', '../C:/x', 'D:/project', `${drive}/outside`, drive, `../${drive}/x`, `${drive}/${first}`, `${drive}/${first}/x`];
    for (const outDir of cases) {
      const r = validateConfig({ siteUrl: SITE, outDir }, dir);
      check(r.ok, () => `outDir ${outDir} is <projectRoot>/${outDir}, valid: ${summarize(r)}`);
      assert.equal(r.config.outDir, outDir, 'kept as written');
    }
  });
});
