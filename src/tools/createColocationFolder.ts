import { parseYAML } from 'confbox';
import type { Vault } from 'obsidian';
import { TFile, TFolder, stringifyYaml } from 'obsidian';
import { v4 as uuidv4 } from 'uuid';

/**
 * Represents a language with its code and path slug
 */
interface LanguageSlug {
  code: string;
  slug: string;
}

/**
 * Options for creating a colocation folder
 */
export interface ColocationFolderOptions {
  /** Title of the folder */
  title: string;
  /** Language-specific slugs for file naming */
  slugs: LanguageSlug[];
  /** Whether to use a template for the files */
  useTemplate: boolean;
  /** Source file details if converting from existing file */
  sourceFile?: {
    /** Path to the source file */
    path: string;
    /** Language code of the source file */
    language: string;
    /** Whether to overwrite content or keep original */
    overwriteContent: boolean;
  };
}

/**
 * Extracts frontmatter and body content from a markdown string
 * @param content - Markdown content to parse
 * @returns Object containing frontmatter and body separately
 */
function extractFrontmatter(content: string): {
  frontmatter: string | null;
  body: string;
} {
  const fmRegex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
  const match = content.match(fmRegex);

  if (match) {
    return {
      frontmatter: match[1],
      body: match[2].trim()
    };
  }

  return {
    frontmatter: null,
    body: content.trim()
  };
}

/**
 * Merges template frontmatter with source content
 * @param templateContent - Content from the template
 * @param sourceContent - Content from the source file
 * @returns Combined content with merged frontmatter
 */
function mergeFrontmatterAndContent(
  templateContent: string,
  sourceContent: string
): string {
  const template = extractFrontmatter(templateContent);
  const source = extractFrontmatter(sourceContent);

  // If template has no frontmatter, return source content
  if (!template.frontmatter) {
    return sourceContent;
  }

  // Safely parse template frontmatter
  let templateFM: Record<string, any> = {};
  try {
    const parsed = parseYAML(template.frontmatter);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      templateFM = parsed;
    }
  } catch (e) {
    console.error('Error parsing template frontmatter:', e);
    // Decide on fallback: use empty FM or throw? For now, proceed with empty.
  }

  // If source has no frontmatter, add template's frontmatter
  if (!source.frontmatter) {
    return `---\n${stringifyYaml(templateFM)}---\n\n${source.body}`;
  }

  // Safely parse source frontmatter
  let sourceFM: Record<string, any> = {};
  try {
    const parsed = parseYAML(source.frontmatter);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      sourceFM = parsed;
    }
  } catch (e) {
    console.error('Error parsing source frontmatter:', e);
    // Decide on fallback: use empty FM or throw? For now, proceed with empty.
  }

  // Merge frontmatter (template takes precedence for duplicate keys)
  const mergedFM = { ...sourceFM, ...templateFM };

  return `---\n${stringifyYaml(mergedFM)}---\n\n${source.body}`;
}

/**
 * Converts a text string to a URL-friendly slug
 * @param text - Text to convert to slug
 * @returns URL-friendly slug version of the text
 */
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD') // Normalize to decomposed form for handling accents
    .replace(/[\u0300-\u036F]/g, '') // Remove diacritics
    .replace(/[^a-z0-9\-]/g, '-') // Replace non-alphanumeric with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Finds the nearest _template.md file, starting from the given path
 * and moving up the folder hierarchy
 * @param vault - Obsidian vault
 * @param startPath - Path to start searching from
 * @returns The template file or null if not found
 */
async function findNearestTemplate(
  vault: Vault,
  startPath: string
): Promise<TFile | null> {
  // Split the path into segments
  const pathSegments = startPath.split('/');

  // Try each path from most specific to least specific
  while (pathSegments.length > 0) {
    const currentPath = pathSegments.join('/');
    const templatePath = `${currentPath}/_template.md`;

    const templateFile = vault.getAbstractFileByPath(templatePath);
    if (templateFile instanceof TFile) {
      return templateFile;
    }

    // Remove the last segment and try again
    pathSegments.pop();
  }

  // Check root level
  const rootTemplate = vault.getAbstractFileByPath('_template.md');
  if (rootTemplate instanceof TFile) {
    return rootTemplate;
  }

  return null;
}

/**
 * Creates a colocation folder with language-specific markdown files
 * @param vault - Obsidian vault
 * @param parentPath - Parent folder path where the colocation folder will be created
 * @param options - Configuration options for creating the folder
 * @returns Path to the created folder
 */
export async function createColocationFolder(
  vault: Vault,
  parentPath: string,
  options: ColocationFolderOptions
): Promise<string> {
  const parent = vault.getAbstractFileByPath(parentPath);
  if (!(parent instanceof TFolder)) {
    throw new TypeError('Parent must be a folder');
  }

  // Generate UID and create folder name
  const uid = uuidv4().split('-')[0];
  const newFolderName = `${options.title} - ${uid}+`;
  const newFolderPath = `${parent.path}/${newFolderName}`;

  try {
    // Create the main folder
    await vault.createFolder(newFolderPath);

    // Find template if enabled
    let templateContent = `# ${options.title}\n\n`;
    if (options.useTemplate) {
      const template = await findNearestTemplate(vault, parentPath);
      if (template) {
        templateContent = await vault.read(template);
        // Replace any title in the template with our new title
        templateContent = templateContent.replace(
          /^# .+$/m,
          `# ${options.title}`
        );
      }
    }

    // If we're converting a file, read its content
    let sourceContent: string | null = null;
    if (options.sourceFile?.path) {
      const sourceFile = vault.getAbstractFileByPath(options.sourceFile.path);
      if (sourceFile instanceof TFile) {
        sourceContent = await vault.read(sourceFile);
      }
    }

    // Create language-specific markdown files
    for (const langSlug of options.slugs) {
      if (langSlug.slug) {
        const slugifiedName = slugify(langSlug.slug);
        const mdFileName = `${slugifiedName}__${langSlug.code}.md`;

        // Determine content for this file
        let fileContent = templateContent;
        if (sourceContent && options.sourceFile?.language === langSlug.code) {
          if (options.sourceFile.overwriteContent) {
            fileContent = templateContent;
          } else {
            // Merge template frontmatter with source content
            fileContent = mergeFrontmatterAndContent(
              templateContent,
              sourceContent
            );
          }
        }

        await vault.create(`${newFolderPath}/${mdFileName}`, fileContent);
      }
    }

    // If this was a conversion, delete the original file
    if (options.sourceFile?.path) {
      const sourceFile = vault.getAbstractFileByPath(options.sourceFile.path);
      if (sourceFile instanceof TFile) {
        await vault.delete(sourceFile);
      }
    }

    return newFolderPath;
  } catch (error) {
    console.error('Error creating colocation folder:', error);
    throw error;
  }
}

/**
 * Adds a unique ID to a file or folder name
 * @param vault - Obsidian vault
 * @param path - Path to the file or folder
 * @returns New path with ID added
 */
export async function addUidToFileOrFolder(
  vault: Vault,
  path: string
): Promise<string> {
  const item = vault.getAbstractFileByPath(path);
  if (!(item instanceof TFile || item instanceof TFolder)) {
    throw new TypeError('Not a file or folder');
  }

  const name = item.name;
  const uid = uuidv4().split('-')[0];
  let newName: string;

  // Regular expression to match existing UID pattern
  const uidPattern = /\s*-\s*[a-f0-9]{8}\s*$/;
  const hasExistingUid = uidPattern.test(name);

  if (hasExistingUid) {
    // If UID already exists, just fix spacing if needed
    newName = name.replace(uidPattern, (match) => {
      const trimmedMatch = match.trim();
      return ` - ${trimmedMatch.slice(2)}`;
    });
  } else {
    // Remove trailing '+' if it exists
    const baseName = name.endsWith('+') ? name.slice(0, -1) : name;

    if (item instanceof TFile) {
      const fileExtension = baseName.split('.').pop();
      const nameWithoutExtension = baseName.split('.').slice(0, -1).join('.');
      newName = `${nameWithoutExtension} - ${uid}.${fileExtension}`;
    } else {
      newName = `${baseName} - ${uid}`;
    }

    // Add '+' if it's a folder or if it was present originally
    if (item instanceof TFolder || name.endsWith('+')) {
      newName += '+';
    }
  }

  if (newName === name) {
    // No changes needed
    return path;
  }

  const newPath = `${item.parent?.path ?? ''}/${newName}`;

  try {
    await vault.rename(item, newPath);
    return newPath;
  } catch (error) {
    console.error('Error adding UID to file or folder:', error);
    throw error;
  }
}
