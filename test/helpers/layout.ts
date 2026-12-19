/*
 * Scratch directories, package layouts and the CLI runner for the tests.
 *
 * Why: the CLI hands check/build to `src/session/index.ts` (U5) and dev to
 * `src/dev/index.ts` (U6), which do not exist in U1. Tests put stand-ins for them into
 * temporary copies of the package (never into the repository) and run the real CLI
 * process there, both from the TypeScript sources (type stripping) and from the
 * compiled `dist/` output.
 *
 * Cleanup (C1-2): `scratch(t)` registers exactly one `t.after` hook per directory. It
 * first runs that directory's cleanup stack in reverse registration order (LIFO), then
 * removes the directory. A cleanup step that fails with ENOENT (already gone) is
 * ignored; any other error is collected and rethrown after the removal, so one failed
 * step neither skips the removal nor hides the error. A test that changes permissions
 * registers its restore with `onCleanup`, so it runs before the removal.
 */

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { TestContext } from 'node:test';
import { delay, spawnCollected, type Collected, type Control } from './process.ts';

export const REPO = join(import.meta.dirname, '..', '..');
export const FIXTURES = join(REPO, 'test', 'fixtures');
export const PKG_VERSION: string = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version;
export const TSC_BIN = join(REPO, 'node_modules', 'typescript', 'bin', 'tsc');
/** The repository's own CLI entry (no session or dev entry exists next to it in U1). */
export const REPO_CLI = join(REPO, 'src', 'cli.ts');

export type Context = Pick<TestContext, 'after'>;

const stacks = new Map<string, (() => void)[]>();

/** A new empty directory under the OS temp directory, cleaned up after the test (LIFO, then removed). */
export function scratch(t: Context, prefix = 'kumito-test-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  const stack: (() => void)[] = [];
  stacks.set(dir, stack);
  t.after(() => {
    const errors: unknown[] = [];
    while (stack.length > 0) {
      const step = stack.pop() as () => void;
      try {
        step();
      } catch (error) {
        if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') errors.push(error);
      }
    }
    stacks.delete(dir);
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    if (errors.length > 0) throw errors[0];
  });
  return dir;
}

/** Registers `fn` to run before `dir` (a directory returned by `scratch`) is removed. */
export function onCleanup(dir: string, fn: () => void): void {
  const stack = stacks.get(dir);
  if (stack === undefined) throw new Error('onCleanup: not a scratch directory of a running test');
  stack.push(fn);
}

/** Writes `files` (path relative to `root` -> content), creating parent directories. */
export function writeTree(root: string, files: Record<string, string | Uint8Array>): void {
  for (const [rel, content] of Object.entries(files)) {
    const target = join(root, ...rel.split('/'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

/** A scratch project directory holding `files`. */
export function scratchProject(t: Context, files: Record<string, string | Uint8Array>): string {
  const dir = scratch(t, 'kumito-project-');
  writeTree(dir, files);
  return dir;
}

/** Copies the fixture test/fixtures/<name>/ into a scratch directory. */
export function copyFixture(t: Context, name: string): string {
  const dir = scratch(t, `kumito-${name}-`);
  cpSync(join(FIXTURES, name), dir, { recursive: true });
  return dir;
}

/** Valid minimal project files: a config with siteUrl and an existing src/. */
export function minimalProject(extraConfig: Record<string, unknown> = {}): Record<string, string> {
  return {
    'kumito.config.jsonc': JSON.stringify({ siteUrl: 'https://example.com', ...extraConfig }, null, 2),
    'src/index.html': '<!doctype html>\n<title>x</title>\n',
  };
}

function linkNodeModules(root: string): void {
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
}

/**
 * The default session stand-in: records every call (one JSON line per call, beside
 * itself) and returns `<projectRoot>/stand-in.json`, or a passing result.
 */
export const RECORDING_SESSION = `
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
export async function runSession(...args) {
  const [command, config, format, context] = args;
  appendFileSync(new URL('./calls.jsonl', import.meta.url), JSON.stringify({
    argc: args.length,
    command,
    config,
    format,
    contextKeys: context === null || typeof context !== 'object' ? null : Object.keys(context).sort(),
    configFile: context?.configFile,
    configFileKeys: context?.configFile === undefined ? null : Object.keys(context.configFile),
    signalIsAbortSignal: context?.signal instanceof AbortSignal,
    signalAborted: context?.signal?.aborted,
  }) + '\\n');
  const file = join(config.projectRoot, 'stand-in.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { diagnostics: [], error: false };
}
`;

/** The default dev stand-in: records every call and returns KUMITO_TEST_DEV_OUTCOME (default 'pass'). */
export const RECORDING_DEV = `
import { appendFileSync } from 'node:fs';
export async function runDev(...args) {
  const context = args[2];
  appendFileSync(new URL('./calls.jsonl', import.meta.url), JSON.stringify({
    argc: args.length,
    configArg: args[0] === undefined ? null : args[0],
    configArgUndefined: args[0] === undefined,
    port: args[1],
    cwd: process.cwd(),
    contextKeys: context === null || typeof context !== 'object' ? null : Object.keys(context).sort(),
    signalIsAbortSignal: context?.signal instanceof AbortSignal,
    signalAborted: context?.signal?.aborted,
  }) + '\\n');
  return process.env.KUMITO_TEST_DEV_OUTCOME ?? 'pass';
}
`;

/*
 * Interruption stand-ins. Each writes its markers into `config.projectRoot` (the scratch
 * project directory, also the process's working directory): `pid` (the helper's pid),
 * `ready` (written last, once the session is in the state the test waits for),
 * `observed` (the AbortSignal fired) and `stopped` (right before returning). Every
 * `message` event the helper receives over IPC is appended to `messages.jsonl`, so a
 * test can count the shutdown requests that reached it.
 */
const COUNT_MESSAGES = `
  process.on('message', (message) => appendFileSync(join(root, 'messages.jsonl'), JSON.stringify(message) + '\\n'));
`;

/** Observes `signal`, writes `observed` and `stopped`, and returns a passing result. */
export const COOPERATIVE_SESSION = `
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export async function runSession(command, config, format, context) {
  const root = config.projectRoot;${COUNT_MESSAGES}
  writeFileSync(join(root, 'pid'), String(process.pid));
  writeFileSync(join(root, 'ready'), '');
  if (!context.signal.aborted) await new Promise((resolve) => context.signal.addEventListener('abort', resolve, { once: true }));
  writeFileSync(join(root, 'observed'), '');
  writeFileSync(join(root, 'stopped'), '');
  return { diagnostics: [], error: false };
}
`;

/** Ignores `signal`: a pending promise that keeps the process alive. */
export const IGNORING_SESSION = `
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  const root = config.projectRoot;${COUNT_MESSAGES}
  setInterval(() => {}, 1000);
  writeFileSync(join(root, 'pid'), String(process.pid));
  writeFileSync(join(root, 'ready'), '');
  return new Promise(() => {});
}
`;

/** Ignores `signal` and blocks the event loop for good, after `ready`. */
export const BLOCKING_SESSION = `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function runSession(command, config) {
  writeFileSync(join(config.projectRoot, 'pid'), String(process.pid));
  writeFileSync(join(config.projectRoot, 'ready'), '');
  for (;;) {}
}
`;

/** The dev counterpart of COOPERATIVE_SESSION: returns 'pass' once `signal` fires. Markers go to the cwd. */
export const COOPERATIVE_DEV = `
import { writeFileSync } from 'node:fs';
export async function runDev(configArg, port, context) {
  writeFileSync('pid', String(process.pid));
  writeFileSync('ready', '');
  if (!context.signal.aborted) await new Promise((resolve) => context.signal.addEventListener('abort', resolve, { once: true }));
  writeFileSync('observed', '');
  return 'pass';
}
`;

/** A dev entry that never returns and ignores `signal`. */
export const IGNORING_DEV = `
import { writeFileSync } from 'node:fs';
export function runDev() {
  setInterval(() => {}, 1000);
  writeFileSync('pid', String(process.pid));
  writeFileSync('ready', '');
  return new Promise(() => {});
}
`;

/** Waits for `path` to exist; fails at once if the process exits first (checked after one more look). */
export async function waitForFile(path: string, run: Collected, ms = 60_000): Promise<void> {
  let exited = false;
  void run.exited.then(
    () => {
      exited = true;
    },
    () => {
      exited = true;
    },
  );
  const until = performance.now() + ms;
  while (!existsSync(path)) {
    if (exited && !existsSync(path)) {
      throw new Error(`the process exited before ${path} appeared; stderr: ${JSON.stringify(run.text('stderr').slice(0, 500))}`);
    }
    if (performance.now() > until) throw new Error(`timed out waiting for ${path}`);
    await delay(10);
  }
}

/** Waits (bounded) for `path` to exist without watching any process: for a marker whose writer may outlive the one that was killed. */
export async function waitForMarker(path: string, ms = 60_000): Promise<void> {
  const until = performance.now() + ms;
  while (!existsSync(path)) {
    if (performance.now() > until) throw new Error(`timed out waiting for ${path}`);
    await delay(10);
  }
}

/** Waits until process `pid` no longer exists (bounded); returns whether it is gone. */
export async function waitGone(pid: number, ms = 10_000): Promise<boolean> {
  const until = performance.now() + ms;
  for (;;) {
    try {
      process.kill(pid, 0);
      // A killed process that nobody reaped (an orphan in a container without an init) is a zombie: gone for our purpose.
      if (process.platform === 'linux') {
        try {
          if (/^\d+ \(.*\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8'))) return true;
        } catch {
          return true;
        }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return true;
    }
    if (performance.now() > until) return false;
    await delay(20);
  }
}

/** The shutdown requests (IPC messages) the helper received, from `messages.jsonl` beside the stand-in. */
export function messagesIn(dir: string): unknown[] {
  const file = join(dir, 'messages.jsonl');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));
}

/** Stand-in sources; `false` leaves the entry absent, undefined uses the recording one. */
export type StandIns = { session?: string | false; dev?: string | false };

export type Layout = {
  kind: 'source' | 'compiled';
  root: string;
  /** Absolute path of the CLI entry (src/cli.ts or dist/cli.js). */
  cli: string;
  /** file: URL of the CLI entry. */
  cliUrl: string;
  /** Absolute path of the directory holding cli and config/ (src or dist). */
  codeDir: string;
  /** Recorded calls of the session or dev stand-in, in call order. */
  calls(kind: 'session' | 'dev'): any[];
};

function finishLayout(kind: 'source' | 'compiled', root: string, standIns: StandIns): Layout {
  const codeDir = join(root, kind === 'source' ? 'src' : 'dist');
  const ext = kind === 'source' ? '.ts' : '.js';
  const session = standIns.session === undefined ? RECORDING_SESSION : standIns.session;
  const dev = standIns.dev === undefined ? RECORDING_DEV : standIns.dev;
  if (session !== false) writeTree(codeDir, { [`session/index${ext}`]: session });
  if (dev !== false) writeTree(codeDir, { [`dev/index${ext}`]: dev });
  const cli = join(codeDir, `cli${ext}`);
  return {
    kind,
    root,
    cli,
    cliUrl: pathToFileURL(cli).href,
    codeDir,
    calls(which) {
      const file = join(codeDir, which, 'calls.jsonl');
      if (!existsSync(file)) return [];
      return readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line));
    },
  };
}

/**
 * A scratch copy of the package sources (package.json, src/cli.ts, src/types.ts,
 * src/config/**) with node_modules linked, run by Node type stripping.
 */
export function sourceLayout(t: Context, standIns: StandIns = {}): Layout {
  const root = scratch(t, 'kumito-src-');
  cpSync(join(REPO, 'package.json'), join(root, 'package.json'));
  cpSync(join(REPO, 'src', 'cli.ts'), join(root, 'src', 'cli.ts'));
  cpSync(join(REPO, 'src', 'types.ts'), join(root, 'src', 'types.ts'));
  cpSync(join(REPO, 'src', 'config'), join(root, 'src', 'config'), { recursive: true });
  linkNodeModules(root);
  return finishLayout('source', root, standIns);
}

// The build output is shared by the tests of one process. It lives outside every
// test's scratch directory, so no test's cleanup can delete it (S1-8); it is removed
// when the process exits.
let builtDir: string | undefined;

/** Builds a scratch copy of the package once per process (`tsc -p tsconfig.build.json`, the build script). */
export function buildOnce(): string {
  if (builtDir !== undefined) return builtDir;
  const dir = mkdtempSync(join(tmpdir(), 'kumito-build-'));
  process.on('exit', () => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  for (const file of ['package.json', 'tsconfig.json', 'tsconfig.build.json']) cpSync(join(REPO, file), join(dir, file));
  cpSync(join(REPO, 'src'), join(dir, 'src'), { recursive: true });
  linkNodeModules(dir);
  const result = spawnSync(process.execPath, [TSC_BIN, '-p', 'tsconfig.build.json'], { cwd: dir, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`build failed (${result.status}): ${(result.stdout + result.stderr).slice(0, 2000)}`);
  builtDir = dir;
  return dir;
}

/** A scratch copy of the compiled package (package.json + dist/) with node_modules linked. */
export function compiledLayout(t: Context, standIns: StandIns = {}): Layout {
  const built = buildOnce();
  const root = scratch(t, 'kumito-dist-');
  cpSync(join(built, 'package.json'), join(root, 'package.json'));
  cpSync(join(built, 'dist'), join(root, 'dist'), { recursive: true });
  linkNodeModules(root);
  return finishLayout('compiled', root, standIns);
}

/** The environment of a child Node process: no test-runner context, no warning lines. */
export function childEnv(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: '--disable-warning=ExperimentalWarning', ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

export type CliResult = { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string; timedOut: boolean };

/** Runs `node <cli> ...args`, collecting both streams from spawn time. */
export async function runCli(
  cli: string,
  args: string[],
  opts: { cwd: string; env?: NodeJS.ProcessEnv; timeoutMs?: number; close?: Control['close'] },
): Promise<CliResult> {
  const run = spawnCollected(process.execPath, [cli, ...args], { cwd: opts.cwd, env: childEnv(opts.env) }, { close: opts.close ?? [] });
  try {
    const r = await run.finish(opts.timeoutMs ?? 60_000);
    return { code: r.code, signal: r.signal, stdout: r.stdout, stderr: r.stderr, timedOut: false };
  } catch {
    return { code: null, signal: null, stdout: run.text('stdout'), stderr: run.text('stderr'), timedOut: true };
  }
}

/** Lines of a stream's text; a final `\n` does not start another line. */
export function linesOf(text: string): string[] {
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Parses a `--format json` report, asserting it is exactly one JSON value plus `\n`. */
export function parseReport(stdout: string): any {
  let value: unknown;
  try {
    value = JSON.parse(stdout);
  } catch (error) {
    throw new Error(`stdout is not one JSON value (${(error as Error).message}): ${JSON.stringify(stdout.slice(0, 300))}`);
  }
  if (stdout !== JSON.stringify(value, null, 2) + '\n') {
    throw new Error(`stdout is not JSON.stringify(value, null, 2) + "\\n": ${JSON.stringify(stdout.slice(0, 300))}`);
  }
  return value;
}
