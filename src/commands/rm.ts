import { join, resolve } from "node:path";
import { findRootOrExit } from "../lib/find-root.ts";
import { readConfig } from "../lib/config.ts";
import { readState, getFeature, removeFeature } from "../lib/state.ts";
import { removeDir, exists } from "../lib/fs.ts";
import { removeWorktree } from "../lib/git.ts";

export interface RmOptions {
  force?: boolean;
  all?: boolean;
}

export async function rm(name: string | undefined, options: RmOptions = {}): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);
  const reposPath = resolve(root, config.repos);
  const workspacesPath = resolve(root, config.workspaces);

  // Handle --all flag
  if (options.all) {
    const state = await readState(root);
    const allFeatures = Object.keys(state.features);
    const doneFeatures = Object.entries(state.features)
      .filter(([_, f]) => f.status === "done")
      .map(([n, _]) => n);

    // With --force, remove all; otherwise only done
    const featuresToRemove = options.force ? allFeatures : doneFeatures;

    if (featuresToRemove.length === 0) {
      if (options.force) {
        console.log("No features to remove.");
      } else {
        console.log("No completed features to remove.");
        if (allFeatures.length > 0) {
          console.log(`(${allFeatures.length} wip feature(s) - use --force to remove all)`);
        }
      }
      return;
    }

    const label = options.force ? "" : "completed ";
    console.log(`Removing ${featuresToRemove.length} ${label}feature(s)...\n`);

    for (const featureName of featuresToRemove) {
      await rmSingle(featureName, root, config, reposPath, workspacesPath, true);
      console.log("");
    }

    console.log(`Removed ${featuresToRemove.length} feature(s).`);
    return;
  }

  // Single feature removal
  if (!name) {
    console.error("Error: Feature name required");
    console.error("Usage: wt rm <feature> [-f] | wt rm --all [-f]");
    process.exit(1);
  }

  await rmSingle(name, root, config, reposPath, workspacesPath, options.force);
}

async function rmSingle(
  name: string,
  root: string,
  config: any,
  reposPath: string,
  workspacesPath: string,
  force?: boolean
): Promise<void> {
  const featurePath = join(workspacesPath, name);

  // Check if feature exists
  if (!exists(featurePath)) {
    console.error(`Error: Feature '${name}' not found at ${featurePath}`);
    process.exit(1);
  }

  console.log(`Removing ${name}...`);
  const feature = await getFeature(root, name);

  // Remove worktrees
  if (feature?.worktrees) {
    for (const repo of feature.worktrees) {
      const worktreePath = join(featurePath, repo);
      const repoPath = join(reposPath, repo);
      if (exists(worktreePath)) {
        try {
          console.log(`  Removing worktree ${repo}...`);
          await removeWorktree({
            repoPath,
            worktreePath,
            force,
          });
        } catch (err) {
          console.error(`  Error removing worktree ${repo}: ${err}`);
          if (!force) {
            console.error("  Use --force to force removal");
            process.exit(1);
          }
        }
      }
    }
  }

  // Remove the workspace directory
  removeDir(featurePath);

  // Update state
  await removeFeature(root, name);

  console.log(`Removed feature '${name}'`);
}
