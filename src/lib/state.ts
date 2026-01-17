import { join } from "node:path";

export interface Feature {
  status: "wip" | "done";
  created: string;
  worktrees: string[];
  symlinks: string[];
}

export interface State {
  features: Record<string, Feature>;
}

const DEFAULT_STATE: State = {
  features: {},
};

export function getStatePath(root: string): string {
  return join(root, ".wt", "state.json");
}

export async function readState(root: string): Promise<State> {
  const statePath = getStatePath(root);
  try {
    const file = Bun.file(statePath);
    const data = await file.json();
    return { ...DEFAULT_STATE, ...data };
  } catch {
    return DEFAULT_STATE;
  }
}

export async function writeState(root: string, state: State): Promise<void> {
  const statePath = getStatePath(root);
  await Bun.write(statePath, JSON.stringify(state, null, 2) + "\n");
}

export async function getFeature(
  root: string,
  name: string
): Promise<Feature | null> {
  const state = await readState(root);
  return state.features[name] || null;
}

export async function setFeature(
  root: string,
  name: string,
  feature: Feature
): Promise<void> {
  const state = await readState(root);
  state.features[name] = feature;
  await writeState(root, state);
}

export async function removeFeature(root: string, name: string): Promise<void> {
  const state = await readState(root);
  delete state.features[name];
  await writeState(root, state);
}

export async function updateFeatureStatus(
  root: string,
  name: string,
  status: "wip" | "done"
): Promise<void> {
  const state = await readState(root);
  if (state.features[name]) {
    state.features[name].status = status;
    await writeState(root, state);
  }
}
