/*
 * Why: broken redirects fail independently of page composition.
 * How: inspect the configured source-to-target graph against resolved page URLs.
 * Contract: collision, cycle and missing-target diagnostics precede chain diagnostics per source.
 */

import { compareCodePoints, escapeArg } from '../config/diagnostics.ts';
import type { Diagnostic, EffectiveConfig, SiteModel } from '../types.ts';
import { violation } from '../site/model.ts';

export function redirectDiagnostics(config: EffectiveConfig, configFileName: string, site: SiteModel): Diagnostic[] {
  const pageUrls = new Set(site.files.filter((f) => f.kind === 'page' && f.url !== undefined).map((f) => f.url as string));
  const redirects = config.redirects;
  const sources = Object.keys(redirects).sort(compareCodePoints);
  const sourceSet = new Set(sources);
  const diagnostics: Diagnostic[] = [];
  const location = { file: configFileName, start: { line: 1, column: 1 }, end: { line: 1, column: 1 } };
  const add = (ruleId: string, source: string, message: string): void => {
    diagnostics.push(violation(ruleId, 'site', [{ ...location, start: { ...location.start }, end: { ...location.end } }], source, null, message, null));
  };
  const onCycle = (source: string): boolean => {
    const seen = new Set<string>();
    let current = source;
    while (sourceSet.has(current) && !seen.has(current)) {
      seen.add(current);
      const target = redirects[current] as string;
      if (/^https:\/\//i.test(target) || !sourceSet.has(target)) return false;
      current = target;
      if (current === source) return true;
    }
    return false;
  };
  for (const source of sources) {
    const target = redirects[source] as string;
    const internal = !/^https:\/\//i.test(target);
    if (pageUrls.has(source)) add('site/redirect-valid', source, `Redirect source collides with a page: ${escapeArg(source, 128)}`);
    if (onCycle(source)) add('site/redirect-valid', source, `Redirect cycle includes: ${escapeArg(source, 128)}`);
    if (internal && !pageUrls.has(target) && !sourceSet.has(target)) add('site/redirect-valid', source, `Redirect target does not exist: ${escapeArg(target, 128)}`);
    if (internal && target !== source && sourceSet.has(target)) add('site/redirect-chain', source, `Redirect chains to another redirect: ${escapeArg(target, 128)}`);
  }
  return diagnostics;
}
