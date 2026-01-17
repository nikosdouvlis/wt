import { findRootOrExit, getCurrentFeature } from "../lib/find-root.ts";
import { getFeature, updateFeatureStatus } from "../lib/state.ts";

export async function set(status: string): Promise<void> {
  if (status !== "wip" && status !== "done") {
    console.error("Error: Status must be 'wip' or 'done'");
    process.exit(1);
  }

  const root = findRootOrExit();

  // Get current feature
  const featureName = getCurrentFeature();
  if (!featureName) {
    console.error("Error: Not inside a feature workspace.");
    console.error("Run this command from within a workspace directory.");
    process.exit(1);
  }

  // Verify feature exists
  const feature = await getFeature(root, featureName);
  if (!feature) {
    console.error(`Error: Feature '${featureName}' not found in state`);
    process.exit(1);
  }

  // Update status
  await updateFeatureStatus(root, featureName, status);

  const icon = status === "done" ? "✅" : "🔧";
  console.log(`${icon} Feature '${featureName}' marked as ${status}`);
}
