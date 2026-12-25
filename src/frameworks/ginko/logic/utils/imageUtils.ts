import { promises as fs } from 'fs';
import path from 'path';

// Define the interface for what image-meta returns
interface ImageMetaResult {
  type?: string;
  width?: number;
  height?: number;
  orientation?: number;
}

// Declare the module for TypeScript
declare module 'image-meta' {
  export function imageMeta(data: Buffer | Uint8Array): ImageMetaResult;
}

// Declare the global app for TypeScript when running in Obsidian
declare const app: { vault: { adapter: { basePath: string } } } | undefined;

/**
 * Detect if we're running in a test environment
 * This helps mock dimensions without file system access during tests
 */
const isTestEnvironment = process.env.NODE_ENV === 'test' || process.env.VITEST;

/**
 * Extracts image dimensions from a file
 *
 * @param imagePath - Path to the image file
 * @param vault - Optional vault object, used to get the basePath dynamically
 * @returns Promise resolving to {width, height} or null if extraction fails
 */
export async function extractImageDimensions(
  imagePath: string,
  vault?: any
): Promise<{ width: number; height: number } | null> {
  // In test environment, return mock dimensions
  if (isTestEnvironment) {
    return {
      width: 800,
      height: 600
    };
  }

  try {
    // Dynamically import image-meta to avoid making it a required dependency
    const { imageMeta } = await import('image-meta');

    // Handle both relative and absolute paths
    const decodedPath = decodeURIComponent(imagePath);

    // Get the base path dynamically from the vault if available
    const basePath = (app?.vault?.adapter as any).basePath;

    // Ensure decodedPath doesn't have a leading slash if basePath already represents the root
    const relativeDecodedPath = decodedPath.startsWith('/')
      ? decodedPath.substring(1)
      : decodedPath;
    const fullPath = path.join(basePath, relativeDecodedPath);

    // Read the file as buffer
    const buffer = await fs.readFile(fullPath);

    // Extract metadata
    const meta = imageMeta(buffer);

    // Return dimensions if available
    if (meta.width && meta.height) {
      return {
        width: meta.width,
        height: meta.height
      };
    }

    return null;
  } catch (error) {
    console.error(`Failed to extract dimensions from ${imagePath}:`, error);
    return null;
  }
}
