#!/usr/bin/env bun
// @bun
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: (newValue) => all[name] = () => newValue
    });
};

// src/lib/template.ts
var exports_template = {};
__export(exports_template, {
  generateWorkspaceClaudeMd: () => generateWorkspaceClaudeMd
});
function generateWorkspaceClaudeMd(data) {
  const { feature, branchPrefix, worktrees, symlinks, availableRepos } = data;
  const branch = `${branchPrefix}${feature}`;
  let md = `# Feature: ${feature}

`;
  if (worktrees.length > 0) {
    md += `## Editable repos (worktrees on branch \`${branch}\`):
`;
    for (const wt of worktrees) {
      md += `- ${wt}
`;
    }
    md += `
`;
  }
  if (symlinks.length > 0) {
    md += `## Context repos (symlinks - read-only):
`;
    for (const sl of symlinks) {
      md += `- ${sl}
`;
    }
    md += `
`;
  }
  if (availableRepos.length > 0) {
    md += `## Available repos (can be added):
`;
    for (const repo of availableRepos) {
      md += `- ${repo}
`;
    }
    md += `
`;
  }
  md += `## Commands
`;
  md += `- \`wt add <repo>\` - add repo as worktree (editable, default)
`;
  md += `- \`wt add --link <repo>\` - add repo as symlink (read-only context)
`;
  md += `- \`wt set done\` - mark this feature as complete
`;
  md += `- \`wt open\` - open new claude session here
`;
  return md;
}

// src/commands/init.ts
import { join as join4 } from "path";

// src/lib/fs.ts
import { mkdirSync, rmSync, symlinkSync, readdirSync, statSync, lstatSync } from "fs";
import { join } from "path";
function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}
function ensureDir(path) {
  if (!exists(path)) {
    mkdirSync(path, { recursive: true });
  }
}
function removeDir(path) {
  if (exists(path)) {
    rmSync(path, { recursive: true, force: true });
  }
}
function createSymlink(target, linkPath) {
  if (exists(linkPath)) {
    throw new Error(`Path already exists: ${linkPath}`);
  }
  symlinkSync(target, linkPath);
}
function listDirs(path) {
  if (!exists(path)) {
    return [];
  }
  return readdirSync(path).filter((name) => {
    const fullPath = join(path, name);
    return statSync(fullPath).isDirectory() && !name.startsWith(".");
  });
}

// src/lib/config.ts
import { join as join2 } from "path";
var DEFAULT_CONFIG = {
  repos: "./repos",
  workspaces: "./workspaces",
  branchPrefix: "",
  openCommand: "claude",
  defaultWorktrees: [],
  defaultSymlinks: []
};
function getConfigPath(root) {
  return join2(root, ".wt", "config.json");
}
async function readConfig(root) {
  const configPath = getConfigPath(root);
  try {
    const file = Bun.file(configPath);
    const data = await file.json();
    return { ...DEFAULT_CONFIG, ...data };
  } catch {
    return DEFAULT_CONFIG;
  }
}
async function writeConfig(root, config) {
  const configPath = getConfigPath(root);
  await Bun.write(configPath, JSON.stringify(config, null, 2) + `
`);
}
async function updateConfig(root, updates) {
  const current = await readConfig(root);
  const updated = { ...current, ...updates };
  await writeConfig(root, updated);
  return updated;
}

// src/lib/state.ts
import { join as join3 } from "path";
var DEFAULT_STATE = {
  features: {}
};
function getStatePath(root) {
  return join3(root, ".wt", "state.json");
}
async function readState(root) {
  const statePath = getStatePath(root);
  try {
    const file = Bun.file(statePath);
    const data = await file.json();
    return { ...DEFAULT_STATE, ...data };
  } catch {
    return DEFAULT_STATE;
  }
}
async function writeState(root, state) {
  const statePath = getStatePath(root);
  await Bun.write(statePath, JSON.stringify(state, null, 2) + `
`);
}
async function getFeature(root, name) {
  const state = await readState(root);
  return state.features[name] || null;
}
async function setFeature(root, name, feature) {
  const state = await readState(root);
  state.features[name] = feature;
  await writeState(root, state);
}
async function removeFeature(root, name) {
  const state = await readState(root);
  delete state.features[name];
  await writeState(root, state);
}
async function updateFeatureStatus(root, name, status) {
  const state = await readState(root);
  if (state.features[name]) {
    state.features[name].status = status;
    await writeState(root, state);
  }
}

// src/commands/init.ts
async function init(path) {
  const root = path ? path.startsWith("/") ? path : join4(process.cwd(), path) : process.cwd();
  const wtDir = join4(root, ".wt");
  if (exists(wtDir)) {
    console.error(`Error: .wt already exists at ${root}`);
    process.exit(1);
  }
  ensureDir(wtDir);
  ensureDir(join4(root, "repos"));
  ensureDir(join4(root, "workspaces"));
  const config = {
    repos: "./repos",
    workspaces: "./workspaces",
    branchPrefix: "",
    openCommand: "claude",
    defaultWorktrees: [],
    defaultSymlinks: []
  };
  await writeConfig(root, config);
  const state = {
    features: {}
  };
  await writeState(root, state);
  console.log(`Initialized wt workspace at ${root}`);
  console.log("");
  console.log("Next steps:");
  console.log("  1. Clone repos into ./repos/");
  console.log(`  2. Configure defaults: wt config set defaultWorktrees '["repo1", "repo2"]'`);
  console.log("  3. Create a feature: wt new my-feature");
}

// src/commands/new.ts
import { join as join6, resolve } from "path";
var {spawn } = globalThis.Bun;

// src/lib/find-root.ts
import { dirname, join as join5 } from "path";
function findRoot(startPath = process.cwd()) {
  let current = startPath;
  while (current !== "/") {
    const wtPath = join5(current, ".wt");
    if (exists(wtPath)) {
      return current;
    }
    current = dirname(current);
  }
  return null;
}
function findRootOrExit(startPath) {
  const root = findRoot(startPath);
  if (!root) {
    console.error("Error: Not inside a wt workspace. Run 'wt init' first.");
    process.exit(1);
  }
  return root;
}
function getCurrentFeature(startPath = process.cwd()) {
  const root = findRoot(startPath);
  if (!root)
    return null;
  const relative = startPath.replace(root, "").replace(/^\//, "");
  const parts = relative.split("/");
  if (parts[0] === "workspaces" && parts[1]) {
    return parts[1];
  }
  return null;
}

// src/lib/git.ts
async function runGit(args, cwd) {
  const proc = Bun.spawn(["git", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe"
  });
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text()
  ]);
  const exitCode = await proc.exited;
  return { stdout, stderr, exitCode };
}
async function addWorktree(options) {
  const { repoPath, worktreePath, branch } = options;
  const branchExists = await checkBranchExists(repoPath, branch);
  let result;
  if (branchExists) {
    result = await runGit(["worktree", "add", worktreePath, branch], repoPath);
  } else {
    result = await runGit(["worktree", "add", worktreePath, "-b", branch], repoPath);
  }
  if (result.exitCode !== 0) {
    throw new Error(`git worktree add failed: ${result.stderr || result.stdout}`);
  }
}
async function removeWorktree(options) {
  const { repoPath, worktreePath, force } = options;
  const args = ["worktree", "remove", worktreePath];
  if (force) {
    args.push("--force");
  }
  const result = await runGit(args, repoPath);
  if (result.exitCode !== 0) {
    throw new Error(`git worktree remove failed: ${result.stderr}`);
  }
}
async function checkBranchExists(repoPath, branch) {
  const result = await runGit(["rev-parse", "--verify", branch], repoPath);
  return result.exitCode === 0;
}

// src/commands/new.ts
async function newFeature(name, options = {}) {
  const root = findRootOrExit();
  const config = await readConfig(root);
  const reposPath = resolve(root, config.repos);
  const workspacesPath = resolve(root, config.workspaces);
  const featurePath = join6(workspacesPath, name);
  if (exists(featurePath)) {
    console.error(`Error: Feature '${name}' already exists at ${featurePath}`);
    process.exit(1);
  }
  const availableRepos = listDirs(reposPath);
  if (availableRepos.length === 0) {
    console.error(`Error: No repos found in ${reposPath}`);
    console.error("Clone your repos there first, then try again.");
    process.exit(1);
  }
  ensureDir(featurePath);
  const createdWorktrees = [];
  const createdSymlinks = [];
  const branch = `${config.branchPrefix}${name}`;
  for (const repo of config.defaultWorktrees) {
    if (!availableRepos.includes(repo)) {
      console.warn(`Warning: Repo '${repo}' not found in ${reposPath}, skipping`);
      continue;
    }
    const repoPath = join6(reposPath, repo);
    const worktreePath = join6(featurePath, repo);
    try {
      console.log(`Creating worktree for ${repo}...`);
      await addWorktree({
        repoPath,
        worktreePath,
        branch
      });
      createdWorktrees.push(repo);
    } catch (err) {
      console.error(`Error creating worktree for ${repo}: ${err}`);
    }
  }
  for (const repo of config.defaultSymlinks) {
    if (!availableRepos.includes(repo)) {
      console.warn(`Warning: Repo '${repo}' not found in ${reposPath}, skipping`);
      continue;
    }
    if (createdWorktrees.includes(repo)) {
      continue;
    }
    const targetPath = join6("..", "..", "repos", repo);
    const linkPath = join6(featurePath, repo);
    try {
      console.log(`Creating symlink for ${repo}...`);
      createSymlink(targetPath, linkPath);
      createdSymlinks.push(repo);
    } catch (err) {
      console.error(`Error creating symlink for ${repo}: ${err}`);
    }
  }
  const addedRepos = new Set([...createdWorktrees, ...createdSymlinks]);
  const remainingRepos = availableRepos.filter((r) => !addedRepos.has(r));
  const templateData = {
    feature: name,
    branchPrefix: config.branchPrefix,
    worktrees: createdWorktrees,
    symlinks: createdSymlinks,
    availableRepos: remainingRepos
  };
  const claudeMd = generateWorkspaceClaudeMd(templateData);
  await Bun.write(join6(featurePath, "CLAUDE.md"), claudeMd);
  const feature = {
    status: "wip",
    created: new Date().toISOString(),
    worktrees: createdWorktrees,
    symlinks: createdSymlinks
  };
  await setFeature(root, name, feature);
  console.log("");
  console.log(`Created feature '${name}' at ${featurePath}`);
  console.log(`  Worktrees: ${createdWorktrees.join(", ") || "(none)"}`);
  console.log(`  Symlinks: ${createdSymlinks.join(", ") || "(none)"}`);
  if (options.open) {
    console.log("");
    console.log(`Opening ${config.openCommand}...`);
    spawn([config.openCommand], {
      cwd: featurePath,
      stdio: ["inherit", "inherit", "inherit"]
    });
  }
}

// src/commands/rm.ts
import { join as join7, resolve as resolve2 } from "path";
async function rm(name, options = {}) {
  const root = findRootOrExit();
  const config = await readConfig(root);
  const reposPath = resolve2(root, config.repos);
  const workspacesPath = resolve2(root, config.workspaces);
  const featurePath = join7(workspacesPath, name);
  if (!exists(featurePath)) {
    console.error(`Error: Feature '${name}' not found at ${featurePath}`);
    process.exit(1);
  }
  const feature = await getFeature(root, name);
  if (feature?.worktrees) {
    for (const repo of feature.worktrees) {
      const worktreePath = join7(featurePath, repo);
      const repoPath = join7(reposPath, repo);
      if (exists(worktreePath)) {
        try {
          console.log(`Removing worktree ${repo}...`);
          await removeWorktree({
            repoPath,
            worktreePath,
            force: options.force
          });
        } catch (err) {
          console.error(`Error removing worktree ${repo}: ${err}`);
          if (!options.force) {
            console.error("Use --force to force removal");
            process.exit(1);
          }
        }
      }
    }
  }
  console.log(`Removing workspace directory...`);
  removeDir(featurePath);
  await removeFeature(root, name);
  console.log(`Removed feature '${name}'`);
}

// src/commands/ls.ts
async function ls() {
  const root = findRootOrExit();
  const state = await readState(root);
  const features = Object.entries(state.features);
  if (features.length === 0) {
    console.log("No features found.");
    console.log("Create one with: wt new <feature-name>");
    return;
  }
  console.log(`Features:
`);
  for (const [name, feature] of features) {
    const statusIcon = feature.status === "wip" ? "\uD83D\uDD27" : "\u2705";
    const worktrees = feature.worktrees.length > 0 ? feature.worktrees.join(", ") : "-";
    const symlinks = feature.symlinks.length > 0 ? feature.symlinks.join(", ") : "-";
    console.log(`${statusIcon} ${name} [${feature.status}]`);
    console.log(`   Created: ${new Date(feature.created).toLocaleDateString()}`);
    console.log(`   Worktrees: ${worktrees}`);
    console.log(`   Symlinks: ${symlinks}`);
    console.log("");
  }
}

// src/commands/open.ts
import { join as join8, resolve as resolve3 } from "path";
var {spawn: spawn2 } = globalThis.Bun;
async function open(featureName) {
  const root = findRootOrExit();
  const config = await readConfig(root);
  let name = featureName;
  if (!name) {
    name = getCurrentFeature();
    if (!name) {
      console.error("Error: Not inside a feature workspace.");
      console.error("Usage: wt open <feature-name>");
      process.exit(1);
    }
  }
  const workspacesPath = resolve3(root, config.workspaces);
  const featurePath = join8(workspacesPath, name);
  if (!exists(featurePath)) {
    console.error(`Error: Feature '${name}' not found at ${featurePath}`);
    process.exit(1);
  }
  const feature = await getFeature(root, name);
  if (!feature) {
    console.warn(`Warning: Feature '${name}' exists but is not in state.json`);
  }
  console.log(`Opening ${config.openCommand} in ${featurePath}...`);
  spawn2([config.openCommand], {
    cwd: featurePath,
    stdio: ["inherit", "inherit", "inherit"]
  });
}

// src/commands/add.ts
import { join as join9, resolve as resolve4 } from "path";
async function add(repo, options = {}) {
  const root = findRootOrExit();
  const config = await readConfig(root);
  const featureName = getCurrentFeature();
  if (!featureName) {
    console.error("Error: Not inside a feature workspace.");
    console.error("Run this command from within a workspace directory.");
    process.exit(1);
  }
  const reposPath = resolve4(root, config.repos);
  const workspacesPath = resolve4(root, config.workspaces);
  const featurePath = join9(workspacesPath, featureName);
  const availableRepos = listDirs(reposPath);
  if (!availableRepos.includes(repo)) {
    console.error(`Error: Repo '${repo}' not found in ${reposPath}`);
    console.error(`Available repos: ${availableRepos.join(", ")}`);
    process.exit(1);
  }
  const targetPath = join9(featurePath, repo);
  if (exists(targetPath)) {
    console.error(`Error: '${repo}' already exists in this workspace`);
    process.exit(1);
  }
  const feature = await getFeature(root, featureName);
  if (!feature) {
    console.error(`Error: Feature '${featureName}' not found in state`);
    process.exit(1);
  }
  if (options.link) {
    const linkTarget = join9("..", "..", "repos", repo);
    console.log(`Creating symlink for ${repo}...`);
    createSymlink(linkTarget, targetPath);
    feature.symlinks.push(repo);
    console.log(`Added ${repo} as symlink (read-only)`);
  } else {
    const repoPath = join9(reposPath, repo);
    const branch = `${config.branchPrefix}${featureName}`;
    console.log(`Creating worktree for ${repo} on branch ${branch}...`);
    await addWorktree({
      repoPath,
      worktreePath: targetPath,
      branch
    });
    feature.worktrees.push(repo);
    console.log(`Added ${repo} as worktree (editable)`);
  }
  await setFeature(root, featureName, feature);
  const { generateWorkspaceClaudeMd: generateWorkspaceClaudeMd2, TemplateData: TemplateData2 } = await Promise.resolve().then(() => exports_template);
  const addedRepos = new Set([...feature.worktrees, ...feature.symlinks]);
  const remainingRepos = availableRepos.filter((r) => !addedRepos.has(r));
  const templateData = {
    feature: featureName,
    branchPrefix: config.branchPrefix,
    worktrees: feature.worktrees,
    symlinks: feature.symlinks,
    availableRepos: remainingRepos
  };
  const claudeMd = generateWorkspaceClaudeMd2(templateData);
  await Bun.write(join9(featurePath, "CLAUDE.md"), claudeMd);
}

// src/commands/set.ts
async function set(status) {
  if (status !== "wip" && status !== "done") {
    console.error("Error: Status must be 'wip' or 'done'");
    process.exit(1);
  }
  const root = findRootOrExit();
  const featureName = getCurrentFeature();
  if (!featureName) {
    console.error("Error: Not inside a feature workspace.");
    console.error("Run this command from within a workspace directory.");
    process.exit(1);
  }
  const feature = await getFeature(root, featureName);
  if (!feature) {
    console.error(`Error: Feature '${featureName}' not found in state`);
    process.exit(1);
  }
  await updateFeatureStatus(root, featureName, status);
  const icon = status === "done" ? "\u2705" : "\uD83D\uDD27";
  console.log(`${icon} Feature '${featureName}' marked as ${status}`);
}

// src/commands/clear.ts
async function clear() {
  const root = findRootOrExit();
  const state = await readState(root);
  const doneFeatures = Object.entries(state.features).filter(([_, feature]) => feature.status === "done").map(([name, _]) => name);
  if (doneFeatures.length === 0) {
    console.log("No completed features to clear.");
    return;
  }
  console.log(`Clearing ${doneFeatures.length} completed feature(s)...
`);
  for (const name of doneFeatures) {
    console.log(`Removing ${name}...`);
    await rm(name, { force: true });
    console.log("");
  }
  console.log(`Cleared ${doneFeatures.length} feature(s).`);
}

// src/commands/config.ts
var VALID_KEYS = [
  "repos",
  "workspaces",
  "branchPrefix",
  "openCommand",
  "defaultWorktrees",
  "defaultSymlinks"
];
async function configGet(key) {
  const root = findRootOrExit();
  const config = await readConfig(root);
  if (key) {
    if (!VALID_KEYS.includes(key)) {
      console.error(`Error: Unknown config key '${key}'`);
      console.error(`Valid keys: ${VALID_KEYS.join(", ")}`);
      process.exit(1);
    }
    const value = config[key];
    console.log(JSON.stringify(value, null, 2));
  } else {
    console.log(JSON.stringify(config, null, 2));
  }
}
async function configSet(key, value) {
  const root = findRootOrExit();
  if (!VALID_KEYS.includes(key)) {
    console.error(`Error: Unknown config key '${key}'`);
    console.error(`Valid keys: ${VALID_KEYS.join(", ")}`);
    process.exit(1);
  }
  let parsedValue;
  try {
    parsedValue = JSON.parse(value);
  } catch {
    parsedValue = value;
  }
  if (key === "defaultWorktrees" || key === "defaultSymlinks") {
    if (!Array.isArray(parsedValue)) {
      console.error(`Error: ${key} must be a JSON array, e.g., '["repo1", "repo2"]'`);
      process.exit(1);
    }
  }
  await updateConfig(root, { [key]: parsedValue });
  console.log(`Set ${key} = ${JSON.stringify(parsedValue)}`);
}

// src/index.ts
var HELP = `
wt - Worktree Workspace Manager

Usage:
  wt init [path]              Initialize a new wt workspace
  wt new <feature> [-o]       Create a new feature workspace
  wt rm <feature> [-f]        Remove a feature and its worktrees
  wt ls                       List all features
  wt open [feature]           Open editor in workspace
  wt add <repo> [-l]          Add repo to current workspace
  wt set <wip|done>           Set feature status
  wt clear                    Remove all done features
  wt config get [key]         Show configuration
  wt config set <key> <value> Update configuration

Flags:
  -o, --open    Open editor after creating workspace
  -l, --link    Add repo as symlink instead of worktree
  -f, --force   Force remove dirty worktrees
  -h, --help    Show this help message

Examples:
  wt init ~/Projects/my-mono
  wt new feature-auth -o
  wt add clerk_go
  wt add docs --link
  wt set done
  wt clear
`;
function parseArgs(args) {
  const flags = {};
  const positional = [];
  let command = "";
  for (const arg of args) {
    if (arg.startsWith("--")) {
      flags[arg.slice(2)] = true;
    } else if (arg.startsWith("-")) {
      for (const char of arg.slice(1)) {
        flags[char] = true;
      }
    } else if (!command) {
      command = arg;
    } else {
      positional.push(arg);
    }
  }
  return { command, positional, flags };
}
async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(HELP);
    process.exit(0);
  }
  const { command, positional, flags } = parseArgs(args);
  try {
    switch (command) {
      case "init":
        await init(positional[0]);
        break;
      case "new":
        if (!positional[0]) {
          console.error("Error: Feature name required");
          console.error("Usage: wt new <feature-name> [-o]");
          process.exit(1);
        }
        await newFeature(positional[0], {
          open: flags.o || flags.open
        });
        break;
      case "rm":
        if (!positional[0]) {
          console.error("Error: Feature name required");
          console.error("Usage: wt rm <feature-name> [-f]");
          process.exit(1);
        }
        await rm(positional[0], {
          force: flags.f || flags.force
        });
        break;
      case "ls":
        await ls();
        break;
      case "open":
        await open(positional[0]);
        break;
      case "add":
        if (!positional[0]) {
          console.error("Error: Repo name required");
          console.error("Usage: wt add <repo-name> [-l]");
          process.exit(1);
        }
        await add(positional[0], {
          link: flags.l || flags.link
        });
        break;
      case "set":
        if (!positional[0]) {
          console.error("Error: Status required");
          console.error("Usage: wt set <wip|done>");
          process.exit(1);
        }
        await set(positional[0]);
        break;
      case "clear":
        await clear();
        break;
      case "config":
        const subCommand = positional[0];
        if (subCommand === "get") {
          await configGet(positional[1]);
        } else if (subCommand === "set") {
          if (!positional[1] || !positional[2]) {
            console.error("Error: Key and value required");
            console.error("Usage: wt config set <key> <value>");
            process.exit(1);
          }
          await configSet(positional[1], positional[2]);
        } else {
          console.error("Error: Unknown config subcommand");
          console.error("Usage: wt config get [key] | wt config set <key> <value>");
          process.exit(1);
        }
        break;
      default:
        console.error(`Error: Unknown command '${command}'`);
        console.log(HELP);
        process.exit(1);
    }
  } catch (err) {
    console.error(`Error: ${err}`);
    process.exit(1);
  }
}
main();
