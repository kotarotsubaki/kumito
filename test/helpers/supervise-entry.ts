/*
 * Test entry that runs the CLI supervisor and drives its interrupt handler.
 *
 * Usage: node supervise-entry.ts <cliUrl> <triggerPath> <execPath|-> ...argv
 *
 * Imports `supervise` from the given CLI module (importing has no side effect), runs it
 * for argv (passing `execPath` unless it is `-`), and polls the trigger files every
 * 20 ms: when `<triggerPath>` appears it calls `interrupt()` once, the same function the
 * SIGINT and SIGTERM handlers run; `<triggerPath>.2`, `.3`, ... call it again (a repeated
 * signal). This drives the Ctrl+C path on every platform, including Windows, where
 * `process.kill(pid, 'SIGINT')` terminates the target without running its handler.
 *
 * Environment (read by this helper only, never by src/cli.ts):
 * - KUMITO_TEST_LIMIT_MS: the test-only shortening of the 3000 ms limit, passed as
 *   `interruptLimitMs`.
 * - KUMITO_TEST_SEND: `throw` makes the supervisor's `child.send` throw synchronously,
 *   `async-error` makes it report an error through its callback and `closed` makes it
 *   return false: the helper stays alive and never receives the shutdown request, so
 *   only the supervisor's own timer can end the run.
 * - KUMITO_TEST_SEND_LOG: a file that gets one line per `child.send` call of the
 *   supervisor (counts the shutdown requests it sent).
 */

import cp from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const [cliUrl, triggerPath, execPath, ...argv] = process.argv.slice(2);
if (cliUrl === undefined || triggerPath === undefined || execPath === undefined) {
  throw new Error('usage: supervise-entry.ts <cliUrl> <triggerPath> <execPath|-> ...argv');
}

const sendMode = process.env.KUMITO_TEST_SEND;
const sendLog = process.env.KUMITO_TEST_SEND_LOG;
if (sendMode !== undefined || sendLog !== undefined) {
  const spawn = cp.spawn;
  (cp as { spawn: unknown }).spawn = (...args: Parameters<typeof cp.spawn>): cp.ChildProcess => {
    const child = spawn(...args);
    // No `send` when the CLI spawned the helper without an IPC channel: the wrapper then reports a closed channel.
    const send = child.send?.bind(child) as ((...a: unknown[]) => boolean) | undefined;
    (child as { send: unknown }).send = (...a: unknown[]): boolean => {
      if (sendLog !== undefined) appendFileSync(sendLog, `${JSON.stringify(a[0])}\n`);
      const callback = a.find((x) => typeof x === 'function') as ((error: Error | null) => void) | undefined;
      if (sendMode === 'throw') throw new Error('injected: send failed');
      if (sendMode === 'async-error') {
        queueMicrotask(() => callback?.(new Error('injected: send failed asynchronously')));
        return false;
      }
      if (sendMode === 'closed') return false;
      return send === undefined ? false : send(...a);
    };
    return child;
  };
  syncBuiltinESMExports();
}

const cli = await import(cliUrl);
const limit = process.env.KUMITO_TEST_LIMIT_MS;
const options: { execPath?: string; interruptLimitMs?: number } = {};
if (execPath !== '-') options.execPath = execPath;
if (limit !== undefined) options.interruptLimitMs = Number(limit);
const handle: { interrupt(): void } = cli.supervise(argv, options);

const fired = new Set<number>();
setInterval(() => {
  for (let n = 1; n <= 5; n += 1) {
    const path = n === 1 ? triggerPath : `${triggerPath}.${n}`;
    if (!fired.has(n) && existsSync(path)) {
      fired.add(n);
      handle.interrupt();
    }
  }
}, 20);
