import { join, resolve } from "node:path";
import { findRoot } from "../lib/find-root.ts";
import { readConfig } from "../lib/config.ts";
import { readState } from "../lib/state.ts";
import { exists, listGitRepos, isGitRepo } from "../lib/fs.ts";

interface Check {
  name: string;
  status: "ok" | "warn" | "error";
  message: string;
}

export async function doctor(): Promise<void> {
  const checks: Check[] = [];

  // Check 1: Find .wt root
  const root = findRoot();
  if (!root) {
    console.log("❌ Not inside a wt workspace");
    console.log("   Run 'wt init' to create one");
    process.exit(1);
  }
  checks.push({ name: ".wt directory", status: "ok", message: root });

  // Check 2: Config file
  let config;
  try {
    config = await readConfig(root);
    checks.push({ name: "config.json", status: "ok", message: "Valid" });
  } catch (err) {
    checks.push({ name: "config.json", status: "error", message: `Invalid: ${err}` });
    printChecks(checks);
    process.exit(1);
  }

  // Check 3: State file
  let state;
  try {
    state = await readState(root);
    checks.push({ name: "state.json", status: "ok", message: "Valid" });
  } catch (err) {
    checks.push({ name: "state.json", status: "error", message: `Invalid: ${err}` });
  }

  // Check 4: Repos directory
  const reposPath = resolve(root, config.repos);
  if (exists(reposPath)) {
    const workspacesDirName = config.workspaces.replace(/^\.\//, "").replace(/\/$/, "");
    const repos = listGitRepos(reposPath, [workspacesDirName]);
    if (repos.length > 0) {
      checks.push({ name: "repos", status: "ok", message: `Found ${repos.length}: ${repos.join(", ")}` });
    } else {
      checks.push({ name: "repos", status: "warn", message: `No git repos found in ${config.repos}` });
    }
  } else {
    checks.push({ name: "repos", status: "error", message: `Directory not found: ${config.repos}` });
  }

  // Check 5: Workspaces directory
  const workspacesPath = resolve(root, config.workspaces);
  if (exists(workspacesPath)) {
    checks.push({ name: "workspaces", status: "ok", message: workspacesPath });
  } else {
    checks.push({ name: "workspaces", status: "error", message: `Directory not found: ${config.workspaces}` });
  }

  // Check 6: defaultWorktrees exist
  if (config.defaultWorktrees.length > 0) {
    const workspacesDirName = config.workspaces.replace(/^\.\//, "").replace(/\/$/, "");
    const availableRepos = listGitRepos(reposPath, [workspacesDirName]);
    const missing = config.defaultWorktrees.filter(r => !availableRepos.includes(r));
    if (missing.length > 0) {
      checks.push({ name: "defaultWorktrees", status: "warn", message: `Missing repos: ${missing.join(", ")}` });
    } else {
      checks.push({ name: "defaultWorktrees", status: "ok", message: config.defaultWorktrees.join(", ") });
    }
  } else {
    checks.push({ name: "defaultWorktrees", status: "warn", message: "Empty - 'wt new' won't create any worktrees" });
  }

  // Check 7: defaultSymlinks exist
  if (Array.isArray(config.defaultSymlinks)) {
    if (config.defaultSymlinks.length > 0) {
      const workspacesDirName = config.workspaces.replace(/^\.\//, "").replace(/\/$/, "");
      const availableRepos = listGitRepos(reposPath, [workspacesDirName]);
      const missing = config.defaultSymlinks.filter(r => !availableRepos.includes(r));
      if (missing.length > 0) {
        checks.push({ name: "defaultSymlinks", status: "warn", message: `Missing repos: ${missing.join(", ")}` });
      } else {
        checks.push({ name: "defaultSymlinks", status: "ok", message: config.defaultSymlinks.join(", ") });
      }
    }
  } else {
    // defaultSymlinks is "*" - symlink all repos except defaultWorktrees
    checks.push({ name: "defaultSymlinks", status: "ok", message: '"*" (all repos except defaultWorktrees)' });
  }

  // Check 8: Verify features in state
  if (state) {
    const features = Object.keys(state.features);
    if (features.length > 0) {
      const issues: string[] = [];
      for (const name of features) {
        const featurePath = join(workspacesPath, name);
        if (!exists(featurePath)) {
          issues.push(`${name} (directory missing)`);
        }
      }
      if (issues.length > 0) {
        checks.push({ name: "features", status: "warn", message: `Orphaned in state: ${issues.join(", ")}` });
      } else {
        checks.push({ name: "features", status: "ok", message: `${features.length} feature(s)` });
      }
    }
  }

  // Check 9: Open command
  const openCmd = config.openCommand.split(" ")[0];
  try {
    const result = Bun.spawnSync(["which", openCmd]);
    if (result.exitCode === 0) {
      checks.push({ name: "openCommand", status: "ok", message: `'${config.openCommand}' found` });
    } else {
      checks.push({ name: "openCommand", status: "warn", message: `'${openCmd}' not found in PATH` });
    }
  } catch {
    checks.push({ name: "openCommand", status: "warn", message: `Could not verify '${openCmd}'` });
  }

  printChecks(checks);

  const hasErrors = checks.some(c => c.status === "error");
  const hasWarnings = checks.some(c => c.status === "warn");

  console.log("");
  if (hasErrors) {
    console.log("Some checks failed. Fix the errors above.");
    process.exit(1);
  } else if (hasWarnings) {
    console.log("All good, but some warnings to review.");
  } else {
    console.log("All checks passed!");
  }
}

function printChecks(checks: Check[]): void {
  console.log("wt doctor\n");

  for (const check of checks) {
    const icon = check.status === "ok" ? "✓" : check.status === "warn" ? "⚠" : "✗";
    const color = check.status === "ok" ? "" : check.status === "warn" ? "" : "";
    console.log(`${icon} ${check.name}: ${check.message}`);
  }
}
