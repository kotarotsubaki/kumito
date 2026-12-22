/*
 * Why: composition needs parse5 trees and source-token positions.
 * How: record document tokens while parsing with scripting disabled, then share tree,
 * attribute, text and ASCII helpers.
 * Contract: all locations are source UTF-16 offsets converted to code-point columns.
 */

import { Parser, defaultTreeAdapter, html, type DefaultTreeAdapterMap, type Token } from 'parse5';
import { positionsOf } from '../config/position.ts';
import type { EffectiveConfig, Location, SourceFile } from '../types.ts';
import { fileLoc } from '../site/model.ts';

export type Document = DefaultTreeAdapterMap['document'];
export type Fragment = DefaultTreeAdapterMap['documentFragment'];
export type Node = DefaultTreeAdapterMap['node'];
export type ParentNode = DefaultTreeAdapterMap['parentNode'];
export type ChildNode = DefaultTreeAdapterMap['childNode'];
export type Element = DefaultTreeAdapterMap['element'];
export type TextNode = DefaultTreeAdapterMap['textNode'];
export type Attribute = Element['attrs'][number];

export type TokenRecord = { name: string; start: number; end: number };
export type Parsed<T extends Document | Fragment = Document | Fragment> = { tree: T; records: TokenRecord[] };

const OPTIONS = { scriptingEnabled: false, sourceCodeLocationInfo: true } as const;

class Recorder extends Parser<DefaultTreeAdapterMap> {
  readonly records: TokenRecord[] = [];

  override onDoctype(token: Token.DoctypeToken): void {
    this.records.push({ name: '#doctype', start: token.location!.startOffset, end: token.location!.endOffset });
    super.onDoctype(token);
  }

  override onStartTag(token: Token.TagToken): void {
    if (token.tagName === 'html' || token.tagName === 'head' || token.tagName === 'body') {
      this.records.push({ name: token.tagName, start: token.location!.startOffset, end: token.location!.endOffset });
    }
    super.onStartTag(token);
  }
}

export function parseHtml(text: string, mode: 'document'): Parsed<Document>;
export function parseHtml(text: string, mode: 'fragment'): Parsed<Fragment>;
export function parseHtml(text: string, mode: 'document' | 'fragment'): Parsed;
export function parseHtml(text: string, mode: 'document' | 'fragment'): Parsed {
  if (mode === 'document') {
    const parser = new Recorder(OPTIONS);
    parser.tokenizer.write(text, true);
    return { tree: parser.document, records: parser.records };
  }
  const parser = Recorder.getFragmentParser(defaultTreeAdapter.createElement('body', html.NS.HTML, []), OPTIONS);
  if (!(parser instanceof Recorder)) throw new Error('parse5 did not construct the token recorder');
  parser.tokenizer.write(text, true);
  return { tree: parser.getFragment(), records: parser.records };
}

export const HTML_NS = html.NS.HTML;
export const ASCII_WS = /[\t\n\f\r ]/;
export const ASCII_ONLY_WS = /^[\t\n\f\r ]*$/;

export function asciiLower(value: string): string {
  return value.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

export function trimAscii(value: string): string {
  return value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '');
}

export function isElement(node: Node): node is Element {
  return 'tagName' in node;
}

export function isText(node: Node): node is TextNode {
  return node.nodeName === '#text';
}

export function childNodes(node: Node): ChildNode[] {
  if (!('childNodes' in node)) return [];
  if (node.nodeName === 'template') return (node as DefaultTreeAdapterMap['template']).content.childNodes;
  return node.childNodes;
}

export function walk(node: Node, visit: (node: Node) => void): void {
  visit(node);
  for (const child of [...childNodes(node)]) walk(child, visit);
}

export function elements(root: Node): Element[] {
  const found: Element[] = [];
  walk(root, (node) => { if (isElement(node)) found.push(node); });
  return found;
}

export function attr(element: Element, name: string): Attribute | undefined {
  const lower = asciiLower(name);
  return element.attrs.find((a) => asciiLower(a.name) === lower);
}

export function hasAttr(element: Element, name: string): boolean {
  return attr(element, name) !== undefined;
}

export function textContent(node: Node): string {
  if (isText(node)) return node.value;
  return childNodes(node).map(textContent).join('');
}

export function titleString(element: Element): string {
  return trimAscii(textContent(element)).replace(/[\t\n\f\r ]+/g, ' ');
}

export function metaKey(element: Element): string | null {
  const name = attr(element, 'name')?.value ?? '';
  const property = attr(element, 'property')?.value ?? '';
  if ((name !== '') === (property !== '')) return null;
  return name !== '' ? `name:${asciiLower(name)}` : `property:${property}`;
}

export type Locator = {
  config: EffectiveConfig;
  source(file: SourceFile, start: number, end: number): Location;
};

export function createLocator(config: EffectiveConfig, positions = positionsOf): Locator {
  throw new Error('createLocator is not implemented');
}

export function sourceLocation(config: EffectiveConfig, file: SourceFile, start: number, end: number): Location {
  const position = positionsOf(file.text ?? '');
  return { file: `${config.srcDir}/${file.path}`, start: position(start), end: position(end) };
}

export function elementLocation(config: EffectiveConfig, file: SourceFile, element: Element): Location {
  const span = element.sourceCodeLocation?.startTag;
  return span === undefined || span === null
    ? fileLoc(config, file.path)
    : sourceLocation(config, file, span.startOffset, span.endOffset);
}

export function attributeLocation(config: EffectiveConfig, file: SourceFile, element: Element, attribute: Attribute): Location {
  const key = attribute.prefix === undefined ? attribute.name : `${attribute.prefix}:${attribute.name}`;
  const locations = element.sourceCodeLocation?.attrs;
  const span = locations?.[key] ?? locations?.[attribute.name];
  return span === undefined || span === null
    ? elementLocation(config, file, element)
    : sourceLocation(config, file, span.startOffset, span.endOffset);
}

export function textLocation(config: EffectiveConfig, file: SourceFile, text: TextNode): Location {
  const span = text.sourceCodeLocation;
  return span === undefined || span === null
    ? fileLoc(config, file.path)
    : sourceLocation(config, file, span.startOffset, span.endOffset);
}

export function nodeLocation(config: EffectiveConfig, file: SourceFile, node: Node): Location {
  if (isElement(node)) return elementLocation(config, file, node);
  if (node.nodeName === '#text') return textLocation(config, file, node);
  return fileLoc(config, file.path);
}

export function replaceChildren(parent: ParentNode, nodes: ChildNode[]): void {
  for (const child of [...parent.childNodes]) defaultTreeAdapter.detachNode(child);
  for (const node of nodes) defaultTreeAdapter.appendChild(parent, node);
}

export function insertBefore(parent: ParentNode, node: ChildNode, reference: ChildNode | null): void {
  if (reference === null) defaultTreeAdapter.appendChild(parent, node);
  else defaultTreeAdapter.insertBefore(parent, node, reference);
}

export { defaultTreeAdapter };
