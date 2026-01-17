import { join, resolve, relative } from "node:path";
import { spawn } from "bun";
import { findRootOrExit } from "../lib/find-root.ts";
import { readConfig } from "../lib/config.ts";
import { setFeature, Feature } from "../lib/state.ts";
import { ensureDir, listGitRepos, createSymlink, exists, copyEnvFiles, copyToWorkspaceRoot } from "../lib/fs.ts";
import { addWorktree } from "../lib/git.ts";
import { generateWorkspaceClaudeMd, TemplateData } from "../lib/template.ts";

export interface NewOptions {
  open?: boolean;
  copyEnv?: boolean;
}

export async function newFeature(
  name: string,
  options: NewOptions = {}
): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);

  const reposPath = resolve(root, config.repos);
  const workspacesPath = resolve(root, config.workspaces);
  const featurePath = join(workspacesPath, name);

  // Check if feature already exists
  if (exists(featurePath)) {
    console.error(`Error: Feature '${name}' already exists at ${featurePath}`);
    process.exit(1);
  }

  // Get available repos (exclude workspaces dir when repos is at root)
  const workspacesDirName = config.workspaces.replace(/^\.\//, "").replace(/\/$/, "");
  const availableRepos = listGitRepos(reposPath, [workspacesDirName]);
  if (availableRepos.length === 0) {
    console.error(`Error: No git repos found in ${reposPath}`);
    console.error("Clone your repos there first, then try again.");
    process.exit(1);
  }

  // Create workspace directory
  ensureDir(featurePath);

  const createdWorktrees: string[] = [];
  const createdSymlinks: string[] = [];
  const branch = config.branchPrefix ? `${config.branchPrefix}${name}` : `wt/${name}`;

  // Create worktrees for defaultWorktrees
  for (const repo of config.defaultWorktrees) {
    if (!availableRepos.includes(repo)) {
      console.warn(`Warning: Repo '${repo}' not found in ${reposPath}, skipping`);
      continue;
    }

    const repoPath = join(reposPath, repo);
    const worktreePath = join(featurePath, repo);

    try {
      console.log(`Creating worktree for ${repo}...`);
      await addWorktree({
        repoPath,
        worktreePath,
        branch,
      });
      createdWorktrees.push(repo);

      // Copy .env files if requested
      if (options.copyEnv) {
        await copyEnvFiles(repoPath, worktreePath);
      }
    } catch (err) {
      console.error(`Error creating worktree for ${repo}: ${err}`);
    }
  }

  // Determine which repos to symlink
  // If defaultSymlinks is "*", symlink all repos except those in defaultWorktrees
  const reposToSymlink: string[] = Array.isArray(config.defaultSymlinks)
    ? config.defaultSymlinks.filter((r) => availableRepos.includes(r))
    : availableRepos.filter((r) => !config.defaultWorktrees.includes(r));

  // Create symlinks
  for (const repo of reposToSymlink) {

    // Skip if already created as worktree
    if (createdWorktrees.includes(repo)) {
      continue;
    }

    // Calculate relative path from workspace to repo
    const repoFullPath = join(reposPath, repo);
    const targetPath = relative(featurePath, repoFullPath);
    const linkPath = join(featurePath, repo);

    try {
      console.log(`Creating symlink for ${repo}...`);
      createSymlink(targetPath, linkPath);
      createdSymlinks.push(repo);
    } catch (err) {
      console.error(`Error creating symlink for ${repo}: ${err}`);
    }
  }

  // Copy files/dirs to workspace root
  if (config.copyToRoot.length > 0) {
    console.log("Copying to workspace root...");
    // Priority: worktrees first, then symlinks
    const allRepos = [...createdWorktrees, ...createdSymlinks];
    await copyToWorkspaceRoot(config.copyToRoot, featurePath, allRepos);
  }

  // Calculate available repos (not yet added)
  const addedRepos = new Set([...createdWorktrees, ...createdSymlinks]);
  const remainingRepos = availableRepos.filter((r) => !addedRepos.has(r));

  // Generate CLAUDE.md
  const templateData: TemplateData = {
    feature: name,
    branchPrefix: config.branchPrefix,
    worktrees: createdWorktrees,
    symlinks: createdSymlinks,
    availableRepos: remainingRepos,
  };

  const claudeMd = generateWorkspaceClaudeMd(templateData);
  await Bun.write(join(featurePath, "CLAUDE.md"), claudeMd);

  // Save state
  const feature: Feature = {
    status: "wip",
    created: new Date().toISOString(),
    worktrees: createdWorktrees,
    symlinks: createdSymlinks,
  };
  await setFeature(root, name, feature);

  console.log("");
  console.log(`Created feature '${name}' at ${featurePath}`);
  console.log(`  Worktrees: ${createdWorktrees.join(", ") || "(none)"}`);
  console.log(`  Symlinks: ${createdSymlinks.join(", ") || "(none)"}`);

  // Open editor if requested
  if (options.open) {
    console.log("");
    console.log(`Opening ${config.openCommand}...`);
    spawn([config.openCommand], {
      cwd: featurePath,
      stdio: ["inherit", "inherit", "inherit"],
    });
  }
}
