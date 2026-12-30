import type { Category, Registry } from './registry.ts';

export declare function renderRuleDocs(category: Category): string;
export declare function rulesSchema(registry: Registry): Record<string, unknown>;
export declare function spliceRulesSchema(text: string, rules: Record<string, unknown>): string;
