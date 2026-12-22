/*
 * Why: source-stage composition rules judge each HTML file exactly once.
 * How: parse each file in its layout/fragment mode and apply the SPEC-21/22/23/62 checks
 * in a stable rule and tree order.
 * Contract: diagnostics use source anchors, catalog stages and actual/expected values.
 * Source anchors, including core/page-document token records, come only from the
 * Locator that composeSite passes in (parse.ts L-3); this module has no line or column
 * logic of its own (issue #41, REQ-002), so a file indexed here is not indexed again
 * by composition in the same call.
 */

import { escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, Location, SiteModel, SourceFile } from '../types.ts';
import { fileLoc, isGroup, violation } from '../site/model.ts';
import {
  ASCII_ONLY_WS, HTML_NS, asciiLower, attr, childNodes, elementLocation, elements, hasAttr,
  isElement, isText, metaKey, parseHtml, textContent, titleString, walk,
  type Element, type Fragment, type Node,
} from './parse.ts';

export function headRegion(fragment: Fragment): { nodes: Set<Node>; titles: Element[]; metas: Element[] } {
  const nodes = new Set<Node>();
  const titles: Element[] = [];
  const metas: Element[] = [];
  for (const node of fragment.childNodes) {
    const text = isText(node) && ASCII_ONLY_WS.test(node.value);
    const comment = node.nodeName === '#comment';
    const headElement = isElement(node) && node.namespaceURI === HTML_NS && (node.tagName === 'title' || node.tagName === 'meta');
    if (!text && !comment && !headElement) break;
    nodes.add(node);
    if (headElement && node.tagName === 'title') titles.push(node);
    if (headElement && node.tagName === 'meta') metas.push(node);
  }
  return { nodes, titles, metas };
}

function parentFolder(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? '' : path.slice(0, slash);
}

function diagnostic(ruleId: string, locations: Location[], message: string, actual: string | null = null, expected: string | null = null): Diagnostic {
  return violation(ruleId, 'source', locations, actual, expected, message, null);
}

function invalidInclude(file: SourceFile, element: Element): boolean {
  const name = asciiLower(element.tagName);
  if (!name.startsWith('kumito-')) return false;
  if (name === 'kumito-include') {
    return !hasAttr(element, 'src') || element.attrs.some((a) => asciiLower(a.name) !== 'src') ||
      childNodes(element).some((n) => !isText(n) || !ASCII_ONLY_WS.test(n.value));
  }
  if (name === 'kumito-slot') {
    return file.kind !== 'layout' || element.attrs.length > 0 ||
      childNodes(element).some((n) => !isText(n) || !ASCII_ONLY_WS.test(n.value));
  }
  return true;
}

function validPageMeta(element: Element): boolean {
  const name = attr(element, 'name');
  const property = attr(element, 'property');
  const content = hasAttr(element, 'content');
  const forbiddenExtras = hasAttr(element, 'charset') || hasAttr(element, 'http-equiv');
  if (forbiddenExtras || !content) return false;
  if (name !== undefined && property === undefined) {
    const value = asciiLower(name.value);
    return value !== '' && value !== 'viewport' && value !== 'referrer';
  }
  return property !== undefined && name === undefined && ['og:title', 'og:description', 'og:image', 'og:type'].includes(property.value);
}

function fileDiagnostics(config: EffectiveConfig, file: SourceFile): Diagnostic[] {
  if (file.text === null) return [];
  const rootOuter = file.kind === 'layout' && file.path === 'layout.html';
  const groupOuterCandidate = file.kind === 'layout' && isGroup(parentFolder(file.path).split('/').pop() ?? '');
  let parsed = parseHtml(file.text, rootOuter || groupOuterCandidate ? 'document' : 'fragment');
  let outer = rootOuter || (groupOuterCandidate && parsed.records.some((r) => r.name === 'html'));
  if (groupOuterCandidate && !outer) parsed = parseHtml(file.text, 'fragment');
  outer = file.kind === 'layout' && outer;
  const tree = parsed.tree;
  const all = elements(tree);
  const at = (element: Element): Location => elementLocation(config, file, element);
  const whole = (): Location => fileLoc(config, file.path);
  const diagnostics: Diagnostic[] = [];

  for (const element of all) {
    if (!invalidInclude(file, element)) continue;
    diagnostics.push(diagnostic('core/include-syntax', [at(element)], `Invalid composition element: ${escapeArg(element.tagName, 128)}`));
  }

  if (file.kind === 'layout') {
    const slots = all.filter((e) => asciiLower(e.tagName) === 'kumito-slot');
    if (slots.length === 0) diagnostics.push(diagnostic('core/slot-count', [whole()], 'Layout must contain exactly one kumito-slot', '0', '= 1'));
    const first = slots[0];
    if (first !== undefined) {
      for (const slot of slots.slice(1)) diagnostics.push(diagnostic('core/slot-count', [at(slot), at(first)], 'Layout contains more than one kumito-slot', String(slots.length), '= 1'));
    }
  }

  if (file.kind === 'page' || file.kind === 'error-page' || file.kind === 'part') {
    for (const record of parsed.records) {
      const position = sourcePosition(config, file, record.start, record.end);
      const name = record.name === '#doctype' ? 'doctype' : record.name;
      diagnostics.push(diagnostic('core/page-document', [position], `Document construct is not allowed in a fragment: ${name}`));
    }
  }

  if (file.kind === 'page' || file.kind === 'error-page') {
    const fragment = tree as Fragment;
    const region = headRegion(fragment);
    const titlesAndMetas = all.filter((e) => e.namespaceURI === HTML_NS && (e.tagName === 'title' || e.tagName === 'meta'));
    for (const element of titlesAndMetas) {
      if (!region.nodes.has(element)) diagnostics.push(diagnostic('core/head-position', [at(element)], 'Title and meta elements must be in the page head region'));
    }
    for (const meta of region.metas) {
      if (!validPageMeta(meta)) diagnostics.push(diagnostic('core/forbidden-meta', [at(meta)], 'Meta element is not an allowed page head meta'));
    }
    const firstMeta = new Map<string, Element>();
    for (const meta of all.filter((e) => e.namespaceURI === HTML_NS && e.tagName === 'meta')) {
      const key = metaKey(meta);
      if (key === null) continue;
      const first = firstMeta.get(key);
      if (first === undefined) firstMeta.set(key, meta);
      else diagnostics.push(diagnostic('core/duplicate-meta', [at(meta), at(first)], `Duplicate meta key: ${escapeArg(key, 128)}`));
    }
    const titles = all.filter((e) => e.namespaceURI === HTML_NS && e.tagName === 'title');
    const firstTitle = titles[0];
    if (firstTitle === undefined) diagnostics.push(diagnostic('core/missing-title', [whole()], 'Page has no title'));
    else if (titleString(firstTitle) === '') diagnostics.push(diagnostic('core/missing-title', [at(firstTitle)], 'Page title is empty'));
    if (firstTitle !== undefined) {
      for (const title of titles.slice(1)) diagnostics.push(diagnostic('core/duplicate-title', [at(title), at(firstTitle)], 'Page contains more than one title'));
    }
  } else if (file.kind === 'part' || (file.kind === 'layout' && !outer)) {
    for (const element of all) {
      if (element.namespaceURI === HTML_NS && (element.tagName === 'title' || element.tagName === 'meta')) {
        diagnostics.push(diagnostic('core/head-position', [at(element)], 'Parts and inner layouts have no head region'));
      }
    }
  }

  if (outer) {
    const head = all.find((e) => e.namespaceURI === HTML_NS && e.tagName === 'head');
    const descendants = head === undefined ? [] : elements(head).filter((e) => e !== head);
    const titles = descendants.filter((e) => e.namespaceURI === HTML_NS && e.tagName === 'title');
    const firstTitle = titles[0];
    if (firstTitle === undefined) diagnostics.push(diagnostic('core/title-template', [whole()], 'Outer layout head has no title template'));
    else if (titles.length === 1) {
      const count = textContent(firstTitle).split('%s').length - 1;
      if (count !== 1) diagnostics.push(diagnostic('core/title-template', [at(firstTitle)], 'Title template must contain exactly one %s', String(count), '= 1'));
    } else {
      for (const title of titles.slice(1)) diagnostics.push(diagnostic('core/title-template', [at(title), at(firstTitle)], 'Outer layout head contains more than one title'));
    }
    for (const element of descendants) {
      if (element.namespaceURI !== HTML_NS) continue;
      const rel = asciiLower(attr(element, 'rel')?.value ?? '').split(/[\t\n\f\r ]+/).filter(Boolean);
      const forbidden =
        (element.tagName === 'meta' && hasAttr(element, 'charset')) ||
        (element.tagName === 'link' && rel.includes('canonical')) ||
        (element.tagName === 'meta' && attr(element, 'property')?.value === 'og:url') ||
        (element.tagName === 'meta' && asciiLower(attr(element, 'http-equiv')?.value ?? '') === 'content-security-policy') ||
        (element.tagName === 'meta' && asciiLower(attr(element, 'name')?.value ?? '') === 'referrer');
      if (forbidden) diagnostics.push(diagnostic('html/no-manual-generated-head', [at(element)], 'Kumito generates this head element'));
    }
  }
  return diagnostics;
}

// Rescans the prefix for every record; replaced by the call's Locator.source and removed
// (issue #41, REQ-002). parse5 token offsets never split a surrogate pair, so the
// Locator gives the same positions.
function sourcePosition(config: EffectiveConfig, file: SourceFile, start: number, end: number): Location {
  const text = file.text ?? '';
  const before = text.slice(0, start);
  const finish = text.slice(0, end);
  const point = (prefix: string) => {
    const lineStart = prefix.lastIndexOf('\n') + 1;
    return { line: prefix.split('\n').length, column: [...prefix.slice(lineStart)].length + 1 };
  };
  return { file: `${config.srcDir}/${file.path}`, start: point(before), end: point(finish) };
}

export function sourceDiagnostics(config: EffectiveConfig, site: SiteModel): Diagnostic[] {
  return site.files.filter((f) => f.kind === 'page' || f.kind === 'error-page' || f.kind === 'layout' || f.kind === 'part')
    .flatMap((file) => fileDiagnostics(config, file));
}

export function layoutSlotCount(root: Node): number {
  let count = 0;
  walk(root, (node) => { if (isElement(node) && asciiLower(node.tagName) === 'kumito-slot') count += 1; });
  return count;
}
