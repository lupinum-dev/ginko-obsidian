/**
 * Tools for working with content in Obsidian
 */

export {
  copyIdToClipboard,
  generateId
} from './createId';

export {
  createColocationFolder,
  addUidToFileOrFolder,
  type ColocationFolderOptions
} from './createColocationFolder';

export {
  copyFrontmatter,
  pasteFrontmatter,
  hasCopiedFrontmatter
} from './copyFrontmatter';

export { ColocationModal } from './ColocationModal';

export { ImageCompressor } from './imageCompressor';
export { ImageCompressionModal } from './ImageCompressionModal';
export { ImageCompressionView, IMAGE_COMPRESSION_VIEW_TYPE } from './ImageCompressionView';
export { ImageOptimizationStatusBar } from './ImageOptimizationStatusBar';
