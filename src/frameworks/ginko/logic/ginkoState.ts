// src/frameworks/ginko/ginkoState.ts

/**
 * Represents a single property extracted from a _meta.md file's frontmatter.
 * This is a dynamic object where the key is the property name and the value is the property value.
 * Example: { title: 'My Title' } or { order: '10' }
 */
export type MetaProperty = Record<string, string>;

/**
 * Holds the processed information extracted from a single _meta.md file.
 */
export interface MetaInfo {
  /** The source path of the _meta.md file in the vault. */
  sourcePath: string;
  /**
   * A map of locale identifiers (including 'default') to their corresponding slug string.
   * Example: { default: "Default Label", en: "English Label" }
   */
  slug: Record<string, string>;
  /**
   * A map of locale identifiers (including 'default') to an array of properties
   * defined for that locale in the _meta.md file.
   * Example: { default: [{ order: '10' }], en: [{ nav: 'true' }] }
   */
  properties?: Record<string, MetaProperty[]>; // Property map per locale
}

/**
 * Represents the overall persisted state of the Ginko framework.
 * This state is crucial for determining relationships between files, assets, and metadata.
 */
export interface GinkoState {
  /**
   * Maps source file paths (relative to vault root) to their corresponding target paths
   * in the output structure.
   * Example: { 'notes/topic/note1.md': 'content/en/notes/topic/note1.md' }
   */
  sourceTargetMap: Record<string, string>;

  /**
   * Maps the source path of a `_meta.md` file to the target paths of the `.navigation.json`
   * files it generates, keyed by locale. This helps track which navigation files
   * need updates when meta files change. Optional, as it might not exist initially.
   * Example: { 'docs/setup/_meta.md': { en: 'public/en/docs/setup/.navigation.json', de: 'public/de/docs/setup/.navigation.json' } }
   */
  navigationTargetMap?: Record<string, Record<string, string>>; //

  /**
   * Maps asset unique identifiers (UIDs) to an array of source file paths that reference them.
   * Used for reference counting to determine asset actions (create, delete, skip).
   * Example: { 'asset_uid_123': ['notes/note1.md', 'posts/post2.md'] }
   */
  registeredAssets: Record<
    string,
    {
      referencingPaths: string[];
      metadata?: {
        width?: number;
        height?: number;
      };
    }
  >; // assetId -> { referencingPaths: [...], metadata: {...} }

  /**
   * Maps folder paths (relative to vault root) to their corresponding parsed MetaInfo.
   * Example: { 'notes/topic': { sourcePath: 'notes/topic/_meta.md', slug: {...}, properties: {...} } }
   */
  registeredMeta: Record<string, MetaInfo>; // folderPath -> MetaInfo
}
