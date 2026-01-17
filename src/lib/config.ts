import { join } from "node:path";

export interface Config {
  repos: string;
  workspaces: string;
  branchPrefix: string;
  openCommand: string;
  defaultWorktrees: string[];
  defaultSymlinks: string[] | "*";
  copyToRoot: string[];
}

const DEFAULT_CONFIG: Config = {
  repos: "./repos",
  workspaces: "./workspaces",
  branchPrefix: "",
  openCommand: "claude",
  defaultWorktrees: [],
  defaultSymlinks: "*",
  copyToRoot: [],
};

export function getConfigPath(root: string): string {
  return join(root, ".wt", "config.json");
}

export async function readConfig(root: string): Promise<Config> {
  const configPath = getConfigPath(root);
  try {
    const file = Bun.file(configPath);
    const data = await file.json();
    return { ...DEFAULT_CONFIG, ...data };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export async function writeConfig(root: string, config: Config): Promise<void> {
  const configPath = getConfigPath(root);
  await Bun.write(configPath, JSON.stringify(config, null, 2) + "\n");
}

export async function updateConfig(
  root: string,
  updates: Partial<Config>
): Promise<Config> {
  const current = await readConfig(root);
  const updated = { ...current, ...updates };
  await writeConfig(root, updated);
  return updated;
}
