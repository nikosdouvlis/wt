import { join, resolve } from "node:path";
import { spawn } from "bun";
import { findRootOrExit, getCurrentFeature } from "../lib/find-root.ts";
import { readConfig } from "../lib/config.ts";
import { getFeature } from "../lib/state.ts";
import { exists } from "../lib/fs.ts";

export async function open(featureName?: string): Promise<void> {
  const root = findRootOrExit();
  const config = await readConfig(root);

  // Determine which feature to open
  let name = featureName;

  if (!name) {
    // Try to get current feature from cwd
    name = getCurrentFeature();
    if (!name) {
      console.error("Error: Not inside a feature workspace.");
      console.error("Usage: wt open <feature-name>");
      process.exit(1);
    }
  }

  const workspacesPath = resolve(root, config.workspaces);
  const featurePath = join(workspacesPath, name);

  // Check if feature exists
  if (!exists(featurePath)) {
    console.error(`Error: Feature '${name}' not found at ${featurePath}`);
    process.exit(1);
  }

  // Verify feature is in state
  const feature = await getFeature(root, name);
  if (!feature) {
    console.warn(`Warning: Feature '${name}' exists but is not in state.json`);
  }

  console.log(`Opening ${config.openCommand} in ${featurePath}...`);

  spawn([config.openCommand], {
    cwd: featurePath,
    stdio: ["inherit", "inherit", "inherit"],
  });
}
