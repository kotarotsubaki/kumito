/*
 * Why: JS rewriting and later URL checks must inspect the same static literals.
 * How: parse a classic script with acorn and recursively collect string and expressionless
 * template literals, retaining their source spans and binary-expression context.
 * Contract: syntax errors yield no references; literal operands are extracted but marked non-rewritable.
 */

import { parse } from 'acorn';
import { positionsOf } from '../config/position.ts';
import type { Location } from '../types.ts';
import { classifyReference, type Reference } from './references.ts';

export type JsReference = {
  value: string;
  reference: Reference;
  start: number;
  end: number;
  location: Location;
  rewritable: boolean;
};

type AstNode = {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
};

function isNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string' &&
    typeof (value as { start?: unknown }).start === 'number' && typeof (value as { end?: unknown }).end === 'number';
}

export function jsStringReferences(text: string, file: string): JsReference[] {
  let root: AstNode;
  try {
    root = parse(text, { ecmaVersion: 'latest', sourceType: 'script', locations: true }) as unknown as AstNode;
  } catch {
    return [];
  }
  const found: JsReference[] = [];
  const position = positionsOf(text);
  const visit = (node: AstNode, parent: AstNode | null, key: string | null, rewritable: boolean): void => {
    if (parent !== null && key === 'key' && !parent.computed &&
      (parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition')) return;
    if (parent !== null && key === 'expression' && parent.type === 'ExpressionStatement' && typeof parent.directive === 'string') return;
    if (parent !== null && key === 'source' &&
      (parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportAllDeclaration')) return;

    let value: string | null = null;
    if (node.type === 'Literal' && typeof node.value === 'string') value = node.value;
    if (node.type === 'TemplateLiteral' && Array.isArray(node.expressions) && node.expressions.length === 0) {
      const quasis = node.quasis as { value?: { cooked?: string | null } }[] | undefined;
      const cooked = quasis?.[0]?.value?.cooked;
      if (typeof cooked === 'string') value = cooked;
    }
    if (value !== null && value.startsWith('/') && !value.startsWith('//')) {
      found.push({
        value,
        reference: classifyReference(value, false),
        start: node.start,
        end: node.end,
        location: { file, start: position(node.start), end: position(node.end) },
        rewritable,
      });
    }
    const childrenRewritable = rewritable && node.type !== 'BinaryExpression';
    for (const [childKey, child] of Object.entries(node)) {
      if (childKey === 'loc' || childKey === 'start' || childKey === 'end') continue;
      if (Array.isArray(child)) {
        for (const item of child) if (isNode(item)) visit(item, node, childKey, childrenRewritable);
      } else if (isNode(child)) visit(child, node, childKey, childrenRewritable);
    }
  };
  visit(root, null, null, true);
  return found.sort((a, b) => a.start - b.start);
}
