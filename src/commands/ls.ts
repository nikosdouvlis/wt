import { findRootOrExit } from "../lib/find-root.ts";
import { readState } from "../lib/state.ts";

export async function ls(): Promise<void> {
  const root = findRootOrExit();
  const state = await readState(root);

  const features = Object.entries(state.features);

  if (features.length === 0) {
    console.log("No features found.");
    console.log("Create one with: wt new <feature-name>");
    return;
  }

  console.log("Features:\n");

  for (const [name, feature] of features) {
    const statusIcon = feature.status === "wip" ? "🔧" : "✅";
    const worktrees = feature.worktrees.length > 0 ? feature.worktrees.join(", ") : "-";
    const symlinks = feature.symlinks.length > 0 ? feature.symlinks.join(", ") : "-";

    console.log(`${statusIcon} ${name} [${feature.status}]`);
    console.log(`   Created: ${new Date(feature.created).toLocaleDateString()}`);
    console.log(`   Worktrees: ${worktrees}`);
    console.log(`   Symlinks: ${symlinks}`);
    console.log("");
  }
}
