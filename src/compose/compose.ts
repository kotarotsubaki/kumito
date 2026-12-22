/*
 * Why: each page needs one composed tree with complete provenance.
 * How: assemble layout slots, expand includes depth first, merge head content and adjacent
 * text, then collect origins and serialization spans from that same tree.
 * Contract: invalid includes are diagnosed and removed; missing UTF-8 text or a slotless
 * layout makes only the affected composition impossible.
 * Every source location (node info, include calls, origins) comes from the Locator that
 * composeSite passes to composePages; this module never creates a locator or computes a
 * line position itself, so one call indexes each file at most once across all
 * compositions (parse.ts L-2, issue #41).
 */

import { serialize } from 'parse5';
import { escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, Location, Origin, SiteModel, SourceFile } from '../types.ts';
import { violation } from '../site/model.ts';
import { originSpans } from './origins.ts';
import {
  ASCII_ONLY_WS, HTML_NS, asciiLower, attr, attributeLocation, childNodes, defaultTreeAdapter,
  elementLocation, elements, insertBefore, isElement, isText, metaKey,
  nodeLocation, parseHtml, replaceChildren, textContent, titleString, walk,
  type Attribute, type ChildNode, type Document, type Element, type Fragment, type Node,
  type ParentNode, type TextNode,
} from './parse.ts';
import { headRegion } from './rules.ts';
import type { Composition } from './index.ts';

export type TextPart = { value: string; file: SourceFile };
type NodeInfo = {
  file: SourceFile;
  location: Location;
  calls: Location[];
  stack: string[];
  attrs: Map<Attribute, Location>;
  textParts: TextPart[];
};

const PART_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

function encodedCall(location: Location): string {
  return JSON.stringify([location.file, location.start.line, location.start.column, location.end.line, location.end.column]);
}

function makeInfo(config: EffectiveConfig, file: SourceFile, node: Node, calls: Location[], stack: string[]): NodeInfo {
  const attrs = new Map<Attribute, Location>();
  if (isElement(node)) for (const attribute of node.attrs) attrs.set(attribute, attributeLocation(config, file, node, attribute));
  return {
    file,
    location: nodeLocation(config, file, node),
    calls: [...calls],
    stack: [...stack],
    attrs,
    textParts: isText(node) ? [{ value: node.value, file }] : [],
  };
}

function includeChain(info: NodeInfo): string[] {
  return info.calls.map(encodedCall);
}

function nodeOrigin(info: NodeInfo): Origin {
  return { ...info.location, includeChain: includeChain(info) };
}

function mergeTextNodes(root: Node, info: Map<Node, NodeInfo>): void {
  const children = childNodes(root);
  let index = 0;
  while (index < children.length) {
    const node = children[index];
    if (node === undefined || !isText(node)) {
      if (node !== undefined) mergeTextNodes(node, info);
      index += 1;
      continue;
    }
    const run: TextNode[] = [node];
    while (children[index + run.length]?.nodeName === '#text') run.push(children[index + run.length] as TextNode);
    if (run.length > 1) {
      const infos = run.map((text) => {
        const value = info.get(text);
        if (value === undefined) throw new Error('missing text provenance');
        return value;
      });
      const chosenIndex = run.findIndex((text) => !ASCII_ONLY_WS.test(text.value));
      const chosen = infos[chosenIndex < 0 ? 0 : chosenIndex] as NodeInfo;
      const parts = infos.flatMap((value) => value.textParts);
      const keptInfo: NodeInfo = { ...chosen, attrs: new Map(), textParts: parts };
      node.value = run.map((text) => text.value).join('');
      info.set(node, keptInfo);
      for (const extra of run.slice(1)) defaultTreeAdapter.detachNode(extra);
    }
    index += 1;
  }
}

type LayoutInput = { file: SourceFile; tree: Document | Fragment; slots: Element[] };

function composeOne(
  config: EffectiveConfig,
  source: SourceFile,
  site: SiteModel,
  report: (diagnostic: Diagnostic) => void,
): Composition | null {
  const byPath = new Map(site.files.map((file) => [file.path, file]));
  const layouts = site.layoutsFor(source.path);
  if (layouts.length === 0 || source.text === null) return null;
  const info = new Map<Node, NodeInfo>();
  const parseFile = (file: SourceFile, mode: 'document' | 'fragment', calls: Location[], stack: string[]): Document | Fragment => {
    const parsed = parseHtml(file.text as string, mode);
    walk(parsed.tree, (node) => info.set(node, makeInfo(config, file, node, calls, stack)));
    return parsed.tree;
  };

  const layoutInputs: LayoutInput[] = [];
  for (const [index, path] of layouts.entries()) {
    const file = byPath.get(path);
    if (file === undefined || file.text === null) return null;
    const tree = parseFile(file, index === 0 ? 'document' : 'fragment', [], []);
    const slots = elements(tree).filter((element) => asciiLower(element.tagName) === 'kumito-slot');
    if (slots.length === 0) return null;
    layoutInputs.push({ file, tree, slots });
  }
  const document = layoutInputs[0]?.tree as Document;
  const pageTree = parseFile(source, 'fragment', [], []) as Fragment;
  const pageTitles = elements(pageTree).filter((element) => element.namespaceURI === HTML_NS && element.tagName === 'title');
  const firstPageTitle = pageTitles[0];
  const title = firstPageTitle === undefined ? '' : titleString(firstPageTitle);
  let firstPageTitleText: TextNode | undefined;
  if (firstPageTitle !== undefined) {
    walk(firstPageTitle, (node) => { if (firstPageTitleText === undefined && isText(node)) firstPageTitleText = node; });
  }
  const region = headRegion(pageTree);
  for (const element of [...region.titles, ...region.metas]) defaultTreeAdapter.detachNode(element);

  for (const [index, layout] of layoutInputs.entries()) {
    const content = index + 1 < layoutInputs.length ? layoutInputs[index + 1]?.tree : pageTree;
    const slot = layout.slots[0];
    if (content === undefined || slot === undefined || slot.parentNode === null) return null;
    const parent = slot.parentNode;
    for (const extra of layout.slots.slice(1)) if (extra.parentNode !== null) defaultTreeAdapter.detachNode(extra);
    for (const child of [...content.childNodes]) {
      defaultTreeAdapter.detachNode(child);
      defaultTreeAdapter.insertBefore(parent, child, slot);
    }
    defaultTreeAdapter.detachNode(slot);
  }

  const parts: string[] = [];
  let impossible = false;
  const expand = (node: Node): void => {
    if (impossible || !isElement(node)) return;
    if (asciiLower(node.tagName) === 'kumito-include') {
      const current = info.get(node);
      const parent = node.parentNode;
      if (current === undefined || parent === null) throw new Error('missing include provenance');
      const sourceAttribute = attr(node, 'src');
      const src = sourceAttribute?.value;
      const part = src === undefined ? undefined : byPath.get(`_parts/${src}.html`);
      const invalid = src === undefined || !PART_NAME.test(src) || part === undefined || part.kind !== 'part';
      const locations = [elementLocation(config, current.file, node), ...[...current.calls].reverse()];
      if (src === undefined) {
        defaultTreeAdapter.detachNode(node);
        return;
      }
      if (invalid) {
        report(violation('core/include-missing', 'composed', locations, null, null, `Included part does not exist: ${escapeArg(src, 128)}`, null));
        defaultTreeAdapter.detachNode(node);
        return;
      }
      const repeated = current.stack.indexOf(src);
      if (repeated >= 0) {
        const cycle = [...current.stack.slice(repeated), src].join(' -> ');
        report(violation('core/include-cycle', 'composed', locations, null, null, `Include cycle: ${cycle}`, null));
        defaultTreeAdapter.detachNode(node);
        return;
      }
      if (part.text === null) {
        impossible = true;
        return;
      }
      const call = elementLocation(config, current.file, node);
      const partTree = parseFile(part, 'fragment', [...current.calls, call], [...current.stack, src]) as Fragment;
      if (!parts.includes(part.path)) parts.push(part.path);
      const inserted = [...partTree.childNodes];
      for (const child of inserted) {
        defaultTreeAdapter.detachNode(child);
        defaultTreeAdapter.insertBefore(parent, child, node);
      }
      defaultTreeAdapter.detachNode(node);
      for (const child of inserted) expand(child);
      return;
    }
    for (const child of [...childNodes(node)]) expand(child);
  };
  for (const child of [...document.childNodes]) expand(child);
  if (impossible) return null;

  for (const element of elements(document)) {
    if (asciiLower(element.tagName).startsWith('kumito-') && element.parentNode !== null) defaultTreeAdapter.detachNode(element);
  }

  const head = elements(document).find((element) => element.namespaceURI === HTML_NS && element.tagName === 'head');
  if (head !== undefined) {
    const outputTitle = elements(head).find((element) => element.namespaceURI === HTML_NS && element.tagName === 'title');
    if (outputTitle !== undefined) {
      let originalText: TextNode | undefined;
      walk(outputTitle, (node) => { if (originalText === undefined && isText(node)) originalText = node; });
      const fallback = (firstPageTitleText === undefined ? undefined : info.get(firstPageTitleText)) ??
        (originalText === undefined ? undefined : info.get(originalText)) ?? info.get(outputTitle);
      if (fallback === undefined) throw new Error('missing title provenance');
      const value = textContent(outputTitle).split('%s').join(title);
      replaceChildren(outputTitle, []);
      if (value !== '') {
        const text = defaultTreeAdapter.createTextNode(value);
        info.set(text, { ...fallback, attrs: new Map(), textParts: [{ value, file: fallback.file }] });
        defaultTreeAdapter.appendChild(outputTitle, text);
      }
    }

    const directMetas = head.childNodes.filter((node): node is Element => isElement(node) && node.namespaceURI === HTML_NS && node.tagName === 'meta');
    const defaults = new Map<string, Element>();
    for (const meta of directMetas) {
      const key = metaKey(meta);
      if (key !== null && !defaults.has(key)) defaults.set(key, meta);
    }
    const pageOnly: Element[] = [];
    for (const meta of region.metas) {
      const key = metaKey(meta);
      const target = key === null ? undefined : defaults.get(key);
      const from = attr(meta, 'content');
      const to = target === undefined ? undefined : attr(target, 'content');
      if (target !== undefined && from !== undefined && to !== undefined) {
        to.value = from.value;
        const targetInfo = info.get(target);
        const sourceInfo = info.get(meta);
        const origin = sourceInfo?.attrs.get(from);
        if (targetInfo !== undefined && origin !== undefined) targetInfo.attrs.set(to, origin);
      } else if (target === undefined) pageOnly.push(meta);
    }
    const anchor = directMetas.at(-1) ?? head.childNodes.find((node): node is Element => isElement(node) && node.namespaceURI === HTML_NS && node.tagName === 'title');
    let reference = anchor === undefined ? null : head.childNodes[head.childNodes.indexOf(anchor) + 1] ?? null;
    for (const meta of pageOnly) {
      insertBefore(head, meta, reference);
      reference = head.childNodes[head.childNodes.indexOf(meta) + 1] ?? null;
    }
  }

  mergeTextNodes(document, info);
  defaultTreeAdapter.setDocumentType(document, 'html', '', '');
  const origins: Origin[] = [];
  walk(document, (node) => {
    if (!isText(node) && !isElement(node)) return;
    const current = info.get(node);
    if (current === undefined) throw new Error('missing composed node provenance');
    origins.push(nodeOrigin(current));
    if (isElement(node)) {
      for (const attribute of node.attrs) {
        const location = current.attrs.get(attribute) ?? attributeLocation(config, current.file, node, attribute);
        origins.push({ ...location, includeChain: includeChain(current) });
      }
    }
  });
  const html = serialize(document, { scriptingEnabled: false });
  const page = { page: source.path, html, origins };
  const spans = originSpans(document, origins);
  const sources = new Map<Node, SourceFile>();
  const textParts = new Map<TextNode, TextPart[]>();
  walk(document, (node) => {
    const current = info.get(node);
    if (current === undefined) return;
    sources.set(node, current.file);
    if (isText(node)) textParts.set(node, current.textParts);
  });
  return { page, source, document, layouts, parts, title, spans, sources, textParts };
}

export function composePages(config: EffectiveConfig, site: SiteModel): { compositions: Composition[]; diagnostics: Diagnostic[] } {
  const compositions: Composition[] = [];
  const diagnostics: Diagnostic[] = [];
  const seen = new Set<string>();
  const report = (diagnostic: Diagnostic): void => {
    const key = JSON.stringify([diagnostic.ruleId, diagnostic.locations, diagnostic.actual, diagnostic.expected]);
    if (seen.has(key)) return;
    seen.add(key);
    diagnostics.push(diagnostic);
  };
  for (const source of site.files) {
    if (source.kind !== 'page' && source.kind !== 'error-page') continue;
    const composition = composeOne(config, source, site, report);
    if (composition !== null) compositions.push(composition);
  }
  return { compositions, diagnostics };
}
