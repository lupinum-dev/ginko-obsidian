// src/frameworks/ginko/__tests__/testUtils/comparisonHelpers.ts
import { expect } from 'vitest';

// Helper function for comparing arrays ignoring order
export const expectArrayEquivalent = (
  actual: any[] | undefined,
  expected: any[] | undefined
) => {
  // If the test doesn't expect the array property, the actual value can be undefined or an empty array.
  if (expected === undefined) {
    if (actual !== undefined) {
      // If it exists, it must be an empty array.
      expect(actual).toBeInstanceOf(Array);
      expect(actual).toHaveLength(0);
    }
    // If actual is also undefined, the test passes implicitly here.
    return;
  }

  // If expected is defined (even an empty array []), actual must be defined and be an array.
  if (!Array.isArray(actual) || !Array.isArray(expected)) {
    // If either is not an array, treat as equivalent only if both are empty/undefined
    expect(actual ?? []).toHaveLength((expected ?? []).length);
    return;
  }

  // Lengths must match.
  expect(actual).toHaveLength(expected.length);

  // If there are items, check that all expected properties exist in the actual items
  if (expected.length > 0) {
    // For each expected item, there should be a matching actual item with all expected properties
    // The actual item may have additional properties which we'll ignore
    expected.forEach((expectedItem) => {
      // Find a matching item in actual - we only care about the defined properties in expectedItem
      const matchingItem = actual.find((actualItem) => {
        return Object.keys(expectedItem).every((key) => {
          // Handle nested objects like metadata
          if (
            typeof expectedItem[key] === 'object' &&
            expectedItem[key] !== null
          ) {
            // Special case for asset metadata comparison if needed, otherwise deep compare keys
            if (
              key === 'metadata' &&
              typeof actualItem[key] === 'object' &&
              actualItem[key] !== null
            ) {
              return Object.keys(expectedItem[key]).every(
                (nestedKey) =>
                  actualItem[key][nestedKey] === expectedItem[key][nestedKey]
              );
            }
            // Generic deep key check (adjust if full deep equality is needed)
            return (
              JSON.stringify(actualItem[key]) ===
              JSON.stringify(expectedItem[key])
            );
          }
          return actualItem[key] === expectedItem[key];
        });
      });

      expect(
        matchingItem,
        `Expected to find an item equivalent to ${JSON.stringify(expectedItem)} in ${JSON.stringify(actual)}`
      ).toBeDefined();
    });

    // Optional: Check the reverse - ensures no extra items *based on expected keys*
    // This can be redundant if lengths match and the first check passes, but adds robustness.
    actual.forEach((actualItem) => {
      const matchingItem = expected.find((expectedItem) => {
        return Object.keys(expectedItem).every((key) => {
          // Handle nested objects like metadata
          if (
            typeof expectedItem[key] === 'object' &&
            expectedItem[key] !== null
          ) {
            if (
              key === 'metadata' &&
              typeof actualItem[key] === 'object' &&
              actualItem[key] !== null
            ) {
              return Object.keys(expectedItem[key]).every(
                (nestedKey) =>
                  actualItem[key][nestedKey] === expectedItem[key][nestedKey]
              );
            }
            return (
              JSON.stringify(actualItem[key]) ===
              JSON.stringify(expectedItem[key])
            );
          }
          return actualItem[key] === expectedItem[key];
        });
      });

      expect(
        matchingItem,
        `Found actual item ${JSON.stringify(actualItem)} with no equivalent in expected ${JSON.stringify(expected)} based on expected keys`
      ).toBeDefined();
    });
  }
};
