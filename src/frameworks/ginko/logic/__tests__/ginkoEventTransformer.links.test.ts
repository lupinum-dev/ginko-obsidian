import { expectArrayEquivalent } from '@fwk-ginko/__tests__/testUtils/comparisonHelpers';
import {
  createTestState,
  defaultSettings,
  mockStateManager,
  mockVault,
  setupMocks
} from '@fwk-ginko/__tests__/testUtils/transformerTestSetup';
import { ok } from 'neverthrow';
// src/frameworks/ginko/__tests__/ginkoEventTransformer.links.test.ts
import { describe, expect, test, vi } from 'vitest';
import { GinkoState } from '../ginkoState';
import { transformSingleGinkoEvent } from '../transformer';
import type {
  GinkoSettings,
  RawGinkoEvent,
  TransformedGinkoEvent
} from '../types';
import { toUID } from '../utils/uid'; // Needed for asset path generation if assets appear in link tests

describe('Ginko Transformer: Link Resolution', () => {
  setupMocks(); // Apply common setup

  // Test Runner Helper (Adapted for Core/Asset/Link tests)
  async function runLinkTestCase(tc: any) {
    // Create a custom settings object if needed
    const testSettings = JSON.parse(JSON.stringify(defaultSettings)); // Deep clone
    if (tc.settingsOverride) {
      Object.entries(tc.settingsOverride).forEach(([key, value]) => {
        if (key === 'i18n' && typeof value === 'object' && value !== null) {
          testSettings.i18n = { ...testSettings.i18n, ...value };
        } else if (
          key === 'contentCollections' &&
          typeof value === 'object' &&
          value !== null
        ) {
          // Merge content collections instead of overwriting
          testSettings.contentCollections = {
            ...testSettings.contentCollections,
            ...value
          };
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
      mockVault.read.mockReset();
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
  const linkTestCases = [
    // Case 21: Link to file within a Content Collection path
    {
      name: '[Links] Link to file within a Content Collection path',
      // Settings define content collection 'lectures' mapping to 'user/lectures' (in defaultSettings)
      settingsOverride: {}, // Rely on default settings
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/linking-note.md' } // Source note is 'en' default locale
      },
      fileContent:
        '---\ntitle: Linking Note\n---\n# Links\n\nLink to lecture: [Topic 1](lectures/1.%20Intro/slides__en.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/linking-note.md',
          rawContent:
            '---\ntitle: Linking Note\n---\n# Links\n\nLink to lecture: [Topic 1](lectures/1.%20Intro/slides__en.md)',
          payload: {
            cleanPath: 'notes/linking-note.md',
            metadata: { title: 'Linking Note' },
            // Link Path Transformation:
            // 1. Raw: lectures/1. Intro/slides__en.md
            // 2. Decoded: lectures/1. Intro/slides__en.md
            // 3. Cleaned (isLink): lectures/intro/slides.md (Num prefix removed, locale removed, sanitized)
            // 4. Resolved:
            //    - 'lectures' segment -> Use 'lectures' collection override for 'en' locale -> 'user/lectures'
            //    - Path becomes: user/lectures/intro/slides.md
            // 5. Extension removed -> user/lectures/intro/slides
            content: `# Links\n\nLink to lecture: [Topic 1](user/lectures/intro/slides)`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 22: Link to file affected by Content Collection and Meta Slug
    {
      name: '[Links] Link to file affected by Content Collection and Meta Slug',
      settingsOverride: {
        colocationFolderIds: true // Enable colocation ID processing for this test
        // Ensure 'courses' collection is defined (added to default setup)
      },
      initialState: {
        registeredMeta: {
          // Meta slug for the directory containing the linked note
          'courses/CS101': {
            // Use ORIGINAL path structure for meta keys
            sourcePath: 'courses/CS101/_meta.md',
            slug: { default: 'computer-science-101', en: 'cs-101-en' }, // Meta slug override
            properties: {}
          }
        }
      },
      rawEvent: {
        type: 'create',
        file: { path: 'notes/study-plan.md' } // Source note 'en' locale
      },
      fileContent:
        '---\ntitle: Study Plan\n---\n# Plan\n\nSee details in [Week 1 Notes](courses/CS101/Week%201%20-%20w1id+/notes.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/study-plan.md',
          rawContent:
            '---\ntitle: Study Plan\n---\n# Plan\n\nSee details in [Week 1 Notes](courses/CS101/Week%201%20-%20w1id+/notes.md)',
          payload: {
            cleanPath: 'notes/study-plan.md',
            metadata: { title: 'Study Plan' },
            // Link Path Transformation:
            // 1. Raw: courses/CS101/Week 1 - w1id+/notes.md
            // 2. Decoded: courses/CS101/Week 1 - w1id+/notes.md
            // 3. Cleaned (isLink): courses/cs101/notes-w1id.md (Colocation handled, sanitized)
            // 4. Resolved:
            //    - 'courses' -> Use 'courses' collection override for 'en' -> 'academic/courses'
            //    - 'cs101' -> Meta found for 'courses/CS101', use 'en' slug -> 'cs-101-en'
            //    - Path becomes: academic/courses/cs-101-en/notes-w1id.md
            // 5. Extension removed -> academic/courses/cs-101-en/notes-w1id
            content: `# Plan\n\nSee details in [Week 1 Notes](academic/courses/cs-101-en/notes-w1id)`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 23: Link affected by nested meta slugs
    {
      name: '[Links] Link affected by nested meta slugs',
      initialState: {
        registeredMeta: {
          folderA: {
            // Original path segment
            sourcePath: 'folderA/_meta.md',
            slug: { default: 'slug-a', en: 'slug-a-en' },
            properties: {}
          },
          'folderA/folderB': {
            // Original path segment
            sourcePath: 'folderA/folderB/_meta.md',
            slug: { default: 'slug-b', de: 'slug-b-de' }, // No 'en' slug for B
            properties: {}
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } }, // Source 'en'
      fileContent:
        '---\ntitle: Nested Meta Link\n---\n# Link\n\n[Nested Target](folderA/folderB/1.target__en.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Nested Meta Link\n---\n# Link\n\n[Nested Target](folderA/folderB/1.target__en.md)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Nested Meta Link' },
            // Link Path Transformation:
            // 1. Raw: folderA/folderB/1.target__en.md
            // 2. Decoded: folderA/folderB/1.target__en.md
            // 3. Cleaned (isLink): foldera/folderb/target.md (Prefix removed, locale removed, sanitized)
            // 4. Resolved:
            //    - 'foldera' -> Meta 'folderA', use 'en' slug -> 'slug-a-en'
            //    - 'folderb' -> Meta 'folderA/folderB', no 'en' slug, use 'default' -> 'slug-b'
            //    - Path becomes: slug-a-en/slug-b/target.md
            // 5. Extension removed -> slug-a-en/slug-b/target
            content: '# Link\n\n[Nested Target](slug-a-en/slug-b/target)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 24: Link affected by Collection override only
    {
      name: '[Links] Link affected by Collection override only',
      settingsOverride: {
        // collection 'collX' added to default setup
      },
      initialState: {}, // No relevant meta
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } }, // Source 'en'
      fileContent:
        '---\ntitle: Collection Only Link\n---\n# Link\n\n[Collected Item](collX/sub/item.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Collection Only Link\n---\n# Link\n\n[Collected Item](collX/sub/item.md)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Collection Only Link' },
            // Link Path Transformation:
            // 1. Raw: collX/sub/item.md
            // 2. Decoded: collX/sub/item.md
            // 3. Cleaned (isLink): collx/sub/item.md
            // 4. Resolved:
            //    - 'collx' -> Use 'collX' collection override for 'en' (defaults) -> 'collected-items'
            //    - Path becomes: collected-items/sub/item.md
            // 5. Extension removed -> collected-items/sub/item
            content: '# Link\n\n[Collected Item](collected-items/sub/item)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 25: Link with locale suffix targeting different locale slug
    {
      name: '[Links] Link with locale suffix targeting different locale slug',
      initialState: {
        registeredMeta: {
          'path/to': {
            // Meta for the target directory (original path)
            sourcePath: 'path/to/_meta.md',
            slug: { default: 'the-path', de: 'der-pfad' }, // Slugs for default and 'de'
            properties: {}
          }
        }
      },
      // Source note is created without locale suffix -> defaults to 'en'
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } },
      fileContent:
        '---\ntitle: Locale Link Test\n---\n# Link\n\n[German Link Target](path/to/german-target__de.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Locale Link Test\n---\n# Link\n\n[German Link Target](path/to/german-target__de.md)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Locale Link Test' },
            // Link Path Transformation:
            // 1. Raw: path/to/german-target__de.md
            // 2. Decoded: path/to/german-target__de.md
            // 3. Cleaned (isLink): path/to/german-target.md (locale removed)
            // 4. Resolved (using source locale 'en'):
            //    - 'path' -> No meta/collection.
            //    - 'to' -> Meta found for 'path/to', use 'en' lookup -> no 'en' slug, use 'default' -> 'the-path'
            //    - Path becomes: path/the-path/german-target.md
            // 5. Extension removed -> path/the-path/german-target
            content:
              '# Link\n\n[German Link Target](path/the-path/german-target)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 26: Single-locale mode with overrides
    {
      name: '[Links] Single-locale mode with overrides',
      settingsOverride: {
        i18n: { multipleLocales: false } // Single locale mode
        // collection 'collY' added to default setup
      },
      initialState: {
        registeredMeta: {
          'collY/metaZ': {
            // Original path
            sourcePath: 'collY/metaZ/_meta.md',
            slug: { default: 'single-meta' }, // Only default slug matters
            properties: {}
          }
        }
      },
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } }, // No locale on source
      fileContent:
        '---\ntitle: Single Locale Overrides\n---\n# Link\n\n[Single Target](collY/metaZ/stuff.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Single Locale Overrides\n---\n# Link\n\n[Single Target](collY/metaZ/stuff.md)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Single Locale Overrides' },
            // Link Path Transformation:
            // 1. Raw: collY/metaZ/stuff.md
            // 2. Decoded: collY/metaZ/stuff.md
            // 3. Cleaned (isLink): colly/metaz/stuff.md
            // 4. Resolved (using 'default' locale implicitly):
            //    - 'colly' -> Use 'collY' collection override ('default') -> 'single-coll'
            //    - 'metaz' -> Meta found for 'collY/metaZ', use 'default' slug -> 'single-meta'
            //    - Path becomes: single-coll/single-meta/stuff.md
            // 5. Extension removed -> single-coll/single-meta/stuff
            content: '# Link\n\n[Single Target](single-coll/single-meta/stuff)',
            // No locale field
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },

    // Case 27: Link to root file
    {
      name: '[Links] Link to root file',
      initialState: {},
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } }, // Source 'en'
      fileContent:
        '---\ntitle: Root Link\n---\n# Link\n\n[Root Target](root-file.md)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Root Link\n---\n# Link\n\n[Root Target](root-file.md)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Root Link' },
            // Link Path Transformation:
            // 1. Raw: root-file.md
            // 2. Cleaned (isLink): root-file.md
            // 3. Resolved: No collection/meta -> root-file.md
            // 4. Extension removed -> root-file
            content: '# Link\n\n[Root Target](root-file)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 28: Complex link with collection, meta, colocation, locale, and anchor
    {
      name: '[Links] Complex link with collection, meta, colocation folder (ID disabled), locale, and anchor',
      settingsOverride: {
        colocationFolderIds: false // Ensure default or explicitly set
      },
      initialState: {
        registeredMeta: {
          // NOTE: Meta source path uses ORIGINAL structure before cleaning
          'lectures/KT2025/09.Digitale Modulation': {
            // Original Path
            sourcePath: 'lectures/KT2025/09.Digitale Modulation/_meta.md',
            slug: { default: 'digital-modulation', de: 'digitale-modulation' }, // Slug override for this segment
            properties: {}
          }
        }
      },
      // Source note is 'en' locale
      rawEvent: { type: 'create', file: { path: 'linking-note.md' } },
      fileContent:
        '---\ntitle: Complex Link Test\n---\n# Link\n\n[Das optimale Übertragungssystem](lectures/KT2025/09.Digitale%20Modulation/1.%20Digitale%20Modulation%20eines%20Sinustr%C3%A4gers%20-%20b208eef6+/1.Digitale-modulation-eines-sinustragers__de.md#Das%20optimale%20%C3%9Cbertragungssystem)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'linking-note.md',
          rawContent:
            '---\ntitle: Complex Link Test\n---\n# Link\n\n[Das optimale Übertragungssystem](lectures/KT2025/09.Digitale%20Modulation/1.%20Digitale%20Modulation%20eines%20Sinustr%C3%A4gers%20-%20b208eef6+/1.Digitale-modulation-eines-sinustragers__de.md#Das%20optimale%20%C3%9Cbertragungssystem)',
          payload: {
            cleanPath: 'linking-note.md',
            metadata: { title: 'Complex Link Test' },
            // Link Path Transformation:
            // 1. Raw: lectures/KT2025/09.Digitale Modulation/1. Digitale Modulation eines Sinusträgers - b208eef6+/1.Digitale-modulation-eines-sinustragers__de.md#Das optimale Übertragungssystem
            // 2. Decoded: lectures/KT2025/09.Digitale Modulation/1. Digitale Modulation eines Sinusträgers - b208eef6+/1.Digitale-modulation-eines-sinustragers__de.md#Das optimale Übertragungssystem
            // 3. Cleaned (isLink): lectures/kt2025/09.digitale-modulation/digitale-modulation-eines-sinustragers.md (Num prefix removed, colocation ID *ignored*, locale removed, file prefix removed, sanitized)
            // 4. Anchor extracted & slugified: #das-optimale-ubertragungssystem
            // 5. Resolved (using source locale 'en'):
            //    - 'lectures' -> Use 'lectures' collection override ('en' default) -> 'user/lectures'
            //    - 'kt2025' -> No meta.
            //    - '09.digitale-modulation' -> Meta found for 'lectures/KT2025/09.Digitale Modulation', use 'en' lookup (default) -> 'digital-modulation'
            //    - Path becomes: user/lectures/kt2025/digital-modulation/digitale-modulation-eines-sinustragers.md
            // 6. Extension removed -> user/lectures/kt2025/digital-modulation/digitale-modulation-eines-sinustragers
            // 7. Append slugified anchor
            content:
              '# Link\n\n[Das optimale Übertragungssystem](user/lectures/kt2025/digital-modulation/digitale-modulation-eines-sinustragers#das-optimale-ubertragungssystem)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 30: Links in various code blocks (Detection check)
    {
      name: '[Links] Links in various code blocks (Detection check)',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-links-variants.md' }
      },
      fileContent: `---\ntitle: Links in Code Blocks Variants\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThis link should NOT be processed (fenced, no language):\n\`\`\`\n[Fenced Link No Lang](folder/fenced-no-lang.md)\n\`\`\`\n\nThis link should NOT be processed (fenced, with language):\n\`\`\`js\n[Fenced Link Lang](folder/fenced-lang.md)\n\`\`\`\n\nThis link should NOT be processed (indented):\n    [Indented Link](folder/indented-link.md)\n\nThis link should NOT be processed (inline): \`[Inline Link](folder/inline-link.md)\`\n\nThis link with anchor should be processed:\n[Real Link with Anchor](folder/real-link.md#section-one)\n\nInline code link \`[Inline Link Anchor](folder/inline-link.md#section-two)\` should not process.\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-links-variants.md',
          rawContent: `---\ntitle: Links in Code Blocks Variants\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThis link should NOT be processed (fenced, no language):\n\`\`\`\n[Fenced Link No Lang](folder/fenced-no-lang.md)\n\`\`\`\n\nThis link should NOT be processed (fenced, with language):\n\`\`\`js\n[Fenced Link Lang](folder/fenced-lang.md)\n\`\`\`\n\nThis link should NOT be processed (indented):\n    [Indented Link](folder/indented-link.md)\n\nThis link should NOT be processed (inline): \`[Inline Link](folder/inline-link.md)\`\n\nThis link with anchor should be processed:\n[Real Link with Anchor](folder/real-link.md#section-one)\n\nInline code link \`[Inline Link Anchor](folder/inline-link.md#section-two)\` should not process.\n`,
          payload: {
            cleanPath: 'notes/code-block-links-variants.md',
            metadata: { title: 'Links in Code Blocks Variants' },
            // Links processed: folder/real-link, folder/real-link#section-one
            content: `# Test\n\nThis link should be processed:\n[Real Link](folder/real-link)\n\nThis link should NOT be processed (fenced, no language):\n\`\`\`\n[Fenced Link No Lang](folder/fenced-no-lang.md)\n\`\`\`\n\nThis link should NOT be processed (fenced, with language):\n\`\`\`js\n[Fenced Link Lang](folder/fenced-lang.md)\n\`\`\`\n\nThis link should NOT be processed (indented):\n    [Indented Link](folder/indented-link.md)\n\nThis link should NOT be processed (inline): \`[Inline Link](folder/inline-link.md)\`\n\nThis link with anchor should be processed:\n[Real Link with Anchor](folder/real-link#section-one)\n\nInline code link \`[Inline Link Anchor](folder/inline-link.md#section-two)\` should not process.\n`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 31: External and Custom Protocol Links (Ignored)
    {
      name: '[Links] External and Custom Protocol Links are ignored',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/external-links-test.md' }
      },
      fileContent: `---\ntitle: External Links Test\n---\n# Links\n\nInternal link (should process):\n[Internal Link](folder/internal.md)\n\nExternal link (should ignore):\n[Example Site](https://example.com)\n\nCustom protocol links (should ignore):\n[My App Item](myapp://item/ABC123XYZ)\n[Another App Link](anotherapp://action?param=value&id=456)\n\nInside inline code (should ignore all):\n\`[Internal Inline](folder/internal-inline.md)\`\n\`[Example Inline](https://example.com/inline)\`\n\`[My App Inline](myapp://item/inline)\`\n\nInside fenced code (should ignore all):\n\`\`\`\n[Internal Fenced](folder/internal-fenced.md)\n[Example Fenced](https://example.com/fenced)\n[Another App Fenced](anotherapp://action?id=789)\n\`\`\`\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/external-links-test.md',
          rawContent: `---\ntitle: External Links Test\n---\n# Links\n\nInternal link (should process):\n[Internal Link](folder/internal.md)\n\nExternal link (should ignore):\n[Example Site](https://example.com)\n\nCustom protocol links (should ignore):\n[My App Item](myapp://item/ABC123XYZ)\n[Another App Link](anotherapp://action?param=value&id=456)\n\nInside inline code (should ignore all):\n\`[Internal Inline](folder/internal-inline.md)\`\n\`[Example Inline](https://example.com/inline)\`\n\`[My App Inline](myapp://item/inline)\`\n\nInside fenced code (should ignore all):\n\`\`\`\n[Internal Fenced](folder/internal-fenced.md)\n[Example Fenced](https://example.com/fenced)\n[Another App Fenced](anotherapp://action?id=789)\n\`\`\`\n`,
          payload: {
            cleanPath: 'notes/external-links-test.md',
            metadata: { title: 'External Links Test' },
            // Only internal link processed
            content: `# Links\n\nInternal link (should process):\n[Internal Link](folder/internal)\n\nExternal link (should ignore):\n[Example Site](https://example.com)\n\nCustom protocol links (should ignore):\n[My App Item](myapp://item/ABC123XYZ)\n[Another App Link](anotherapp://action?param=value&id=456)\n\nInside inline code (should ignore all):\n\`[Internal Inline](folder/internal-inline.md)\`\n\`[Example Inline](https://example.com/inline)\`\n\`[My App Inline](myapp://item/inline)\`\n\nInside fenced code (should ignore all):\n\`\`\`\n[Internal Fenced](folder/internal-fenced.md)\n[Example Fenced](https://example.com/fenced)\n[Another App Fenced](anotherapp://action?id=789)\n\`\`\`\n`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 34: Links in 4-backtick code blocks
    {
      name: '[Links] Links in 4-backtick code blocks',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-links-4-backticks.md' }
      },
      fileContent: `---\ntitle: Links Test with 4 Backticks\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThese links should NOT be processed (4 backticks):\n\n\`\`\`\`\n[Fenced Link No Lang 4 Ticks](folder/fenced-no-lang-4.md)\n\`\`\`\`\n\n\`\`\`\`js\n[Fenced Link Lang 4 Ticks](folder/fenced-lang-4.md)\n\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2.md)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-links-4-backticks.md',
          rawContent: `---\ntitle: Links Test with 4 Backticks\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThese links should NOT be processed (4 backticks):\n\n\`\`\`\`\n[Fenced Link No Lang 4 Ticks](folder/fenced-no-lang-4.md)\n\`\`\`\`\n\n\`\`\`\`js\n[Fenced Link Lang 4 Ticks](folder/fenced-lang-4.md)\n\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2.md)\n`,
          payload: {
            cleanPath: 'notes/code-block-links-4-backticks.md',
            metadata: { title: 'Links Test with 4 Backticks' },
            content: `# Test\n\nThis link should be processed:\n[Real Link](folder/real-link)\n\nThese links should NOT be processed (4 backticks):\n\n\`\`\`\`\n[Fenced Link No Lang 4 Ticks](folder/fenced-no-lang-4.md)\n\`\`\`\`\n\n\`\`\`\`js\n[Fenced Link Lang 4 Ticks](folder/fenced-lang-4.md)\n\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2)\n`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 35: Links in 5-backtick code blocks
    {
      name: '[Links] Links in 5-backtick code blocks',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/code-block-links-5-backticks.md' }
      },
      fileContent: `---\ntitle: Links Test with 5 Backticks\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThese links should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n[Fenced Link No Lang 5 Ticks](folder/fenced-no-lang-5.md)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n[Fenced Link Lang 5 Ticks](folder/fenced-lang-5.md)\n\`\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2.md)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/code-block-links-5-backticks.md',
          rawContent: `---\ntitle: Links Test with 5 Backticks\n---\n# Test\n\nThis link should be processed:\n[Real Link](folder/real-link.md)\n\nThese links should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n[Fenced Link No Lang 5 Ticks](folder/fenced-no-lang-5.md)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n[Fenced Link Lang 5 Ticks](folder/fenced-lang-5.md)\n\`\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2.md)\n`,
          payload: {
            cleanPath: 'notes/code-block-links-5-backticks.md',
            metadata: { title: 'Links Test with 5 Backticks' },
            content: `# Test\n\nThis link should be processed:\n[Real Link](folder/real-link)\n\nThese links should NOT be processed (5 backticks):\n\n\`\`\`\`\`\n[Fenced Link No Lang 5 Ticks](folder/fenced-no-lang-5.md)\n\`\`\`\`\`\n\n\`\`\`\`\`js\n[Fenced Link Lang 5 Ticks](folder/fenced-lang-5.md)\n\`\`\`\`\`\n\nThis link should also be processed (after the code blocks):\n[Second Real Link](folder/real-link2)\n`,
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    },
    // Case 36: Mixed fence lengths affecting links
    {
      name: '[Links] Mixed fence lengths affecting link detection',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/mixed-fence-lengths-links.md' }
      },
      fileContent: `---\ntitle: Mixed Fence Lengths Links\n---\n# Test\n\n![Real Image](folder/image.png)\n[Real Link](folder/real-link.md)\n\`\`\`\n[Fenced Link 3 Ticks](folder/fenced-3.md)\n\`\`\`\n\`\`\`\`\n[Fenced Link 4 Ticks](folder/fenced-4.md)\n\`\`\`\`\n\`\`\`\`\`\n[Fenced Link 5 Ticks](folder/fenced-5.md)\n\`\`\`\`\`\n![Final Image](folder/final-image.png)\n[Final Link](folder/final-link.md)\n`,
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/mixed-fence-lengths-links.md',
          rawContent: `---\ntitle: Mixed Fence Lengths Links\n---\n# Test\n\n![Real Image](folder/image.png)\n[Real Link](folder/real-link.md)\n\`\`\`\n[Fenced Link 3 Ticks](folder/fenced-3.md)\n\`\`\`\n\`\`\`\`\n[Fenced Link 4 Ticks](folder/fenced-4.md)\n\`\`\`\`\n\`\`\`\`\`\n[Fenced Link 5 Ticks](folder/fenced-5.md)\n\`\`\`\`\`\n![Final Image](folder/final-image.png)\n[Final Link](folder/final-link.md)\n`,
          payload: {
            cleanPath: 'notes/mixed-fence-lengths-links.md',
            metadata: { title: 'Mixed Fence Lengths Links' },
            // Assets processed in assets file test, focus on links here
            content: `# Test\n\n![Real Image](${defaultSettings.ginkoAssetsPath + toUID('folder/image.png') + '.png'}){width=800 height=600}\n[Real Link](folder/real-link)\n\`\`\`\n[Fenced Link 3 Ticks](folder/fenced-3.md)\n\`\`\`\n\`\`\`\`\n[Fenced Link 4 Ticks](folder/fenced-4.md)\n\`\`\`\`\n\`\`\`\`\`\n[Fenced Link 5 Ticks](folder/fenced-5.md)\n\`\`\`\`\`\n![Final Image](${defaultSettings.ginkoAssetsPath + toUID('folder/final-image.png') + '.png'}){width=800 height=600}\n[Final Link](folder/final-link)\n`,
            locale: 'en',
            assetReferences: [
              // Assets ARE still detected here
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
    // Case 37: Link with hash to root path (/#anchor)
    {
      name: '[Links] Link with hash to root path (/#anchor)',
      initialState: {},
      rawEvent: {
        type: 'create',
        file: { path: 'notes/contact-linking-note.md' } // Source note \'en\' locale by default
      },
      fileContent:
        '---\ntitle: Contact Link Note\n---\n# Section\n\nLink to contact: [Contact](/#contact)',
      expectedTransformedEvents: [
        {
          type: 'create',
          vaultPath: 'notes/contact-linking-note.md',
          rawContent:
            '---\ntitle: Contact Link Note\n---\n# Section\n\nLink to contact: [Contact](/#contact)',
          payload: {
            cleanPath: 'notes/contact-linking-note.md',
            metadata: { title: 'Contact Link Note' },
            content: '# Section\n\nLink to contact: [Contact](/#contact)',
            locale: 'en',
            assetReferences: [],
            effectiveMetaSlugs: {}
          }
        }
      ]
    }
  ];

  // Run test cases
  linkTestCases.forEach((tc) => test(tc.name, async () => runLinkTestCase(tc)));
});
