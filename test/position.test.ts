/*
 * TEST-6 (SPEC-8): 1-based lines and code-point columns; CRLF and LF are one break; a
 * lone CR, U+2028 and U+2029 are not breaks. REQ-016.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { positionsOf } from '../src/config/position.ts';
import { FIXTURES, parseReport, runCli, sourceLayout } from './helpers/layout.ts';

const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);

describe('TEST-6: a CRLF file with a violation after an emoji on line 3', () => {
  const fixture = join(FIXTURES, 'crlf-emoji');

  test('fixture: CRLF line breaks and two surrogate pairs before the target on line 3', () => {
    const bytes = readFileSync(join(fixture, 'src', 'index.html'));
    const text = bytes.toString('utf8');
    assert.equal(text.split('\r\n').length, 4, 'three CRLF-terminated lines');
    assert.ok(!/(?<!\r)\n/.test(text), 'no bare LF');
    const line3 = text.split('\r\n')[2] ?? '';
    assert.equal(line3, '<p>\u{1F600}\u{1F600}<b>x</b></p>');
  });

  test('the reported column is counted in code points', async (t) => {
    // The stand-in locates `<b>` in src/index.html with the layout's own positionsOf, as
    // a later unit would, and reports it as a violation.
    const session = `
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { positionsOf } from '../config/position.ts';
export function runSession(command, config) {
  const text = readFileSync(join(config.projectRoot, 'src', 'index.html'), 'utf8');
  const at = positionsOf(text);
  const start = text.indexOf('<b>');
  return { diagnostics: [{ ruleId: 'html/no-presentational-inline', severity: 'error', stage: 'source', message: 'b', locations: [{ file: 'src/index.html', start: at(start), end: at(start + 3) }], actual: '<b>', expected: null, fix: null }], error: false };
}
`;
    const layout = sourceLayout(t, { session });
    const r = await runCli(layout.cli, ['check', '--format', 'json'], { cwd: fixture });
    assert.equal(r.code, 1, r.stderr);
    const report = parseReport(r.stdout);
    assert.deepEqual(report.diagnostics[0].locations, [{ file: 'src/index.html', start: { line: 3, column: 6 }, end: { line: 3, column: 9 } }]);
    const text = await runCli(layout.cli, ['check'], { cwd: fixture });
    assert.match(text.stdout, /^src\/index\.html:3:6 error html\/no-presentational-inline b$/m);
  });
});

describe('positionsOf (SPEC-8)', () => {
  test('the example of the contract: a\\r\\nb\\r\\n😀x', () => {
    const text = 'a\r\nb\r\n\u{1F600}x';
    const at = positionsOf(text);
    assert.deepEqual(at(text.indexOf('x')), { line: 3, column: 2 });
    assert.deepEqual(at(text.length), { line: 3, column: 3 });
  });

  test('offset 0 and LF breaks', () => {
    const text = 'ab\ncd\n\nef';
    const at = positionsOf(text);
    assert.deepEqual(at(0), { line: 1, column: 1 });
    assert.deepEqual(at(1), { line: 1, column: 2 });
    assert.deepEqual(at(2), { line: 1, column: 3 }, 'the LF itself is on line 1');
    assert.deepEqual(at(3), { line: 2, column: 1 });
    assert.deepEqual(at(6), { line: 3, column: 1 });
    assert.deepEqual(at(7), { line: 4, column: 1 });
    assert.deepEqual(at(text.length), { line: 4, column: 3 });
  });

  test('CRLF is one break; an offset between CR and LF stays on the CR line', () => {
    const text = 'ab\r\ncd';
    const at = positionsOf(text);
    assert.deepEqual(at(2), { line: 1, column: 3 });
    assert.deepEqual(at(3), { line: 1, column: 4 });
    assert.deepEqual(at(4), { line: 2, column: 1 });
    assert.deepEqual(at(5), { line: 2, column: 2 });
  });

  test('a lone CR, U+2028 and U+2029 do not separate lines', () => {
    for (const sep of ['\r', LS, PS]) {
      const text = `ab${sep}cd`;
      const at = positionsOf(text);
      assert.deepEqual(at(3), { line: 1, column: 4 }, JSON.stringify(sep));
      assert.deepEqual(at(text.length), { line: 1, column: 6 });
    }
    const mixed = `a\rb${LS}c${PS}d\ne`;
    assert.deepEqual(positionsOf(mixed)(mixed.indexOf('e')), { line: 2, column: 1 });
  });

  test('surrogate pairs count as one column; an offset at the low half maps to the pair start', () => {
    const text = 'x\u{1F600}\u{1F600}y';
    const at = positionsOf(text);
    assert.deepEqual(at(1), { line: 1, column: 2 });
    assert.deepEqual(at(2), { line: 1, column: 2 }, 'low half of the first pair');
    assert.deepEqual(at(3), { line: 1, column: 3 });
    assert.deepEqual(at(5), { line: 1, column: 4 });
    assert.deepEqual(at(text.length), { line: 1, column: 5 });
  });

  test('lone surrogates count as one column each', () => {
    const text = 'a\ud800b\udc00c\udbff';
    const at = positionsOf(text);
    assert.deepEqual(at(2), { line: 1, column: 3 });
    assert.deepEqual(at(4), { line: 1, column: 5 });
    assert.deepEqual(at(text.length), { line: 1, column: 7 });
  });

  test('a low surrogate followed by a high surrogate is two columns, not a pair', () => {
    const text = '\udc00\ud800z';
    assert.deepEqual(positionsOf(text)(2), { line: 1, column: 3 });
  });

  test('the empty text has only offset 0', () => {
    const at = positionsOf('');
    assert.deepEqual(at(0), { line: 1, column: 1 });
    assert.throws(() => at(1), RangeError);
  });

  test('a text ending with a line break: text.length is on the next line', () => {
    assert.deepEqual(positionsOf('a\n')(2), { line: 2, column: 1 });
    assert.deepEqual(positionsOf('a\r\n')(3), { line: 2, column: 1 });
    assert.deepEqual(positionsOf('a\r')(2), { line: 1, column: 3 });
  });

  test('offsets outside [0, text.length] or not integers throw RangeError', () => {
    const at = positionsOf('abc');
    for (const bad of [-1, 4, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0.5, 2 ** 53]) {
      assert.throws(() => at(bad), RangeError, String(bad));
    }
  });

  test('many lookups on a long text agree with a naive count', () => {
    const parts: string[] = [];
    for (let i = 0; i < 2000; i += 1) parts.push(i % 3 === 0 ? `l${i}\u{1F600}\r\n` : i % 3 === 1 ? `m${i}\r${LS}\n` : `n${i}\n`);
    const text = parts.join('');
    const at = positionsOf(text);
    let line = 1;
    let column = 1;
    for (let offset = 0; offset <= text.length; offset += 1) {
      const code = text.charCodeAt(offset - 1);
      if (offset > 0) {
        if (text[offset - 1] === '\n') {
          line += 1;
          column = 1;
        } else if (!(code >= 0xd800 && code <= 0xdbff && text.charCodeAt(offset) >= 0xdc00 && text.charCodeAt(offset) <= 0xdfff)) {
          column += 1;
        }
      }
      // An offset at the low half of a pair reports the pair's start column.
      if (offset % 97 === 0 || offset === text.length) assert.deepEqual(at(offset), { line, column }, `offset ${offset}`);
    }
  });
});

describe('positionsOf: other characters and purity', () => {
  test('U+0085 (NEL) and a form feed are not line breaks either', () => {
    const text = 'a\u0085b\fc\nd';
    const at = positionsOf(text);
    assert.deepEqual(at(text.indexOf('c')), { line: 1, column: 5 });
    assert.deepEqual(at(text.indexOf('d')), { line: 2, column: 1 });
  });

  test('the returned function is pure: repeated and out-of-order lookups agree', () => {
    const text = 'x\r\n\u{1F600}y\nz';
    const at = positionsOf(text);
    const forward = Array.from({ length: text.length + 1 }, (_, i) => at(i));
    const backward = Array.from({ length: text.length + 1 }, (_, i) => at(text.length - i)).reverse();
    assert.deepEqual(forward, backward);
  });
});
