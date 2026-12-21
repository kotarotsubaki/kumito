/*
 * Why: composed-stage checks must map output nodes back to their source.
 * How: walk the actual tree in parse5 serialization order and measure each serialized
 * start tag, attribute and text node; never infer spans by re-parsing the HTML.
 * Contract: one span per Origin, including raw-text and foreign-content nodes.
 */

import type { DefaultTreeAdapterMap } from 'parse5';
import type { Location, Origin } from '../types.ts';
import { HTML_NS, childNodes, isElement, isText, type Attribute, type Document, type Element, type Node } from './parse.ts';

export type OriginSpan = {
  kind: 'element' | 'attribute' | 'text';
  start: number;
  end: number;
  origin: Origin;
};

export function locationsOf(origin: Origin): Location[] {
  const own = { file: origin.file, start: origin.start, end: origin.end };
  const calls = [...origin.includeChain].reverse().map((entry) => {
    const [file, startLine, startColumn, endLine, endColumn] = JSON.parse(entry) as [string, number, number, number, number];
    return { file, start: { line: startLine, column: startColumn }, end: { line: endLine, column: endColumn } };
  });
  return [own, ...calls];
}

const RAW_TEXT = new Set(['style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext']);
const VOID = new Set(['area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/\u00a0/g, '&nbsp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;');
}

function attributeName(attribute: Attribute): string {
  if (attribute.namespace === 'http://www.w3.org/XML/1998/namespace') return `xml:${attribute.name}`;
  if (attribute.namespace === 'http://www.w3.org/2000/xmlns/') return attribute.name === 'xmlns' ? 'xmlns' : `xmlns:${attribute.name}`;
  if (attribute.namespace === 'http://www.w3.org/1999/xlink') return `xlink:${attribute.name}`;
  if (attribute.namespace) return `${attribute.prefix}:${attribute.name}`;
  return attribute.name;
}

function rawText(element: Element): boolean {
  return element.namespaceURI === HTML_NS && RAW_TEXT.has(element.tagName);
}

/** Pre: origins are in the same tree serialization order. */
export function originSpans(document: Document, origins: Origin[]): OriginSpan[] {
  const spans: OriginSpan[] = [];
  let offset = 0;
  let index = 0;
  const take = (kind: OriginSpan['kind'], start: number, end: number): void => {
    const origin = origins[index];
    if (origin === undefined) throw new Error('origin count is smaller than the composed node count');
    index += 1;
    spans.push({ kind, start, end, origin });
  };
  const visit = (node: Node, parentRaw = false): void => {
    if (node.nodeName === '#documentType') {
      offset += `<!DOCTYPE ${(node as DefaultTreeAdapterMap['documentType']).name}>`.length;
      return;
    }
    if (node.nodeName === '#comment') {
      offset += `<!--${(node as DefaultTreeAdapterMap['commentNode']).data}-->`.length;
      return;
    }
    if (isText(node)) {
      const serialized = parentRaw ? node.value : escapeText(node.value);
      take('text', offset, offset + serialized.length);
      offset += serialized.length;
      return;
    }
    if (!isElement(node)) return;
    const elementStart = offset;
    offset += `<${node.tagName}`.length;
    const attributes: { start: number; end: number }[] = [];
    for (const attribute of node.attrs) {
      offset += 1;
      const serialized = `${attributeName(attribute)}="${escapeAttribute(attribute.value)}"`;
      attributes.push({ start: offset, end: offset + serialized.length });
      offset += serialized.length;
    }
    offset += 1;
    take('element', elementStart, offset);
    for (const attribute of attributes) take('attribute', attribute.start, attribute.end);
    if (node.namespaceURI === HTML_NS && VOID.has(node.tagName)) return;
    for (const child of childNodes(node)) visit(child, rawText(node));
    offset += `</${node.tagName}>`.length;
  };
  for (const child of document.childNodes) visit(child);
  if (index !== origins.length) throw new Error('origin count is larger than the composed node count');
  return spans;
}
