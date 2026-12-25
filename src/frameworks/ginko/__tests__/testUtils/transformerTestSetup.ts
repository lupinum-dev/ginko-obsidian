import { err, ok } from 'neverthrow';
// src/frameworks/ginko/__tests__/testUtils/transformerTestSetup.ts
import { beforeEach, vi } from 'vitest';
import { createError } from '../../errors';
import type { GinkoState } from '../../ginkoState';
import type { GinkoSettings, StateManager, Vault } from '../../types';

// Default Settings
export const defaultSettings: GinkoSettings = {
  targetRootPath: 'root', // Executor context
  ginkoContentPath: 'content', // Relative base for notes
  ginkoPublicPath: 'public/', // Relative base for assets
  ginkoAssetsPath: '/_assets/', // Subdir for assets
  numberalPrefixBase: 3,
  colocationFolderIds: false,
  onlyPublishedFiles: false, // Default to false for existing tests compatibility
  i18n: {
    multipleLocales: true,
    defaultLocale: 'en',
    locales: ['en', 'de']
  },
  thumbnailImageSyntax: '#hero',
  contentCollections: {
    lectures: {
      pathOverride: {
        default: 'user/lectures',
        de: 'user/vorlesungen'
      }
    },
    blog: {
      pathOverride: {
        default: 'blog'
      }
    },
    courses: {
      // Added for link tests
      pathOverride: { default: 'academic/courses' }
    },
    collX: {
      // Added for link tests
      pathOverride: { default: 'collected-items' }
    },
    collY: {
      // Added for link tests
      pathOverride: { default: 'single-coll' }
    }
  }
};

// Mocks
export const mockVault = {
  read: vi.fn()
} as unknown as Vault; // Cast needed as we don't mock all methods

export const mockStateManager = {
  getFrameworkState: vi.fn()
} as unknown as StateManager; // Cast needed

// Default Empty State
export const defaultInitialState: GinkoState = {
  sourceTargetMap: {},
  navigationTargetMap: {},
  registeredAssets: {},
  registeredMeta: {}
};

// Common Setup
export function setupMocks() {
  beforeEach(() => {
    vi.resetAllMocks();
    // Provide a default OK state unless overridden in the test
    mockStateManager.getFrameworkState.mockReturnValue(
      ok({ ...defaultInitialState })
    );
    // Provide a default read resolve unless overridden
    mockVault.read.mockResolvedValue('');
  });
}

// Helper to create state for tests
export function createTestState(
  overrides: Partial<GinkoState> = {}
): GinkoState {
  return {
    ...defaultInitialState,
    ...overrides,
    // Deep clone nested objects to prevent cross-test contamination
    sourceTargetMap: { ...(overrides.sourceTargetMap ?? {}) },
    navigationTargetMap: { ...(overrides.navigationTargetMap ?? {}) },
    registeredAssets: JSON.parse(
      JSON.stringify(overrides.registeredAssets ?? {})
    ),
    registeredMeta: JSON.parse(JSON.stringify(overrides.registeredMeta ?? {}))
  };
}
