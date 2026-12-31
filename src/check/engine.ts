/*
 * Why: broken-input follow-up (SPEC-65), cross-page merging (SPEC-40) and suppression
 * (SPEC-43 to SPEC-45) depend on order, so one runner owns all of them.
 *
 * How, sequentially:
 * 1. a runtime-stage upstream diagnostic, else a catalog fault, ends the run (R-2);
 * 2. resolve levels; drop upstream rule findings whose level is null (core/* stays on);
 * 3. take the UTF-8 set from the source model, then run the gate detectors css/syntax and
 *    js/syntax on the files outside it; `broken` is the union of the UTF-8 set and the
 *    files that fail either syntax gate;
 * 4. run enabled detectors: source, then composed per non-blocked page, then site. A
 *    `file` detector is not called for a file that R-5's encoding or syntax exclusions
 *    take from its rule. A gate detector is not run again: its step-3 findings are the
 *    result;
 * 5. drop excluded detector findings (by primary file) and set `stage` from the catalog
 *    (F `source`, P `composed`, S `site`);
 * 6. merge; 7. apply comment rules and disables (disable.ts).
 *
 * Contract:
 * - R-1 (pre): `config` passed validateRuleConfig; `site`/`siteDiagnostics` come from
 *   resolveSite and `compose` from composeSite of that config.
 * - R-2 (short-circuit): runtime upstream diagnostics are returned alone and untouched;
 *   otherwise a fault is returned as `[fault]`.
 * - R-3 (read-only): inputs are never mutated, masked or replaced; every detector sees
 *   the real bytes and text. No I/O, no state between calls.
 * - R-4 (paths): file sets hold srcDir-relative `SourceFile.path`; a diagnostic's primary
 *   file (`srcDir/path`) is mapped back through fileLoc before any comparison, so a
 *   nested srcDir works. A primary file outside the map excludes nothing.
 * - R-5 (exclusion, applies to findings, by rule):
 *   UTF-8 set = .html/.css/.js/.svg with `text === null` (independent of the files/utf8
 *   detector). Such a file keeps files/utf8 and the name, placement and size findings,
 *   and loses files/final-newline, indent, line-ending, max-line-length, max-lines,
 *   no-minified, trailing-whitespace, svg-safe, content-type and every non-files
 *   detector, except js/max-bytes when the bytes are valid UTF-8 (BOM only). Upstream
 *   findings that read content (UPSTREAM_CONTENT: the content-reading core/* rules and
 *   html/no-manual-generated-head) are dropped for it too. Upstream findings that read
 *   only the name or placement stay whatever their category, js/entry-policy included:
 *   the catalog keeps "name, placement and size rules" for such a file.
 *   A css/syntax file loses every other css.json rule (its a11y/* too); a js/syntax file
 *   every other js.json rule. A .js file that fails the script parse but parses as a
 *   module with an import or export declaration keeps only js/no-import of the js.json
 *   content rules; js/entry-policy and js/page-allow-valid are never excluded. Other
 *   categories still run and read the text, in `file` and `once` scope alike.
 *   A file with a files/junk finding loses its other files/* findings.
 * - R-6 (blocked page): a composition-preventing core/* finding (no-outer-layout,
 *   outer-layout-document, slot-count, title-template, include-syntax, include-missing,
 *   include-cycle, page-document, missing-title, duplicate-title) on the page or one of
 *   its layouts or parts: no composed-stage detector, absent from `ctx.pages` and
 *   `ctx.compositions`, still in `site.files`. (composeSite already yields no
 *   composition for a files/utf8 page, layout or part.)
 * - R-7 (merge): a finding takes part only when its catalog stage is composed or site and
 *   it has a `page`. The detector's scope plays no role: a source-stage finding never
 *   merges, even from a page-scoped detector (SPEC-40 allows merging at P and S only).
 *   Key = (ruleId, locations, actual, expected, occurrence). Per key keep the findings of
 *   the first page that has the most, so one shared layout/part occurrence gives one
 *   diagnostic and two equal findings on one page stay two. A per-page requirement stays
 *   one per page, even with equal locations in a shared layout, because its detector puts
 *   the page path in `occurrence` (detector.ts D-5). `page` and `occurrence` are stripped.
 *   No other deduplication.
 * - R-8 (post): upstream diagnostics that survive keep their shape; no finding is
 *   reported twice by this unit; order is unspecified.
 * - R-10 (large input): every finding is reported, however many there are. Nowhere in
 *   src/check/ is a list whose length depends on the input spread into call arguments
 *   (`push(...x)`, `Math.max(...x)`, `apply`): the engine's argument limit would throw and
 *   R-9 would discard every result. Append in a loop; array literals are safe.
 * - R-9 (failure guarantee): never rejects. A detector throw, an unknown rule ID or a
 *   finding whose ruleId differs from its detector's, or a parser failure that is not a
 *   syntax error (comments.ts C-4), yields exactly `[internalError]`; partial results are
 *   discarded.
 */

import { isUtf8 } from 'node:buffer';
import { parse as parseJs } from 'acorn';
import type { ComposeResult } from '../compose/index.ts';
import { escapeArg, internalError } from '../config/diagnostics.ts';
import { splitName } from '../site/model.ts';
import type { Diagnostic, EffectiveConfig, ResolvedRule, SiteModel, SourceFile } from '../types.ts';
import type { CheckContext, Finding } from './detector.ts';
import { scanComments } from './comments.ts';
import { applyDisables, type ValidDisable } from './disable.ts';
import { orphanDiagnostics } from './core/approval-orphan.ts';
import { scanDisableFile } from './core/disable-comment.ts';
import { foreignDirectives } from './core/foreign-directive.ts';
import { loaded as packaged, type Loaded, type Registry, type RegistryEntry } from './registry.ts';
import { evaluate } from './resolve.ts';

export type RunChecksInput = {
  config: EffectiveConfig;
  site: SiteModel;
  compose: ComposeResult;
  siteDiagnostics: Diagnostic[];
};

const UTF8_EXTENSIONS = new Set(['html', 'css', 'js', 'svg']);
const UTF8_CONTENT = new Set([
  'files/content-type', 'files/final-newline', 'files/indent', 'files/line-ending',
  'files/max-line-length', 'files/max-lines', 'files/no-minified', 'files/svg-safe',
  'files/trailing-whitespace',
]);
const UPSTREAM_CONTENT = new Set([
  'core/outer-layout-document', 'core/inner-layout-document', 'core/slot-count',
  'core/title-template', 'core/include-syntax', 'core/include-missing', 'core/include-cycle',
  'core/page-document', 'core/head-position', 'core/forbidden-meta', 'core/duplicate-meta',
  'core/missing-title', 'core/duplicate-title', 'html/no-manual-generated-head',
]);
const BLOCKING = new Set([
  'core/no-outer-layout', 'core/outer-layout-document', 'core/slot-count', 'core/title-template',
  'core/include-syntax', 'core/include-missing', 'core/include-cycle', 'core/page-document',
  'core/missing-title', 'core/duplicate-title',
]);
const GATES = new Set(['css/syntax', 'js/syntax']);

function moduleOnly(file: SourceFile): boolean {
  if (file.kind !== 'js' || file.text === null) return false;
  try {
    parseJs(file.text, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
    return false;
  } catch {
    try {
      const tree = parseJs(file.text, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });
      return tree.body.some((node) => /^(?:Import|Export\w*)Declaration$/.test(node.type));
    } catch {
      return false;
    }
  }
}

function plain(finding: Finding): Diagnostic {
  const { page: _page, occurrence: _occurrence, ...diagnostic } = finding;
  return diagnostic;
}

function mergeFindings(findings: Finding[], registry: Registry): Diagnostic[] {
  const output: Diagnostic[] = [];
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const pageScope = registry.get(finding.ruleId)?.detector?.scope === 'page';
    if (finding.page === undefined || (!pageScope && finding.stage !== 'composed' && finding.stage !== 'site')) {
      output.push(plain(finding));
      continue;
    }
    const key = JSON.stringify([finding.ruleId, finding.locations, finding.actual, finding.expected, finding.occurrence]);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [finding]);
    else group.push(finding);
  }
  for (const group of groups.values()) {
    const pages = new Map<string, Finding[]>();
    for (const finding of group) {
      const page = finding.page as string;
      const list = pages.get(page);
      if (list === undefined) pages.set(page, [finding]);
      else list.push(finding);
    }
    let selected: Finding[] = [];
    for (const list of pages.values()) if (list.length > selected.length) selected = list;
    for (const finding of selected) output.push(plain(finding));
  }
  return output;
}

/** Pre: R-1. Post: R-2 to R-8, R-10. Failure: R-9. `loaded` defaults to registry.ts `loaded`. */
export async function runChecks(input: RunChecksInput, loaded: Loaded = packaged): Promise<Diagnostic[]> {
  const upstream = [...input.siteDiagnostics, ...input.compose.diagnostics];
  const runtime = upstream.filter((diagnostic) => diagnostic.stage === 'runtime');
  if (runtime.length > 0) return runtime;
  if ('fault' in loaded) return [loaded.fault];
  const registry = loaded.registry;

  try {
    const { resolved } = evaluate(registry, input.config);
    const resolveRule = (id: string): ResolvedRule => {
      const rule = resolved.get(id);
      if (rule === undefined) throw new Error(`unknown rule: ${id}`);
      return rule;
    };
    const files = new Map<string, SourceFile>(input.site.files.map((file) => [`${input.config.srcDir}/${file.path}`, file] as const));
    const filesByPath = new Map<string, SourceFile>(input.site.files.map((file) => [file.path, file] as const));
    const primaryPath = (diagnostic: Diagnostic): string | undefined => {
      const location = diagnostic.locations[0];
      return location === undefined ? undefined : files.get(location.file)?.path;
    };
    const utf8 = new Set(input.site.files.filter((file) => file.text === null && UTF8_EXTENSIONS.has(splitName(file.path).ext)).map((file) => file.path));
    const moduleFiles = new Set(input.site.files.filter(moduleOnly).map((file) => file.path));
    const cssSyntax = new Set<string>();
    const jsSyntax = new Set<string>();
    const broken = new Set(utf8);
    const base: CheckContext = {
      config: input.config,
      site: input.site,
      pages: [],
      compositions: [],
      broken,
      resolved: resolveRule,
    };

    const call = async (
      entry: RegistryEntry,
      context: CheckContext,
      page?: string,
    ): Promise<Finding[]> => {
      const detector = entry.detector;
      const rule = resolved.get(entry.def.id);
      if (detector === undefined || rule === undefined) return [];
      const findings = await detector.check(context, rule.options);
      if (!Array.isArray(findings)) throw new Error(`${entry.def.id}: detector returned a non-array`);
      return findings.map((finding) => {
        if (finding.ruleId !== entry.def.id) throw new Error(`${entry.def.id}: detector reported ${finding.ruleId}`);
        return { ...finding, stage: entry.def.stage, ...(page === undefined ? {} : { page }) };
      });
    };

    const gateFindings: Finding[] = [];
    for (const id of GATES) {
      const entry = registry.get(id);
      if (entry?.detector === undefined || resolved.get(id)?.level === null) continue;
      if (entry.detector.scope === 'file') {
        for (const file of input.site.files) {
          if (utf8.has(file.path)) continue;
          const found = await call(entry, { ...base, file });
          if (found.length > 0) {
            (id === 'css/syntax' ? cssSyntax : jsSyntax).add(file.path);
            broken.add(file.path);
          }
          for (const finding of found) gateFindings.push(finding);
        }
      } else {
        const found = await call(entry, base);
        for (const finding of found) gateFindings.push(finding);
        for (const finding of found) {
          const path = primaryPath(finding);
          if (path !== undefined) {
            (id === 'css/syntax' ? cssSyntax : jsSyntax).add(path);
            broken.add(path);
          }
        }
      }
    }

    const excluded = (entry: RegistryEntry, path: string, upstreamFinding: boolean): boolean => {
      const id = entry.def.id;
      if (utf8.has(path)) {
        if (entry.category === 'files' && UTF8_CONTENT.has(id)) return true;
        if (upstreamFinding && UPSTREAM_CONTENT.has(id)) return true;
        if (!upstreamFinding && entry.category !== 'files') {
          const file = filesByPath.get(path);
          if (id !== 'js/max-bytes' || file?.kind !== 'js' || !isUtf8(file.bytes)) return true;
        }
      }
      if (cssSyntax.has(path) && entry.category === 'css' && id !== 'css/syntax') return true;
      if (jsSyntax.has(path) && entry.category === 'js' && id !== 'js/syntax' && id !== 'js/entry-policy' && id !== 'js/page-allow-valid') return true;
      if (moduleFiles.has(path) && entry.category === 'js' && id !== 'js/no-import' && id !== 'js/entry-policy' && id !== 'js/page-allow-valid') return true;
      return false;
    };

    const survivingUpstream = upstream.filter((diagnostic) => {
      const entry = registry.get(diagnostic.ruleId);
      if (entry !== undefined && resolved.get(diagnostic.ruleId)?.level === null) return false;
      const path = primaryPath(diagnostic);
      return entry === undefined || path === undefined || !excluded(entry, path, true);
    });

    const blocked = new Set<string>();
    for (const diagnostic of survivingUpstream) {
      if (!BLOCKING.has(diagnostic.ruleId)) continue;
      const path = primaryPath(diagnostic);
      if (path !== undefined) blocked.add(path);
    }
    const compositions = input.compose.compositions.filter((composition) => {
      const related = new Set([composition.page.page, ...composition.layouts, ...composition.parts]);
      for (const path of related) if (blocked.has(path)) return false;
      return true;
    });
    base.pages = compositions.map((composition) => composition.page);
    base.compositions = compositions;

    const detected: Finding[] = [...gateFindings];
    const stages = ['source', 'composed', 'site'] as const;
    for (const stage of stages) {
      for (const entry of registry.values()) {
        if (entry.def.stage !== stage || entry.detector === undefined || GATES.has(entry.def.id) || resolved.get(entry.def.id)?.level === null) continue;
        if (entry.detector.scope === 'file') {
          for (const file of input.site.files) {
            if (excluded(entry, file.path, false)) continue;
            const found = await call(entry, { ...base, file });
            for (const finding of found) detected.push(finding);
          }
        } else if (entry.detector.scope === 'page') {
          for (const composition of compositions) {
            const found = await call(entry, {
              ...base,
              file: composition.source,
              composed: composition.page,
              composition,
            }, composition.page.page);
            for (const finding of found) detected.push(finding);
          }
        } else {
          const found = await call(entry, base);
          for (const finding of found) detected.push(finding);
        }
      }
    }

    const findings: Finding[] = [...survivingUpstream];
    for (const finding of detected) {
      const entry = registry.get(finding.ruleId);
      const path = primaryPath(finding);
      if (entry === undefined || path === undefined || !excluded(entry, path, false)) findings.push(finding);
    }
    const junk = new Set(findings.filter((finding) => finding.ruleId === 'files/junk').map(primaryPath).filter((path) => path !== undefined));
    const withoutJunk = findings.filter((finding) => {
      const path = primaryPath(finding);
      const entry = registry.get(finding.ruleId);
      return finding.ruleId === 'files/junk' || path === undefined || !junk.has(path) || entry?.category !== 'files';
    });

    const disables: ValidDisable[] = [];
    const foundation: Diagnostic[] = [];
    for (const file of input.site.files) {
      if (broken.has(file.path)) continue;
      const comments = scanComments(file);
      const scanned = scanDisableFile(file, input.config, registry, comments);
      for (const disable of scanned.disables) disables.push(disable);
      for (const diagnostic of scanned.diagnostics) foundation.push(diagnostic);
      for (const diagnostic of foreignDirectives(file, input.config, comments)) foundation.push(diagnostic);
    }
    const merged = mergeFindings(withoutJunk, registry);
    for (const diagnostic of foundation) merged.push(diagnostic);
    const checked = applyDisables(merged, disables, input.config, registry);
    for (const diagnostic of orphanDiagnostics(input.config, disables)) checked.push(diagnostic);
    return checked;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return [internalError(`internal fault: ${escapeArg(reason, 128)}`)];
  }
}
