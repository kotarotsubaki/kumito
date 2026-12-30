import type { Composition } from '../compose/index.ts';
import type { OriginSpan } from '../compose/origins.ts';
import type { ComposedPage, Diagnostic, Location, Options, RuleContext } from '../types.ts';

export type CheckContext = RuleContext & {
  pages: ComposedPage[];
  compositions: Composition[];
  composition?: Composition;
  broken: ReadonlySet<string>;
};

export type Finding = Diagnostic & {
  page?: string;
  occurrence?: string;
};

export type Detector = {
  id: string;
  scope: 'file' | 'page' | 'once';
  check(ctx: CheckContext, options: Options): Finding[] | Promise<Finding[]>;
};

export declare function locateComposed(spans: OriginSpan[], start: number, end: number): Location[];

export { compilePattern } from './resolve.ts';
