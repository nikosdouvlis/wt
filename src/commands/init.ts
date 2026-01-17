import { join } from "node:path";
import { ensureDir, exists, listGitRepos } from "../lib/fs.ts";
import { writeConfig, Config } from "../lib/config.ts";
import { writeState, State } from "../lib/state.ts";

export interface InitOptions {
  flat?: boolean;
}

export async function init(
  path?: string,
  options: InitOptions = {}
): Promise<void> {
  const root = path
    ? path.startsWith("/")
      ? path
      : join(process.cwd(), path)
    : process.cwd();

  const wtDir = join(root, ".wt");

  if (exists(wtDir)) {
    console.error(`Error: .wt already exists at ${root}`);
    process.exit(1);
  }

  // Create directory structure
  ensureDir(wtDir);
  ensureDir(join(root, "workspaces"));

  // For standard layout, also create repos/
  if (!options.flat) {
    ensureDir(join(root, "repos"));
  }

  // Auto-detect repos for flat layout
  let detectedRepos: string[] = [];
  if (options.flat) {
    detectedRepos = listGitRepos(root, ["workspaces"]);
  }

  // Create default config
  const config: Config = {
    repos: options.flat ? "." : "./repos",
    workspaces: "./workspaces",
    branchPrefix: "",
    openCommand: "claude --dangerously-skip-permissions",
    defaultWorktrees: detectedRepos,
    defaultSymlinks: "*",
  };
  await writeConfig(root, config);

  // Create empty state
  const state: State = {
    features: {},
  };
  await writeState(root, state);

  console.log(`Initialized wt workspace at ${root}`);
  console.log(
    `  Layout: ${
      options.flat ? "flat (repos at root)" : "standard (repos in ./repos/)"
    }`
  );

  if (detectedRepos.length > 0) {
    console.log(`  Detected repos: ${detectedRepos.join(", ")}`);
  }

  console.log("");
  console.log("Next steps:");
  if (options.flat) {
    if (detectedRepos.length > 0) {
      console.log("  1. Review config: wt config");
      console.log("  2. Create a feature: wt new my-feature");
    } else {
      console.log("  1. Ensure your git repos are in this directory");
      console.log(
        "  2. Configure defaults: wt config set defaultWorktrees '[\"repo-name\"]'"
      );
      console.log("  3. Create a feature: wt new my-feature");
    }
  } else {
    console.log("  1. Clone repos into ./repos/");
    console.log(
      '  2. Configure defaults: wt config set defaultWorktrees \'["repo1", "repo2"]\''
    );
    console.log("  3. Create a feature: wt new my-feature");
  }
}
