/*
 * U2 name rules (issue #4): SPEC-14, TEST-12, REQ-003 to REQ-005, AC-3, the owner decision
 * on `_` names (files/reserved-dir only, never files/name-chars), and the C1-1 correction
 * (files/name-chars and files/windows-reserved are independent).
 *
 * On disk: the TEST-12 inputs every OS can create run in one test; each name that Windows
 * may refuse (`con.html`, `CON.html`, a trailing space or dot) is its own test, so a skip
 * there hides nothing else (S1-1). The pure tables over `nameDiagnostics` run every name
 * on every OS, and each expected list is the COMPLETE list of name rules for the entry.
 */

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { nameDiagnostics } from '../src/site/names.ts';
import type { Entry } from '../src/site/model.ts';
import type { Diagnostic } from '../src/types.ts';
import { summarize } from './helpers/assert.ts';
import { NAME_RULES, byRule, createOrSkip, one, resolveAt, resolveTree, rulesAt, siteConfig, siteProject, whole } from './helpers/site.ts';

const OUTER = '<!doctype html>\n<html lang="en">\n<head><title>%s</title></head>\n<body><kumito-slot></kumito-slot></body>\n</html>\n';
const PAGE = '<p>x</p>\n';
const GRAMMAR = 'The grammar ^[a-z0-9]+(-[a-z0-9]+)*$ (extension: ^[a-z0-9]+$).';
const WINDOWS = "A name that is not a Windows device name and does not end in '.' or a space.";
const RESERVED = "No '_' prefix, except the root _parts folder.";

const CONFIG = siteConfig('/project');

function entry(path: string, type: Entry['type']): Entry {
  return { path, base: path.split('/').pop() as string, type };
}

function names(path: string, type: Entry['type'], junk?: boolean): Diagnostic[] {
  return nameDiagnostics(CONFIG, entry(path, type), junk ?? false);
}

function ids(diags: Diagnostic[]): string[] {
  return diags.map((d) => d.ruleId).sort();
}

function nameRulesOnDisk(diags: Diagnostic[]): Diagnostic[] {
  return diags.filter((d) => NAME_RULES.includes(d.ruleId));
}

describe('TEST-12 on disk (SPEC-14, AC-3)', () => {
  test('TEST-12 Guide.html, my_page.html, a.HTML, (Docs)/ and _drafts/x.html give their listed rule at the entry', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      'Guide.html': PAGE,
      'my_page.html': PAGE,
      'a.HTML': PAGE,
      '(Docs)/guide.html': PAGE,
      '_drafts/x.html': PAGE,
    });
    const nameDiags = nameRulesOnDisk(r.diagnostics);
    const table = nameDiags.map((d) => [d.ruleId, d.locations[0]?.file, d.actual]).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
    assert.deepEqual(table, [
      ['files/name-chars', 'src/(Docs)', '(Docs)'],
      ['files/name-chars', 'src/Guide.html', 'Guide.html'],
      ['files/reserved-dir', 'src/_drafts', '_drafts'],
      ['files/name-chars', 'src/a.HTML', 'a.HTML'],
      ['files/name-chars', 'src/my_page.html', 'my_page.html'],
    ].sort((a, b) => String(a[1]).localeCompare(String(b[1]))));
    for (const d of nameDiags) {
      assert.deepEqual(d.locations, [whole(d.locations[0]?.file as string)], 'whole-entry anchor');
      assert.equal(d.stage, 'source');
      assert.equal(d.severity, 'error');
      assert.equal(d.expected, d.ruleId === 'files/name-chars' ? GRAMMAR : RESERVED);
    }
    // The owner decision: `_drafts/x.html` yields exactly one name diagnostic in total.
    assert.equal(nameDiags.filter((d) => (d.locations[0]?.file as string).startsWith('src/_drafts')).length, 1);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/(Docs)/guide.html'), [], 'the file inside (Docs) is valid');
    assert.deepEqual(r.diagnostics.map((d) => d.ruleId).sort(), nameDiags.map((d) => d.ruleId).sort(), `no other rule fires: ${summarize(r.diagnostics)}`);
  });

  test('_drafts/Bad.html -> files/reserved-dir at _drafts and files/name-chars at the file', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, '_drafts/Bad.html': PAGE });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_drafts'), ['files/reserved-dir']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_drafts/Bad.html'), ['files/name-chars']);
  });

  test('nested and misplaced _parts folders give files/reserved-dir at the inner _parts', async (t) => {
    const r = await resolveTree(t, {
      'layout.html': OUTER,
      '_parts/nav.html': PAGE,
      '_parts/_parts/a.html': PAGE,
      'docs/_parts/nav.html': PAGE,
      '(g)/_parts/nav.html': PAGE,
      '_parts.html': PAGE,
      '_note.html': PAGE,
    });
    const reserved = byRule(r.diagnostics, 'files/reserved-dir').map((d) => d.locations[0]?.file).sort();
    assert.deepEqual(reserved, ['src/(g)/_parts', 'src/_note.html', 'src/_parts.html', 'src/_parts/_parts', 'src/docs/_parts']);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts'), [], 'the root _parts folder is the exception');
    assert.equal(one(r.diagnostics.filter((d) => d.locations[0]?.file === 'src/docs/_parts'), 'files/reserved-dir', 'docs/_parts').actual, 'docs/_parts');
    assert.equal(byRule(r.diagnostics, 'files/name-chars').length, 0, 'no _ entry gets files/name-chars');
  });

  test('a regular file named _parts in the root is files/reserved-dir (only the folder is exempt)', async (t) => {
    const r = await resolveTree(t, { 'layout.html': OUTER, _parts: 'x' });
    assert.deepEqual(rulesAt(r.diagnostics, 'src/_parts'), ['files/reserved-dir']);
  });

  test('TEST-12 con.html -> files/windows-reserved only (its own test: Windows may refuse the name)', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'con.html', () => writeFileSync(join(src, 'con.html'), PAGE))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/con.html'), ['files/windows-reserved']);
    const d = one(r.diagnostics, 'files/windows-reserved', 'con.html');
    assert.equal(d.actual, 'con.html');
    assert.equal(d.expected, WINDOWS);
    assert.deepEqual(d.locations, [whole('src/con.html')]);
  });

  test('C1-1 CON.html -> files/name-chars AND files/windows-reserved', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'CON.html', () => writeFileSync(join(src, 'CON.html'), PAGE))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/CON.html'), ['files/name-chars', 'files/windows-reserved']);
  });

  test('a.html with a trailing space -> files/name-chars AND files/windows-reserved', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'a.html ', () => writeFileSync(join(src, 'a.html '), PAGE))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/a.html '), ['files/name-chars', 'files/windows-reserved']);
  });

  test('a. (trailing dot) -> files/name-chars AND files/windows-reserved', async (t) => {
    const { root, src } = siteProject(t, { 'layout.html': OUTER });
    if (!createOrSkip(t, src, 'a.', () => writeFileSync(join(src, 'a.'), 'x'))) return;
    const r = await resolveAt(root);
    assert.deepEqual(rulesAt(r.diagnostics, 'src/a.'), ['files/name-chars', 'files/windows-reserved']);
  });
});

describe('name rules, complete per-entry lists (REQ-003 to REQ-005, every OS)', () => {
  const CASES: [string, Entry['type'], string[]][] = [
    // TEST-12
    ['Guide.html', 'file', ['files/name-chars']],
    ['my_page.html', 'file', ['files/name-chars']],
    ['a.HTML', 'file', ['files/name-chars']],
    ['(Docs)', 'dir', ['files/name-chars']],
    ['con.html', 'file', ['files/windows-reserved']],
    ['_drafts', 'dir', ['files/reserved-dir']],
    ['_drafts/x.html', 'file', []],
    // valid names (catalog examples)
    ['guide.html', 'file', []],
    ['install-guide.html', 'file', []],
    ['(docs)', 'dir', []],
    ['docs/(g)', 'dir', []],
    ['(a-b)', 'dir', []],
    ['a-b', 'dir', []],
    ['readme', 'file', []],
    ['x1', 'dir', []],
    ['2024', 'dir', []],
    ['a.b2', 'file', []],
    // grammar violations
    ['-a.html', 'file', ['files/name-chars']],
    ['a-.html', 'file', ['files/name-chars']],
    ['a--b.html', 'file', ['files/name-chars']],
    ['a.min.js', 'file', ['files/name-chars']],
    ['v1.0', 'dir', ['files/name-chars']],
    ['()', 'dir', ['files/name-chars']],
    ['(a)(b)', 'dir', ['files/name-chars']],
    ['((a))', 'dir', ['files/name-chars']],
    ['(g).html', 'file', ['files/name-chars']],
    ['a.Html', 'file', ['files/name-chars']],
    ['a.ht-ml', 'file', ['files/name-chars']],
    ['A', 'dir', ['files/name-chars']],
    ['é.html', 'file', ['files/name-chars']],
    ['a b.html', 'file', ['files/name-chars']],
    ['ａ.html', 'file', ['files/name-chars']],
    ['Bad_Name.HTML', 'file', ['files/name-chars']],
    // Windows reserved names: exact stem, ASCII case-insensitive
    ['com9.css', 'file', ['files/windows-reserved']],
    ['com1.html', 'file', ['files/windows-reserved']],
    ['lpt1.html', 'file', ['files/windows-reserved']],
    ['lpt9.js', 'file', ['files/windows-reserved']],
    ['prn', 'file', ['files/windows-reserved']],
    ['nul.txt', 'file', ['files/windows-reserved']],
    ['aux', 'dir', ['files/windows-reserved']],
    ['docs/con', 'dir', ['files/windows-reserved']],
    ['CON.html', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['Con.html', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['Aux.css', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['NUL', 'dir', ['files/name-chars', 'files/windows-reserved']],
    ['console.html', 'file', []],
    ['com10.html', 'file', []],
    ['com0.html', 'file', []],
    ['lpt0.html', 'file', []],
    ['conx.html', 'file', []],
    ['com1.min.js', 'file', ['files/name-chars']],
    ['con.tar.gz', 'file', ['files/name-chars']],
    ['ｃｏｎ.html', 'file', ['files/name-chars']],
    ['con.d', 'dir', ['files/name-chars']],
    // trailing '.' or U+0020 only (catalog target, owner decision)
    ['a.html ', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['a.', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['con.', 'file', ['files/name-chars', 'files/windows-reserved']],
    ['a ', 'dir', ['files/name-chars', 'files/windows-reserved']],
    ['a.', 'dir', ['files/name-chars', 'files/windows-reserved']],
    ['a.html\t', 'file', ['files/name-chars']],
    ['a.html ', 'file', ['files/name-chars']],
    ['a.html　', 'file', ['files/name-chars']],
    ['a.html\n', 'file', ['files/name-chars']],
    // `_` names: files/reserved-dir only, never files/name-chars (owner decision)
    ['_parts', 'dir', []],
    ['_parts', 'file', ['files/reserved-dir']],
    ['_parts.html', 'file', ['files/reserved-dir']],
    ['_note.html', 'file', ['files/reserved-dir']],
    ['_A.HTML', 'file', ['files/reserved-dir']],
    ['_', 'file', ['files/reserved-dir']],
    ['__x', 'dir', ['files/reserved-dir']],
    ['_my_page.min.js', 'file', ['files/reserved-dir']],
    ['_parts/_parts', 'dir', ['files/reserved-dir']],
    ['docs/_parts', 'dir', ['files/reserved-dir']],
    ['(g)/_parts', 'dir', ['files/reserved-dir']],
    ['docs/_x.html', 'file', ['files/reserved-dir']],
    ['_a ', 'file', ['files/windows-reserved', 'files/reserved-dir']],
    ['_a.', 'dir', ['files/windows-reserved', 'files/reserved-dir']],
    // group syntax is not a group below the root _parts
    ['_parts/(g)', 'dir', ['files/name-chars']],
    ['_parts/sub/(g)', 'dir', ['files/name-chars']],
    ['docs/_parts/(g)', 'dir', []],
    ['_parts/nav.html', 'file', []],
    ['_parts/Logo.PNG', 'file', ['files/name-chars']],
    // links are judged by their own name, like a file
    ['(g)', 'link', ['files/name-chars']],
    ['Link.html', 'link', ['files/name-chars']],
    ['link.html', 'link', []],
    ['con.html', 'link', ['files/windows-reserved']],
    ['_link', 'link', ['files/reserved-dir']],
  ];

  for (const [path, type, expected] of CASES) {
    test(`${type} ${JSON.stringify(path)} -> ${expected.length === 0 ? 'no name rule' : expected.join(' + ')}`, () => {
      const got = names(path, type);
      assert.deepEqual(ids(got), [...expected].sort(), summarize(got));
      for (const d of got) {
        assert.deepEqual(d.locations, [whole(`src/${path}`)], 'located at the entry itself');
        assert.equal(d.stage, 'source');
        assert.equal(d.severity, 'error');
        assert.ok(!/[\r\n]/.test(d.message), 'one-line message');
        const base = path.split('/').pop() as string;
        if (d.ruleId === 'files/name-chars') {
          assert.equal(d.actual, base);
          assert.equal(d.expected, GRAMMAR);
        } else if (d.ruleId === 'files/windows-reserved') {
          assert.equal(d.actual, base);
          assert.equal(d.expected, WINDOWS);
        } else {
          assert.equal(d.actual, path);
          assert.equal(d.expected, RESERVED);
        }
      }
      if ((path.split('/').pop() as string).startsWith('_')) assert.equal(byRule(got, 'files/name-chars').length, 0, 'owner decision');
    });
  }

  test('con. gets exactly one files/windows-reserved although both conditions hold', () => {
    assert.equal(byRule(names('con.', 'file'), 'files/windows-reserved').length, 1);
    assert.equal(byRule(names('CON ', 'dir'), 'files/windows-reserved').length, 1);
  });

  test('the location uses the configured srcDir', () => {
    const got = nameDiagnostics(siteConfig('/project', { srcDir: 'site/pages' }), entry('docs/Bad.html', 'file'), false);
    assert.deepEqual(got.map((d) => d.locations), [[whole('site/pages/docs/Bad.html')]]);
  });
});

describe('the files/junk exemption on names (REQ-007)', () => {
  test('a junk-matched regular file gets no name rule at all', () => {
    for (const path of ['Guide.html~', '_x.bak', 'con.bak', 'Bad Name.tmp', 'a.SWP']) {
      assert.deepEqual(names(path, 'file', true), [], path);
    }
  });

  test('the same names without the junk match are reported normally', () => {
    assert.deepEqual(ids(names('Guide.html~', 'file', false)), ['files/name-chars']);
    assert.deepEqual(ids(names('_x.bak', 'file', false)), ['files/reserved-dir']);
    assert.deepEqual(ids(names('con.bak', 'file')), ['files/windows-reserved']);
  });

  test('a link is never junk-matched: its name rules still apply', () => {
    assert.deepEqual(ids(names('Bad.bak', 'link', true)), ['files/name-chars']);
  });
});
