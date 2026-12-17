/*
 * TEST-2 (SPEC-2, SPEC-6): commands, options, argument errors, --help and --version.
 * REQ-002 to REQ-004 (`--help` first or after a command with otherwise valid options,
 * OQ-5; empty values, OQ-8). S1-6: a failed usage or version write is an I/O fault
 * (exit 2), never exit 0.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseArgs } from '../src/cli.ts';
import { escapeArg } from '../src/config/diagnostics.ts';
import { check, summarize } from './helpers/assert.ts';
import { PKG_VERSION, REPO_CLI, linesOf, minimalProject, runCli, scratch, scratchProject, sourceLayout } from './helpers/layout.ts';

const CLI = REPO_CLI;
const tempDir = scratch;

// Characters that must never reach the one-line stderr message unescaped.
const LINE_BREAKING = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u;

function expectCommand(argv: string[], kind: 'check' | 'build', format: 'text' | 'json', config?: string): void {
  const parsed = parseArgs(argv);
  check(parsed.kind === kind, () => `${summarize(argv)} -> ${summarize(parsed)}`);
  if (parsed.kind !== 'check' && parsed.kind !== 'build') return;
  assert.equal(parsed.format, format, summarize(argv));
  assert.equal(parsed.config, config, summarize(argv));
}

function expectDev(argv: string[], port: number, config?: string): void {
  const parsed = parseArgs(argv);
  check(parsed.kind === 'dev', () => `${summarize(argv)} -> ${summarize(parsed)}`);
  if (parsed.kind !== 'dev') return;
  assert.equal(parsed.port, port, summarize(argv));
  assert.equal(parsed.config, config, summarize(argv));
}

function expectError(argv: string[]): string {
  const parsed = parseArgs(argv);
  check(parsed.kind === 'error', () => `${summarize(argv)} should be an argument error, got ${summarize(parsed)}`);
  check(typeof parsed.message === 'string' && parsed.message.trim() !== '', () => 'the message is not empty');
  check(!LINE_BREAKING.test(parsed.message), () => `one line without control characters: ${summarize(parsed.message)}`);
  return parsed.message;
}

describe('parseArgs: accepted forms (REQ-002)', () => {
  test('commands with their defaults: format text, port 3000, config undefined', () => {
    expectCommand(['check'], 'check', 'text');
    expectCommand(['build'], 'build', 'text');
    expectDev(['dev'], 3000);
  });

  test('--format in both forms', () => {
    expectCommand(['check', '--format', 'json'], 'check', 'json');
    expectCommand(['check', '--format=json'], 'check', 'json');
    expectCommand(['build', '--format', 'text'], 'build', 'text');
    expectCommand(['build', '--format=json'], 'build', 'json');
  });

  test('--config in both forms, passed through unchanged (no trimming, no normalization)', () => {
    expectCommand(['check', '--config', 'k.jsonc'], 'check', 'text', 'k.jsonc');
    expectCommand(['check', '--config=k.jsonc'], 'check', 'text', 'k.jsonc');
    expectCommand(['build', '--config', './x/../k.jsonc'], 'build', 'text', './x/../k.jsonc');
    expectCommand(['check', '--config', ' spaced name.jsonc '], 'check', 'text', ' spaced name.jsonc ');
    expectCommand(['check', '--config=a=b.jsonc'], 'check', 'text', 'a=b.jsonc');
    expectCommand(['check', '--config', '-dash.jsonc'], 'check', 'text', '-dash.jsonc');
    expectDev(['dev', '--config', 'k.jsonc'], 3000, 'k.jsonc');
    expectDev(['dev', '--config=k.jsonc', '--port=8080'], 8080, 'k.jsonc');
  });

  test('options in any order', () => {
    expectCommand(['check', '--format', 'json', '--config', 'c.jsonc'], 'check', 'json', 'c.jsonc');
    expectCommand(['check', '--config=c.jsonc', '--format=json'], 'check', 'json', 'c.jsonc');
    expectDev(['dev', '--port', '8080', '--config', 'c.jsonc'], 8080, 'c.jsonc');
  });

  test('--port boundaries and leading zeros', () => {
    expectDev(['dev', '--port', '1'], 1);
    expectDev(['dev', '--port=1'], 1);
    expectDev(['dev', '--port', '3000'], 3000);
    expectDev(['dev', '--port', '65535'], 65535);
    expectDev(['dev', '--port=65535'], 65535);
    expectDev(['dev', '--port', '080'], 80);
    expectDev(['dev', '--port', '00001'], 1);
  });
});

describe('parseArgs: --help and --version (REQ-004 as corrected)', () => {
  test('alone', () => {
    assert.deepEqual(parseArgs(['--help']), { kind: 'help' });
    assert.deepEqual(parseArgs(['--version']), { kind: 'version' });
  });

  test('--help after a command with otherwise valid options prints usage', () => {
    for (const argv of [
      ['check', '--help'],
      ['build', '--help'],
      ['dev', '--help'],
      ['check', '--format', 'json', '--help'],
      ['check', '--help', '--format', 'json'],
      ['build', '--config=k.jsonc', '--help'],
      ['dev', '--port', '80', '--help'],
      ['dev', '--help', '--port=65535'],
    ]) {
      assert.deepEqual(parseArgs(argv), { kind: 'help' }, summarize(argv));
    }
  });

  test('an argument error elsewhere in argv wins over --help', () => {
    expectError(['check', '--help', '--foo']);
    expectError(['check', '--foo', '--help']);
    expectError(['check', '--help', 'extra']);
    expectError(['check', '--help', '--help']);
    expectError(['check', '--help=x']);
    expectError(['check', '--help=']);
    expectError(['check', '--format', 'xml', '--help']);
    expectError(['check', '--format', 'json', '--format', 'json', '--help']);
    expectError(['dev', '--port', '0', '--help']);
    expectError(['dev', '--format', 'json', '--help']);
    expectError(['check', '--port', '80', '--help']);
  });

  test('other placements of --help / --version are argument errors', () => {
    expectError(['--help', 'check']);
    expectError(['--version', 'check']);
    expectError(['--version', '--help']);
    expectError(['--help', '--version']);
    expectError(['--help', '--help']);
    expectError(['--version', '--version']);
    expectError(['check', '--version']);
    expectError(['dev', '--version']);
    expectError(['--help=1']);
    expectError(['--version=1']);
  });
});

describe('parseArgs: argument errors (REQ-003)', () => {
  test('no command, unknown command, command not first', () => {
    expectError([]);
    expectError(['lint']);
    expectError(['Check']);
    expectError(['CHECK']);
    expectError(['']);
    expectError(['help']);
    expectError(['version']);
    expectError(['--format', 'json', 'check']);
    expectError(['--config', 'k.jsonc', 'check']);
    expectError(['check', 'build']);
  });

  test('unknown options, short forms, bare -- and single dashes', () => {
    expectError(['check', '--foo']);
    expectError(['check', '--foo=bar']);
    expectError(['check', '-h']);
    expectError(['check', '-v']);
    expectError(['-h']);
    expectError(['-v']);
    expectError(['check', '--']);
    expectError(['check', '-']);
    expectError(['check', '---format', 'json']);
    expectError(['check', '--Format', 'json']);
    expectError(['check', '--FORMAT=json']);
    expectError(['check', '--=json']);
  });

  test('options on the wrong command', () => {
    expectError(['check', '--port', '3000']);
    expectError(['build', '--port=3000']);
    expectError(['dev', '--format', 'json']);
    expectError(['dev', '--format=text']);
  });

  test('options without a value (OQ-8)', () => {
    expectError(['check', '--format']);
    expectError(['check', '--format=']);
    expectError(['check', '--format', '']);
    expectError(['check', '--config']);
    expectError(['check', '--config=']);
    expectError(['check', '--config', '']);
    expectError(['check', '--config', '--format', 'json']);
    expectError(['check', '--format', '--config', 'k.jsonc']);
    expectError(['dev', '--port']);
    expectError(['dev', '--port=']);
    expectError(['dev', '--port', '--config', 'k.jsonc']);
  });

  test('the same option twice, in any mix of forms', () => {
    expectError(['check', '--format', 'json', '--format', 'text']);
    expectError(['check', '--format', 'json', '--format=text']);
    expectError(['check', '--format=json', '--format', 'json']);
    expectError(['check', '--format=json', '--format=json']);
    expectError(['check', '--config', 'a', '--config=b']);
    expectError(['dev', '--port', '80', '--port', '81']);
    expectError(['dev', '--port=80', '--port=80']);
  });

  test('extra positional arguments', () => {
    expectError(['check', 'extra']);
    expectError(['check', '--format', 'json', 'extra']);
    expectError(['build', 'src']);
    expectError(['dev', '3000']);
    expectError(['dev', '--port', '3000', '4000']);
  });

  test('--format values other than exactly text or json', () => {
    for (const value of ['xml', 'JSON', 'Text', ' json', 'json ', 'jsonl', 'text,json']) {
      expectError(['check', '--format', value]);
      expectError(['build', `--format=${value}`]);
    }
  });

  test('--port values that are not a decimal integer from 1 to 65535', () => {
    for (const value of ['0', '00', '65536', '99999', '3.5', '1e3', '0x10', ' 80', '80 ', '-1', '+80', '1_000', '８０', 'abc', '3000a', '9'.repeat(400)]) {
      expectError(['dev', '--port', value]);
      expectError(['dev', `--port=${value}`]);
    }
  });

  test('the first error in token order is the one reported, and the message stays one bounded line', () => {
    const huge = 'x'.repeat(30_000);
    const message = expectError(['check', `--${huge}`]);
    assert.ok(message.length < 1024, `bounded message, got ${message.length} characters`);
    for (const token of ['--a\nb', '--a\rb', '--a\u2028b', '--a\u2029b', '--a\u0085b', '--a\u0000b', '--a\u001bb', 'ab\ncd']) {
      expectError(['check', token]);
    }
    const controls = Array.from({ length: 30_000 }, (_, i) => String.fromCharCode(1 + (i % 31))).join('');
    assert.ok(expectError(['check', controls]).length < 1024);
    assert.ok(expectError([controls]).length < 1024);
    assert.ok(expectError(['dev', '--port', controls]).length < 1024);
  });

  test('never throws for arbitrary input', () => {
    const samples = [['\ud800'], ['check', '--config', '\udfff'], ['check', '--\ud83d'], ['dev', '--port', '\u0000'], Array(1000).fill('--help')];
    for (const argv of samples) assert.doesNotThrow(() => parseArgs(argv));
    assert.equal(parseArgs(['check', '--config', '\udfff']).kind, 'check');
  });
});

describe('the kumito process: argument errors (TEST-2)', () => {
  const invocations: string[][] = [
    ['lint'],
    ['check', '--foo'],
    ['dev', '--format', 'json'],
    ['check', '--format'],
    ['check', '--format', 'json', '--format', 'text'],
    ['check', 'extra'],
    ['dev', '--port', '0'],
    ['dev', '--port', '65536'],
    ['dev', '--port', '3.5'],
    [],
    ['check', '--format', 'json', 'extra'],
    ['check', '--format=json', '--format=json'],
    ['check', '--version'],
    ['--help', 'check'],
    ['-h'],
  ];

  for (const argv of invocations) {
    test(`kumito ${argv.join(' ')} -> exit 2, empty stdout, one English line on stderr`, async (t) => {
      // A valid project in cwd: an argument error must not read it or report on it.
      const cwd = scratchProject(t, minimalProject());
      const r = await runCli(CLI, argv, { cwd });
      assert.equal(r.code, 2, r.stderr);
      assert.equal(r.stdout, '', 'nothing on stdout, even with --format json');
      const lines = linesOf(r.stderr);
      assert.equal(lines.length, 1, `exactly one stderr line: ${summarize(r.stderr)}`);
      assert.ok(r.stderr.endsWith('\n'));
      const line = lines[0] ?? '';
      assert.doesNotMatch(line, /\r/);
      for (const word of ['check', 'build', 'dev', '--config', '--format', '--port']) {
        assert.ok(line.includes(word), `the line names ${word}: ${line}`);
      }
      assert.doesNotMatch(line, LINE_BREAKING, 'no control or line-terminator character');
    });
  }

  test('tokens with line terminators and control characters still give one bounded line', async (t) => {
    const cwd = tempDir(t);
    for (const token of ['--a\rb', '--a\u2028b', '--a\u2029b', '--a\u0085b', '--x\u001b[31mred', 'a\tb']) {
      const r = await runCli(CLI, ['check', token], { cwd });
      assert.equal(r.code, 2);
      assert.equal(r.stdout, '');
      assert.equal(linesOf(r.stderr).length, 1, summarize(r.stderr));
      assert.doesNotMatch(r.stderr.slice(0, -1), LINE_BREAKING);
    }
    // 8,000 characters keep the supervisor-to-helper command line under the Windows limit,
    // so the helper really writes the line.
    for (const token of ['--' + 'y'.repeat(8_000), 'z'.repeat(8_000), '--a\nb' + '\u0085'.repeat(4_000)]) {
      const r = await runCli(CLI, ['check', token], { cwd });
      assert.equal(r.code, 2);
      assert.equal(r.stdout, '');
      assert.equal(linesOf(r.stderr).length, 1);
      check(Buffer.byteLength(r.stderr) < 1024, () => `stderr is bounded: ${Buffer.byteLength(r.stderr)} bytes`);
      assert.doesNotMatch(r.stderr.slice(0, -1), LINE_BREAKING);
    }
  });

  test('the argument-error line does not read the config even when it is broken', async (t) => {
    const cwd = scratchProject(t, { 'kumito.config.jsonc': '{ broken' });
    const r = await runCli(CLI, ['check', '--format', 'json', '--bogus'], { cwd });
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
    assert.equal(linesOf(r.stderr).length, 1);
    assert.doesNotMatch(r.stderr, /config\/invalid/);
  });

  test('a token with LF is echoed on the same line', async (t) => {
    const r = await runCli(CLI, ['check', '--a\nb'], { cwd: tempDir(t) });
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
    assert.equal(linesOf(r.stderr).length, 1, summarize(r.stderr));
  });
});

describe('the kumito process: --help and --version', () => {
  for (const argv of [['--help'], ['check', '--help'], ['build', '--help'], ['dev', '--help'], ['check', '--format', 'json', '--help'], ['dev', '--port', '80', '--help']]) {
    test(`kumito ${argv.join(' ')} -> exit 0, English usage on stdout, empty stderr`, async (t) => {
      const r = await runCli(CLI, argv, { cwd: tempDir(t) });
      assert.equal(r.code, 0, r.stderr);
      assert.equal(r.stderr, '');
      for (const word of ['kumito', 'check', 'build', 'dev', '--config', '--format', '--port', '--help', '--version']) {
        assert.ok(r.stdout.includes(word), `usage names ${word}`);
      }
      assert.ok(r.stdout.endsWith('\n'));
      assert.throws(() => JSON.parse(r.stdout), 'usage is text, not a JSON report');
    });
  }

  test('kumito --version prints only the package.json version on one line', async (t) => {
    const r = await runCli(CLI, ['--version'], { cwd: tempDir(t) });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, `${PKG_VERSION}\n`);
    assert.equal(r.stderr, '');
  });

  test('--help and --version do not read a config in the current directory', async (t) => {
    const cwd = scratchProject(t, { 'kumito.config.jsonc': '{ broken' });
    for (const argv of [['--help'], ['--version'], ['check', '--help']]) {
      const r = await runCli(CLI, argv, { cwd });
      assert.equal(r.code, 0, `${argv.join(' ')}: ${r.stderr}`);
      assert.equal(r.stderr, '');
      assert.notEqual(r.stdout, '', 'usage or version on stdout');
    }
  });
});

describe('the kumito process: accepted forms reach the command', () => {
  test('kumito check --format=json is accepted (one JSON report, not an argument error)', async (t) => {
    const layout = sourceLayout(t);
    const cwd = scratchProject(t, minimalProject());
    const r = await runCli(layout.cli, ['check', '--format=json'], { cwd });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).result, 'pass');
    const calls = layout.calls('session');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].format, 'json');
  });

  test('kumito dev --port=65535 is accepted and reaches the dev entry', async (t) => {
    const layout = sourceLayout(t);
    const cwd = scratchProject(t, minimalProject());
    const r = await runCli(layout.cli, ['dev', '--port=65535'], { cwd });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, '');
    const calls = layout.calls('dev');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].port, 65535);
  });

  test('kumito dev --port 080 reaches the dev entry with port 80', async (t) => {
    const layout = sourceLayout(t);
    const cwd = scratchProject(t, minimalProject());
    const r = await runCli(layout.cli, ['dev', '--port', '080'], { cwd });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(layout.calls('dev')[0]?.port, 80);
  });

  test('an argument error never calls the session or dev entry', async (t) => {
    const layout = sourceLayout(t);
    const cwd = scratchProject(t, minimalProject());
    for (const argv of [['check', '--format', 'json', 'extra'], ['dev', '--port', '0'], ['build', '--port', '80']]) {
      const r = await runCli(layout.cli, argv, { cwd });
      assert.equal(r.code, 2);
      assert.equal(r.stdout, '');
    }
    assert.deepEqual(layout.calls('session'), []);
    assert.deepEqual(layout.calls('dev'), []);
  });
});

describe('a failed usage or version write is an I/O fault (S1-6, SPEC-6)', () => {
  for (const argv of [['--help'], ['--version'], ['check', '--help'], ['dev', '--port', '80', '--help']]) {
    test(`kumito ${argv.join(' ')} with stdout closed by the reader -> exit 2, never 0`, async (t) => {
      const r = await runCli(CLI, argv, { cwd: tempDir(t), close: ['stdout'] });
      assert.equal(r.timedOut, false, 'the command ends');
      assert.equal(r.code, 2, `exit ${r.code}; stderr ${summarize(r.stderr)}`);
    });
  }

  test('the same commands with a normal stdout keep exit 0 and their output', async (t) => {
    const cwd = tempDir(t);
    const version = await runCli(CLI, ['--version'], { cwd });
    assert.equal(version.code, 0);
    assert.equal(version.stdout, `${PKG_VERSION}\n`);
    const help = await runCli(CLI, ['--help'], { cwd });
    assert.equal(help.code, 0);
    assert.match(help.stdout, /--config/);
  });

  test('an argument error with stderr closed by the reader -> exit 2, nothing on stdout', async (t) => {
    const r = await runCli(CLI, ['lint'], { cwd: tempDir(t), close: ['stderr'] });
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 2);
    assert.equal(r.stdout, '');
  });
});

describe('escapeArg keeps the echoed token one bounded line (REQ-003)', () => {
  test('30,000 control characters and lone surrogates -> one line within 6 * max + 3', () => {
    const controls = Array.from({ length: 30_000 }, (_, i) => String.fromCharCode(1 + (i % 31))).join('');
    for (const value of [controls, '\ud800'.repeat(30_000), '\udfff\ud800'.repeat(15_000), '\u2028\u2029\u0085\u007f'.repeat(7_500), 'x'.repeat(30_000)]) {
      for (const max of [1, 16, 64]) {
        const out = escapeArg(value, max);
        check(!LINE_BREAKING.test(out), () => `control in ${summarize(out)}`);
        check(out.length <= 6 * max + 3, () => `length ${out.length} for max ${max}`);
      }
    }
  });

  test('a short ordinary token is echoed in JSON quotes without a cut marker', () => {
    assert.equal(escapeArg('lint', 64), '"lint"');
    assert.equal(escapeArg('', 64), '""');
    assert.ok(!escapeArg('x'.repeat(64), 64).includes('…'));
    assert.ok(escapeArg('x'.repeat(65), 64).includes('…'));
  });
});
