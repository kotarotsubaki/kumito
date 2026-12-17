/*
 * Child processes whose output is collected from the moment they are spawned (C1-4).
 *
 * Why: a test that needs a blocked, unread stdout must keep the pipe unread until it
 * interrupts the command, and must still see the output from its first byte. Node's
 * child_process `flushStdio()` resumes every stdio stream when the child exits; a stream
 * resumed without a `data` listener discards its buffered chunks (the report's leading
 * `{` was lost that way). So every stream gets its collector in the same synchronous
 * turn as `spawn`, before the child can write or exit, and a held stream is paused right
 * after its collector is attached. A paused stream emits no `data`, so holding still
 * gives backpressure; when Node or the test resumes it, the buffered chunks reach the
 * collector in order.
 */

import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import type { Readable } from 'node:stream';

export type StreamName = 'stdout' | 'stderr';
export type Exit = { code: number | null; signal: NodeJS.Signals | null; at: number };
export type Finished = Exit & { stdout: string; stderr: string; stdoutBytes: Buffer; stderrBytes: Buffer };

export type Collected = {
  child: ChildProcess;
  /** Resolves on the child's `exit` with the time (performance.now()) it was seen. */
  exited: Promise<Exit>;
  /** Resolves when the stream ended, closed or failed (at once when already so). */
  done(name: StreamName): Promise<void>;
  /** Everything collected so far, from the first byte the child wrote. */
  bytes(name: StreamName): Buffer;
  text(name: StreamName): string;
  /** Resumes a held stream (a no-op when Node already resumed it). */
  release(name: StreamName): void;
  /** Releases every held stream, waits for exit and both streams, or rejects (and kills). */
  finish(timeoutMs: number): Promise<Finished>;
};

export type Control = {
  /** Streams left unread (paused at spawn) until released. */
  hold?: StreamName[];
  /** Streams closed by the reader at spawn, before the child can write (EPIPE for it). */
  close?: StreamName[];
};

const NAMES: StreamName[] = ['stdout', 'stderr'];

export function spawnCollected(command: string, args: string[], options: SpawnOptions = {}, control: Control = {}): Collected {
  const child = spawn(command, args, { windowsHide: true, ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const chunks: Record<StreamName, Buffer[]> = { stdout: [], stderr: [] };
  const settled: Record<StreamName, Promise<void>> = { stdout: Promise.resolve(), stderr: Promise.resolve() };
  const streams: Record<StreamName, Readable> = { stdout: child.stdout as Readable, stderr: child.stderr as Readable };

  // Everything below runs in the same synchronous turn as spawn().
  for (const name of NAMES) {
    const stream = streams[name];
    settled[name] = new Promise<void>((resolve) => {
      stream.once('end', () => resolve());
      stream.once('close', () => resolve());
      stream.once('error', () => resolve());
    });
    stream.on('data', (chunk: Buffer) => {
      chunks[name].push(chunk);
    });
    if (control.hold?.includes(name)) stream.pause();
    if (control.close?.includes(name)) stream.destroy();
  }

  const exited = new Promise<Exit>((resolve, reject) => {
    child.once('exit', (code, signal) => resolve({ code, signal, at: performance.now() }));
    child.once('error', reject);
  });
  exited.catch(() => {});

  const done = (name: StreamName): Promise<void> => {
    const stream = streams[name];
    if (stream.readableEnded || stream.destroyed) return Promise.resolve();
    return settled[name];
  };

  const release = (name: StreamName): void => {
    const stream = streams[name];
    if (!stream.destroyed) stream.resume();
  };

  const bytes = (name: StreamName): Buffer => Buffer.concat(chunks[name]);

  const finish = async (timeoutMs: number): Promise<Finished> => {
    for (const name of NAMES) release(name);
    const state = { exit: false, stdout: false, stderr: false };
    let timer: NodeJS.Timeout | undefined;
    const all = Promise.all([
      exited.then((e) => {
        state.exit = true;
        return e;
      }),
      done('stdout').then(() => {
        state.stdout = true;
      }),
      done('stderr').then(() => {
        state.stderr = true;
      }),
    ]);
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const missing = Object.entries(state)
          .filter(([, ok]) => !ok)
          .map(([what]) => what)
          .join(', ');
        child.kill('SIGKILL');
        for (const name of NAMES) streams[name].destroy();
        reject(new Error(`the child did not settle within ${timeoutMs} ms: ${missing}`));
      }, timeoutMs);
    });
    try {
      const [exit] = await Promise.race([all, timeout]);
      return {
        ...exit,
        stdout: bytes('stdout').toString('utf8'),
        stderr: bytes('stderr').toString('utf8'),
        stdoutBytes: bytes('stdout'),
        stderrBytes: bytes('stderr'),
      };
    } finally {
      clearTimeout(timer);
    }
  };

  return { child, exited, done, bytes, text: (name) => bytes(name).toString('utf8'), release, finish };
}

/** Waits `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rejects with `what` when `promise` does not settle within `ms`. */
export function within<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} did not happen within ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
