import type { Operation } from '@fwk-ginko/logic/operations';
import type { GinkoSettings } from '@fwk-ginko/logic/types';
import { toUID } from '@fwk-ginko/logic/utils/uid'; // Keep if used by test cases
// src/frameworks/ginko/__tests__/testUtils/operationTestSetup.ts
import { expect } from 'vitest';

// --- Settings ---
export const defaultSettings: GinkoSettings = {
  targetRootPath: 'root', // Executor context
  ginkoContentPath: 'content', // Relative base for notes
  ginkoPublicPath: 'public/', // Relative base for assets
  ginkoAssetsPath: '_assets/', // Subdir for assets
  numberalPrefixBase: 3,
  colocationFolderIds: false, // Default to false unless overridden
  onlyPublishedFiles: false, // Default to false for existing tests compatibility
  i18n: {
    multipleLocales: true,
    defaultLocale: 'en',
    locales: ['en', 'de']
  },
  contentCollections: {
    // Add collections if needed by path generation logic
    lectures: {
      pathOverride: { default: 'user/lectures', de: 'user/vorlesungen' }
    },
    blog: { pathOverride: { default: 'blog' } }
  }
};

export const settingsSingleLocale: GinkoSettings = {
  ...defaultSettings,
  i18n: { ...defaultSettings.i18n, multipleLocales: false }
};

export const settingsFourLocales: GinkoSettings = {
  ...defaultSettings,
  i18n: { ...defaultSettings.i18n, locales: ['en', 'de', 'fr', 'es'] }
};

export const settingsNumBase2: GinkoSettings = {
  ...defaultSettings,
  numberalPrefixBase: 2
};

export const settingsWithColocation: GinkoSettings = {
  ...defaultSettings,
  colocationFolderIds: true
};

// --- Helper Functions ---

// Helper for generating the full asset path with extension
export function assetPath(id: string, extension = '.png'): string {
  // Use defaultSettings paths here for consistency unless a test provides specific ones
  return `${defaultSettings.ginkoPublicPath}${defaultSettings.ginkoAssetsPath}${id}${extension}`;
}

// Helper function to compare operation arrays (unordered)
export const expectOperationsMatch = (
  actual: Operation[],
  expected: Operation[]
) => {
  expect(actual).toHaveLength(expected.length);

  // Custom matcher for operations
  const normalize = (op: Operation) => {
    // Simplify rename comparison if only target path matters
    if (op.type === 'file.rename') {
      return {
        type: op.type,
        newTargetPath: (op as any).newTargetPath,
        oldTargetPath: (op as any).oldTargetPath
      };
    }
    if (
      op.type === 'state.targetMap.rename' ||
      op.type === 'state.navigationTargetMap.rename'
    ) {
      return {
        type: op.type,
        newTargetPath: (op as any).newTargetPath,
        oldTargetPath: (op as any).oldTargetPath
      };
    }
    return op;
  };

  // Sort operations by type and then by relevant path for consistent comparison
  const sortOperations = (ops: any[]) => {
    return ops.sort((a, b) => {
      // First sort by type
      if (a.type !== b.type) {
        return a.type.localeCompare(b.type);
      }
      // Then sort by relevant path identifier
      const getPath = (op: any) =>
        op.newTargetPath ||
        op.targetPath ||
        op.sourcePath ||
        op.assetPath ||
        op.folderPath ||
        '';
      const aPath = getPath(a);
      const bPath = getPath(b);
      if (aPath !== bPath) {
        return aPath.localeCompare(bPath);
      }
      // Add secondary sort key if paths are identical (e.g., locale for nav map)
      const getLocale = (op: any) => op.locale || '';
      const aLocale = getLocale(a);
      const bLocale = getLocale(b);
      return aLocale.localeCompare(bLocale);
    });
  };

  // Normalize and sort both arrays
  const actualNormalized = sortOperations(actual.map(normalize));
  const expectedNormalized = sortOperations(expected.map(normalize));

  // Compare each operation individually for better error messages
  actualNormalized.forEach((actualOp, index) => {
    const expectedOp = expectedNormalized[index];

    // For file.write operations with JSON content, do a more flexible comparison
    if (
      actualOp.type === 'file.write' &&
      typeof (actualOp as any).content === 'string' &&
      ((actualOp as any).content.startsWith('[') ||
        (actualOp as any).content.startsWith('{'))
    ) {
      try {
        // Parse the JSON content for both operations
        const actualContent = JSON.parse((actualOp as any).content || '""'); // Handle empty string case
        const expectedContent = JSON.parse((expectedOp as any).content || '""');

        // Ensure both are objects or arrays before deep comparing
        if (
          typeof actualContent === typeof expectedContent &&
          typeof actualContent === 'object'
        ) {
          // Compare the parsed JSON objects (order-insensitive for keys)
          expect(actualContent).toEqual(expectedContent);
        } else {
          // Compare primitive values directly
          expect(actualContent).toEqual(expectedContent);
        }

        // Compare the rest of the properties (like targetPath)
        const actualWithoutContent = { ...actualOp };
        const expectedWithoutContent = { ...expectedOp };
        delete (actualWithoutContent as any).content;
        delete (expectedWithoutContent as any).content;
        // Need to compare these separately because toEqual fails on functions/undefined etc.
        expect(actualWithoutContent.type).toEqual(expectedWithoutContent.type);
        expect(actualWithoutContent.targetPath).toEqual(
          expectedWithoutContent.targetPath
        );
        expect(actualWithoutContent.metadata).toEqual(
          expectedWithoutContent.metadata
        );
      } catch (e) {
        // If JSON parsing fails, fall back to direct object comparison
        // console.warn(`JSON parsing failed for comparison, falling back to direct comparison. Error: ${e}`);
        expect(actualOp).toEqual(expectedOp);
      }
    } else {
      // For all other operations, use normal comparison
      expect(actualOp).toEqual(expectedOp);
    }
  });
};
