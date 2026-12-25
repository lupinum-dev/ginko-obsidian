import { expectArrayEquivalent } from '@fwk-ginko/__tests__/testUtils/comparisonHelpers';
import {
  createTestState,
  defaultSettings,
  mockStateManager,
  mockVault,
  setupMocks
} from '@fwk-ginko/__tests__/testUtils/transformerTestSetup';
import { ok } from 'neverthrow';
// src/frameworks/ginko/__tests__/ginkoEventTransformer.meta.test.ts
import { describe, expect, test, vi } from 'vitest';
import { GinkoState } from '../ginkoState';
import { transformSingleGinkoEvent } from '../transformer';
import type {
  GinkoSettings,
  RawGinkoEvent,
  TransformedGinkoEvent,
  TransformedMetaPayload
} from '../types';

describe('Ginko Transformer: Meta File Handling', () => {
  setupMocks(); // Apply common setup

  // Test Runner Helper (Adapted for Meta tests)
  async function runMetaTestCase(tc: any) {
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
      tc.rawEvent.type === 'modify'
      // Rename is not applicable to _meta files directly in these tests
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
        const actualPayload = actualEvent.payload as TransformedMetaPayload;
        const expectedPayload = expectedEvent.payload;

        // Compare arrays first
        if (
          'affectedNotes' in actualPayload &&
          'affectedNotes' in expectedPayload
        ) {
          expectArrayEquivalent(
            actualPayload.affectedNotes,
            expectedPayload.affectedNotes
          );
          delete actualPayload.affectedNotes;
          delete expectedPayload.affectedNotes;
        }
        if (
          'affectedNavigationFiles' in actualPayload &&
          'affectedNavigationFiles' in expectedPayload
        ) {
          expectArrayEquivalent(
            actualPayload.affectedNavigationFiles,
            expectedPayload.affectedNavigationFiles
          );
          delete actualPayload.affectedNavigationFiles;
          delete expectedPayload.affectedNavigationFiles;
        }
        // Add checks for oldAffectedNotes etc. if they exist in your types/logic
        if (
          'oldAffectedNotes' in actualPayload &&
          'oldAffectedNotes' in expectedPayload
        ) {
          expectArrayEquivalent(
            actualPayload.oldAffectedNotes,
            expectedPayload.oldAffectedNotes
          );
          delete actualPayload.oldAffectedNotes;
          delete expectedPayload.oldAffectedNotes;
        }
        if (
          'oldNavigationFiles' in actualPayload &&
          'oldNavigationFiles' in expectedPayload
        ) {
          expectArrayEquivalent(
            actualPayload.oldNavigationFiles,
            expectedPayload.oldNavigationFiles
          );
          delete actualPayload.oldNavigationFiles;
          delete expectedPayload.oldNavigationFiles;
        }

        // Compare the rest of the structure
        expect(actualEvent).toMatchObject(expectedEvent);
      }
    }
  }

  // --- Test Cases ---
  const metaTestCases = [
    // Case 1: Create meta with properties (multi-locale)
    {
      name: '[Meta] Create _meta with properties (multi-locale)',
      initialState: {
        // Existing notes/meta that might be affected or used for context
        sourceTargetMap: {
          'A/B/note1.md': 'content/en/ParentA/B/note1.md', // Affected by new meta in A/B
          'A/B/C/note2__de.md': 'content/de/ParentA/B/ChildC-DE/note2.md' // Affected by new meta in A/B
        },
        navigationTargetMap: {
          // Assume navigation files exist for subdirs
          'A/B/C/_meta.md': {
            en: 'content/en/ParentA/B/ChildC-EN/.navigation.json', // Affected by new meta in A/B
            de: 'content/de/ParentA/B/ChildC-DE/.navigation.json' // Affected by new meta in A/B
          }
        },
        registeredMeta: {
          // Existing meta structure
          A: {
            // Original Path
            sourcePath: 'A/_meta.md',
            slug: { default: 'ParentA' }, // Existing slug for parent
            properties: {}
          },
          'A/B/C': {
            // Original Path
            sourcePath: 'A/B/C/_meta.md',
            slug: { default: 'ChildC', en: 'ChildC-EN', de: 'ChildC-DE' }, // Existing slug for child
            properties: {}
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'A/B/_meta.md' } }, // Creating meta for A/B
      fileContent:
        '---\nslug: SlugB\nslug__en: SlugB-EN\nslug__de: SlugB-DE\ntitle: B Default\ntitle__en: B English\nshared: yes\n---\n',
      expectedTransformedEvents: [
        {
          type: 'create', // Event type reflects the file change
          vaultPath: 'A/B/_meta.md',
          metaFolder: 'A/B', // Indicates which folder this meta applies to
          rawContent:
            '---\nslug: SlugB\nslug__en: SlugB-EN\nslug__de: SlugB-DE\ntitle: B Default\ntitle__en: B English\nshared: yes\n---\n',
          payload: {
            type: 'meta', // Specific payload type for meta events
            newMetaInfo: {
              slug: { default: 'SlugB', en: 'SlugB-EN', de: 'SlugB-DE' },
              properties: {
                default: [{ title: 'B Default', shared: 'yes' }],
                en: [{ title: 'B English' }]
              }
            },
            // Meta slugs effective for the *folder this meta belongs to* (A/B)
            effectiveMetaSlugs: {
              A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } }
            },
            // List notes under A/B or its subdirectories that need reprocessing/moving
            affectedNotes: [
              {
                sourcePath: 'A/B/note1.md',
                targetPath: 'content/en/ParentA/B/note1.md'
              },
              {
                sourcePath: 'A/B/C/note2__de.md',
                targetPath: 'content/de/ParentA/B/ChildC-DE/note2.md'
              }
            ],
            // List navigation files for subdirs under A/B that need regeneration
            affectedNavigationFiles: [
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
                locale: 'en'
              },
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
                locale: 'de'
              }
            ]
          }
        }
      ]
    },

    // Case 2: Create meta with properties (single-locale)
    {
      name: '[Meta] Create _meta with properties (single-locale)',
      settingsOverride: { i18n: { multipleLocales: false } },
      initialState: {
        sourceTargetMap: {
          'A/B/note1.md': 'content/ParentA/B/note1.md' // Single-locale path
        },
        navigationTargetMap: {
          'A/B/C/_meta.md': {
            // Single-locale nav file
            default: 'content/ParentA/B/ChildC/.navigation.json'
          }
        },
        registeredMeta: {
          A: {
            sourcePath: 'A/_meta.md',
            slug: { default: 'ParentA' },
            properties: {}
          },
          'A/B/C': {
            sourcePath: 'A/B/C/_meta.md',
            slug: { default: 'ChildC' },
            properties: {}
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'A/B/_meta.md' } },
      fileContent: '---\nslug: SlugB\ntitle: B Title\n---\n',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/_meta.md',
          metaFolder: 'A/B',
          rawContent: '---\nslug: SlugB\ntitle: B Title\n---\n',
          payload: {
            type: 'meta',
            newMetaInfo: {
              slug: { default: 'SlugB' }, // Only default slug/props
              properties: { default: [{ title: 'B Title' }] }
            },
            effectiveMetaSlugs: {
              A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } }
            },
            affectedNotes: [
              {
                sourcePath: 'A/B/note1.md',
                targetPath: 'content/ParentA/B/note1.md'
              }
            ],
            affectedNavigationFiles: [
              // Only default locale nav file
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath: 'content/ParentA/B/ChildC/.navigation.json',
                locale: 'default'
              }
            ]
          }
        }
      ]
    },

    // Case 3: Modify meta - slug change only (multi-locale)
    {
      name: '[Meta] Modify _meta slug only (multi-locale)',
      initialState: {
        sourceTargetMap: {
          'A/B/note1.md': 'content/en/ParentX/U-en/note1.md' // Note under the modified meta dir
        },
        navigationTargetMap: {
          'A/B/_meta.md': {
            // Nav file for the modified meta dir itself
            en: 'content/en/ParentX/U-en/.navigation.json',
            de: 'content/de/ParentX/U-de/.navigation.json'
          },
          'A/B/C/_meta.md': {
            // Nav file for a subdir
            en: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
            de: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json'
          }
        },
        registeredMeta: {
          // Existing meta structure before modification
          A: {
            sourcePath: 'A/_meta.md',
            slug: { default: 'ParentX' },
            properties: {}
          },
          'A/B': {
            // The meta being modified
            sourcePath: 'A/B/_meta.md',
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: { default: [{ title: 'B Title' }] } // Props remain same
          },
          'A/B/C': {
            sourcePath: 'A/B/C/_meta.md',
            slug: { default: 'ChildP', en: 'ChildP-EN', de: 'ChildP-DE' },
            properties: {}
          }
        }
      },
      rawEvent: { type: 'modify', file: { path: 'A/B/_meta.md' } },
      fileContent: // Only slugs changed
        '---\nslug: V\nslug__en: V-en\nslug__de: V-de\ntitle: B Title\n---\n',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'A/B/_meta.md',
          metaFolder: 'A/B',
          rawContent:
            '---\nslug: V\nslug__en: V-en\nslug__de: V-de\ntitle: B Title\n---\n',
          payload: {
            type: 'meta',
            newMetaInfo: {
              // The updated meta info
              slug: { default: 'V', en: 'V-en', de: 'V-de' },
              properties: { default: [{ title: 'B Title' }] } // Ensure all locales
            },
            oldMetaInfo: {
              // The previous meta info (important for move detection)
              slug: { default: 'U', en: 'U-en', de: 'U-de' },
              properties: { default: [{ title: 'B Title' }] }
            },
            effectiveMetaSlugs: {
              // Meta effective for A/B itself
              A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
            },
            // Notes under A/B need moving/reprocessing
            affectedNotes: [
              {
                sourcePath: 'A/B/note1.md',
                targetPath: 'content/en/ParentX/U-en/note1.md'
              }
            ],
            // Nav files for A/B and its subdirs need regeneration/moving
            affectedNavigationFiles: [
              {
                sourcePath: 'A/B/_meta.md',
                targetPath: 'content/en/ParentX/U-en/.navigation.json',
                locale: 'en'
              },
              {
                sourcePath: 'A/B/_meta.md',
                targetPath: 'content/de/ParentX/U-de/.navigation.json',
                locale: 'de'
              },
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath:
                  'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
                locale: 'en'
              },
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath:
                  'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
                locale: 'de'
              }
            ]
            // Potentially add oldAffectedNotes, oldNavigationFiles if structure changed drastically
          }
        }
      ]
    },

    // Case 4: Delete meta with properties (multi-locale)
    {
      name: '[Meta] Delete _meta with properties (multi-locale)',
      initialState: {
        // State before deletion
        sourceTargetMap: {
          'A/B/note1.md': 'content/en/ParentX/U-en/note1.md' // Note under deleted meta dir
        },
        navigationTargetMap: {
          'A/B/_meta.md': {
            // Nav file for the dir whose meta is deleted
            en: 'content/en/ParentX/U-en/.navigation.json',
            de: 'content/de/ParentX/U-de/.navigation.json'
          },
          'A/B/C/_meta.md': {
            // Nav file for subdir
            en: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
            de: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json'
          }
        },
        registeredMeta: {
          A: {
            sourcePath: 'A/_meta.md',
            slug: { default: 'ParentX' },
            properties: {}
          },
          'A/B': {
            // The meta being deleted
            sourcePath: 'A/B/_meta.md',
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: {
              default: [{ title: 'B Section' }],
              en: [{ nav: 'true' }],
              de: [] // Ensure all locales
            }
          },
          'A/B/C': {
            sourcePath: 'A/B/C/_meta.md',
            slug: { default: 'ChildP', en: 'ChildP-EN', de: 'ChildP-DE' },
            properties: {}
          }
        }
      },
      rawEvent: { type: 'delete', file: { path: 'A/B/_meta.md' } },
      fileContent: '', // No content for delete
      expectedTransformedEvents: [
        {
          type: 'delete',
          vaultPath: 'A/B/_meta.md',
          metaFolder: 'A/B',
          payload: {
            type: 'meta',
            removedMetaInfo: {
              // The meta info that was removed
              slug: { default: 'U', en: 'U-en', de: 'U-de' },
              properties: {
                default: [{ title: 'B Section' }],
                en: [{ nav: 'true' }],
                de: []
              }
            },
            effectiveMetaSlugs: {
              // Meta effective for A/B *before* deletion
              A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
            },
            // Notes under A/B need moving/reprocessing as path structure changes
            affectedNotes: [
              {
                sourcePath: 'A/B/note1.md',
                targetPath: 'content/en/ParentX/U-en/note1.md'
              }
            ],
            // Nav files for A/B and subdirs need regeneration/moving
            affectedNavigationFiles: [
              // Target paths reflect state *before* deletion, used to locate files for update/delete
              {
                sourcePath: 'A/B/_meta.md',
                targetPath: 'content/en/ParentX/U-en/.navigation.json',
                locale: 'en'
              },
              {
                sourcePath: 'A/B/_meta.md',
                targetPath: 'content/de/ParentX/U-de/.navigation.json',
                locale: 'de'
              },
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath:
                  'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
                locale: 'en'
              },
              {
                sourcePath: 'A/B/C/_meta.md',
                targetPath:
                  'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
                locale: 'de'
              }
            ]
          }
        }
      ]
    }
  ];

  // Run test cases
  metaTestCases.forEach((tc) => test(tc.name, async () => runMetaTestCase(tc)));
});
