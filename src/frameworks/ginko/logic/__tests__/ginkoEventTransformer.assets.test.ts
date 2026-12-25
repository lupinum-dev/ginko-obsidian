import { expectArrayEquivalent } from '@fwk-ginko/__tests__/testUtils/comparisonHelpers';
import {
  createTestState,
  defaultSettings,
  mockStateManager,
  mockVault,
  setupMocks
} from '@fwk-ginko/__tests__/testUtils/transformerTestSetup';
import { ok } from 'neverthrow';
// src/frameworks/ginko/__tests__/ginkoEventTransformer.assets.test.ts
import { describe, expect, test, vi } from 'vitest';
import { GinkoState } from '../ginkoState';
import { transformSingleGinkoEvent } from '../transformer';
import type {
  GinkoSettings,
  RawGinkoEvent,
  TransformedGinkoEvent
} from '../types';
import { toUID } from '../utils/uid';

describe('Ginko Transformer: Asset Handling', () => {
  setupMocks(); // Apply common setup

  // Test Runner Helper (Adapted for Core/Asset/Link tests)
  async function runAssetTestCase(tc: any) {
    // Create a custom settings object if needed
    const testSettings = JSON.parse(JSON.stringify(defaultSettings)); // Deep clone
    if (tc.settingsOverride) {
      Object.entries(tc.settingsOverride).forEach(([key, value]) => {
        if (key === 'i18n' && typeof value === 'object' && value !== null) {
          testSettings.i18n = { ...testSettings.i18n, ...value };
        } else {
          testSettings[key] = value;
        }
      });
    }

    // Setup mocks for this specific test
    mockStateManager.getFrameworkState.mockReturnValue(
      ok(createTestState(tc.initialState))
    );
    if (
      tc.rawEvent.type === 'create' ||
      tc.rawEvent.type === 'modify' ||
      tc.rawEvent.type === 'rename'
    ) {
      mockVault.read.mockResolvedValue(tc.fileContent ?? '');
    } else {
      mockVault.read.mockReset(); // For delete, no read is expected
    }

    // Run the transformer
    const result = await transformSingleGinkoEvent(
      tc.rawEvent as RawGinkoEvent,
      mockVault,
      testSettings as GinkoSettings,
      mockStateManager
    );

    // Assertions
    expect(
      result.isOk(),
      `Expected result to be Ok for test: ${tc.name}. Error: ${result.isErr() ? result.error.message : 'N/A'}`
    ).toBe(true);

    if (result.isOk()) {
      const actualEvents = result.value;
      const expectedEvents = JSON.parse(
        JSON.stringify(tc.expectedTransformedEvents)
      ); // Deep clone expected

      expect(
        actualEvents,
        `Event count mismatch for test: ${tc.name}`
      ).toHaveLength(expectedEvents.length);

      for (let i = 0; i < expectedEvents.length; i++) {
        const actualEvent = actualEvents[i] as TransformedGinkoEvent;
        const expectedEvent = expectedEvents[i];

        // Handle assetReferences comparison first
        if (
          'assetReferences' in (actualEvent.payload ?? {}) &&
          'assetReferences' in (expectedEvent.payload ?? {})
        ) {
          expectArrayEquivalent(
            (actualEvent.payload as any).assetReferences,
            (expectedEvent.payload as any).assetReferences
          );
          // Delete compared arrays so matchObject doesn't compare them again
          delete (actualEvent.payload as any).assetReferences;
          delete (expectedEvent.payload as any).assetReferences;
        }
        // Compare effectiveMetaSlugs directly
        if (
          'effectiveMetaSlugs' in (actualEvent.payload ?? {}) &&
          'effectiveMetaSlugs' in (expectedEvent.payload ?? {})
        ) {
          expect((actualEvent.payload as any).effectiveMetaSlugs).toEqual(
            (expectedEvent.payload as any).effectiveMetaSlugs
          );
          delete (actualEvent.payload as any).effectiveMetaSlugs;
          delete (expectedEvent.payload as any).effectiveMetaSlugs;
        }

        // Compare the rest of the structure
        expect(actualEvent).toMatchObject(expectedEvent);
      }
    }
  }

  // --- Test Cases ---
  const assetTestCases = [
    // Case 1: Create note with new image
    {
      name: '[Assets] Create note with new image',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/C/example.md' }
      },
      fileContent:
        '---\ntitle: Title\n---\n# Example\n\n![Image|300](assets/image.png)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/example.md',
          rawContent:
            '---\ntitle: Title\n---\n# Example\n\n![Image|300](assets/image.png)',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: { title: 'Title' },
            // Assuming default width/height if not specified and lookup fails/mocked
            content: `# Example\n\n![Image|300](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'}){width=800 height=600}`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/image.png',
                metadata: { width: 800, height: 600 } // Assuming mock metadata
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 1.2: Create note with new thumbnail image
    {
      name: '[Assets] Create note with new thumbnail image',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/C/example.md' }
      },
      fileContent:
        '---\ntitle: Title\n---\n# Example\n\n![Image #hero](assets/image.png)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/example.md',
          rawContent:
            '---\ntitle: Title\n---\n# Example\n\n![Image #hero](assets/image.png)',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: {
              title: 'Title',
              thumbnail:
                defaultSettings.ginkoAssetsPath +
                toUID('assets/image.png') +
                '.png',
              thumbnailWidth: 800,
              thumbnailHeight: 600
            },
            content: `# Example\n\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/image.png',
                metadata: { width: 800, height: 600 } // Assuming mock metadata
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 1.2: Create note with 2 thumbnail images
    {
      name: '[Assets] Create note with new thumbnail image and normal image',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/C/example.md' }
      },
      fileContent:
        '---\ntitle: Title\n---\n# Example\n\n![Image #hero](assets/image.png)\n\n![Image #hero](assets/image2.png)\n\n![Image](assets/image3.png)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/example.md',
          rawContent:
            '---\ntitle: Title\n---\n# Example\n\n![Image #hero](assets/image.png)\n\n![Image #hero](assets/image2.png)\n\n![Image](assets/image3.png)',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: {
              title: 'Title',
              thumbnail:
                defaultSettings.ginkoAssetsPath +
                toUID('assets/image.png') +
                '.png',
              thumbnailWidth: 800,
              thumbnailHeight: 600
            },
            // We keep the other thumbnail image as it's not the thumbnail, only the first one is used as thumbnail
            content: `# Example\n\n\n\n![Image #hero](${defaultSettings.ginkoAssetsPath + toUID('assets/image2.png') + '.png'}){width=800 height=600}\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image3.png') + '.png'}){width=800 height=600}`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/image.png',
                metadata: { width: 800, height: 600 } // Assuming mock metadata
              },
              {
                id: toUID('assets/image2.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image2.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/image2.png',
                metadata: { width: 800, height: 600 } // Assuming mock metadata
              },
              {
                id: toUID('assets/image3.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image3.png') +
                  '.png'
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 1.1: Create note with asset in code block (should NOT be processed)
    {
      name: '[Assets] Create note with asset in code block',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/C/example.md' }
      },
      fileContent:
        '---\ntitle: Title\n---\n# Example\n\n```\n![Image](assets/image.png)\n```',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/example.md',
          rawContent:
            '---\ntitle: Title\n---\n# Example\n\n```\n![Image](assets/image.png)\n```',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: { title: 'Title' },
            content: '# Example\n\n```\n![Image](assets/image.png)\n```', // Content unchanged
            locale: 'en',
            assetReferences: [], // No asset detected
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 4: Modify note with existing image (skip asset)
    {
      name: '[Assets] Modify note with existing image (skip asset)',
      initialState: {
        sourceTargetMap: { 'A/B/C/example.md': 'content/en/A/B/C/example.md' },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/example.md'],
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'A/B/C/example.md' } },
      fileContent:
        '---\ntitle: Updated Title\n---\n# Updated Example\n\n![Image](assets/image.png)',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'A/B/C/example.md',
          rawContent:
            '---\ntitle: Updated Title\n---\n# Updated Example\n\n![Image](assets/image.png)',
          payload: {
            metadata: { title: 'Updated Title' },
            cleanPath: 'A/B/C/example.md',
            content: `# Updated Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'}){width=800 height=600}`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'skip', // Already registered
                stateAction: 'skip', // Still referenced
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 4.1: Modify note with existing video asset without metadata
    // Ensures we still rewrite paths for non-image assets when the asset is already registered
    {
      name: '[Assets] Modify note with existing video (transform without metadata)',
      initialState: {
        sourceTargetMap: {
          'lectures/video.md': 'content/en/lectures/video.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('media/video.mp4') +
            '.mp4']: {
            referencingPaths: ['lectures/video.md'] // No metadata stored for videos
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'lectures/video.md' } },
      fileContent: '---\ntitle: Video\n---\n![Clip](media/video.mp4)\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/video.md',
          rawContent: '---\ntitle: Video\n---\n![Clip](media/video.mp4)\n',
          payload: {
            metadata: { title: 'Video' },
            cleanPath: 'lectures/video.md',
            content: `![Clip](${defaultSettings.ginkoAssetsPath + toUID('media/video.mp4') + '.mp4'})\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('media/video.mp4'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('media/video.mp4') +
                  '.mp4',
                fileAction: 'skip',
                stateAction: 'skip',
                originalPath: 'media/video.mp4'
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 4.2: Modify note with existing video referenced via ginko shortcode
    {
      name: '[Assets] Modify note with ginko-video shortcode (existing asset)',
      initialState: {
        sourceTargetMap: {
          'lectures/video.md': 'content/en/lectures/video.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('media/video.mp4') +
            '.mp4']: {
            referencingPaths: ['lectures/video.md']
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'lectures/video.md' } },
      fileContent:
        '---\ntitle: Video\n---\n:ginko-video{src="media/video.mp4"}\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/video.md',
          rawContent:
            '---\ntitle: Video\n---\n:ginko-video{src="media/video.mp4"}\n',
          payload: {
            metadata: { title: 'Video' },
            cleanPath: 'lectures/video.md',
            content: `:ginko-video{src="${defaultSettings.ginkoAssetsPath + toUID('media/video.mp4') + '.mp4'}"}\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('media/video.mp4'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('media/video.mp4') +
                  '.mp4',
                fileAction: 'skip',
                stateAction: 'skip',
                originalPath: 'media/video.mp4'
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 4.3: Modify note with ginko-audio shortcode (existing asset)
    {
      name: '[Assets] Modify note with ginko-audio shortcode (existing asset)',
      initialState: {
        sourceTargetMap: {
          'lectures/audio.md': 'content/en/lectures/audio.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('media/audio.mp3') +
            '.mp3']: {
            referencingPaths: ['lectures/audio.md']
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'lectures/audio.md' } },
      fileContent:
        '---\ntitle: Audio\n---\n:ginko-audio{src="media/audio.mp3"}\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/audio.md',
          rawContent:
            '---\ntitle: Audio\n---\n:ginko-audio{src="media/audio.mp3"}\n',
          payload: {
            metadata: { title: 'Audio' },
            cleanPath: 'lectures/audio.md',
            content: `:ginko-audio{src="${defaultSettings.ginkoAssetsPath + toUID('media/audio.mp3') + '.mp3'}"}\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('media/audio.mp3'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('media/audio.mp3') +
                  '.mp3',
                fileAction: 'skip',
                stateAction: 'skip',
                originalPath: 'media/audio.mp3'
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 5: Delete note - delete last asset ref
    {
      name: '[Assets] Delete note - delete last asset ref',
      initialState: {
        sourceTargetMap: { 'A/B/C/example.md': 'content/en/A/B/C/example.md' },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/example.md'], // Only ref
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'delete', file: { path: 'A/B/C/example.md' } },
      fileContent: '',
      expectedTransformedEvents: [
        {
          type: 'delete',
          vaultPath: 'A/B/C/example.md',
          payload: {
            targetPathToDelete: 'content/en/A/B/C/example.md',
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'delete', // Last reference
                stateAction: 'unregister'
              }
            ]
          }
        }
      ]
    },

    // Case 6: Delete note - skip shared asset ref
    {
      name: '[Assets] Delete note - skip shared asset ref',
      initialState: {
        sourceTargetMap: {
          'A/B/C/example.md': 'content/en/A/B/C/example.md',
          'A/B/C/other.md': 'content/en/A/B/C/other.md' // Target path for other note
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/example.md', 'A/B/C/other.md'], // Shared ref
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'delete', file: { path: 'A/B/C/example.md' } },
      fileContent: '',
      expectedTransformedEvents: [
        {
          type: 'delete',
          vaultPath: 'A/B/C/example.md',
          payload: {
            targetPathToDelete: 'content/en/A/B/C/example.md',
            locale: 'en',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'skip', // Still referenced by other.md
                stateAction: 'unregister' // Unregister *this* note's reference
              }
            ]
          }
        }
      ]
    },

    // Case 7: Rename note with asset references
    {
      name: '[Assets] Rename note with asset references',
      initialState: {
        sourceTargetMap: {
          'A/B/C/old-name.md': 'content/en/A/B/C/old-name.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/old-name.md'],
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: {
        type: 'rename',
        file: { path: 'A/B/C/new-name.md', oldPath: 'A/B/C/old-name.md' }
      },
      fileContent:
        '---\ntitle: Renamed Example\n---\n# Example\n\n![Image](assets/image.png)',
      expectedTransformedEvents: [
        {
          type: 'rename',
          vaultPath: 'A/B/C/new-name.md',
          oldVaultPath: 'A/B/C/old-name.md',
          rawContent:
            '---\ntitle: Renamed Example\n---\n# Example\n\n![Image](assets/image.png)',
          payload: {
            metadata: { title: 'Renamed Example' },
            cleanPath: 'A/B/C/new-name.md',
            content: `# Example\n\n![Image](${defaultSettings.ginkoAssetsPath + toUID('assets/image.png') + '.png'}){width=800 height=600}`,
            locale: 'en',
            oldTargetPath: 'content/en/A/B/C/old-name.md',
            assetReferences: [
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'skip', // Asset file itself doesn't change
                stateAction: 'rename', // Update referencing path in state
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 8: Create note with multiple images (new and existing)
    {
      name: '[Assets] Create note with multiple images (new and existing)',
      settingsOverride: { i18n: { multipleLocales: false } }, // Test single locale asset handling
      initialState: {
        sourceTargetMap: { 'A/B/C/other.md': 'content/A/B/C/other.md' }, // Single locale target path
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/existing.png') +
            '.png']: {
            referencingPaths: ['A/B/C/other.md'],
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'A/B/C/multi-image.md' } },
      fileContent:
        '---\ntitle: Multiple Images\n---\n# Multiple Images\n\n![First](assets/first.png)\n\n![Second](assets/second.png)\n\n![Existing](assets/existing.png)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/multi-image.md',
          rawContent:
            '---\ntitle: Multiple Images\n---\n# Multiple Images\n\n![First](assets/first.png)\n\n![Second](assets/second.png)\n\n![Existing](assets/existing.png)',
          payload: {
            cleanPath: 'A/B/C/multi-image.md',
            metadata: { title: 'Multiple Images' },
            content: `# Multiple Images\n\n![First](${defaultSettings.ginkoAssetsPath + toUID('assets/first.png') + '.png'}){width=800 height=600}\n\n![Second](${defaultSettings.ginkoAssetsPath + toUID('assets/second.png') + '.png'}){width=800 height=600}\n\n![Existing](${defaultSettings.ginkoAssetsPath + toUID('assets/existing.png') + '.png'}){width=800 height=600}`,
            // No locale field
            assetReferences: [
              {
                id: toUID('assets/first.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/first.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/first.png',
                metadata: { width: 800, height: 600 }
              },
              {
                id: toUID('assets/second.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/second.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'assets/second.png',
                metadata: { width: 800, height: 600 }
              },
              {
                id: toUID('assets/existing.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/existing.png') +
                  '.png',
                fileAction: 'skip', // Already exists
                stateAction: 'register', // Register this new reference
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 16: Modify note - remove last asset ref
    {
      name: '[Assets] Modify note - remove last asset ref',
      initialState: {
        sourceTargetMap: { 'A/B/C/example.md': 'content/en/A/B/C/example.md' },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/example.md'], // Only ref
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'A/B/C/example.md' } },
      fileContent: '---\ntitle: Title\n---\n# Example\n\nNo image anymore',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'A/B/C/example.md',
          rawContent: '---\ntitle: Title\n---\n# Example\n\nNo image anymore',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: { title: 'Title' },
            content: '# Example\n\nNo image anymore',
            locale: 'en',
            assetReferences: [
              // Detects the asset that WAS present but now isn't
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'delete', // Was last ref, now removed
                stateAction: 'unregister'
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 17: Modify note - remove shared asset ref
    {
      name: '[Assets] Modify note - remove shared asset ref',
      initialState: {
        sourceTargetMap: {
          'A/B/C/example.md': 'content/en/A/B/C/example.md',
          'A/B/C/other.md': 'content/en/A/B/C/other.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('assets/image.png') +
            '.png']: {
            referencingPaths: ['A/B/C/example.md', 'A/B/C/other.md'], // Shared
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'A/B/C/example.md' } },
      fileContent: '---\ntitle: Title\n---\n# Example\n\nNo image anymore',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'A/B/C/example.md',
          rawContent: '---\ntitle: Title\n---\n# Example\n\nNo image anymore',
          payload: {
            cleanPath: 'A/B/C/example.md',
            metadata: { title: 'Title' },
            content: '# Example\n\nNo image anymore',
            locale: 'en',
            assetReferences: [
              // Detects removed asset
              {
                id: toUID('assets/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('assets/image.png') +
                  '.png',
                fileAction: 'skip', // Still used by other.md
                stateAction: 'unregister' // Unregister *this* reference
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case: Modify note after asset rename (detects new and removed refs - SHARED)
    {
      name: '[Assets] Modify note after asset rename (detects new and removed refs - SHARED)',
      settingsOverride: { colocationFolderIds: true },
      initialState: {
        // State after initial sync: two notes reference YYY.png
        sourceTargetMap: {
          'lectures/Ginko/Steps - 42665e90+/steps__de.md':
            'content/de/lectures/Ginko/steps-42665e90.md',
          'lectures/Ginko/Tabs - 762caef6+/tabs__de.md':
            'content/de/lectures/Ginko/tabs-762caef6.md' // <-- Tabs note exists
        },
        registeredAssets: {
          // YYY.png referenced by both notes
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png') +
            '.png']: {
            referencingPaths: [
              'lectures/Ginko/Steps - 42665e90+/steps__de.md',
              'lectures/Ginko/Tabs - 762caef6+/tabs__de.md' // <-- Tabs note references it
            ],
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: {
        type: 'modify',
        file: { path: 'lectures/Ginko/Steps - 42665e90+/steps__de.md' }
      },
      fileContent:
        '---\ntitle: Steps\ndescription: Create sequential step-by-step content blocks in your Ginko CMS documentation.\n---\n::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png)\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
          rawContent:
            '---\ntitle: Steps\ndescription: Create sequential step-by-step content blocks in your Ginko CMS documentation.\n---\n::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png)\n',
          payload: {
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
              // Reference for the NEW asset (XXX.png)
              {
                id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath:
                  'lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png',
                metadata: { width: 800, height: 600 }
              },
              // Reference for the OLD asset (YYY.png) that was removed (SHARED reference)
              {
                id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png') +
                  '.png',
                fileAction: 'skip', // SKIP file deletion (Tabs note still uses it)
                stateAction: 'unregister' // Unregister this note's reference
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case: Modify note after asset rename (LAST ref -> delete file)
    {
      name: '[Assets] Modify note after asset rename (LAST ref -> delete file)',
      settingsOverride: { colocationFolderIds: true },
      initialState: {
        // State where only the steps note references YYY.png
        sourceTargetMap: {
          'lectures/Ginko/Steps - 42665e90+/steps__de.md':
            'content/de/lectures/Ginko/steps-42665e90.md'
          // No Tabs note in this state
        },
        registeredAssets: {
          // YYY.png referenced ONLY by steps note
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png') +
            '.png']: {
            referencingPaths: [
              'lectures/Ginko/Steps - 42665e90+/steps__de.md' // Only this one
            ],
            metadata: { width: 800, height: 600 }
          }
        }
      },
      rawEvent: {
        type: 'modify',
        file: { path: 'lectures/Ginko/Steps - 42665e90+/steps__de.md' }
      },
      // File content after asset YYY.png was renamed to XXX.png
      fileContent:
        '---\ntitle: Steps\ndescription: Create sequential step-by-step content blocks in your Ginko CMS documentation.\n---\n::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png)\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
          rawContent:
            '---\ntitle: Steps\ndescription: Create sequential step-by-step content blocks in your Ginko CMS documentation.\n---\n::steps\n--step Step 1\nContent of Step 1\n--step Step 2\nContent of Step 2\n::\n\n![Iconify icon selection interface](lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png)\n',
          payload: {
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
              // Reference for the NEW asset (XXX.png)
              {
                id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('lectures/Ginko/Steps - 42665e90+/_assets/XXX.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath:
                  'lectures/Ginko/Steps%20-%2042665e90+/_assets/XXX.png',
                metadata: { width: 800, height: 600 }
              },
              // Reference for the OLD asset (YYY.png) that was removed (LAST reference)
              {
                id: toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('lectures/Ginko/Steps - 42665e90+/_assets/YYY.png') +
                  '.png',
                fileAction: 'delete', // DELETE the file (was last ref)
                stateAction: 'unregister' // Unregister this note's reference
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 29: Images in various code blocks (Detection check)
    {
      name: '[Assets] Images in various code blocks (Detection check)',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-images-variants.md' }
      },
      fileContent: `---\ntitle: Image Test Variants\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThis image should NOT be processed (fenced, no language):\n\`\`\`\n![Fenced Image No Lang](assets/fenced-no-lang.png)\n\`\`\`\n\nThis image should NOT be processed (fenced, with language):\n\`\`\`js\n![Fenced Image Lang](assets/fenced-lang.png)\n\`\`\`\n\nThis image should NOT be processed (indented):\n    ![Indented Image](assets/indented-image.png)\n\nThis image should NOT be processed (inline): \`![Inline Image](assets/inline-image.png)\`\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-images-variants.md',
          rawContent: `---\ntitle: Image Test Variants\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThis image should NOT be processed (fenced, no language):\n\`\`\`\n![Fenced Image No Lang](assets/fenced-no-lang.png)\n\`\`\`\n\nThis image should NOT be processed (fenced, with language):\n\`\`\`js\n![Fenced Image Lang](assets/fenced-lang.png)\n\`\`\`\n\nThis image should NOT be processed (indented):\n    ![Indented Image](assets/indented-image.png)\n\nThis image should NOT be processed (inline): \`![Inline Image](assets/inline-image.png)\`\n`,
          payload: {
            cleanPath: 'notes/code-block-images-variants.md',
            metadata: { title: 'Image Test Variants' },
            content: `# Test\n\nThis image should be processed:\n![Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image.png') + '.png'}){width=800 height=600}\n\nThis image should NOT be processed (fenced, no language):\n\`\`\`\n![Fenced Image No Lang](assets/fenced-no-lang.png)\n\`\`\`\n\nThis image should NOT be processed (fenced, with language):\n\`\`\`js\n![Fenced Image Lang](assets/fenced-lang.png)\n\`\`\`\n\nThis image should NOT be processed (indented):\n    ![Indented Image](assets/indented-image.png)\n\nThis image should NOT be processed (inline): \`![Inline Image](assets/inline-image.png)\`\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('folder/image.png'), // Only the non-code-block image
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image.png',
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 32: Images in 4-backtick code blocks
    {
      name: '[Assets] Images in 4-backtick code blocks',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-images-4-backticks.md' }
      },
      fileContent: `---\ntitle: Image Test with 4 Backticks\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThese images should NOT be processed (4 backticks):\n\n\`\`\`\`\n![Fenced Image No Lang 4 Ticks](assets/fenced-no-lang-4.png)\n\`\`\`\`\n\n\`\`\`\`js\n![Fenced Image Lang 4 Ticks](assets/fenced-lang-4.png)\n\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](folder/image2.png)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-images-4-backticks.md',
          rawContent: `---\ntitle: Image Test with 4 Backticks\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThese images should NOT be processed (4 backticks):\n\n\`\`\`\`\n![Fenced Image No Lang 4 Ticks](assets/fenced-no-lang-4.png)\n\`\`\`\`\n\n\`\`\`\`js\n![Fenced Image Lang 4 Ticks](assets/fenced-lang-4.png)\n\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](folder/image2.png)\n`,
          payload: {
            cleanPath: 'notes/code-block-images-4-backticks.md',
            metadata: { title: 'Image Test with 4 Backticks' },
            content: `# Test\n\nThis image should be processed:\n![Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image.png') + '.png'}){width=800 height=600}\n\nThese images should NOT be processed (4 backticks):\n\n\`\`\`\`\n![Fenced Image No Lang 4 Ticks](assets/fenced-no-lang-4.png)\n\`\`\`\`\n\n\`\`\`\`js\n![Fenced Image Lang 4 Ticks](assets/fenced-lang-4.png)\n\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image2.png') + '.png'}){width=800 height=600}\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('folder/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image.png',
                metadata: { width: 800, height: 600 }
              },
              {
                id: toUID('folder/image2.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image2.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image2.png',
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 33: Images in 5-backtick code blocks
    {
      name: '[Assets] Images in 5-backtick code blocks',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-images-5-backticks.md' }
      },
      fileContent: `---\ntitle: Image Test with 5 Backticks\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThese images should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n![Fenced Image No Lang 5 Ticks](assets/fenced-no-lang-5.png)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n![Fenced Image Lang 5 Ticks](assets/fenced-lang-5.png)\n\`\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](folder/image2.png)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-images-5-backticks.md',
          rawContent: `---\ntitle: Image Test with 5 Backticks\n---\n# Test\n\nThis image should be processed:\n![Real Image](folder/image.png)\n\nThese images should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n![Fenced Image No Lang 5 Ticks](assets/fenced-no-lang-5.png)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n![Fenced Image Lang 5 Ticks](assets/fenced-lang-5.png)\n\`\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](folder/image2.png)\n`,
          payload: {
            cleanPath: 'notes/code-block-images-5-backticks.md',
            metadata: { title: 'Image Test with 5 Backticks' },
            content: `# Test\n\nThis image should be processed:\n![Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image.png') + '.png'}){width=800 height=600}\n\nThese images should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n![Fenced Image No Lang 5 Ticks](assets/fenced-no-lang-5.png)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n![Fenced Image Lang 5 Ticks](assets/fenced-lang-5.png)\n\`\`\`\`\`\n\nThis image should also be processed (after the code blocks):\n![Second Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image2.png') + '.png'}){width=800 height=600}\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('folder/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image.png',
                metadata: { width: 800, height: 600 }
              },
              {
                id: toUID('folder/image2.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image2.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image2.png',
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 36: Mixed fence lengths affecting images
    {
      name: '[Assets] Mixed fence lengths affecting image detection',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/mixed-fence-lengths-assets.md' }
      },
      fileContent: `---\ntitle: Mixed Fence Lengths Assets\n---\n# Test\n\n![Real Image](folder/image.png)\n[Real Link](folder/real-link.md)\n\`\`\`\n![Fenced Image 3 Ticks](assets/fenced-3.png)\n\`\`\`\n\`\`\`\`\n![Fenced Image 4 Ticks](assets/fenced-4.png)\n\`\`\`\`\n\`\`\`\`\`\n![Fenced Image 5 Ticks](assets/fenced-5.png)\n\`\`\`\`\`\n![Final Image](folder/final-image.png)\n[Final Link](folder/final-link.md)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/mixed-fence-lengths-assets.md',
          rawContent: `---\ntitle: Mixed Fence Lengths Assets\n---\n# Test\n\n![Real Image](folder/image.png)\n[Real Link](folder/real-link.md)\n\`\`\`\n![Fenced Image 3 Ticks](assets/fenced-3.png)\n\`\`\`\n\`\`\`\`\n![Fenced Image 4 Ticks](assets/fenced-4.png)\n\`\`\`\`\n\`\`\`\`\`\n![Fenced Image 5 Ticks](assets/fenced-5.png)\n\`\`\`\`\`\n![Final Image](folder/final-image.png)\n[Final Link](folder/final-link.md)\n`,
          payload: {
            cleanPath: 'notes/mixed-fence-lengths-assets.md',
            metadata: { title: 'Mixed Fence Lengths Assets' },
            // Links are processed in the links test file, focus on assets here
            content: `# Test\n\n![Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image.png') + '.png'}){width=800 height=600}\n[Real Link](folder/real-link)\n\`\`\`\n![Fenced Image 3 Ticks](assets/fenced-3.png)\n\`\`\`\n\`\`\`\`\n![Fenced Image 4 Ticks](assets/fenced-4.png)\n\`\`\`\`\n\`\`\`\`\`\n![Fenced Image 5 Ticks](assets/fenced-5.png)\n\`\`\`\`\`\n![Final Image](${defaultSettings.ginkoAssetsPath + toUID('folder/final-image.png') + '.png'}){width=800 height=600}\n[Final Link](folder/final-link)\n`,
            locale: 'en',
            assetReferences: [
              {
                id: toUID('folder/image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/image.png',
                metadata: { width: 800, height: 600 }
              },
              {
                id: toUID('folder/final-image.png'),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID('folder/final-image.png') +
                  '.png',
                fileAction: 'deploy',
                stateAction: 'register',
                originalPath: 'folder/final-image.png',
                metadata: { width: 800, height: 600 }
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 37: Modify note with existing asset - ensure content path is transformed
    {
      name: '[Assets] Modify note with existing asset - ensure content path is transformed',
      settingsOverride: { colocationFolderIds: true },
      initialState: {
        sourceTargetMap: {
          'lectures/Ginko/Steps X/steps__de.md':
            'content/de/lectures/Ginko/steps-42665e90.md'
        },
        registeredAssets: {
          [defaultSettings.ginkoPublicPath +
            defaultSettings.ginkoAssetsPath +
            toUID(
              'lectures/Ginko/Steps - 42665e90+/_assets/Pasted image 20250302121323.png'
            ) +
            '.png']: {
            referencingPaths: ['lectures/Ginko/Steps - 42665e90+/steps__de.md'],
            metadata: { width: 800, height: 600 } // Use mock dimensions from test env
          }
        }
      },
      rawEvent: {
        type: 'modify',
        file: { path: 'lectures/Ginko/Steps - 42665e90+/steps__de.md' }
      },
      fileContent:
        '---\ntitle: Steps\ndescription: Mod Desc.\n---\n::steps\n--step 1\nContent 1\n--step 2\nContent 2\n::\n\n![Icon](lectures/Ginko/Steps%20-%2042665e90+/_assets/Pasted%20image%2020250302121323.png)\n\nExtra content',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'lectures/Ginko/Steps - 42665e90+/steps__de.md',
          rawContent:
            '---\ntitle: Steps\ndescription: Mod Desc.\n---\n::steps\n--step 1\nContent 1\n--step 2\nContent 2\n::\n\n![Icon](lectures/Ginko/Steps%20-%2042665e90+/_assets/Pasted%20image%2020250302121323.png)\n\nExtra content',
          payload: {
            cleanPath: 'lectures/Ginko/steps-42665e90.md', // Assuming path cleaning logic is consistent
            metadata: {
              title: 'Steps',
              description: 'Mod Desc.',
              colocationFolderId: '42665e90'
            },
            // CRITICAL: Ensure content uses the transformed path + mock dimensions
            content: `::steps\n--step 1\nContent 1\n--step 2\nContent 2\n::\n\n![Icon](${defaultSettings.ginkoAssetsPath + toUID('lectures/Ginko/Steps - 42665e90+/_assets/Pasted image 20250302121323.png') + '.png'}){width=800 height=600}\n\nExtra content`,
            locale: 'de',
            assetReferences: [
              {
                id: toUID(
                  'lectures/Ginko/Steps - 42665e90+/_assets/Pasted image 20250302121323.png'
                ),
                path:
                  defaultSettings.ginkoPublicPath +
                  defaultSettings.ginkoAssetsPath +
                  toUID(
                    'lectures/Ginko/Steps - 42665e90+/_assets/Pasted image 20250302121323.png'
                  ) +
                  '.png',
                fileAction: 'skip', // Should be skipped as it exists
                stateAction: 'skip', // Should be skipped as it's already registered for this note
                metadata: { width: 800, height: 600 } // Mock dimensions
              }
            ],
            effectiveMetaSlugs: {}
          }
        }
      ]
    }
    // Case 38: Modify note with existing asset - ensure content path is transformed
  ];

  // Run test cases
  assetTestCases.forEach((tc) =>
    test(tc.name, async () => runAssetTestCase(tc))
  );
});
