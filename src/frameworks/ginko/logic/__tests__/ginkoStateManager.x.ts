// src/frameworks/ginko/__tests__/ginkoStateManager.test.ts

import { describe, expect, test } from 'vitest';
import { GinkoError } from '../errors'; // Import GinkoError type if needed for checks
import type { GinkoState } from '../ginkoState';
import type { Operation } from '../operations';
import { applyOperation } from '../stateManager';
import { toUID } from '../utils/uid';

// Helper for generating the full asset path with extension and public prefix
function assetPath(id: string, extension = '.png'): string {
  // Assuming default settings path structure used in state
  return `public/_assets/${id}${extension}`;
}

// Helper to create a basic registered asset entry
function createAssetEntry(paths: string[], metadata?: any) {
  return { referencingPaths: paths, metadata };
}

describe('State Manager Operations (Immer)', () => {
  // Test helper for SUCCESSFUL state changes
  const runStateChangeTest = (
    testName: string,
    initialState: GinkoState,
    operation: Operation,
    expectedState: GinkoState
  ) => {
    test(testName, () => {
      // Clone the initial state to avoid mutation issues in tests
      const clonedInitialState = JSON.parse(JSON.stringify(initialState));
      let newState: GinkoState | null = null;
      let errorThrown: any = null;

      try {
        // Apply the operation to the state - now returns state directly
        newState = applyOperation(clonedInitialState, operation);
      } catch (e) {
        errorThrown = e;
      }

      // Assert no error was thrown
      expect(
        errorThrown,
        `Operation should succeed but threw: ${errorThrown?.message ?? errorThrown}`
      ).toBeNull();

      // Compare with expected state
      expect(newState).toEqual(expectedState);
    });
  };

  // Test helper for FAILED state changes (expecting an error)
  const runErrorTest = (
    testName: string,
    initialState: GinkoState,
    operation: Operation,
    expectedErrorType?: string, // Optional: Check specific GinkoError type
    expectedErrorMessageContains?: string // Optional: Check message content
  ) => {
    test(testName, () => {
      const clonedInitialState = JSON.parse(JSON.stringify(initialState));
      let caughtError: any = null;

      try {
        applyOperation(clonedInitialState, operation);
        // If we reach here, the operation didn't throw, which is a failure for this test type
        // Use Vitest's fail function
        expect.fail('Expected operation to throw an error, but it did not.');
      } catch (error: any) {
        caughtError = error; // Store the caught error
      }

      // Assert that an error was caught
      expect(caughtError, 'An error should have been caught').not.toBeNull();

      // Check error details only if an error was caught
      if (caughtError) {
        if (expectedErrorType) {
          // Check for our marker property
          expect(
            caughtError.isGinkoError,
            `Expected error to have isGinkoError property. Error: ${JSON.stringify(caughtError)}`
          ).toBe(true);
          expect(
            caughtError.type,
            `Expected error type to be ${expectedErrorType}. Error: ${JSON.stringify(caughtError)}`
          ).toBe(expectedErrorType);
        }
        if (expectedErrorMessageContains) {
          expect(
            caughtError.message,
            `Expected error message to contain '${expectedErrorMessageContains}'. Error: ${JSON.stringify(caughtError)}`
          ).toContain(expectedErrorMessageContains);
        }
      }
    });
  };

  // --- Source Target Map Operations ---

  // Test: Add a new source-to-target mapping
  runStateChangeTest(
    'adds a new source-to-target mapping',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.targetMap.add',
      sourcePath: 'A/B/C/note.md',
      targetPath: 'content/en/A/B/C/note.md'
    },
    {
      sourceTargetMap: {
        'A/B/C/note.md': 'content/en/A/B/C/note.md'
      },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Rename (update) an existing source-to-target mapping
  runStateChangeTest(
    'renames an existing source-to-target mapping',
    {
      sourceTargetMap: {
        'A/B/C/old-name.md': 'content/en/A/B/C/old-name.md'
      },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.targetMap.rename',
      sourcePath: 'A/B/C/old-name.md',
      oldTargetPath: 'content/en/A/B/C/old-name.md',
      newTargetPath: 'content/en/A/B/C/new-name.md'
    },
    {
      sourceTargetMap: {
        'A/B/C/old-name.md': 'content/en/A/B/C/new-name.md'
      },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Delete a source-to-target mapping
  runStateChangeTest(
    'deletes a source-to-target mapping',
    {
      sourceTargetMap: {
        'A/B/C/note.md': 'content/en/A/B/C/note.md',
        'A/B/C/other.md': 'content/en/A/B/C/other.md'
      },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.targetMap.delete',
      sourcePath: 'A/B/C/note.md'
    },
    {
      sourceTargetMap: {
        'A/B/C/other.md': 'content/en/A/B/C/other.md'
      },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // --- Asset Registration Operations ---

  // Test: Register a new asset reference
  runStateChangeTest(
    'registers a new asset reference',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.register',
      assetId: toUID('assets/image.png'),
      assetPath: assetPath(toUID('assets/image.png')),
      notePath: 'A/B/C/note.md',
      metadata: { width: 100 } // Add some metadata
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Register a second reference to an existing asset
  runStateChangeTest(
    'registers an additional reference to an existing asset',
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note1.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.register',
      assetId: toUID('assets/image.png'),
      assetPath: assetPath(toUID('assets/image.png')),
      notePath: 'A/B/C/note2.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note1.md', 'A/B/C/note2.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Unregister an asset reference (not the last reference)
  runStateChangeTest(
    'unregisters an asset reference when other references remain',
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note1.md', 'A/B/C/note2.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.unregister',
      assetId: toUID('assets/image.png'),
      assetPath: assetPath(toUID('assets/image.png')),
      notePath: 'A/B/C/note1.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note2.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Unregister the last asset reference
  runStateChangeTest(
    'unregisters the last asset reference, removing the asset entry',
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/note.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.unregister',
      assetId: toUID('assets/image.png'),
      assetPath: assetPath(toUID('assets/image.png')),
      notePath: 'A/B/C/note.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Rename an asset reference source path (note rename)
  runStateChangeTest(
    'renames the source path for an asset reference',
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/old-note.md', 'A/B/C/other.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.rename',
      assetId: toUID('assets/image.png'),
      assetPath: assetPath(toUID('assets/image.png')),
      oldSourcePath: 'A/B/C/old-note.md',
      newSourcePath: 'A/B/C/new-note.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.png'))]: createAssetEntry(
          ['A/B/C/new-note.md', 'A/B/C/other.md'],
          { width: 100 }
        )
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Register a new asset reference with non-standard extension
  runStateChangeTest(
    'registers a new asset reference with jpg extension',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.register',
      assetId: toUID('assets/image.jpg'),
      assetPath: assetPath(toUID('assets/image.jpg'), '.jpg'),
      notePath: 'A/B/C/note.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image.jpg'), '.jpg')]: createAssetEntry([
          'A/B/C/note.md'
        ])
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Test: Register a new asset reference with no extension
  runStateChangeTest(
    'registers a new asset reference with no extension',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.register',
      assetId: toUID('assets/image'),
      assetPath: assetPath(toUID('assets/image'), ''),
      notePath: 'A/B/C/note.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/image'), '')]: createAssetEntry([
          'A/B/C/note.md'
        ])
      },
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // --- Meta Information Operations ---

  // Test: Update meta information for a folder
  runStateChangeTest(
    'updates meta information for a folder',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.meta.update',
      folderPath: 'A/B',
      sourcePath: 'A/B/_meta.md',
      metaInfo: {
        slug: { default: 'Section B', en: 'Section B-EN' },
        properties: {
          default: [{ title: 'Section B', order: '2' }],
          en: [{ title: 'English Section B' }]
        }
      }
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'Section B', en: 'Section B-EN' },
          properties: {
            default: [{ title: 'Section B', order: '2' }],
            en: [{ title: 'English Section B' }]
          }
        }
      },
      navigationTargetMap: {}
    }
  );

  // Test: Update existing meta information for a folder
  runStateChangeTest(
    'updates existing meta information for a folder',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'Old Slug' },
          properties: { default: [{ title: 'Old Title' }] }
        }
      },
      navigationTargetMap: {}
    },
    {
      type: 'state.meta.update',
      folderPath: 'A/B',
      sourcePath: 'A/B/_meta.md',
      metaInfo: {
        slug: { default: 'New Slug', en: 'New Slug-EN' },
        properties: {
          default: [{ title: 'New Title', order: '2' }]
        }
      }
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'New Slug', en: 'New Slug-EN' },
          properties: {
            default: [{ title: 'New Title', order: '2' }]
          }
        }
      },
      navigationTargetMap: {}
    }
  );

  // Test: Delete meta information for a folder
  runStateChangeTest(
    'deletes meta information for a folder',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'Section B' },
          properties: { default: [{ title: 'Section B' }] }
        },
        'A/C': {
          sourcePath: 'A/C/_meta.md',
          slug: { default: 'Section C' },
          properties: { default: [{ title: 'Section C' }] }
        }
      },
      navigationTargetMap: {}
    },
    {
      type: 'state.meta.delete',
      folderPath: 'A/B'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {
        'A/C': {
          sourcePath: 'A/C/_meta.md',
          slug: { default: 'Section C' },
          properties: { default: [{ title: 'Section C' }] }
        }
      },
      navigationTargetMap: {}
    }
  );

  // --- Navigation Target Map Operations ---

  // Test: Add a navigation target mapping
  runStateChangeTest(
    'adds a navigation target mapping',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.navigationTargetMap.add',
      sourcePath: 'A/B/_meta.md',
      locale: 'en',
      targetPath: 'content/en/A/B/.navigation.json'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json'
        }
      }
    }
  );

  // Test: Add a second locale to an existing navigation target mapping
  runStateChangeTest(
    'adds another locale to an existing navigation target mapping',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json'
        }
      }
    },
    {
      type: 'state.navigationTargetMap.add',
      sourcePath: 'A/B/_meta.md',
      locale: 'de',
      targetPath: 'content/de/A/B/.navigation.json'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json',
          de: 'content/de/A/B/.navigation.json'
        }
      }
    }
  );

  // Test: Rename (update) a navigation target mapping
  runStateChangeTest(
    'renames a navigation target mapping',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json',
          de: 'content/de/A/B/.navigation.json'
        }
      }
    },
    {
      type: 'state.navigationTargetMap.rename',
      sourcePath: 'A/B/_meta.md',
      locale: 'en',
      oldTargetPath: 'content/en/A/B/.navigation.json',
      newTargetPath: 'content/en/A/NewB/.navigation.json'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/NewB/.navigation.json',
          de: 'content/de/A/B/.navigation.json'
        }
      }
    }
  );

  // Test: Delete a navigation target mapping
  runStateChangeTest(
    'deletes a navigation target mapping',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json',
          de: 'content/de/A/B/.navigation.json'
        },
        'A/C/_meta.md': {
          en: 'content/en/A/C/.navigation.json'
        }
      }
    },
    {
      type: 'state.navigationTargetMap.delete',
      sourcePath: 'A/B/_meta.md'
    },
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/C/_meta.md': {
          en: 'content/en/A/C/.navigation.json'
        }
      }
    }
  );

  // --- Complex Scenarios ---

  // Test: Multiple operations scenario - creating a note with images
  test('handles multiple state operations (create note with images)', () => {
    // Initial state
    let state: GinkoState = {
      sourceTargetMap: {},
      registeredAssets: {
        [assetPath(toUID('assets/existing.png'))]: createAssetEntry([
          'A/B/other.md'
        ])
      },
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'Section B' },
          properties: {}
        }
      },
      navigationTargetMap: {}
    };

    // Operations to apply
    const operations: Operation[] = [
      // Add the note to target map
      {
        type: 'state.targetMap.add',
        sourcePath: 'A/B/note.md',
        targetPath: 'content/en/A/Section B/note.md'
      },
      // Register new image
      {
        type: 'state.asset.register',
        assetId: toUID('assets/new-image.png'),
        assetPath: assetPath(toUID('assets/new-image.png')),
        notePath: 'A/B/note.md',
        metadata: { width: 50 }
      },
      // Register reference to existing image
      {
        type: 'state.asset.register',
        assetId: toUID('assets/existing.png'),
        assetPath: assetPath(toUID('assets/existing.png')),
        notePath: 'A/B/note.md'
      }
    ];

    // Apply operations sequentially
    for (const operation of operations) {
      state = applyOperation(state, operation);
    }

    // Expected final state
    const expectedState: GinkoState = {
      sourceTargetMap: {
        'A/B/note.md': 'content/en/A/Section B/note.md'
      },
      registeredAssets: {
        [assetPath(toUID('assets/existing.png'))]: createAssetEntry([
          'A/B/other.md',
          'A/B/note.md'
        ]),
        [assetPath(toUID('assets/new-image.png'))]: createAssetEntry(
          ['A/B/note.md'],
          { width: 50 }
        )
      },
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'Section B' },
          properties: {}
        }
      },
      navigationTargetMap: {}
    };

    // Verify final state
    expect(state).toEqual(expectedState);
  });

  // Test: Multiple operations scenario - updating meta and affecting notes
  test('handles multiple state operations (update meta affecting notes)', () => {
    // Initial state
    let state: GinkoState = {
      sourceTargetMap: {
        'A/B/note1.md': 'content/en/A/OldSlug/note1.md',
        'A/B/C/note2.md': 'content/en/A/OldSlug/C/note2.md'
      },
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'OldSlug' },
          properties: { default: [{ title: 'Old Title' }] }
        }
      },
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/OldSlug/.navigation.json'
        }
      }
    };

    // Operations to apply
    const operations: Operation[] = [
      // Update meta information
      {
        type: 'state.meta.update',
        folderPath: 'A/B',
        sourcePath: 'A/B/_meta.md',
        metaInfo: {
          slug: { default: 'NewSlug' },
          properties: { default: [{ title: 'New Title' }] }
        }
      },
      // Rename note1 target path
      {
        type: 'state.targetMap.rename',
        sourcePath: 'A/B/note1.md',
        oldTargetPath: 'content/en/A/OldSlug/note1.md',
        newTargetPath: 'content/en/A/NewSlug/note1.md'
      },
      // Rename note2 target path
      {
        type: 'state.targetMap.rename',
        sourcePath: 'A/B/C/note2.md',
        oldTargetPath: 'content/en/A/OldSlug/C/note2.md',
        newTargetPath: 'content/en/A/NewSlug/C/note2.md'
      },
      // Rename navigation file target
      {
        type: 'state.navigationTargetMap.rename',
        sourcePath: 'A/B/_meta.md',
        locale: 'en',
        oldTargetPath: 'content/en/A/OldSlug/.navigation.json',
        newTargetPath: 'content/en/A/NewSlug/.navigation.json'
      }
    ];

    // Apply operations sequentially
    for (const operation of operations) {
      state = applyOperation(state, operation);
    }

    // Expected final state
    const expectedState: GinkoState = {
      sourceTargetMap: {
        'A/B/note1.md': 'content/en/A/NewSlug/note1.md',
        'A/B/C/note2.md': 'content/en/A/NewSlug/C/note2.md'
      },
      registeredAssets: {},
      registeredMeta: {
        'A/B': {
          sourcePath: 'A/B/_meta.md',
          slug: { default: 'NewSlug' },
          properties: { default: [{ title: 'New Title' }] }
        }
      },
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/NewSlug/.navigation.json'
        }
      }
    };

    // Verify final state
    expect(state).toEqual(expectedState);
  });

  // Test: Error case - referencing non-existent target path
  runErrorTest(
    'throws error when renaming with mismatched old target path',
    {
      sourceTargetMap: { 'A/B/note1.md': 'content/en/A/B/note1.md' },
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.targetMap.rename',
      sourcePath: 'A/B/note1.md',
      oldTargetPath: 'content/en/A/B/wrong-path.md', // Incorrect old path
      newTargetPath: 'content/en/A/B/note1-renamed.md'
    },
    'StateError', // Expected GinkoError type
    'Target path mismatch' // Expected message part
  );

  // Test: Error case - referencing non-existent asset
  runStateChangeTest(
    'does not error when unregistering asset not in registry',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.unregister',
      assetId: toUID('assets/nonexistent.png'),
      assetPath: assetPath(toUID('assets/nonexistent.png')),
      notePath: 'A/B/note1.md'
    },
    // Expect state to remain unchanged
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    }
  );

  // Use runErrorTest helper
  runErrorTest(
    'throws error when renaming an asset reference for non-existent asset',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.asset.rename',
      assetId: toUID('assets/nonexistent.png'), // Asset does not exist
      assetPath: assetPath(toUID('assets/nonexistent.png')),
      oldSourcePath: 'A/B/C/old-note.md',
      newSourcePath: 'A/B/C/new-note.md'
    },
    'StateError',
    'Asset not found for rename'
  );

  // Use runErrorTest helper
  runErrorTest(
    'throws error when renaming navigation map with wrong old path',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {
        'A/B/_meta.md': {
          en: 'content/en/A/B/.navigation.json'
        }
      }
    },
    {
      type: 'state.navigationTargetMap.rename',
      sourcePath: 'A/B/_meta.md',
      locale: 'en',
      oldTargetPath: 'content/en/A/WRONG/.navigation.json',
      newTargetPath: 'content/en/A/NewB/.navigation.json'
    },
    'StateError',
    'Navigation target path mismatch'
  );

  // Use runErrorTest helper
  runErrorTest(
    'throws error when renaming navigation map for non-existent source/locale',
    {
      sourceTargetMap: {},
      registeredAssets: {},
      registeredMeta: {},
      navigationTargetMap: {}
    },
    {
      type: 'state.navigationTargetMap.rename',
      sourcePath: 'A/B/_meta.md',
      locale: 'en',
      oldTargetPath: 'content/en/A/B/.navigation.json',
      newTargetPath: 'content/en/A/NewB/.navigation.json'
    },
    'StateError',
    'Navigation target map entry not found'
  );
});
