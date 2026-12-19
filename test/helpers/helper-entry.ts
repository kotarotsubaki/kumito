/*
 * Test entry that runs the CLI's helper directly, without a supervisor and without IPC.
 *
 * Usage: node helper-entry.ts <cliUrl> <none|aborted> ...argv
 *
 * Imports `helper` from the given CLI module and calls `helper(argv, signal)` with a
 * fresh never-aborted signal (`none`) or an already aborted one (`aborted`). This makes
 * "the abort arrived before runSession was called" deterministic, which no real signal
 * can be. There is no supervisor here, so the exit code is the helper's own protocol code
 * (100/101/102), not the 0/1/2 of the command.
 */

const [cliUrl, mode, ...argv] = process.argv.slice(2);
if (cliUrl === undefined || (mode !== 'none' && mode !== 'aborted')) {
  throw new Error('usage: helper-entry.ts <cliUrl> <none|aborted> ...argv');
}

const controller = new AbortController();
if (mode === 'aborted') controller.abort();
const cli = await import(cliUrl);
await cli.helper(argv, controller.signal);
