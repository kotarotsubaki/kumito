/*
 * Why: sitemap and redirect artifacts have fixed public byte formats.
 * How: build their strings directly from composed metadata and the redirect map.
 * Contract: no layout, trailing newline or chain resolution is added to redirect pages.
 */

import { compareCodePoints } from '../config/diagnostics.ts';
import type { Composition } from '../compose/index.ts';
import { HTML_NS, asciiLower, attr, elements, isElement, type Element } from '../compose/parse.ts';
import type { EffectiveConfig, SiteModel } from '../types.ts';

function robotsContent(composition: Composition): string | null {
  const head = elements(composition.document).find((node) => node.namespaceURI === HTML_NS && node.tagName === 'head');
  if (head === undefined) return null;
  const meta = head.childNodes.find((node): node is Element => isElement(node) && node.namespaceURI === HTML_NS && node.tagName === 'meta' && asciiLower(attr(node, 'name')?.value ?? '') === 'robots');
  return meta === undefined ? null : attr(meta, 'content')?.value ?? '';
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function sitemapXml(config: EffectiveConfig, compositions: Composition[]): string {
  const redirects = new Set(Object.keys(config.redirects));
  const urls = compositions.filter((composition) => composition.source.kind === 'page' && composition.source.url !== undefined)
    .filter((composition) => !redirects.has(composition.source.url as string))
    .filter((composition) => !(robotsContent(composition) ?? '').includes('noindex'))
    .map((composition) => composition.source.url as string)
    .sort(compareCodePoints);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((url) => `<url><loc>${xml(config.siteUrl + config.basePath + url)}</loc></url>\n`).join('') + '</urlset>\n';
}

export function redirectPages(config: EffectiveConfig, site: SiteModel): { path: string; text: string }[] {
  const pages = new Set(site.files.filter((file) => file.kind === 'page' && file.url !== undefined).map((file) => file.url as string));
  return Object.keys(config.redirects).sort(compareCodePoints).filter((source) => !pages.has(source)).map((source) => {
    const target = config.redirects[source] as string;
    const url = asciiLower(target).startsWith('https://') ? target : config.siteUrl + config.basePath + target;
    const text = `<!doctype html><html><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${url}"><meta http-equiv="refresh" content="0; url=${url}"></head><body><p><a href="${url}">This page has moved.</a></p></body></html>`;
    return { path: `${source.slice(1)}index.html`, text };
  });
}
