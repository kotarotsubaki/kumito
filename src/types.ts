/*
 * Why: Every unit shares these contracts.
 * How: Type-only exports keep this module free of runtime behavior.
 * Contract: These types are frozen after U1; any required change is a gap on #3.
 */

export type Position = { line: number; column: number };
export type Location = { file: string; start: Position; end: Position };
export type Severity = 'error' | 'pending-approval';
export type Stage = 'config' | 'site' | 'source' | 'composed' | 'runtime';
export type Approval = { file: string; rule: string; reason: string; hash: string };
export type Diagnostic = {
  ruleId: string;
  severity: Severity;
  stage: Stage;
  message: string;
  locations: Location[];
  actual: string | null;
  expected: string | null;
  fix: string | null;
  approval?: Approval;
};
export type Axis = 'html' | 'a11y' | 'seo' | 'css' | 'js' | 'files' | 'site';
export type Level = 'relaxed' | 'standard' | 'strict';
export type Preset = 'internal-docs' | 'public-docs' | 'relaxed' | 'strict';
export type Stop = 'L' | 'C' | 'O';
export type CheckStage = 'source' | 'composed' | 'site';
export type Options = Record<string, unknown>;
export type RuleValue = 'off' | Level | ({ level?: Level } & Options);
export type EffectiveConfig = {
  projectRoot: string;
  srcDir: string;
  outDir: string;
  siteUrl: string;
  basePath: string;
  preset: Preset;
  levels: Partial<Record<Axis, Level>>;
  lang: string | null;
  globalCss: string[];
  globalJs: string[];
  pageJs: string[];
  redirects: Record<string, string>;
  allowExternalRedirects: boolean;
  allowExternalResources: string[];
  rules: Record<string, RuleValue>;
  approvals: Approval[];
};
export type RuleDef = {
  id: string;
  axis: Axis | null; // null = core
  stop: Stop;
  stage: CheckStage;
  defaults: Record<Level, Options | null>; // null = off at that level
  optionSchema: object;
  check(ctx: RuleContext, options: Options): Diagnostic[];
};
export type ResolvedRule = { def: RuleDef; level: Level | null; options: Options }; // level null = off
export type RuleContext = {
  config: EffectiveConfig;
  site: SiteModel;
  file?: SourceFile;
  composed?: ComposedPage;
  resolved(id: string): ResolvedRule;
};
export type ComposedPage = { page: string; html: string; origins: Origin[] };
export type SourceKind = 'page' | 'error-page' | 'layout' | 'part' | 'css' | 'js' | 'asset';
export type SourceFile = {
  path: string; // relative to srcDir
  kind: SourceKind;
  url?: string;
  outPath: string | null;
  bytes: Uint8Array; // the content read exactly once in SPEC-53
  // UTF-8 text for .html, .css, .js and .svg; null for invalid bytes, a BOM, or other kinds.
  text: string | null;
};
export type SiteModel = {
  files: SourceFile[]; // code point order
  layoutsFor(page: string): string[]; // outer -> inner
};
export type Origin = { file: string; start: Position; end: Position; includeChain: string[] };
