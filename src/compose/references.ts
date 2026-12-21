/*
 * Why: HTML, CSS, JS and later checks need one reference vocabulary.
 * How: classify trimmed strings in SPEC-64 order and expose the attribute table and
 * srcset scanner as data/functions.
 * Contract: internal references retain their raw query and fragment and decode only the path.
 */

import { ASCII_ONLY_WS, asciiLower, attr, trimAscii, type Element } from './parse.ts';

export type RefKind = 'data' | 'external' | 'unchecked' | 'scheme' | 'same-page' | 'internal' | 'relative';
export type Reference = {
  kind: RefKind;
  value: string;
  path?: string;
  query?: string;
  fragment?: string;
  decoded?: string | null;
  linkFormFault?: boolean;
};

export function classifyReference(raw: string, inLinkHref: boolean): Reference {
  const value = trimAscii(raw);
  const lower = asciiLower(value);
  if (lower.startsWith('data:')) return { kind: 'data', value };
  if (lower.startsWith('https:') || lower.startsWith('http:') || value.startsWith('//')) return { kind: 'external', value };
  if (lower.startsWith('mailto:') || lower.startsWith('tel:')) return { kind: inLinkHref ? 'unchecked' : 'scheme', value };
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(value)) return { kind: 'scheme', value };
  if (value.startsWith('#')) return { kind: 'same-page', value };
  if (!value.startsWith('/')) return { kind: 'relative', value };

  const hash = value.indexOf('#');
  const question = value.indexOf('?');
  const pathEnd = question >= 0 && (hash < 0 || question < hash) ? question : hash >= 0 ? hash : value.length;
  const path = value.slice(0, pathEnd);
  const query = question >= 0 && (hash < 0 || question < hash) ? value.slice(question, hash < 0 ? value.length : hash) : '';
  const fragment = hash < 0 ? '' : value.slice(hash);
  let decoded: string | null;
  try { decoded = decodeURIComponent(path); } catch { decoded = null; }
  const judged = decoded ?? path;
  const segments = judged.split('/');
  const linkFormFault = segments.some((segment, index) => {
    if (segment === '.' || segment === '..') return true;
    return segment === '' && index !== 0 && index !== segments.length - 1;
  });
  return { kind: 'internal', value, path, query, fragment, decoded, linkFormFault };
}

export type RefAttribute = {
  element: string;
  attribute: string;
  mode: 'rewrite' | 'srcset' | 'og-image';
  existence: string;
  external: string | null;
  assetReference: boolean;
};

const row = (element: string, attribute: string, mode: RefAttribute['mode'], existence: string, external: string | null, assetReference = true): RefAttribute =>
  ({ element, attribute, mode, existence, external, assetReference });

export const REFERENCE_ATTRIBUTES: readonly RefAttribute[] = [
  row('a', 'href', 'rewrite', 'html/link-internal', 'html/link-external'),
  row('area', 'href', 'rewrite', 'html/link-internal', 'html/link-external'),
  ...['img', 'source'].flatMap((element) => [
    row(element, 'src', 'rewrite', 'html/resource-exists', 'site/external-resource'),
    row(element, 'srcset', 'srcset', 'html/resource-exists', 'site/external-resource'),
  ]),
  row('video', 'src', 'rewrite', 'html/resource-exists', 'site/external-resource'),
  row('video', 'poster', 'rewrite', 'html/resource-exists', 'site/external-resource'),
  row('audio', 'src', 'rewrite', 'html/resource-exists', 'site/external-resource'),
  row('track', 'src', 'rewrite', 'html/resource-exists', 'site/external-resource'),
  row('link', 'href', 'rewrite', 'html/resource-exists', null),
  row('form', 'action', 'rewrite', 'html/link-internal', 'html/form-action', false),
  row('button', 'formaction', 'rewrite', 'html/link-internal', 'html/form-action', false),
  row('input', 'formaction', 'rewrite', 'html/link-internal', 'html/form-action', false),
  row('meta', 'content', 'og-image', 'html/resource-exists', null),
];

export function isReferenceLink(link: Element, inOuterLayoutHead = true): boolean {
  const rel = asciiLower(attr(link, 'rel')?.value ?? '').split(/[\t\n\f\r ]+/).filter(Boolean);
  if (rel.some((token) => token === 'stylesheet' || token === 'modulepreload')) return false;
  if (inOuterLayoutHead && rel.includes('canonical')) return false;
  const as = asciiLower(trimAscii(attr(link, 'as')?.value ?? ''));
  if (rel.includes('preload') && (as === 'style' || as === 'script')) return false;
  const href = asciiLower(trimAscii(attr(link, 'href')?.value ?? '')).split(/[?#]/, 1)[0] ?? '';
  return !(rel.includes('preload') && /\.(?:css|js|mjs)$/.test(href));
}

export function srcsetUrls(value: string): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  let position = 0;
  const whitespace = (c: string | undefined) => c !== undefined && ASCII_ONLY_WS.test(c);
  while (position < value.length) {
    while (position < value.length && (whitespace(value[position]) || value[position] === ',')) position += 1;
    if (position >= value.length) break;
    const start = position;
    while (position < value.length && !whitespace(value[position])) position += 1;
    let end = position;
    while (end > start && value[end - 1] === ',') end -= 1;
    if (end > start) spans.push({ start, end });
    if (end !== position) continue;
    let depth = 0;
    while (position < value.length) {
      const c = value[position];
      if (c === '(') depth += 1;
      else if (c === ')' && depth > 0) depth -= 1;
      else if (c === ',' && depth === 0) { position += 1; break; }
      position += 1;
    }
  }
  return spans;
}
