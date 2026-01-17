import { dirname, join } from "node:path";
import { exists } from "./fs.ts";

/**
 * Traverse up from cwd to find .wt/ directory
 * Returns the root path (parent of .wt/) or null if not found
 */
export function findRoot(startPath: string = process.cwd()): string | null {
  let current = startPath;

  while (current !== "/") {
    const wtPath = join(current, ".wt");
    if (exists(wtPath)) {
      return current;
    }
    current = dirname(current);
  }

  return null;
}

/**
 * Find root or exit with error
 */
export function findRootOrExit(startPath?: string): string {
  const root = findRoot(startPath);
  if (!root) {
    console.error("Error: Not inside a wt workspace. Run 'wt init' first.");
    process.exit(1);
  }
  return root;
}

/**
 * Get the feature name from current path (if inside a workspace)
 */
export function getCurrentFeature(startPath: string = process.cwd()): string | null {
  const root = findRoot(startPath);
  if (!root) return null;

  // Check if we're inside workspaces/<feature>/
  const relative = startPath.replace(root, "").replace(/^\//, "");
  const parts = relative.split("/");

  if (parts[0] === "workspaces" && parts[1]) {
    return parts[1];
  }

  return null;
}
