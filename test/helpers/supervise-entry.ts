/*
 * Test entry that runs the CLI supervisor and drives its interrupt handler.
 *
 * Usage: node supervise-entry.ts <cliUrl> <triggerPath> <execPath|-> ...argv
 *
 * Imports `supervise` from the given CLI module (importing has no side effect), runs it
 * for argv (passing `execPath` unless it is `-`), and polls `triggerPath` every 20 ms;
 * when the file appears it calls `interrupt()`, the same function the SIGINT handler
 * runs. This drives the Ctrl+C path on every platform, including Windows, where
 * `process.kill(pid, 'SIGINT')` terminates the target without running its handler.
 */

import { existsSync } from 'node:fs';

const [cliUrl, triggerPath, execPath, ...argv] = process.argv.slice(2);
if (cliUrl === undefined || triggerPath === undefined || execPath === undefined) {
  throw new Error('usage: supervise-entry.ts <cliUrl> <triggerPath> <execPath|-> ...argv');
}

const cli = await import(cliUrl);
const handle: { interrupt(): void } = cli.supervise(argv, execPath === '-' ? undefined : { execPath });

const timer = setInterval(() => {
  if (existsSync(triggerPath)) {
    clearInterval(timer);
    handle.interrupt();
  }
}, 20);
