/*
 * Why: output references need basePath and checker-only comments must not ship.
 * How: edit the composed HTML tree and splice CSS/JS source text at lexical token spans;
 * all replacements preserve quotes, whitespace and unrelated bytes.
 * Contract: CSS/JS hashes use JS edit set A only; concatenated literals are never edited.
 */

import { parse as parseJs } from 'acorn';
import postcss from 'postcss';
import type { DefaultTreeAdapterMap } from 'parse5';
import type { EffectiveConfig, SourceFile } from '../types.ts';
import type { Composition } from '../compose/index.ts';
import { jsStringReferences, type JsReference } from '../compose/js-strings.ts';
import { HTML_NS, asciiLower, attr, elements, isElement, walk, type Element, type TextNode } from '../compose/parse.ts';
import { REFERENCE_ATTRIBUTES, classifyReference, isReferenceLink, srcsetUrls } from '../compose/references.ts';
import type { TextPart } from '../compose/compose.ts';

type CommentNode = DefaultTreeAdapterMap['commentNode'];
type Edit = { start: number; end: number; value: string };
type CommentSpan = { start: number; end: number; body: string };

function applyEdits(text: string, edits: Edit[]): string {
  let output = text;
  const ordered = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  for (const edit of ordered) output = output.slice(0, edit.start) + edit.value + output.slice(edit.end);
  return output;
}

function disableEdits(text: string, comments: CommentSpan[]): Edit[] {
  const edits: Edit[] = [];
  for (const comment of comments) {
    if (!comment.body.trim().startsWith('kumito-disable')) continue;
    const lineStart = text.lastIndexOf('\n', comment.start - 1) + 1;
    const newline = text.indexOf('\n', comment.end);
    const lineEnd = newline < 0 ? text.length : newline;
    const alone = /^[ \t]*$/.test(text.slice(lineStart, comment.start)) && /^[ \t]*$/.test(text.slice(comment.end, lineEnd));
    edits.push(alone
      ? { start: lineStart, end: newline < 0 ? text.length : newline + 1, value: '' }
      : { start: comment.start, end: comment.end, value: '' });
  }
  return edits;
}

function cssComments(text: string): CommentSpan[] {
  const comments: CommentSpan[] = [];
  let index = 0;
  while (index < text.length) {
    const c = text[index];
    if (c === '"' || c === "'") {
      index = skipString(text, index);
      continue;
    }
    if (c === '/' && text[index + 1] === '*') {
      const close = text.indexOf('*/', index + 2);
      const end = close < 0 ? text.length : close + 2;
      comments.push({ start: index, end, body: text.slice(index + 2, close < 0 ? text.length : close) });
      index = end;
      continue;
    }
    index += 1;
  }
  return comments;
}

export function prepareCss(source: string): { text: string; valid: boolean } {
  const text = source.replaceAll('\r\n', '\n');
  try {
    postcss.parse(text);
  } catch {
    return { text, valid: false };
  }
  return { text: applyEdits(text, disableEdits(text, cssComments(text))), valid: true };
}

export function prepareJs(source: string): { text: string; valid: boolean } {
  const text = source.replaceAll('\r\n', '\n');
  const comments: CommentSpan[] = [];
  try {
    parseJs(text, {
      ecmaVersion: 'latest', sourceType: 'script',
      onComment: (_block, body, start, end) => comments.push({ body, start, end }),
    });
  } catch {
    return { text, valid: false };
  }
  return { text: applyEdits(text, disableEdits(text, comments)), valid: true };
}

function skipString(text: string, start: number): number {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length) {
    if (text[index] === '\\') { index += 2; continue; }
    if (text[index] === quote) return index + 1;
    index += 1;
  }
  return text.length;
}

function matchingParen(text: string, open: number): number {
  let depth = 0;
  let index = open;
  while (index < text.length) {
    const c = text[index];
    if (c === '"' || c === "'") { index = skipString(text, index); continue; }
    if (c === '/' && text[index + 1] === '*') {
      const close = text.indexOf('*/', index + 2);
      index = close < 0 ? text.length : close + 2;
      continue;
    }
    if (c === '(') depth += 1;
    if (c === ')') {
      depth -= 1;
      if (depth === 0) return index;
    }
    index += 1;
  }
  return -1;
}

function internalInsertion(text: string, start: number, end: number, basePath: string): Edit | null {
  if (basePath === '') return null;
  let contentStart = start;
  while (contentStart < end && /[\t\n\f\r ]/.test(text[contentStart] as string)) contentStart += 1;
  if (classifyReference(text.slice(start, end), false).kind !== 'internal') return null;
  return { start: contentStart, end: contentStart, value: basePath };
}

function urlEdit(text: string, open: number, close: number, basePath: string): Edit | null {
  let start = open + 1;
  while (start < close && /[\t\n\f\r ]/.test(text[start] as string)) start += 1;
  const quote = text[start];
  if (quote === '"' || quote === "'") {
    const after = skipString(text, start);
    const quoteEnd = after - 1;
    if (quoteEnd < start + 1 || quoteEnd > close) return null;
    return internalInsertion(text, start + 1, quoteEnd, basePath);
  }
  return internalInsertion(text, start, close, basePath);
}

function imageSetEdits(text: string, open: number, close: number, basePath: string): Edit[] {
  const edits: Edit[] = [];
  let depth = 0;
  let index = open + 1;
  while (index < close) {
    const c = text[index];
    if (c === '/' && text[index + 1] === '*') {
      const end = text.indexOf('*/', index + 2);
      index = end < 0 ? close : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = skipString(text, index);
      if (depth === 0) {
        const edit = internalInsertion(text, index + 1, Math.min(end - 1, close), basePath);
        if (edit !== null) edits.push(edit);
      }
      index = end;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')' && depth > 0) depth -= 1;
    index += 1;
  }
  return edits;
}

export function rewriteCss(text: string, basePath: string, valid = true): string {
  if (!valid || basePath === '') return text;
  const edits: Edit[] = [];
  let index = 0;
  while (index < text.length) {
    const c = text[index];
    if (c === '"' || c === "'") { index = skipString(text, index); continue; }
    if (c === '/' && text[index + 1] === '*') {
      const end = text.indexOf('*/', index + 2);
      index = end < 0 ? text.length : end + 2;
      continue;
    }
    if (c !== undefined && /[A-Za-z_-]/.test(c) && !(index > 0 && /[A-Za-z0-9_-]/.test(text[index - 1] as string))) {
      let nameEnd = index + 1;
      while (nameEnd < text.length && /[A-Za-z0-9_-]/.test(text[nameEnd] as string)) nameEnd += 1;
      const name = asciiLower(text.slice(index, nameEnd));
      if (text[nameEnd] === '(' && (name === 'url' || name === 'image-set' || name === '-webkit-image-set')) {
        const close = matchingParen(text, nameEnd);
        if (close >= 0) {
          if (name === 'url') {
            const edit = urlEdit(text, nameEnd, close, basePath);
            if (edit !== null) edits.push(edit);
            index = close + 1;
            continue;
          }
          edits.push(...imageSetEdits(text, nameEnd, close, basePath));
        }
      }
      index = nameEnd;
      continue;
    }
    index += 1;
  }
  return applyEdits(text, edits);
}

function rawTail(raw: string): string {
  const escapedDelimiter = /\\(?:[?#]|x(?:3[fF]|23)|u(?:003[fF]|0023|\{0*(?:3[fF]|23)\})|0?(?:43|77))/y;
  for (let index = 0; index < raw.length; index += 1) {
    const c = raw[index];
    if (c === '?' || c === '#') return raw.slice(index);
    if (c !== '\\') continue;
    escapedDelimiter.lastIndex = index;
    if (escapedDelimiter.test(raw)) return raw.slice(index);
    index += 1;
  }
  return '';
}

export type JsRewrite = { hashInput: string; output: string; referenced: string[] };

export function rewriteJs(
  text: string,
  basePath: string,
  exists: (decodedPath: string) => boolean,
  hashed: (decodedPath: string) => { sourcePath: string; url: string } | undefined,
  valid = true,
): JsRewrite {
  if (!valid) return { hashInput: text, output: text, referenced: [] };
  const references = jsStringReferences(text, 'src/output.js');
  const a: Edit[] = [];
  const b: Edit[] = [];
  const referenced: string[] = [];
  for (const reference of references) {
    if (!reference.rewritable || reference.reference.value !== reference.value) continue;
    const decoded = reference.reference.decoded;
    if (reference.reference.kind !== 'internal' || typeof decoded !== 'string') continue;
    const target = hashed(decoded);
    if (target !== undefined) {
      const raw = text.slice(reference.start + 1, reference.end - 1);
      b.push({ start: reference.start + 1, end: reference.end - 1, value: target.url + rawTail(raw) });
      referenced.push(target.sourcePath);
    } else if (exists(decoded) && basePath !== '') {
      a.push({ start: reference.start + 1, end: reference.start + 1, value: basePath });
    }
  }
  return { hashInput: applyEdits(text, a), output: applyEdits(text, [...a, ...b]), referenced };
}

export function rewriteHtml(composition: Composition, config: EffectiveConfig): void {
  const outerHead = elements(composition.document).find((node) => node.namespaceURI === HTML_NS && node.tagName === 'head');
  const generatedHead = new Set<Element>();
  if (outerHead !== undefined) walk(outerHead, (node) => { if (isElement(node)) generatedHead.add(node); });
  walk(composition.document, (node) => {
    if (!isElement(node) || node.namespaceURI !== HTML_NS) return;
    const inOuterLayoutHead = generatedHead.has(node) && composition.sources.get(node)?.path === composition.layouts[0];
    for (const row of REFERENCE_ATTRIBUTES) {
      if (node.tagName !== row.element) continue;
      if (row.element === 'link' && !isReferenceLink(node, inOuterLayoutHead)) continue;
      if (row.mode === 'og-image' && attr(node, 'property')?.value !== 'og:image') continue;
      const attribute = attr(node, row.attribute);
      if (attribute === undefined) continue;
      if (row.mode === 'rewrite') {
        const reference = classifyReference(attribute.value, row.element === 'a' || row.element === 'area');
        if (reference.kind === 'internal' && config.basePath !== '') {
          const start = attribute.value.search(/[^\t\n\f\r ]/);
          attribute.value = attribute.value.slice(0, start) + config.basePath + attribute.value.slice(start);
        }
      } else if (row.mode === 'srcset') {
        const edits = srcsetUrls(attribute.value).flatMap((span) => {
          const raw = attribute.value.slice(span.start, span.end);
          return classifyReference(raw, false).kind === 'internal' && config.basePath !== ''
            ? [{ start: span.start, end: span.start, value: config.basePath }] : [];
        });
        attribute.value = applyEdits(attribute.value, edits);
      } else {
        const reference = classifyReference(attribute.value, false);
        if (reference.kind === 'internal') attribute.value = config.siteUrl + config.basePath + reference.value;
      }
    }
  });
  removeHtmlDisableComments(composition);
}

function commentOnOwnLine(comment: CommentNode, file: SourceFile | undefined): boolean {
  if (file?.text == null) return false;
  const span = comment.sourceCodeLocation;
  if (span == null) return false;
  const lineStart = file.text.lastIndexOf('\n', span.startOffset - 1) + 1;
  let lineEnd = file.text.indexOf('\n', span.endOffset);
  if (lineEnd < 0) lineEnd = file.text.length;
  if (lineEnd > span.endOffset && file.text[lineEnd - 1] === '\r') lineEnd -= 1;
  return /^[ \t]*$/.test(file.text.slice(lineStart, span.startOffset)) && /^[ \t]*$/.test(file.text.slice(span.endOffset, lineEnd));
}

function partsOf(composition: Composition, node: TextNode): TextPart[] {
  const stored = composition.textParts.get(node);
  if (stored !== undefined) return stored.map((part) => ({ ...part }));
  const file = composition.sources.get(node);
  return file === undefined ? [] : [{ value: node.value, file }];
}

function removeHtmlDisableComments(composition: Composition): void {
  const comments: CommentNode[] = [];
  walk(composition.document, (node) => { if (node.nodeName === '#comment') comments.push(node as CommentNode); });
  for (const comment of comments) {
    if (!comment.data.trim().startsWith('kumito-disable')) continue;
    const parent = comment.parentNode;
    if (parent === null) continue;
    const ownLine = commentOnOwnLine(comment, composition.sources.get(comment));
    if (ownLine) {
      const siblings = parent.childNodes;
      const index = siblings.indexOf(comment);
      const file = composition.sources.get(comment);
      const previous = siblings[index - 1];
      if (previous?.nodeName === '#text') {
        const text = previous as TextNode;
        const parts = partsOf(composition, text);
        const last = parts.at(-1);
        if (last !== undefined && last.file === file) last.value = last.value.replace(/[ \t]+$/, '');
        text.value = parts.map((part) => part.value).join('');
        composition.textParts.set(text, parts);
      }
      const next = siblings[index + 1];
      if (next?.nodeName === '#text') {
        const text = next as TextNode;
        const parts = partsOf(composition, text);
        const first = parts[0];
        if (first !== undefined && first.file === file) first.value = first.value.replace(/^[ \t]*\n/, '');
        text.value = parts.map((part) => part.value).join('');
        composition.textParts.set(text, parts);
      }
    }
    parent.childNodes.splice(parent.childNodes.indexOf(comment), 1);
    comment.parentNode = null;
  }
}
