import { findRootOrExit } from "../lib/find-root.ts";
import { readConfig, updateConfig, Config } from "../lib/config.ts";

type ConfigKey = keyof Config;

const VALID_KEYS: ConfigKey[] = [
  "repos",
  "workspaces",
  "branchPrefix",
  "openCommand",
  "defaultWorktrees",
  "defaultSymlinks",
  "copyToRoot",
];

const CONFIG_DESCRIPTIONS: Record<ConfigKey, string> = {
  repos: "Path to directory containing git repos (use \".\" for flat layout with repos at root)",
  workspaces: "Path to directory where feature workspaces are created",
  branchPrefix: "Prefix for branch names. Empty = \"wt/feature\", \"nikos/\" = \"nikos/feature\"",
  openCommand: "Command to run with -o/--open flag (default: \"claude\")",
  defaultWorktrees: "Repos to create as worktrees (editable) when running 'wt new'",
  defaultSymlinks: "Repos to symlink when running 'wt new'. Use \"*\" for all repos except defaultWorktrees",
  copyToRoot: "Files/dirs to copy to workspace root. Use \"repo:path\" for specific repo, e.g. [\"javascript:.claude\"]",
};

export async function configShow(): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);

  console.log("wt configuration\n");
  console.log(`Root: ${root}\n`);

  for (const key of VALID_KEYS) {
    const value = config[key];
    let displayValue: string;
    if (value === "*") {
      displayValue = '"*" (all repos except defaultWorktrees)';
    } else if (Array.isArray(value)) {
      displayValue = value.length > 0 ? JSON.stringify(value) : "(empty)";
    } else {
      displayValue = value || "(not set)";
    }

    console.log(`${key}: ${displayValue}`);
    console.log(`  ${CONFIG_DESCRIPTIONS[key]}`);
    console.log("");
  }

  console.log("Usage:");
  console.log("  wt config get <key>         Show value for a key");
  console.log("  wt config set <key> <value> Update a config value");
}

export async function configGet(key?: string): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);

  if (key) {
    if (!VALID_KEYS.includes(key as ConfigKey)) {
      console.error(`Error: Unknown config key '${key}'`);
      console.error(`Valid keys: ${VALID_KEYS.join(", ")}`);
      process.exit(1);
    }

    const value = config[key as ConfigKey];
    console.log(JSON.stringify(value, null, 2));
  } else {
    console.log(JSON.stringify(config, null, 2));
  }
}

export async function configSet(key: string, value: string): Promise<void> {
  const root = findRootOrExit();

  if (!VALID_KEYS.includes(key as ConfigKey)) {
    console.error(`Error: Unknown config key '${key}'`);
    console.error(`Valid keys: ${VALID_KEYS.join(", ")}`);
    process.exit(1);
  }

  let parsedValue: string | string[];

  // Try to parse as JSON (for arrays)
  try {
    parsedValue = JSON.parse(value);
  } catch {
    parsedValue = value;
  }

  // Validate array types
  if (key === "defaultWorktrees" || key === "copyToRoot") {
    if (!Array.isArray(parsedValue)) {
      console.error(`Error: ${key} must be a JSON array, e.g., '["repo1", "repo2"]'`);
      process.exit(1);
    }
  }

  // Validate defaultSymlinks (can be "*" or array)
  if (key === "defaultSymlinks") {
    if (parsedValue !== "*" && !Array.isArray(parsedValue)) {
      console.error(`Error: ${key} must be "*" or a JSON array, e.g., '["repo1", "repo2"]'`);
      process.exit(1);
    }
  }

  await updateConfig(root, { [key]: parsedValue });
  console.log(`Set ${key} = ${JSON.stringify(parsedValue)}`);
}
