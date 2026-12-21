/*
 * Why: U5 needs the complete deterministic output set in memory.
 * How: compose once, prepare and hash every CSS/JS source before JS hashed-name
 * substitution, emit linked/referenced assets, then rewrite and serialize pages.
 * Contract: all failures collapse to one kumito/internal; successful diagnostics and
 * ComposedPage values are exactly those returned by composeSite.
 */

import { createHash } from 'node:crypto';
import { serialize } from 'parse5';
import { composeSite, type Composition } from '../compose/index.ts';
import type { OriginSpan } from '../compose/origins.ts';
import { compareCodePoints, escapeArg, internalError } from '../config/diagnostics.ts';
import { isGroup, underRootParts } from '../site/model.ts';
import type { ComposedPage, Diagnostic, EffectiveConfig, SiteModel, SourceFile } from '../types.ts';
import { redirectPages, sitemapXml } from './generated.ts';
import { addGeneratedHead, linkedSources, type LinkedSources } from './head.ts';
import { prepareCss, prepareJs, rewriteCss, rewriteHtml, rewriteJs } from './rewrite.ts';

export type HeadArgs = {
  allowOrigins: string[];
  externalResourceOff: boolean;
  formActionOff: boolean;
  noNetworkOff: boolean;
};

export type OutputFile = { path: string; bytes: Uint8Array };
export type EmitResult = {
  pages: ComposedPage[];
  diagnostics: Diagnostic[];
  files: OutputFile[];
  spans: OriginSpan[][];
};

type Pending = {
  file: SourceFile;
  text: string;
  valid: boolean;
  hashInput: string;
  output: string;
  path: string;
  referenced: string[];
};

function routed(file: SourceFile): string {
  if (underRootParts(file.path)) return file.path;
  const segments = file.path.split('/');
  return segments.filter((segment, index) => index === segments.length - 1 || !isGroup(segment)).join('/');
}

function outputName(file: SourceFile, hashInput: string): string {
  const base = file.path.split('/').pop() as string;
  const dot = base.lastIndexOf('.');
  const hash = createHash('sha256').update(hashInput, 'utf8').digest('hex').slice(0, 16);
  return `_kumito/${base.slice(0, dot)}.${hash}${base.slice(dot)}`;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/** Pre: validated config and its resolved site. Never performs I/O or throws. */
export function emitSite(
  config: EffectiveConfig,
  configFileName: string,
  site: SiteModel,
  head: HeadArgs,
): EmitResult {
  try {
    const composed = composeSite(config, configFileName, site);
    if (composed.diagnostics.some((diagnostic) => diagnostic.stage === 'runtime')) {
      return { pages: composed.pages, diagnostics: composed.diagnostics, files: [], spans: [] };
    }
    const links = new Map<Composition, LinkedSources>();
    const used = new Set<string>();
    for (const composition of composed.compositions) {
      const linked = linkedSources(config, site, composition);
      links.set(composition, linked);
      for (const path of [...linked.css, ...linked.js]) used.add(path);
    }

    const pageUrls = new Set(site.files.filter((file) => file.kind === 'page' && file.url !== undefined).map((file) => file.url as string));
    const outputPageUrls = new Set(composed.compositions.filter((composition) => composition.source.kind === 'page').map((composition) => composition.source.url as string));
    const assetPaths = new Set(site.files.filter((file) => file.kind === 'asset' && file.outPath !== null).map((file) => `/${file.outPath}`));
    const redirectSources = new Set(Object.keys(config.redirects).filter((source) => !pageUrls.has(source)));
    const exists = (path: string): boolean => outputPageUrls.has(path) || assetPaths.has(path) || redirectSources.has(path);
    const sourceBySitePath = new Map<string, SourceFile>();
    for (const file of site.files) {
      if ((file.kind === 'css' || file.kind === 'js') && file.text !== null && !sourceBySitePath.has(`/${routed(file)}`)) {
        sourceBySitePath.set(`/${routed(file)}`, file);
      }
    }

    const pending = new Map<string, Pending>();
    for (const file of site.files) {
      if ((file.kind !== 'css' && file.kind !== 'js') || file.text === null) continue;
      if (file.kind === 'css') {
        const prepared = prepareCss(file.text);
        const output = rewriteCss(prepared.text, config.basePath, prepared.valid);
        pending.set(file.path, { file, text: prepared.text, valid: prepared.valid, hashInput: output, output, path: '', referenced: [] });
      } else {
        const prepared = prepareJs(file.text);
        const first = rewriteJs(prepared.text, config.basePath, exists, () => undefined, prepared.valid);
        pending.set(file.path, { file, text: prepared.text, valid: prepared.valid, hashInput: first.hashInput, output: first.output, path: '', referenced: [] });
      }
    }
    for (const item of pending.values()) item.path = outputName(item.file, item.hashInput);
    const hashed = (decodedPath: string): { sourcePath: string; url: string } | undefined => {
      const source = sourceBySitePath.get(decodedPath);
      const item = source === undefined ? undefined : pending.get(source.path);
      return source === undefined || item === undefined ? undefined : { sourcePath: source.path, url: `${config.basePath}/${item.path}` };
    };
    for (const item of pending.values()) {
      if (item.file.kind !== 'js') continue;
      const rewritten = rewriteJs(item.text, config.basePath, exists, hashed, item.valid);
      item.output = rewritten.output;
      item.referenced = rewritten.referenced;
    }

    let grew = true;
    while (grew) {
      grew = false;
      for (const path of [...used]) {
        const item = pending.get(path);
        if (item?.file.kind !== 'js') continue;
        for (const reference of item.referenced) {
          if (!used.has(reference)) {
            used.add(reference);
            grew = true;
          }
        }
      }
    }

    const files = new Map<string, Uint8Array>();
    const encoder = new TextEncoder();
    const add = (path: string, bytes: Uint8Array, hashedFile = false): void => {
      const previous = files.get(path);
      if (previous !== undefined) {
        if (!sameBytes(previous, bytes) && hashedFile) throw new Error(`hash collision: ${path}`);
        return;
      }
      files.set(path, bytes);
    };
    for (const composition of composed.compositions) {
      rewriteHtml(composition, config);
      const linked = links.get(composition) as LinkedSources;
      addGeneratedHead(config, head, composition, linked, (sourcePath) => {
        const item = pending.get(sourcePath);
        if (item === undefined) throw new Error(`missing processed asset: ${sourcePath}`);
        return `${config.basePath}/${item.path}`;
      });
      if (composition.source.outPath !== null) add(composition.source.outPath, encoder.encode(serialize(composition.document, { scriptingEnabled: false })));
    }
    add('sitemap.xml', encoder.encode(sitemapXml(config, composed.compositions)));
    for (const redirect of redirectPages(config, site)) add(redirect.path, encoder.encode(redirect.text));
    for (const file of site.files) if (file.kind === 'asset' && file.outPath !== null) add(file.outPath, new Uint8Array(file.bytes));
    for (const path of used) {
      const item = pending.get(path);
      if (item !== undefined) add(item.path, encoder.encode(item.output), true);
    }
    return {
      pages: composed.pages,
      diagnostics: composed.diagnostics,
      files: [...files].map(([path, bytes]) => ({ path, bytes })).sort((a, b) => compareCodePoints(a.path, b.path)),
      spans: composed.compositions.map((composition) => composition.spans),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { pages: [], diagnostics: [internalError(`internal fault: ${escapeArg(reason, 128)}`)], files: [], spans: [] };
  }
}
