import path from 'path'; // Import path module
import {
  assetPath, // Use helper
  defaultSettings,
  expectOperationsMatch,
  settingsSingleLocale
} from '@fwk-ginko/__tests__/testUtils/operationTestSetup'; // Import necessary items
// src/frameworks/ginko/__tests__/ginkoOperationGenerator.assets.test.ts
import { describe, expect, test } from 'vitest';
import { generateOperations } from '../operationGenerator';
import { FileWriteOperation, type Operation } from '../operations';
import type { GinkoSettings, TransformedGinkoEvent } from '../types';
import { toUID } from '../utils/uid';

describe('Operation Generator: Asset Operations', () => {
  // --- Test Cases Focusing on Asset Logic ---
  const assetTestCases: {
    name: string;
    inputEvent: TransformedGinkoEvent;
    testSettings?: GinkoSettings;
    expectedOperations: Operation[];
  }[] = [
    // Ops: Create note with new image ✅ (Focus: asset.deploy, state.asset.register)
    {
      name: '[Assets] Ops: Create note with new image',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/example.md',
        payload: {
          cleanPath: 'A/B/C/example.md',
          metadata: { title: 'Title' },
          content: `# Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'})`,
          locale: 'en',
          assetReferences: [
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')), // Use helper
              fileAction: 'deploy',
              stateAction: 'register',
              originalPath: 'assets/image.png'
            }
          ],
          effectiveMetaSlugs: {} // Minimal slugs for asset test
        }
      },
      expectedOperations: [
        // Core ops are still generated
        {
          type: 'file.write',
          targetPath: 'content/en/A/B/C/example.md',
          metadata: { title: 'Title' },
          content: `# Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'})`
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/example.md',
          targetPath: 'content/en/A/B/C/example.md'
        },
        // Asset ops
        {
          type: 'asset.deploy',
          assetId: toUID('assets/image.png'),
          assetPath: 'assets/image.png',
          targetPath: assetPath(toUID('assets/image.png'))
        },
        {
          type: 'state.asset.register',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          notePath: 'A/B/C/example.md'
        }
      ]
    },
    // Ops: Modify note with existing image (skip asset) ✅ (Focus: skip actions -> fewer ops)
    {
      name: '[Assets] Ops: Modify note with existing image (skip asset)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/C/example.md',
        payload: {
          metadata: { title: 'Updated Title' },
          cleanPath: 'A/B/C/example.md',
          content: `# Updated Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'})`,
          locale: 'en',
          assetReferences: [
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              fileAction: 'skip', // -> No asset.deploy/delete
              stateAction: 'skip', // -> No state.asset.*
              originalPath: 'assets/image.png'
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core ops only
        {
          type: 'file.write',
          targetPath: 'content/en/A/B/C/example.md',
          metadata: { title: 'Updated Title' },
          content: `# Updated Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'})`
        }
        // NO asset ops expected
      ]
    },
    // Ops: Delete note - delete last asset ref ✅ (Focus: asset.delete, state.asset.unregister)
    {
      name: '[Assets] Ops: Delete note - delete last asset ref',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/C/example.md',
        payload: {
          targetPathToDelete: 'content/en/A/B/C/example.md',
          locale: 'en',
          assetReferences: [
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              fileAction: 'delete', // -> asset.delete
              stateAction: 'unregister', // -> state.asset.unregister
              originalPath: 'assets/image.png'
            }
          ]
        }
      },
      expectedOperations: [
        // Core ops
        { type: 'file.delete', targetPath: 'content/en/A/B/C/example.md' },
        { type: 'state.targetMap.delete', sourcePath: 'A/B/C/example.md' },
        // Asset ops
        {
          type: 'asset.delete',
          targetPath: assetPath(toUID('assets/image.png'))
        },
        {
          type: 'state.asset.unregister',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          notePath: 'A/B/C/example.md'
        }
      ]
    },
    // Ops: Delete note - skip shared asset ref ✅ (Focus: state.asset.unregister only)
    {
      name: '[Assets] Ops: Delete note - skip shared asset ref',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/C/example.md',
        payload: {
          targetPathToDelete: 'content/en/A/B/C/example.md',
          locale: 'en',
          assetReferences: [
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              fileAction: 'skip', // -> No asset.delete
              stateAction: 'unregister', // -> state.asset.unregister
              originalPath: 'assets/image.png'
            }
          ]
        }
      },
      expectedOperations: [
        // Core ops
        { type: 'file.delete', targetPath: 'content/en/A/B/C/example.md' },
        { type: 'state.targetMap.delete', sourcePath: 'A/B/C/example.md' },
        // Asset ops
        {
          type: 'state.asset.unregister',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          notePath: 'A/B/C/example.md'
        }
        // NO asset.delete
      ]
    },
    // Ops: Modify note - delete last asset ref ✅ (Focus: asset.delete, state.asset.unregister)
    {
      name: '[Assets] Ops: Modify note - delete last asset ref',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/C/example.md',
        payload: {
          metadata: { title: 'Updated Title' },
          cleanPath: 'A/B/C/example.md',
          content: `# Updated Example`, // Image removed from content
          locale: 'en',
          assetReferences: [
            // Asset identified as removed
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              fileAction: 'delete', // -> asset.delete
              stateAction: 'unregister', // -> state.asset.unregister
              originalPath: 'assets/image.png'
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core ops
        {
          type: 'file.write',
          targetPath: 'content/en/A/B/C/example.md',
          metadata: { title: 'Updated Title' },
          content: `# Updated Example`
        },
        // Asset ops
        {
          type: 'asset.delete',
          targetPath: assetPath(toUID('assets/image.png'))
        },
        {
          type: 'state.asset.unregister',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          notePath: 'A/B/C/example.md'
        }
      ]
    },
    // Ops: Modify note - delete shared asset ref ✅ (Focus: state.asset.unregister only)
    {
      name: '[Assets] Ops: Modify note - delete shared asset ref',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/C/example.md',
        payload: {
          metadata: { title: 'Updated Title' },
          cleanPath: 'A/B/C/example.md',
          content: `# Updated Example`, // Image removed from content
          locale: 'en',
          assetReferences: [
            // Asset identified as removed
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              fileAction: 'skip', // -> No asset.delete
              stateAction: 'unregister', // -> state.asset.unregister
              originalPath: 'assets/image.png'
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core ops
        {
          type: 'file.write',
          targetPath: 'content/en/A/B/C/example.md',
          metadata: { title: 'Updated Title' },
          content: `# Updated Example`
        },
        // Asset ops
        {
          type: 'state.asset.unregister',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          notePath: 'A/B/C/example.md'
        }
        // NO asset.delete
      ]
    },
    // Ops: Rename note with asset references ✅ (Focus: state.asset.rename)
    {
      name: '[Assets] Ops: Rename note with asset references',
      inputEvent: {
        type: 'rename',
        vaultPath: 'A/B/C/new-name.md',
        oldVaultPath: 'A/B/C/old-name.md',
        payload: {
          metadata: { title: 'Renamed Example' },
          cleanPath: 'A/B/C/new-name.md',
          content: `# Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'})`,
          locale: 'en',
          oldTargetPath: 'content/en/A/B/C/old-name.md',
          assetReferences: [
            {
              id: toUID('assets/image.png'),
              path: assetPath(toUID('assets/image.png')),
              stateAction: 'rename', // -> state.asset.rename
              fileAction: 'skip', // -> No asset.* ops
              originalPath: 'assets/image.png'
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core ops
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/A/B/C/old-name.md',
          newTargetPath: 'content/en/A/B/C/new-name.md'
        },
        { type: 'state.targetMap.delete', sourcePath: 'A/B/C/old-name.md' },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/new-name.md',
          targetPath: 'content/en/A/B/C/new-name.md'
        },
        // Asset ops
        {
          type: 'state.asset.rename',
          assetId: toUID('assets/image.png'),
          assetPath: assetPath(toUID('assets/image.png')),
          oldSourcePath: 'A/B/C/old-name.md',
          newSourcePath: 'A/B/C/new-name.md'
        }
      ]
    },
    // Ops: Create note with multiple images ✅ (Focus: mixed deploy/skip + register)
    {
      name: '[Assets] Ops: Create note with multiple images (single locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/multi-image.md',
        payload: {
          cleanPath: 'A/B/C/multi-image.md',
          metadata: { title: 'Multiple Images' },
          content: `# Multiple Images\n\n![First](${defaultSettings.ginkoAssetsPath + toUID('assets/first.png') + '.png'})\n\n![Second](${defaultSettings.ginkoAssetsPath + toUID('assets/second.png') + '.png'})\n\n![Existing](${defaultSettings.ginkoAssetsPath + toUID('assets/existing.png') + '.png'})`,
          // No locale field in single locale mode
          assetReferences: [
            {
              // New asset 1
              id: toUID('assets/first.png'),
              path: assetPath(toUID('assets/first.png')),
              stateAction: 'register',
              fileAction: 'deploy',
              originalPath: 'assets/first.png'
            },
            {
              // New asset 2
              id: toUID('assets/second.png'),
              path: assetPath(toUID('assets/second.png')),
              stateAction: 'register',
              fileAction: 'deploy',
              originalPath: 'assets/second.png'
            },
            {
              // Existing asset
              id: toUID('assets/existing.png'),
              path: assetPath(toUID('assets/existing.png')),
              stateAction: 'register',
              fileAction: 'skip',
              originalPath: 'assets/existing.png'
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core ops
        {
          type: 'file.write',
          targetPath: 'content/A/B/C/multi-image.md',
          metadata: { title: 'Multiple Images' },
          content: `# Multiple Images\n\n![First](${defaultSettings.ginkoAssetsPath + toUID('assets/first.png') + '.png'})\n\n![Second](${defaultSettings.ginkoAssetsPath + toUID('assets/second.png') + '.png'})\n\n![Existing](${defaultSettings.ginkoAssetsPath + toUID('assets/existing.png') + '.png'})`
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/multi-image.md',
          targetPath: 'content/A/B/C/multi-image.md'
        },
        // Asset 1 (deploy+register)
        {
          type: 'asset.deploy',
          assetId: toUID('assets/first.png'),
          assetPath: 'assets/first.png',
          targetPath: assetPath(toUID('assets/first.png'))
        },
        {
          type: 'state.asset.register',
          assetId: toUID('assets/first.png'),
          assetPath: assetPath(toUID('assets/first.png')),
          notePath: 'A/B/C/multi-image.md'
        },
        // Asset 2 (deploy+register)
        {
          type: 'asset.deploy',
          assetId: toUID('assets/second.png'),
          assetPath: 'assets/second.png',
          targetPath: assetPath(toUID('assets/second.png'))
        },
        {
          type: 'state.asset.register',
          assetId: toUID('assets/second.png'),
          assetPath: assetPath(toUID('assets/second.png')),
          notePath: 'A/B/C/multi-image.md'
        },
        // Asset 3 (register only)
        {
          type: 'state.asset.register',
          assetId: toUID('assets/existing.png'),
          assetPath: assetPath(toUID('assets/existing.png')),
          notePath: 'A/B/C/multi-image.md'
        }
        // NO asset.deploy for asset 3
      ]
    },
    // Ops: Modify note after asset rename (shared ref)
    {
      name: '[Assets] Ops: Modify note after asset rename (shared ref)',
      testSettings: { ...defaultSettings, colocationFolderIds: true }, // Use setting consistent with paths
      inputEvent: {
        type: 'modify',
        vaultPath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
        payload: {
          // Based on expected transformer output
          cleanPath: 'lectures/Ginko/steps-42665e90.md',
          metadata: {
            title: 'Steps',
            description:
              'Create sequential step-by-step content blocks in your Ginko CMS documentation.',
            colocationFolderId: '42665e90'
          },
          content: `::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](${defaultSettings.ginkoAssetsPath + toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') + '.png'}){width=800 height=600}\n`,
          locale: 'de',
          assetReferences: [
            // New asset (XXX.png)
            {
              id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
              path: assetPath(
                toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
              ), // Use helper
              fileAction: 'deploy',
              stateAction: 'register',
              originalPath: 'lectures/Ginko/Steps - 42665e90+/_assets/XXX.png',
              metadata: { width: 800, height: 600 }
            },
            // Old asset (YYY.png) - removed from this note, but shared
            {
              id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
              path: assetPath(
                toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png')
              ), // Use helper
              fileAction: 'skip', // Skip file deletion (shared)
              stateAction: 'unregister' // Unregister from this note
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core op
        {
          type: 'file.write',
          targetPath: 'content/de/lectures/Ginko/steps-42665e90.md', // Calculated path
          metadata: {
            title: 'Steps',
            description:
              'Create sequential step-by-step content blocks in your Ginko CMS documentation.',
            colocationFolderId: '42665e90'
          },
          content: `::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](${defaultSettings.ginkoAssetsPath + toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') + '.png'}){width=800 height=600}\n`
        },
        // Asset ops for NEW asset (XXX.png)
        {
          type: 'asset.deploy',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
          assetPath: 'lectures/Ginko/Steps - 42665e90+/_assets/XXX.png',
          targetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
          )
        },
        {
          type: 'state.asset.register',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
          assetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
          ),
          notePath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
          metadata: { width: 800, height: 600 }
        },
        // Asset ops for OLD asset (YYY.png)
        {
          type: 'state.asset.unregister',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
          assetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png')
          ),
          notePath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md'
        }
        // NO asset.delete for old asset because fileAction was 'skip'
      ]
    },
    // Ops: Modify note after asset rename (last ref)
    {
      name: '[Assets] Ops: Modify note after asset rename (last ref)',
      testSettings: { ...defaultSettings, colocationFolderIds: true },
      inputEvent: {
        type: 'modify',
        vaultPath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
        payload: {
          // Similar payload, but assume YYY.png was NOT shared
          cleanPath: 'lectures/Ginko/steps-42665e90.md',
          metadata: {
            title: 'Steps',
            description:
              'Create sequential step-by-step content blocks in your Ginko CMS documentation.',
            colocationFolderId: '42665e90'
          },
          content: `::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](${defaultSettings.ginkoAssetsPath + toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') + '.png'}){width=800 height=600}\n`,
          locale: 'de',
          assetReferences: [
            // New asset (XXX.png)
            {
              id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
              path: assetPath(
                toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
              ),
              fileAction: 'deploy',
              stateAction: 'register',
              originalPath: 'lectures/Ginko/Steps - 42665e90+/_assets/XXX.png',
              metadata: { width: 800, height: 600 }
            },
            // Old asset (YYY.png) - removed from this note, WAS last ref
            {
              id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
              path: assetPath(
                toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png')
              ),
              fileAction: 'delete', // Delete the file (last ref)
              stateAction: 'unregister' // Unregister from this note
            }
          ],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Core op
        {
          type: 'file.write',
          targetPath: 'content/de/lectures/Ginko/steps-42665e90.md',
          metadata: {
            title: 'Steps',
            description:
              'Create sequential step-by-step content blocks in your Ginko CMS documentation.',
            colocationFolderId: '42665e90'
          },
          content: `::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](${defaultSettings.ginkoAssetsPath + toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') + '.png'}){width=800 height=600}\n`
        },
        // Asset ops for NEW asset (XXX.png)
        {
          type: 'asset.deploy',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
          assetPath: 'lectures/Ginko/Steps - 42665e90+/_assets/XXX.png',
          targetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
          )
        },
        {
          type: 'state.asset.register',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
          assetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png')
          ),
          notePath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
          metadata: { width: 800, height: 600 }
        },
        // Asset ops for OLD asset (YYY.png)
        {
          type: 'asset.delete', // Expect deletion because fileAction was 'delete'
          targetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png')
          )
        },
        {
          type: 'state.asset.unregister',
          assetId: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
          assetPath: assetPath(
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png')
          ),
          notePath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md'
        }
      ]
    }
  ];

  // --- Test Runner ---
  assetTestCases.forEach((tc) => {
    test(tc.name, () => {
      const currentSettings = tc.testSettings ?? defaultSettings;
      const result = generateOperations(tc.inputEvent, currentSettings);

      if (result.isErr()) {
        expect.fail(
          `generateOperations failed for [${tc.name}]: ${JSON.stringify(result.error)}`
        );
      }
      expectOperationsMatch(result.value, tc.expectedOperations);
    });
  });
});
