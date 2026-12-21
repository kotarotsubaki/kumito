/*
 * Why: Kumito owns the security/identity head and automatic asset entry points.
 * How: append parse5 elements in the specified order after computing each page's valid
 * global, layout, part and page CSS/JS candidates.
 * Contract: generated elements have no source Origin and error pages get no URL/OG pair.
 */

import { HTML_NS, asciiLower, attr, defaultTreeAdapter, elements, insertBefore, isElement, type Element } from '../compose/parse.ts';
import type { Composition } from '../compose/index.ts';
import type { EffectiveConfig, SiteModel } from '../types.ts';
import type { HeadArgs } from './index.ts';

export type LinkedSources = { css: string[]; js: string[] };

function sibling(path: string, extension: string): string {
  return `${path.slice(0, -'.html'.length)}.${extension}`;
}

export function linkedSources(config: EffectiveConfig, site: SiteModel, composition: Composition): LinkedSources {
  const files = new Map(site.files.map((file) => [file.path, file]));
  const valid = (path: string, kind: 'css' | 'js'): boolean => {
    const file = files.get(path);
    return file?.kind === kind && file.text !== null;
  };
  const css: string[] = [];
  const seen = new Set<string>();
  const addCss = (path: string): void => {
    if (!seen.has(path) && valid(path, 'css')) {
      seen.add(path);
      css.push(path);
    }
  };
  for (const path of config.globalCss) addCss(path);
  for (const path of composition.layouts) addCss(sibling(path, 'css'));
  for (const path of composition.parts) addCss(sibling(path, 'css'));
  addCss(sibling(composition.source.path, 'css'));
  const js = config.globalJs.filter((path) => valid(path, 'js'));
  const pageScript = sibling(composition.source.path, 'js');
  if (composition.source.kind === 'page' && config.pageJs.includes(composition.source.path) && valid(pageScript, 'js')) js.push(pageScript);
  return { css, js };
}

export function cspValue(config: EffectiveConfig, head: HeadArgs): string {
  const external = config.allowExternalResources.map((origin) => ` ${origin}`).join('');
  const forms = head.allowOrigins.map((origin) => ` ${origin}`).join('');
  const externalOff = head.externalResourceOff ? ' https:' : '';
  const formOff = head.formActionOff ? ' https:' : '';
  const connect = head.noNetworkOff ? "'self' https:" : "'none'";
  return `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:${external}${externalOff}; font-src 'self' data:; media-src 'self' data:${external}${externalOff}; connect-src ${connect}; object-src 'none'; base-uri 'none'; form-action 'self'${forms}${formOff}`;
}

function element(name: string, attributes: [string, string][]): Element {
  return defaultTreeAdapter.createElement(name, HTML_NS, attributes.map(([attribute, value]) => ({ name: attribute, value })));
}

function directMetas(head: Element): Element[] {
  return head.childNodes.filter((node): node is Element => isElement(node) && node.namespaceURI === HTML_NS && node.tagName === 'meta');
}

export function addGeneratedHead(
  config: EffectiveConfig,
  args: HeadArgs,
  composition: Composition,
  links: LinkedSources,
  urlFor: (sourcePath: string) => string,
): void {
  const head = elements(composition.document).find((node) => node.namespaceURI === HTML_NS && node.tagName === 'head');
  if (head === undefined) return;
  const originalFirst = head.childNodes[0] ?? null;
  insertBefore(head, element('meta', [['charset', 'utf-8']]), originalFirst);
  insertBefore(head, element('meta', [['http-equiv', 'Content-Security-Policy'], ['content', cspValue(config, args)]]), originalFirst);
  insertBefore(head, element('meta', [['name', 'referrer'], ['content', 'strict-origin-when-cross-origin']]), originalFirst);

  if (composition.source.kind === 'page') {
    const canonical = config.siteUrl + config.basePath + composition.source.url;
    defaultTreeAdapter.appendChild(head, element('link', [['rel', 'canonical'], ['href', canonical]]));
    defaultTreeAdapter.appendChild(head, element('meta', [['property', 'og:url'], ['content', canonical]]));
    const metas = directMetas(head);
    const hasProperty = (property: string): boolean => metas.some((meta) => attr(meta, 'property')?.value === property);
    if (!hasProperty('og:title')) defaultTreeAdapter.appendChild(head, element('meta', [['property', 'og:title'], ['content', composition.title]]));
    const description = metas.find((meta) => asciiLower(attr(meta, 'name')?.value ?? '') === 'description');
    if (description !== undefined && !hasProperty('og:description')) {
      defaultTreeAdapter.appendChild(head, element('meta', [['property', 'og:description'], ['content', attr(description, 'content')?.value ?? '']]));
    }
  }
  for (const path of links.css) defaultTreeAdapter.appendChild(head, element('link', [['rel', 'stylesheet'], ['href', urlFor(path)]]));
  for (const path of links.js) defaultTreeAdapter.appendChild(head, element('script', [['defer', ''], ['src', urlFor(path)]]));
}
