import { join, resolve, relative } from "node:path";
import { findRootOrExit, getCurrentFeature } from "../lib/find-root.ts";
import { readConfig } from "../lib/config.ts";
import { getFeature, setFeature } from "../lib/state.ts";
import { createSymlink, listGitRepos, exists } from "../lib/fs.ts";
import { addWorktree } from "../lib/git.ts";

export interface AddOptions {
  link?: boolean;
}

export async function add(repo: string, options: AddOptions = {}): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);

  // Get current feature
  const featureName = getCurrentFeature();
  if (!featureName) {
    console.error("Error: Not inside a feature workspace.");
    console.error("Run this command from within a workspace directory.");
    process.exit(1);
  }

  const reposPath = resolve(root, config.repos);
  const workspacesPath = resolve(root, config.workspaces);
  const featurePath = join(workspacesPath, featureName);

  // Check if repo exists (exclude workspaces dir when repos is at root)
  const workspacesDirName = config.workspaces.replace(/^\.\//, "").replace(/\/$/, "");
  const availableRepos = listGitRepos(reposPath, [workspacesDirName]);
  if (!availableRepos.includes(repo)) {
    console.error(`Error: Repo '${repo}' not found in ${reposPath}`);
    console.error(`Available repos: ${availableRepos.join(", ")}`);
    process.exit(1);
  }

  // Check if already added
  const targetPath = join(featurePath, repo);
  if (exists(targetPath)) {
    console.error(`Error: '${repo}' already exists in this workspace`);
    process.exit(1);
  }

  // Get current feature state
  const feature = await getFeature(root, featureName);
  if (!feature) {
    console.error(`Error: Feature '${featureName}' not found in state`);
    process.exit(1);
  }

  if (options.link) {
    // Create symlink - calculate relative path from workspace to repo
    const repoFullPath = join(reposPath, repo);
    const linkTarget = relative(featurePath, repoFullPath);
    console.log(`Creating symlink for ${repo}...`);
    createSymlink(linkTarget, targetPath);
    feature.symlinks.push(repo);
    console.log(`Added ${repo} as symlink (read-only)`);
  } else {
    // Create worktree (default)
    const repoPath = join(reposPath, repo);
    const branch = config.branchPrefix ? `${config.branchPrefix}${featureName}` : `wt/${featureName}`;
    console.log(`Creating worktree for ${repo} on branch ${branch}...`);
    await addWorktree({
      repoPath,
      worktreePath: targetPath,
      branch,
    });
    feature.worktrees.push(repo);
    console.log(`Added ${repo} as worktree (editable)`);
  }

  // Update state
  await setFeature(root, featureName, feature);

  // Update CLAUDE.md
  const { generateWorkspaceClaudeMd, TemplateData } = await import("../lib/template.ts");
  const addedRepos = new Set([...feature.worktrees, ...feature.symlinks]);
  const remainingRepos = availableRepos.filter((r) => !addedRepos.has(r));

  const templateData: TemplateData = {
    feature: featureName,
    branchPrefix: config.branchPrefix,
    worktrees: feature.worktrees,
    symlinks: feature.symlinks,
    availableRepos: remainingRepos,
  };

  const claudeMd = generateWorkspaceClaudeMd(templateData);
  await Bun.write(join(featurePath, "CLAUDE.md"), claudeMd);
}
