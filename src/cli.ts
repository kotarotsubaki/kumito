#!/usr/bin/env node
/*
 * Why: The CLI needs deterministic arguments, reports, exit codes, and interruption.
 * How: A supervisor owns SIGINT while a helper performs argument and command work.
 * Contract: U5 exports runSession(command, config, format) from src/session/index.ts;
 * U6 exports runDev(configArg, port) from src/dev/index.ts. Absent or malformed entries fault.
 * Importing this module has no side effects; the built executable maps 100/101/102 to 0/1/2.
 */

export type ParsedArgs =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'error'; message: string }
  | { kind: 'check' | 'build'; config?: string; format: 'text' | 'json' }
  | { kind: 'dev'; config?: string; port: number };

export function parseArgs(argv: string[]): ParsedArgs {
  throw new Error('Not implemented');
}

export function supervise(
  argv: string[],
  options?: { execPath?: string },
): { interrupt(): void } {
  throw new Error('Not implemented');
}

export async function helper(argv: string[]): Promise<void> {
  throw new Error('Not implemented');
}
