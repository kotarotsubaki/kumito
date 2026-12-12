// Extracts the decision script of business-gate-core.yml and runs it against a fake GitHub API.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const workflow = readFileSync(join(root, '.github/workflows/business-gate-core.yml'), 'utf8');

function extractScript(text: string): string {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((line) => /^\s*script:\s*\|\s*$/.test(line));
  assert.ok(at >= 0, 'no `script: |` block');
  const indentOf = (line: string) => (line.match(/^\s*/) as RegExpMatchArray)[0].length;
  const base = indentOf(lines[at] as string);
  const body: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() !== '' && indentOf(line) <= base) break;
    body.push(line);
  }
  const indent = Math.min(...body.filter((line) => line.trim()).map(indentOf));
  return body.map((line) => line.slice(indent)).join('\n');
}

type Result = { ok: boolean; reason: string; approvedBy?: string } | undefined;
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (...args: string[]) => (...values: unknown[]) => Promise<Result>;
const gate = new AsyncFunction('github', 'context', 'core', 'process', extractScript(workflow));

const CFG = {
  version: 1,
  trusted_authors: ['worker[bot]'],
  approvers: ['maintainer'],
  approval_label: 'owner-approved',
  business_gate: { paths: ['package.json', 'pnpm-lock.yaml', 'AGENTS.md', 'README.md', 'LICENSE', 'catalog/**'] },
};

type File = string | { filename: string; previous_filename?: string };
type Options = {
  cfg?: unknown;
  rawCfg?: string;
  action?: string;
  author?: string;
  labels?: string[];
  files?: File[];
  events?: unknown[];
  removeStatus?: number;
  noPullRequest?: boolean;
};

async function run(options: Options = {}) {
  const { cfg = CFG, rawCfg, action = 'opened', author = 'worker[bot]', labels = [], files = ['src/a.ts'], events = [], removeStatus, noPullRequest } = options;
  const out = { failed: null as string | null, notices: [] as string[], warnings: [] as string[], removed: [] as string[] };
  const core = {
    setFailed: (message: string) => { out.failed = message; },
    notice: (message: string) => out.notices.push(message),
    warning: (message: string) => out.warnings.push(message),
  };
  const listFiles = Symbol('listFiles');
  const listEvents = Symbol('listEvents');
  const github = {
    rest: {
      pulls: { listFiles },
      issues: {
        listEvents,
        removeLabel: async (params: { name: string }) => {
          if (removeStatus) throw Object.assign(new Error('remove failed'), { status: removeStatus });
          out.removed.push(params.name);
        },
      },
    },
    paginate: async (fn: symbol) => {
      if (fn === listFiles) return files.map((file) => (typeof file === 'string' ? { filename: file } : file));
      if (fn === listEvents) return events;
      throw new Error('unknown endpoint');
    },
  };
  const context = {
    repo: { owner: 'owner', repo: 'repo' },
    payload: {
      action,
      pull_request: noPullRequest ? undefined : { number: 7, user: { login: author }, labels: labels.map((name) => ({ name })), head: { sha: 'abc' } },
    },
  };
  const env = { AI_FLOW_JSON: rawCfg !== undefined ? rawCfg : JSON.stringify(cfg) };
  const result = await gate(github, context, core, { env });
  return { result, ...out };
}

const labeled = (actor: string, name = 'owner-approved') => ({ event: 'labeled', label: { name }, actor: { login: actor } });

test('gate: a trusted author that touches no gated path passes', async () => {
  const r = await run({ files: ['src/a.ts', 'test/a.test.ts', 'docs/rules/html.md'] });
  assert.equal(r.failed, null);
  assert.equal(r.result?.reason, 'clean');
});

test('gate: each gated path stops the PR, including glob and always-protected paths', async () => {
  for (const file of ['package.json', 'pnpm-lock.yaml', 'AGENTS.md', 'README.md', 'LICENSE', 'catalog/html.json', 'catalog/sub/x.json', '.github/workflows/ci.yml', '.github/ai-flow.yml']) {
    const r = await run({ files: [file] });
    assert.match(r.failed ?? '', /gated path/, file);
  }
});

test('gate: .github/** is protected even when the configuration does not list it', async () => {
  const r = await run({ files: ['.github/workflows/x.yml'], cfg: { ...CFG, business_gate: { paths: ['LICENSE'] } } });
  assert.match(r.failed ?? '', /\.github\/workflows\/x\.yml/);
});

test('gate: the old name of a renamed file counts', async () => {
  const r = await run({ files: [{ filename: 'src/x.json', previous_filename: 'package.json' }] });
  assert.match(r.failed ?? '', /package\.json/);
});

test('gate: look-alike names do not stop the PR', async () => {
  const r = await run({ files: ['src/package.json.md', 'docs/README.md', 'packagexjson', 'catalogs/a.json', 'src/catalog/a.json', 'LICENSES'] });
  assert.equal(r.failed, null);
});

test('gate: an author that is not trusted stops the PR (outside contributor, the maintainer, a lookalike bot)', async () => {
  for (const author of ['someone', 'maintainer', 'worker']) {
    const r = await run({ author });
    assert.match(r.failed ?? '', /not eligible/, author);
  }
});

test('gate: the label added last by an approver passes any author and any path', async () => {
  const r = await run({ action: 'labeled', author: 'someone', files: ['package.json'], labels: ['owner-approved'], events: [labeled('maintainer')] });
  assert.equal(r.failed, null);
  assert.equal(r.result?.approvedBy, 'maintainer');
});

test('gate: a label added last by someone who is not an approver does not pass', async () => {
  const r = await run({ action: 'labeled', files: ['package.json'], labels: ['owner-approved'], events: [labeled('maintainer'), labeled('worker[bot]')] });
  assert.match(r.failed ?? '', /gated path/);
  assert.equal(r.warnings.length, 1);
});

test('gate: a label with no labeling record does not pass', async () => {
  const r = await run({ action: 'labeled', files: ['package.json'], labels: ['owner-approved'], events: [labeled('maintainer', 'other')] });
  assert.match(r.failed ?? '', /gated path/);
});

test('gate: a new push removes the label and does not count it as an approval', async () => {
  const r = await run({ action: 'synchronize', files: ['package.json'], labels: ['owner-approved'], events: [labeled('maintainer')] });
  assert.deepEqual(r.removed, ['owner-approved']);
  assert.match(r.failed ?? '', /gated path/);
});

test('gate: a new push to a clean PR from a trusted author removes the label and still passes', async () => {
  const r = await run({ action: 'synchronize', labels: ['owner-approved'] });
  assert.deepEqual(r.removed, ['owner-approved']);
  assert.equal(r.failed, null);
});

test('gate: removing the label fails the check unless it is already gone (404)', async () => {
  const forbidden = await run({ action: 'synchronize', labels: ['owner-approved'], removeStatus: 403 });
  assert.match(forbidden.failed ?? '', /Cannot remove/);
  const gone = await run({ action: 'synchronize', labels: ['owner-approved'], removeStatus: 404 });
  assert.equal(gone.failed, null);
});

test('gate: an unreadable or invalid configuration fails the check', async () => {
  const bad: Options[] = [
    { rawCfg: '' }, { rawCfg: '{' }, { rawCfg: 'null' }, { rawCfg: '[]' },
    { cfg: { ...CFG, version: 2 } },
    { cfg: { ...CFG, business_gate: { paths: [] } } },
    { cfg: { ...CFG, business_gate: undefined } },
    { cfg: { ...CFG, trusted_authors: [] } },
    { cfg: { ...CFG, approvers: [''] } },
    { cfg: { ...CFG, approval_label: '' } },
    { cfg: { ...CFG, approval_label: 3 } },
  ];
  for (const options of bad) {
    const r = await run(options);
    assert.ok(r.failed, JSON.stringify(options));
    assert.match(r.failed, /ai-flow\.yml/);
  }
});

test('gate: the approval label defaults to owner-approved and can be renamed', async () => {
  const { approval_label: _unused, ...withoutLabel } = CFG;
  const byDefault = await run({ cfg: withoutLabel, action: 'labeled', author: 'someone', labels: ['owner-approved'], events: [labeled('maintainer')] });
  assert.equal(byDefault.failed, null);
  const renamed = await run({ cfg: { ...CFG, approval_label: 'ok' }, action: 'labeled', author: 'someone', labels: ['ok'], events: [labeled('maintainer', 'ok')] });
  assert.equal(renamed.failed, null);
});

test('gate: 3000 or more changed files fail because they cannot all be checked', async () => {
  const many = Array.from({ length: 3000 }, (_, index) => `src/f${index}.ts`);
  const r = await run({ files: many });
  assert.match(r.failed ?? '', /3000/);
  const fewer = await run({ files: many.slice(0, 2999) });
  assert.equal(fewer.failed, null);
});

test('gate: a missing pull_request payload fails the check', async () => {
  const r = await run({ noPullRequest: true });
  assert.ok(r.failed);
});

test('gate workflow: runs on pull_request_target only, never checks out the PR, and keeps the check name', () => {
  const caller = readFileSync(join(root, '.github/workflows/business-gate.yml'), 'utf8');
  assert.match(caller, /^on:\s*\n\s+pull_request_target:/m);
  assert.match(caller, /^ {2}business-gate:\n(?:.*\n)*? {4}uses: \.\/\.github\/workflows\/business-gate-core\.yml$/m);
  assert.doesNotMatch(workflow + caller, /actions\/checkout/);
  assert.match(workflow, /^ {2}gate:$/m);
});

test('ai-flow.yml: the gated paths are exactly the maintainer-owned set', () => {
  const flow = readFileSync(join(root, '.github/ai-flow.yml'), 'utf8');
  const block = /business_gate:\n {2}paths:\n((?: {4}- ".*"\n)+)/.exec(flow);
  assert.ok(block, 'business_gate.paths block');
  const paths = [...(block[1] as string).matchAll(/"(.*)"/g)].map((match) => match[1]);
  assert.deepEqual(paths, ['.github/**', 'package.json', 'pnpm-lock.yaml', 'AGENTS.md', 'README.md', 'LICENSE', 'catalog/**']);
});
