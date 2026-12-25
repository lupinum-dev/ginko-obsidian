import { parseYAML } from 'confbox';
import type { Vault } from 'obsidian';
import { TFile, stringifyYaml } from 'obsidian';

/**
 * Store for the currently copied frontmatter
 */
let copiedFrontmatter: Record<string, any> | null = null;

/**
 * Checks if there is any frontmatter currently copied in memory
 * @returns True if frontmatter is available to paste
 */
export function hasCopiedFrontmatter(): boolean {
  return copiedFrontmatter !== null;
}

/**
 * Copies frontmatter from a specified file
 * @param vault - The Obsidian vault
 * @param filePath - Path to the file from which to copy frontmatter
 * @throws Error if the file doesn't exist or has no frontmatter
 */
export async function copyFrontmatter(
  vault: Vault,
  filePath: string
): Promise<void> {
  const file = vault.getAbstractFileByPath(filePath);
  if (!(file instanceof TFile)) {
    throw new TypeError('Not a file');
  }

  const content = await vault.read(file);
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);

  if (!frontmatterMatch) {
    throw new Error('No frontmatter found in file');
  }

  const frontmatterContent = frontmatterMatch[1];
  const parsedYaml = parseYAML(frontmatterContent);

  // Ensure we have a valid object
  if (
    parsedYaml &&
    typeof parsedYaml === 'object' &&
    !Array.isArray(parsedYaml)
  ) {
    copiedFrontmatter = parsedYaml as Record<string, any>;
  } else {
    throw new Error('Invalid frontmatter format');
  }
}

/**
 * Pastes previously copied frontmatter to a specified file
 * @param vault - The Obsidian vault
 * @param filePath - Path to the file where frontmatter should be pasted
 * @param mode - 'override' replaces existing frontmatter, 'smart' merges with existing frontmatter
 * @throws Error if no frontmatter is copied or the target file doesn't exist
 */
export async function pasteFrontmatter(
  vault: Vault,
  filePath: string,
  mode: 'override' | 'smart'
): Promise<void> {
  if (!copiedFrontmatter) {
    throw new Error('No frontmatter copied');
  }

  const file = vault.getAbstractFileByPath(filePath);
  if (!(file instanceof TFile)) {
    throw new TypeError('Not a file');
  }

  const content = await vault.read(file);
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);

  let newContent: string;
  if (!frontmatterMatch) {
    // No existing frontmatter, add new one
    newContent = `---\n${stringifyYaml(copiedFrontmatter)}---\n\n${content}`;
  } else {
    let newFrontmatter: Record<string, any>;

    if (mode === 'override') {
      // Complete override
      newFrontmatter = { ...copiedFrontmatter };
    } else {
      // Smart merge
      const parsedYaml = parseYAML(frontmatterMatch[1]);
      if (mode === 'smart') {
        // Ensure we have a valid object for existing frontmatter
        const existingFrontmatter =
          parsedYaml &&
          typeof parsedYaml === 'object' &&
          !Array.isArray(parsedYaml)
            ? (parsedYaml as Record<string, any>)
            : {};

        // Add missing values from copied frontmatter, but don't overwrite existing ones
        newFrontmatter = {
          ...copiedFrontmatter,
          ...existingFrontmatter
        };
      } else {
        throw new Error('Invalid paste mode');
      }
    }

    // Replace old frontmatter with new one
    newContent = content.replace(
      /^---\n[\s\S]*?\n---/,
      `---\n${stringifyYaml(newFrontmatter)}---`
    );
  }

  await vault.modify(file, newContent);
}
