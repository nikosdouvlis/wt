import { mkdirSync, rmSync, symlinkSync, readdirSync, statSync, lstatSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";

/**
 * Check if a path exists (sync)
 * Uses Bun.file for files, falls back to stat for directories
 */
export function exists(path: string): boolean {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if a path exists (async)
 */
export async function existsAsync(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create a directory (and parents if needed)
 */
export function ensureDir(path: string): void {
  if (!exists(path)) {
    mkdirSync(path, { recursive: true });
  }
}

/**
 * Remove a directory recursively
 */
export function removeDir(path: string): void {
  if (exists(path)) {
    rmSync(path, { recursive: true, force: true });
  }
}

/**
 * Create a symlink
 * @param target - Where the symlink points to (can be relative)
 * @param linkPath - Where to create the symlink
 */
export function createSymlink(target: string, linkPath: string): void {
  if (exists(linkPath)) {
    throw new Error(`Path already exists: ${linkPath}`);
  }
  symlinkSync(target, linkPath);
}

/**
 * List directories in a path (sync)
 */
export function listDirs(path: string): string[] {
  if (!exists(path)) {
    return [];
  }

  return readdirSync(path).filter((name) => {
    const fullPath = join(path, name);
    return statSync(fullPath).isDirectory() && !name.startsWith(".");
  });
}

/**
 * List directories in a path (async)
 */
export async function listDirsAsync(path: string): Promise<string[]> {
  if (!(await existsAsync(path))) {
    return [];
  }

  const entries = await readdir(path, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
}

/**
 * Check if a path is a symlink
 */
export function isSymlink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

/**
 * Check if a directory is a git repo
 */
export function isGitRepo(path: string): boolean {
  return exists(join(path, ".git"));
}

/**
 * List git repositories in a path, excluding specified directories
 */
export function listGitRepos(path: string, exclude: string[] = []): string[] {
  if (!exists(path)) {
    return [];
  }

  const excludeSet = new Set(exclude);

  return readdirSync(path).filter((name) => {
    if (name.startsWith(".") || excludeSet.has(name)) {
      return false;
    }
    const fullPath = join(path, name);
    return statSync(fullPath).isDirectory() && isGitRepo(fullPath);
  });
}

/**
 * Copy all .env* files from source to destination, preserving directory structure
 */
export async function copyEnvFiles(sourcePath: string, destPath: string): Promise<void> {
  const result = await $`rsync -av --prune-empty-dirs --include='*/' --include='.env*' --exclude='*' ${sourcePath}/ ${destPath}/`.quiet().nothrow();
  const files = result.stdout.toString().trim().split('\n').filter(line => line.includes('.env'));
  for (const file of files) {
    console.log(`  Copied ${file}`);
  }
}

/**
 * Parse a copyToRoot pattern
 * Supports: ".claude" (any repo) or "javascript:.claude" (specific repo)
 */
export function parseCopyPattern(pattern: string): { repo: string | null; path: string } {
  const colonIndex = pattern.indexOf(":");
  if (colonIndex > 0) {
    return {
      repo: pattern.slice(0, colonIndex),
      path: pattern.slice(colonIndex + 1),
    };
  }
  return { repo: null, path: pattern };
}

/**
 * Copy files/directories from repos to workspace root
 * @param patterns - Array of patterns like ".claude" or "repo:.claude"
 * @param featurePath - The workspace feature directory
 * @param repos - Array of repo names in order of priority (worktrees first, then symlinks)
 */
export async function copyToWorkspaceRoot(
  patterns: string[],
  featurePath: string,
  repos: string[]
): Promise<void> {
  for (const pattern of patterns) {
    const { repo, path: itemPath } = parseCopyPattern(pattern);

    // Determine which repos to check
    const reposToCheck = repo ? [repo] : repos;

    let copied = false;
    for (const repoName of reposToCheck) {
      const sourcePath = join(featurePath, repoName, itemPath);
      const destPath = join(featurePath, itemPath);

      if (!exists(sourcePath)) {
        continue;
      }

      // Skip if destination already exists
      if (exists(destPath)) {
        console.log(`  Skipping ${itemPath} (already exists at workspace root)`);
        copied = true;
        break;
      }

      try {
        await $`cp -r ${sourcePath} ${destPath}`.quiet();
        console.log(`  Copied ${itemPath} from ${repoName}/`);
        copied = true;
        break; // Only copy from first matching repo
      } catch (err) {
        console.error(`  Error copying ${itemPath} from ${repoName}: ${err}`);
      }
    }

    if (!copied && repo) {
      console.warn(`  Warning: ${itemPath} not found in ${repo}`);
    }
  }
}
