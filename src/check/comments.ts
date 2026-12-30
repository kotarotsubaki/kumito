import type { Position, SourceFile } from '../types.ts';

export type ScannedComment = {
  kind: 'html' | 'block' | 'line';
  start: number;
  end: number;
  startPosition: Position;
  endPosition: Position;
  raw: string;
  body: string;
};

export declare function scanComments(file: SourceFile): ScannedComment[];
