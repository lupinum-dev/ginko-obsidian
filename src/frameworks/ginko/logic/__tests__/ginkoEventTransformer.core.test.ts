import { expectArrayEquivalent } from '@fwk-ginko/__tests__/testUtils/comparisonHelpers';
import {
  createTestState,
  defaultSettings,
  mockStateManager,
  mockVault,
  setupMocks
} from '@fwk-ginko/__tests__/testUtils/transformerTestSetup';
import { ok } from 'neverthrow';
// src/frameworks/ginko/__tests__/ginkoEventTransformer.core.test.ts
import { describe, expect, test, vi } from 'vitest';
import { GinkoState } from '../ginkoState';
import { transformSingleGinkoEvent } from '../transformer';
import type {
  GinkoSettings,
  RawGinkoEvent,
  TransformedGinkoEvent
} from '../types';
import { toUID } from '../utils/uid'; // Keep if needed for specific core tests, maybe not

describe('Ginko Transformer: Core Operations', () => {
  setupMocks(); // Apply common setup

  // Test Runner Helper (Adapted for Core/Asset/Link tests)
  async function runCoreTestCase(tc: any) {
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

        // Handle arrays that need order-insensitive comparison first
        if (
          'assetReferences' in (actualEvent.payload ?? {}) &&
          'assetReferences' in (expectedEvent.payload ?? {})
        ) {
          expectArrayEquivalent(
            (actualEvent.payload as any).assetReferences,
            (expectedEvent.payload as any).assetReferences
          );
          // Delete compared arrays so matchObject doesn't compare them again (order matters there)
          delete (actualEvent.payload as any).assetReferences;
          delete (expectedEvent.payload as any).assetReferences;
        }
        // Compare effectiveMetaSlugs directly (order matters for keys)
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
  const coreTestCases = [
    // Case 2: Create note with numberal prefix, no image (single locale)
    {
      name: '[Core] Create note with numberal prefix no image (single locale)',
      settingsOverride: { i18n: { multipleLocales: false } },
      initialState: {}, // Use default empty state
      rawEvent: { type: 'create', file: { path: 'A/B/C/1.example__de.md' } },
      fileContent: '---\ntitle: Title\n---\n# Example',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/1.example__de.md',
          rawContent: '---\ntitle: Title\n---\n# Example',
          payload: {
            cleanPath: 'A/B/C/001.example__de.md', // locale suffix kept in single-locale mode
            metadata: { title: 'Title' },
            content: `# Example`,
            // No locale field expected in single-locale mode
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 3: Create note with numberal prefix and locale (num base 2)
    {
      name: '[Core] Create note with numberal prefix and locale (num base 2)',
      settingsOverride: { numberalPrefixBase: 2 },
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'A/B/C/1.example__de.md' } },
      fileContent: '---\ntitle: Title\n---\n# Example',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/1.example__de.md',
          rawContent: '---\ntitle: Title\n---\n# Example',
          payload: {
            cleanPath: 'A/B/C/01.example.md', // locale suffix removed in multi-locale
            metadata: { title: 'Title' },
            content: `# Example`,
            locale: 'de',
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 9: Create note with _meta file influence (multi-locale)
    {
      name: '[Core] Create note with meta influence (multi-locale)',
      initialState: {
        registeredMeta: {
          'A/B': {
            sourcePath: 'A/B/_meta.md',
            slug: { default: 'Y', en: 'Y-en' }, // Added locale specific slug
            properties: { default: [], en: [{ someProp: 'abc' }] }
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'A/B/meta-influence.md' } }, // Default locale (en)
      fileContent: '# Meta Test',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/meta-influence.md',
          rawContent: '# Meta Test',
          payload: {
            metadata: {},
            cleanPath: 'A/B/meta-influence.md',
            content: '# Meta Test',
            locale: 'en',
            effectiveMetaSlugs: {
              // Should contain relevant meta for the note's path
              'A/B': {
                sourcePath: 'A/B/_meta.md',
                slug: { default: 'Y', en: 'Y-en' }
              }
            },
            assetReferences: []
          }
        }
      ]
    },

    // Case 10: Create note with _meta file influence (single-locale)
    {
      name: '[Core] Create note with meta influence (single-locale)',
      settingsOverride: { i18n: { multipleLocales: false } },
      initialState: {
        registeredMeta: {
          'A/B': {
            sourcePath: 'A/B/_meta.md',
            slug: { default: 'X' }, // Only default matters here
            properties: { default: [{ singleProp: true }] }
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'A/B/meta-influence.md' } },
      fileContent: '# Meta Test',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/meta-influence.md',
          rawContent: '# Meta Test',
          payload: {
            cleanPath: 'A/B/meta-influence.md',
            metadata: {},
            content: '# Meta Test',
            // No locale field
            effectiveMetaSlugs: {
              'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'X' } }
            },
            assetReferences: []
          }
        }
      ]
    },

    // Case 11: Create note with specific locale
    {
      name: '[Core] Create note with specific locale',
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'A/B/C/example__de.md' } },
      fileContent: '---\ntitle: German Example\n---\n# German Example',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/C/example__de.md',
          rawContent: '---\ntitle: German Example\n---\n# German Example',
          payload: {
            metadata: { title: 'German Example' },
            cleanPath: 'A/B/C/example.md',
            content: '# German Example',
            locale: 'de',
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 12: Create note in root directory (single locale)
    {
      name: '[Core] Create note in root directory (single locale)',
      settingsOverride: { i18n: { multipleLocales: false } },
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'root-note.md' } },
      fileContent: '---\ntitle: Root Note\n---\n# In the Root',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'root-note.md',
          rawContent: '---\ntitle: Root Note\n---\n# In the Root',
          payload: {
            cleanPath: 'root-note.md',
            metadata: { title: 'Root Note' },
            content: `# In the Root`,
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 13: Create note with unsupported locale suffix
    {
      name: '[Core] Create note with unsupported locale suffix',
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'A/B/unsupported__fr.md' } },
      fileContent: '# French Content?',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/unsupported__fr.md',
          rawContent: '# French Content?',
          payload: {
            cleanPath: 'A/B/unsupported__fr.md', // Suffix kept as it's not a configured locale
            metadata: {},
            content: '# French Content?',
            locale: 'en', // Falls back to default
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 14: Rename note into a folder with meta
    {
      name: '[Core] Rename note into folder with meta',
      initialState: {
        sourceTargetMap: {
          'old-place/move-me.md': 'content/en/old-place/move-me.md' // Example target path
        },
        registeredMeta: {
          'new-place': {
            sourcePath: 'new-place/_meta.md',
            slug: { default: 'X', en: 'X-EN' },
            properties: {}
          }
        }
      },
      rawEvent: {
        type: 'rename',
        file: {
          path: 'new-place/moved-note.md',
          oldPath: 'old-place/move-me.md'
        }
      },
      fileContent: '# Moved Content',
      expectedTransformedEvents: [
        {
          type: 'rename',
          vaultPath: 'new-place/moved-note.md',
          oldVaultPath: 'old-place/move-me.md',
          rawContent: '# Moved Content',
          payload: {
            cleanPath: 'new-place/moved-note.md',
            metadata: {},
            content: '# Moved Content',
            locale: 'en',
            oldTargetPath: 'content/en/old-place/move-me.md', // Retrieved from state
            effectiveMetaSlugs: {
              'new-place': {
                sourcePath: 'new-place/_meta.md',
                slug: { default: 'X', en: 'X-EN' }
                // properties field might not be needed here, just slug for pathing
              }
            },
            assetReferences: [] // Assume no assets for this core test
          }
        }
      ]
    },

    // Case 15: Create note with only frontmatter (single locale)
    {
      name: '[Core] Create note with only frontmatter (single locale)',
      settingsOverride: { i18n: { multipleLocales: false } },
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'A/only-fm.md' } },
      fileContent: '---\ntitle: Only Frontmatter\nvalue: 123\n---\n',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/only-fm.md',
          rawContent: '---\ntitle: Only Frontmatter\nvalue: 123\n---\n',
          payload: {
            cleanPath: 'A/only-fm.md',
            metadata: { title: 'Only Frontmatter', value: 123 },
            content: '', // Empty content
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },
    // Case 18: Create note with specific locale in Colocation with folder IDs (Multi-Locale)
    {
      name: '[Core] Create note with specific locale in Colocation with folder IDs (Multi-Locale)',
      settingsOverride: {
        colocationFolderIds: true,
        numberalPrefixBase: 3 // Ensure consistent prefix padding
      },
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/1.C%20- gg346j+/example__de.md' }
      },
      fileContent: '---\ntitle: German Example\n---\n# German Example',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/1.C%20- gg346j+/example__de.md',
          rawContent: '---\ntitle: German Example\n---\n# German Example',
          payload: {
            metadata: { title: 'German Example', colocationFolderId: 'gg346j' },
            // Path: Decoded, Num prefix padded, Colocation ID added, Locale removed
            cleanPath: 'A/B/001.example-gg346j.md',
            content: '# German Example',
            locale: 'de',
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 19: Create note with specific locale in Colocation with folder IDs (Single Locale Mode)
    {
      name: '[Core] Create note with specific locale in Colocation with folder IDs (Single Locale Mode)',
      settingsOverride: {
        colocationFolderIds: true,
        numberalPrefixBase: 3, // Ensure consistent prefix padding
        i18n: { multipleLocales: false } // Single locale mode
      },
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/1.C%20- gg346j+/example__de.md' }
      },
      fileContent:
        '---\ntitle: German Example Single\n---\n# German Example Single',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/1.C%20- gg346j+/example__de.md',
          rawContent:
            '---\ntitle: German Example Single\n---\n# German Example Single',
          payload: {
            metadata: {
              title: 'German Example Single',
              colocationFolderId: 'gg346j'
            },
            // Path: Decoded, Num prefix padded, Locale suffix PRESERVED, Colocation ID added
            cleanPath: 'A/B/001.example__de-gg346j.md',
            content: '# German Example Single',
            // No locale field in single-locale mode
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case 20: Create note with specific locale in Colocation folder (Colocation IDs Disabled)
    {
      name: '[Core] Create note with specific locale in Colocation folder (Colocation IDs Disabled)',
      settingsOverride: {
        colocationFolderIds: false, // Explicitly disable
        numberalPrefixBase: 3 // Ensure consistent prefix padding
      },
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'A/B/1.C%20- gg346j+/example__de.md' }
      },
      fileContent:
        '---\ntitle: German Example No ID\n---\n# German Example No ID',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/B/1.C%20- gg346j+/example__de.md',
          rawContent:
            '---\ntitle: German Example No ID\n---\n# German Example No ID',
          payload: {
            metadata: { title: 'German Example No ID' },
            // Path: Decoded, Num prefix padded, Colocation ID ignored, Locale removed
            cleanPath: 'A/B/001.example.md',
            content: '# German Example No ID',
            locale: 'de',
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    },

    // Case: Basic Delete (to ensure payload structure is tested)
    {
      name: '[Core] Delete note',
      initialState: {
        sourceTargetMap: { 'A/B/delete-me.md': 'content/en/a/b/delete-me.md' }
      },
      rawEvent: { type: 'delete', file: { path: 'A/B/delete-me.md' } },
      fileContent: '', // Not read for delete
      expectedTransformedEvents: [
        {
          type: 'delete',
          vaultPath: 'A/B/delete-me.md',
          payload: {
            targetPathToDelete: 'content/en/a/b/delete-me.md',
            locale: 'en',
            assetReferences: [] // Assume no assets for core test
          }
        }
      ]
    },
    // Case: Basic Modify (No asset changes)
    {
      name: '[Core] Modify note content and metadata',
      initialState: {
        sourceTargetMap: { 'A/B/modify-me.md': 'content/en/a/b/modify-me.md' }
      },
      rawEvent: { type: 'modify', file: { path: 'A/B/modify-me.md' } },
      fileContent: '---\ntitle: New Title\n---\n# New Content',
      expectedTransformedEvents: [
        {
          type: 'modify',
          vaultPath: 'A/B/modify-me.md',
          rawContent: '---\ntitle: New Title\n---\n# New Content',
          payload: {
            cleanPath: 'A/B/modify-me.md', // Path doesn't change on modify typically
            metadata: { title: 'New Title' },
            content: '# New Content',
            locale: 'en',
            effectiveMetaSlugs: {},
            assetReferences: [] // No asset changes expected
          }
        }
      ]
    },

    // Case 27: Create note with complex frontmatter ✅ (Focus: YAML handling)
    {
      name: '[Core] Create note with complex frontmatter',
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'A/complex-frontmatter.md' } },
      fileContent: `---
title: Complex YAML Example
region:
  - Annapurna Conservation Area
  - North-Central Nepal
length-min: "18"
length-max: "22"
difficulty:
  - medium
  - technical
highest_point: "5560"
accommodation:
  - Teahouses/Lodges
  - Camping (occasional)
permits:
  - Annapurna Conservation Area Permit (ACAP)
  - Trekkers' Information Management System (TIMS) Card
description: This is a multi-line
  description that spans
  several lines.
highlight: 
published: true
geo:
  lat: 28.5961
  long: 83.9612
tags:
  - trekking
  - mountains
  - nepal
---

# Test Content`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'A/complex-frontmatter.md',
          rawContent: `---
title: Complex YAML Example
region:
  - Annapurna Conservation Area
  - North-Central Nepal
length-min: "18"
length-max: "22"
difficulty:
  - medium
  - technical
highest_point: "5560"
accommodation:
  - Teahouses/Lodges
  - Camping (occasional)
permits:
  - Annapurna Conservation Area Permit (ACAP)
  - Trekkers' Information Management System (TIMS) Card
description: This is a multi-line
  description that spans
  several lines.
highlight: 
published: true
geo:
  lat: 28.5961
  long: 83.9612
tags:
  - trekking
  - mountains
  - nepal
---

# Test Content`,
          payload: {
            cleanPath: 'A/complex-frontmatter.md',
            metadata: {
              title: 'Complex YAML Example',
              region: ['Annapurna Conservation Area', 'North-Central Nepal'],
              'length-min': '18',
              'length-max': '22',
              difficulty: ['medium', 'technical'],
              highest_point: '5560',
              accommodation: ['Teahouses/Lodges', 'Camping (occasional)'],
              permits: [
                'Annapurna Conservation Area Permit (ACAP)',
                "Trekkers' Information Management System (TIMS) Card"
              ],
              description:
                'This is a multi-line description that spans several lines.',
              highlight: null,
              published: true,
              geo: { lat: 28.5961, long: 83.9612 },
              tags: ['trekking', 'mountains', 'nepal']
            },
            content: '\n# Test Content',
            effectiveMetaSlugs: {},
            assetReferences: []
          }
        }
      ]
    }
  ];

  // Run test cases
  coreTestCases.forEach((tc) => test(tc.name, async () => runCoreTestCase(tc)));
});
