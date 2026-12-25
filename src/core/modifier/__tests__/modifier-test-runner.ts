import { parseMarkdown } from '@core/content-conversion/parser';
import { astToMarkdown } from '@core/content-conversion/renderer';
// src/core/modifier/__tests__/modifier-test-runner.ts
import { Result } from 'neverthrow';
import { describe, expect, it } from 'vitest';
import { ModifierRegistry } from '../modifier-registry';
import type { Modifier } from '../modifier-types';

export interface ModifierTestCase {
  name: string;
  input: string | Record<string, string>;
  expected: string | Record<string, string>;
  ast?: any;
  only?: boolean;
  skip?: boolean;
}

function linesObjToString(obj: string | Record<string, string>): string {
  if (typeof obj === 'string') return obj;
  // Sort keys and join lines
  return Object.keys(obj)
    .sort()
    .map((k) => obj[k])
    .join('\n');
}

export function runModifierTests(
  description: string,
  modifiers: Modifier[],
  testCases: ModifierTestCase[]
): void {
  describe(description, () => {
    const registry = new ModifierRegistry(modifiers);

    for (const { name, input, expected, only, skip } of testCases) {
      const testFn = only ? it.only : skip ? it.skip : it;

      testFn(name, () => {
        // Convert input/expected if needed
        const inputStr = linesObjToString(input);
        const expectedStr = linesObjToString(expected);
        // Parse input to AST
        const parseResult = parseMarkdown(inputStr);
        expect(parseResult.isOk()).toBe(true);

        if (parseResult.isOk()) {
          // Apply modifiers
          const ast = parseResult.value;
          const modifiedAst = registry.applyModifiers(ast);

          // Render back to markdown
          const renderResult = astToMarkdown(modifiedAst);
          expect(renderResult.isOk()).toBe(true);

          if (renderResult.isOk()) {
            const output = renderResult.value;

            // Compare output with expected
            expect(output).toBe(expectedStr);
          }
        }
      });
    }
  });
}
