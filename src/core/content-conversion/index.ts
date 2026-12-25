// src/core/content-conversion/index.ts
import type { Result } from 'neverthrow';
import { DocumentNode } from './ast-types';
import type { ConversionError } from './error-formatter';

export * from './ast-types';
export * from './error-formatter';

// These will be implemented later
export interface ConversionOptions {
  sourcePath?: string;
  targetPath?: string;
  errorFormat?: 'html' | 'text' | 'markdown';
  sourceMap?: boolean;
  generateHTML?: boolean;
  /** Line offset to apply to reported positions (e.g., frontmatter lines). */
  lineOffset?: number;
  /** Optional prefix (e.g., original frontmatter) to prepend when building error context. */
  sourceContentPrefix?: string;
}

export interface ContentConverter {
  convert(
    content: string,
    options?: ConversionOptions
  ): Result<string, ConversionError>;
}

export abstract class BaseContentConverter implements ContentConverter {
  abstract convert(
    content: string,
    options?: ConversionOptions
  ): Result<string, ConversionError>;
}
