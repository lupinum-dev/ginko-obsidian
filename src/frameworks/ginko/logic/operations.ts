// src/frameworks/ginko/operations.ts

/** Base interface for all operations */
interface OperationBase {
  type: string;
}

// --- File System Operations ---

/** Write content to a file (metadata + content). */
export interface FileWriteOperation extends OperationBase {
  type: 'file.write';
  /** The target path (relative to targetRootPath) where the file should be written. */
  targetPath: string;
  /** The metadata (frontmatter). */
  metadata: Record<string, any>;
  /** The main content body. */
  content: string;
  /** Number of lines removed with the frontmatter (for error reporting). */
  frontmatterLineOffset?: number;
  /** Raw prefix (frontmatter + trailing newline) before the main content. */
  frontmatterPrefix?: string;
}

/** Delete a file. */
export interface FileDeleteOperation extends OperationBase {
  type: 'file.delete';
  /** The target path (relative to targetRootPath) of the file to delete. */
  targetPath: string;
}

/** Rename/move a file (could be note or potentially other generated files). */
export interface FileRenameOperation extends OperationBase {
  type: 'file.rename';
  /** The old target path (relative to targetRootPath). */
  oldTargetPath: string;
  /** The new target path (relative to targetRootPath). */
  newTargetPath: string;
}

/** Deploy an asset file (copy/optimization). */
export interface AssetDeployOperation extends OperationBase {
  type: 'asset.deploy';
  /** The unique ID of the asset. Executor resolves source path from this ID and originalPath context. */
  assetId: string;
  /** The original relative path used in the markdown (for executor context to find source). */
  assetPath: string;
  /** The target path in the public assets directory (relative to targetRootPath). */
  targetPath: string; // e.g., "public/_assets/asset_id"
}

/** Delete a public asset file. */
export interface AssetDeleteOperation extends OperationBase {
  type: 'asset.delete';
  /** The target path in the public assets directory (relative to targetRootPath) to delete. */
  targetPath: string; // e.g., "public/_assets/asset_id"
}

// --- State Update Operations ---

export interface StateTargetMapAddOperation extends OperationBase {
  type: 'state.targetMap.add';
  /** The source path in the vault. */
  sourcePath: string;
  /** The corresponding target path (relative to targetRootPath) in the output structure. */
  targetPath: string;
}

/** Update or create an entry in the source-to-target path mapping. */
export interface StateTargetMapRenameOperation extends OperationBase {
  type: 'state.targetMap.rename';
  /** The source path in the vault. */
  sourcePath: string;
  /** The corresponding target path (relative to targetRootPath) in the output structure. */
  oldTargetPath: string;
  /** The corresponding target path (relative to targetRootPath) in the output structure. */
  newTargetPath: string;
}

/** Delete an entry from the source-to-target path mapping. */
export interface StateTargetMapDeleteOperation extends OperationBase {
  type: 'state.targetMap.delete';
  /** The source path in the vault whose mapping should be removed. */
  sourcePath: string;
}

/**
 * Register a reference from a source file to an asset for reference counting.
 * Used primarily for 'create' events or when adding a reference during 'modify'.
 */
export interface StateAssetRegisterOperation extends OperationBase {
  type: 'state.asset.register';
  /** The unique ID of the asset being referenced. */
  assetId: string;
  /** The original relative path used in the markdown (for context). */
  assetPath: string;
  /** The source path in the vault that references the asset. */
  notePath: string;
  /** Optional metadata including dimensions for images */
  metadata?: {
    width?: number;
    height?: number;
  };
}

/**
 * Unregister a reference from a source file to an asset.
 * Used when the source file is deleted or explicitly removes an asset reference (if tracked).
 */
export interface StateAssetUnregisterOperation extends OperationBase {
  type: 'state.asset.unregister';
  /** The unique ID of the asset being unreferenced. */
  assetId: string;
  /** The full path to the asset in the public directory. */
  assetPath: string;
  /** The source path in the vault that no longer references the asset. */
  notePath: string;
}

/**
 * Signal that an asset reference has moved from an old source path to a new source path.
 * Used for 'rename' events where assets are carried over. The state manager should
 * update its internal tracking accordingly (e.g., remove old reference, add new one).
 */
export interface StateAssetRenameOperation extends OperationBase {
  type: 'state.asset.rename';
  /** The unique ID of the asset being referenced. */
  assetId: string;
  /** The full path to the asset in the public directory. */
  assetPath: string;
  /** The OLD source path (in the vault) that previously referenced the asset. */
  oldSourcePath: string;
  /** The NEW source path (in the vault) that now references the asset. */
  newSourcePath: string;
  // Optional: Include originalPath if needed by state manager context
  // originalPath?: string;
}

/** Update or create metadata information for a folder in the state. */
export interface StateMetaUpdateOperation extends OperationBase {
  type: 'state.meta.update';
  /** The path of the folder this metadata applies to (relative to vault root). */
  folderPath: string;
  /** The source _meta.md file path (relative to vault root). */
  sourcePath: string;
  /** The parsed slug and property information. */
  metaInfo: {
    slug: Record<string, string>;
    properties?: Record<string, any>; // Consider a stricter type for properties if known
  };
}

/** Delete metadata information for a folder from the state. */
export interface StateMetaDeleteOperation extends OperationBase {
  type: 'state.meta.delete';
  /** The path of the folder whose metadata should be removed (relative to vault root). */
  folderPath: string;
}

/** Update navigation target mapping when a navigation file is renamed. */
export interface StateNavigationTargetMapRenameOperation extends OperationBase {
  type: 'state.navigationTargetMap.rename';
  /** The source meta file path that defines this navigation file. */
  sourcePath: string;
  /** The locale for this navigation file. */
  locale: string;
  /** The old target path of the navigation file. */
  oldTargetPath: string;
  /** The new target path of the navigation file. */
  newTargetPath: string;
}

/** Add a new navigation file to target mapping */
export interface StateNavigationTargetMapAddOperation extends OperationBase {
  type: 'state.navigationTargetMap.add';
  /** The source meta file path that defines this navigation file. */
  sourcePath: string;
  /** The locale for this navigation file. */
  locale: string;
  /** The target path of the navigation file. */
  targetPath: string;
}

/** Delete a navigation file from target mapping */
export interface StateNavigationTargetMapDeleteOperation extends OperationBase {
  type: 'state.navigationTargetMap.delete';
  /** The source meta file path that defines this navigation file. */
  sourcePath: string;
}

/** Union type for all possible operations. */
export type Operation =
  | FileWriteOperation
  | FileDeleteOperation
  | FileRenameOperation
  | AssetDeployOperation
  | AssetDeleteOperation
  | StateTargetMapRenameOperation
  | StateTargetMapDeleteOperation
  | StateTargetMapAddOperation
  | StateAssetRegisterOperation
  | StateAssetUnregisterOperation
  | StateAssetRenameOperation
  | StateMetaUpdateOperation
  | StateMetaDeleteOperation
  | StateNavigationTargetMapRenameOperation
  | StateNavigationTargetMapAddOperation
  | StateNavigationTargetMapDeleteOperation;
