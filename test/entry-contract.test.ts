/*
 * Issue #28, section 4: the entry contract of src/config/handoff.ts and the output-directory
 * resolver. REQ-018 to REQ-022, REQ-027 (with the correction of REQ-018: `configFile.name`
 * is the config file's path relative to `config.projectRoot`, `/`-separated; the project
 * root is the config file's own directory, so it is the file's basename).
 */

import assert from 'node:assert/strict';
import fs, { statSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { describe, test } from 'node:test';
import { loadConfig } from '../src/config/load.ts';
import { resolveOutDir, validateConfig } from '../src/config/validate.ts';
import type { EffectiveConfig } from '../src/types.ts';
import { check, expectKind, summarize } from './helpers/assert.ts';
import { SITE } from './helpers/config-cases.ts';
import { compiledLayout, minimalProject, parseReport, runCli, scratchProject, sourceLayout, type Context, type Layout } from './helpers/layout.ts';

const CONFIG_KEYS = [
  'allowExternalRedirects', 'allowExternalResources', 'approvals', 'basePath', 'globalCss', 'globalJs', 'lang', 'levels',
  'outDir', 'pageJs', 'preset', 'projectRoot', 'redirects', 'rules', 'siteUrl', 'srcDir',
];

const sameStat = (actual: { size: number; mtimeMs: number }, path: string): void => {
  const stat = statSync(path);
  assert.equal(actual.size, stat.size, 'size equals a stat of the file');
  assert.equal(actual.mtimeMs, stat.mtimeMs, 'mtimeMs equals a stat of the file');
};

describe('loadConfig hands over configFile (REQ-018)', () => {
  test('success is { kind: ok, config, configFile } with exactly name, size and mtimeMs', (t) => {
    const dir = scratchProject(t, minimalProject());
    const ok = expectKind(loadConfig(undefined, dir), 'ok', 'minimal');
    assert.deepEqual(Object.keys(ok).sort(), ['config', 'configFile', 'kind']);
    assert.deepEqual(Object.keys(ok.configFile).sort(), ['mtimeMs', 'name', 'size']);
    assert.equal(ok.configFile.name, 'kumito.config.jsonc');
    assert.equal(typeof ok.configFile.size, 'number');
    assert.equal(typeof ok.configFile.mtimeMs, 'number');
    sameStat(ok.configFile, join(dir, 'kumito.config.jsonc'));
  });

  test('EffectiveConfig still has exactly its existing keys, and the bytes of the file are not handed over', (t) => {
    const dir = scratchProject(t, minimalProject());
    const ok = expectKind(loadConfig(undefined, dir), 'ok', 'minimal');
    assert.deepEqual(Object.keys(ok.config).sort(), CONFIG_KEYS);
    for (const value of Object.values(ok.configFile)) assert.ok(typeof value === 'string' || typeof value === 'number', 'only the name, the size and the mtime: no bytes, no text');
  });

  test('the name is the path relative to the project root with "/" separators: the basename, however --config was typed', (t) => {
    const dir = scratchProject(t, {
      'a.jsonc': JSON.stringify({ siteUrl: SITE }),
      'src/index.html': 'x',
      'sub/a.jsonc': JSON.stringify({ siteUrl: SITE }),
      'sub/src/index.html': 'x',
      'deep/er/k.jsonc': JSON.stringify({ siteUrl: SITE }),
      'deep/er/src/index.html': 'x',
    });
    const cases: [string, string, string][] = [
      ['a.jsonc', 'a.jsonc', join(dir, 'a.jsonc')],
      ['./a.jsonc', 'a.jsonc', join(dir, 'a.jsonc')],
      ['sub/a.jsonc', 'a.jsonc', join(dir, 'sub', 'a.jsonc')],
      ['deep/er/k.jsonc', 'k.jsonc', join(dir, 'deep', 'er', 'k.jsonc')],
      [join(dir, 'sub', 'a.jsonc'), 'a.jsonc', join(dir, 'sub', 'a.jsonc')],
      ['sub/../a.jsonc', 'a.jsonc', join(dir, 'a.jsonc')],
    ];
    for (const [typed, name, file] of cases) {
      const ok = expectKind(loadConfig(typed, dir), 'ok', typed);
      assert.equal(ok.configFile.name, name, typed);
      assert.equal(ok.config.projectRoot, resolve(file, '..'), typed);
      assert.doesNotMatch(ok.configFile.name, /[\\/]/, `${typed}: no separator, the root is the file's own directory`);
      sameStat(ok.configFile, file);
    }
  });

  test('size and mtimeMs follow the file: a larger, rewritten file gives a different pair', (t) => {
    const dir = scratchProject(t, minimalProject());
    const file = join(dir, 'kumito.config.jsonc');
    const before = expectKind(loadConfig(undefined, dir), 'ok', 'before').configFile;
    fs.writeFileSync(file, `${fs.readFileSync(file, 'utf8')}\n// ${'x'.repeat(500)}\n`);
    fs.utimesSync(file, new Date(2_000_000_000_000), new Date(2_000_000_000_000));
    const after = expectKind(loadConfig(undefined, dir), 'ok', 'after').configFile;
    assert.notEqual(after.size, before.size);
    assert.equal(after.mtimeMs, 2_000_000_000_000);
    sameStat(after, file);
  });

  test('invalid and fault results carry no configFile', (t) => {
    const missing = loadConfig('missing.jsonc', scratchProject(t, {}));
    assert.equal(missing.kind, 'invalid');
    assert.equal('configFile' in missing, false);
    const broken = loadConfig(undefined, scratchProject(t, { 'kumito.config.jsonc': '{ broken' }));
    assert.equal(broken.kind, 'invalid');
    assert.equal('configFile' in broken, false);
  });

  // One statSync immediately before the single read, both of the config file; a stat failure is
  // classified like a read failure. The calls are observed by patching the fs functions load.ts uses.
  describe('one stat, immediately before the one read', () => {
    function observe(dir: string, over?: { stat?: (path: string) => never; read?: (path: string) => never }): { calls: string[]; restore(): void } {
      const target = join(dir, 'kumito.config.jsonc');
      const calls: string[] = [];
      const originalStat = fs.statSync;
      const originalRead = fs.readFileSync;
      const isTarget = (file: unknown): boolean => typeof file === 'string' && resolve(file) === target;
      (fs as { statSync: unknown }).statSync = function (this: unknown, file: unknown, ...rest: unknown[]): unknown {
        if (isTarget(file)) {
          calls.push('stat');
          over?.stat?.(file as string);
        }
        return (originalStat as (...a: unknown[]) => unknown).call(this, file, ...rest);
      };
      (fs as { readFileSync: unknown }).readFileSync = function (this: unknown, file: unknown, ...rest: unknown[]): unknown {
        if (isTarget(file)) {
          calls.push('read');
          over?.read?.(file as string);
        }
        return (originalRead as (...a: unknown[]) => unknown).call(this, file, ...rest);
      };
      syncBuiltinESMExports();
      return {
        calls,
        restore() {
          (fs as { statSync: unknown }).statSync = originalStat;
          (fs as { readFileSync: unknown }).readFileSync = originalRead;
          syncBuiltinESMExports();
        },
      };
    }
    const errno = (code: string) => (): never => {
      throw Object.assign(new Error(`${code}: simulated`), { code, errno: -1, syscall: 'stat' });
    };

    test('the config file is statted once and read once, the stat first and directly before the read', (t) => {
      const dir = scratchProject(t, minimalProject());
      const seen = observe(dir);
      try {
        expectKind(loadConfig(undefined, dir), 'ok', 'minimal');
      } finally {
        seen.restore();
      }
      assert.deepEqual(seen.calls, ['stat', 'read']);
    });

    test('a stat failure in the missing set is config/invalid "config file not found: <name>" (as typed)', (t) => {
      const dir = scratchProject(t, minimalProject());
      for (const code of ['ENOENT', 'ENOTDIR', 'EISDIR', 'ENAMETOOLONG', 'ELOOP']) {
        const seen = observe(dir, { stat: errno(code) });
        try {
          const invalid = expectKind(loadConfig(undefined, dir), 'invalid', code);
          assert.deepEqual(invalid.diagnostics.map((d) => [d.ruleId, d.message]), [['config/invalid', 'config file not found: kumito.config.jsonc']], code);
        } finally {
          seen.restore();
        }
      }
    });

    test('any other stat failure is one kumito/io-error naming the file relative to the project root', (t) => {
      const dir = scratchProject(t, minimalProject());
      for (const code of ['EACCES', 'EPERM', 'EIO', 'EMFILE']) {
        const seen = observe(dir, { stat: errno(code) });
        try {
          const fault = expectKind(loadConfig(undefined, dir), 'fault', code).diagnostic;
          assert.equal(fault.ruleId, 'kumito/io-error', code);
          assert.equal(fault.stage, 'runtime');
          assert.equal(fault.message, `I/O fault: cannot read the config file kumito.config.jsonc: ${code}`);
        } finally {
          seen.restore();
        }
      }
    });

    test('a read failure is classified as before (kumito/io-error, or config/invalid for the missing set)', (t) => {
      const dir = scratchProject(t, minimalProject());
      let seen = observe(dir, { read: errno('EACCES') });
      try {
        assert.equal(expectKind(loadConfig(undefined, dir), 'fault', 'EACCES').diagnostic.ruleId, 'kumito/io-error');
      } finally {
        seen.restore();
      }
      seen = observe(dir, { read: errno('ENOENT') });
      try {
        expectKind(loadConfig(undefined, dir), 'invalid', 'ENOENT');
      } finally {
        seen.restore();
      }
    });
  });
});

describe('the real CLI hands runSession four arguments and runDev three (REQ-019, REQ-020, REQ-021, REQ-027)', { timeout: 300_000 }, () => {
  const layouts: [string, (t: Context, s?: object) => Layout][] = [
    ['source layout', sourceLayout],
    ['compiled layout', compiledLayout],
  ];

  for (const [label, make] of layouts) {
    test(`${label}: check/build call runSession(command, config, format, { configFile, signal })`, async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, minimalProject());
      for (const [command, format] of [['check', 'json'], ['build', 'text']] as const) {
        const r = await runCli(layout.cli, [command, '--format', format], { cwd: dir });
        assert.equal(r.code, 0, r.stdout + r.stderr);
      }
      const calls = layout.calls('session');
      assert.equal(calls.length, 2);
      for (const call of calls) {
        assert.equal(call.argc, 4);
        assert.deepEqual(call.contextKeys, ['configFile', 'signal']);
        assert.equal(call.signalIsAbortSignal, true, 'an AbortSignal');
        assert.equal(call.signalAborted, false, 'not aborted in an ordinary run');
        assert.deepEqual(call.configFileKeys, ['name', 'size', 'mtimeMs']);
        assert.deepEqual(Object.keys(call.config).sort(), CONFIG_KEYS, 'EffectiveConfig has exactly its existing keys');
      }
    });

    test(`${label}: context.configFile equals a stat of the file; the name is relative to the project root, whatever --config says`, async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, {
        'sub/a.jsonc': JSON.stringify({ siteUrl: SITE }),
        'sub/src/index.html': 'x',
        'a.jsonc': JSON.stringify({ siteUrl: SITE, globalCss: [] }),
        'src/index.html': 'x',
      });
      const cases: [string[], string][] = [
        [['--config', 'a.jsonc'], join(dir, 'a.jsonc')],
        [['--config', 'sub/a.jsonc'], join(dir, 'sub', 'a.jsonc')],
        [[`--config=${join(dir, 'sub', 'a.jsonc')}`], join(dir, 'sub', 'a.jsonc')],
      ];
      for (const [args, file] of cases) {
        const r = await runCli(layout.cli, ['check', '--format', 'json', ...args], { cwd: dir });
        assert.equal(r.code, 0, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
        const call = layout.calls('session').at(-1);
        check(call !== undefined, () => 'a call was recorded');
        assert.equal(call.configFile.name, 'a.jsonc', args.join(' '));
        sameStat(call.configFile, file);
      }
    });

    test(`${label}: dev calls runDev(configArg, port, { signal }) with three arguments`, async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, {});
      const r = await runCli(layout.cli, ['dev', '--config', 'k.jsonc', '--port', '8080'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      const [call] = layout.calls('dev');
      assert.equal(call.argc, 3);
      assert.equal(call.configArg, 'k.jsonc');
      assert.equal(call.port, 8080);
      assert.deepEqual(call.contextKeys, ['signal']);
      assert.equal(call.signalIsAbortSignal, true);
      assert.equal(call.signalAborted, false);
    });

    test(`${label}: dev does not read the config itself: a broken config is never touched by the CLI`, async (t) => {
      const layout = make(t);
      const dir = scratchProject(t, { 'kumito.config.jsonc': '{ broken' });
      const r = await runCli(layout.cli, ['dev'], { cwd: dir });
      assert.equal(r.code, 0, r.stdout + r.stderr);
      assert.equal(layout.calls('dev').length, 1);
    });
  }

  test('a config that does not load never reaches the session (no context is built)', async (t) => {
    const layout = sourceLayout(t);
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: scratchProject(t, { 'kumito.config.jsonc': '{ broken' }) });
    assert.equal(r.code, 2);
    assert.deepEqual(layout.calls('session'), []);
    assert.equal(parseReport(r.stdout).diagnostics[0].ruleId, 'config/invalid');
  });
});

describe('the output-directory resolver (REQ-022)', () => {
  const root = resolve(join(process.platform === 'win32' ? 'C:\\' : '/', 'work', 'proj'));

  test('resolveOutDir returns path.join(projectRoot, ...outDir.split("/"))', () => {
    for (const outDir of ['dist', '../out', '../../x', 'C:/x', 'a/b/c', '../../../..', '../a/b']) {
      assert.equal(resolveOutDir(root, outDir), join(root, ...outDir.split('/')), outDir);
    }
  });

  test('it is lexical: no file-system access, a missing directory resolves like any other', (t) => {
    const dir = scratchProject(t, {});
    assert.equal(resolveOutDir(dir, 'not/yet/there'), join(dir, 'not', 'yet', 'there'));
  });

  test('the validation uses the same path: the verdict for each outDir matches the resolver', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    const verdicts = (outDir: string): { ok: boolean; message: string } => {
      const result = validateConfig({ siteUrl: SITE, outDir }, dir);
      return { ok: result.ok, message: result.ok ? '' : result.diagnostics.map((d) => d.message).join('\n') };
    };
    // Valid: a sibling of the project, a plain subdirectory.
    for (const outDir of ['dist', '../out', 'a/b']) {
      const v = verdicts(outDir);
      check(v.ok, () => `${outDir} is valid: ${v.message}`);
      const config = (validateConfig({ siteUrl: SITE, outDir }, dir) as { ok: true; config: EffectiveConfig }).config;
      assert.equal(config.outDir, outDir, 'EffectiveConfig keeps the value as written');
    }
    // Invalid by the resolved path: an ancestor of the project root or of srcDir, the root itself, inside srcDir.
    for (const outDir of ['../..', 'src', 'src/out']) {
      const v = verdicts(outDir);
      check(!v.ok && v.message.includes('outDir'), () => `${outDir} is invalid by its resolved path ${resolveOutDir(dir, outDir)}: ${summarize(v)}`);
    }
  });

  test('the settled rule: ".." segments are allowed only as a leading run', (t) => {
    const dir = scratchProject(t, { 'src/index.html': 'x' });
    for (const outDir of ['a/../b', 'dist/..', './dist', '/dist', 'dist/', 'a//b', 'a\\b']) {
      const result = validateConfig({ siteUrl: SITE, outDir }, dir);
      check(!result.ok, () => `${outDir} is invalid`);
    }
    assert.equal(validateConfig({ siteUrl: SITE, outDir: '../../out' }, dir).ok, true);
  });

  test('the "outDir (OQ-2)" comment is replaced by the settled rule in validate.ts, and the resolver is the one used', () => {
    const text = fs.readFileSync(join(import.meta.dirname, '..', 'src', 'config', 'validate.ts'), 'utf8');
    assert.doesNotMatch(text, /outDir \(OQ-2\)/);
    assert.match(text, /leading run/);
    assert.ok((text.match(/resolveOutDir\(/g) ?? []).length >= 2, 'the validation calls the exported resolver');
  });
});

describe('handoff.ts states the contract (REQ-006, REQ-019 to REQ-021)', () => {
  const text = fs.readFileSync(join(import.meta.dirname, '..', 'src', 'config', 'handoff.ts'), 'utf8');

  test('H-1 and H-2 carry the context argument; H-5 is new; H-3 names the runtime stage and not the removed fault id', () => {
    assert.match(text, /H-1[\s\S]*context: \{ configFile: \{ name: string; size: number;[\s*]+mtimeMs: number \}; signal: AbortSignal \}/);
    assert.match(text, /H-2[\s\S]*context: \{ signal: AbortSignal \}/);
    assert.match(text, /H-5/);
    assert.match(text, /must not install process signal handlers/);
    assert.match(text, /must not call[\s*]+`process\.exit`/);
    assert.match(text, /stage `runtime`/);
    assert.doesNotMatch(text, /internal\/fault/);
  });
});
