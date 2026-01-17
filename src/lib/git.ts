export interface WorktreeAddOptions {
  repoPath: string; // Path to the source repo
  worktreePath: string; // Path where worktree should be created
  branch: string; // Branch name to create
}

export interface WorktreeRemoveOptions {
  repoPath: string; // Path to the source repo
  worktreePath: string;
  force?: boolean;
}

async function runGit(args: string[], cwd?: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const proc = Bun.spawn(["git", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);

  const exitCode = await proc.exited;

  return { stdout, stderr, exitCode };
}

/**
 * Add a git worktree
 */
export async function addWorktree(options: WorktreeAddOptions): Promise<void> {
  const { repoPath, worktreePath, branch } = options;

  // Check if branch already exists
  const branchExists = await checkBranchExists(repoPath, branch);

  let result;
  if (branchExists) {
    // Use existing branch
    result = await runGit(["worktree", "add", worktreePath, branch], repoPath);
  } else {
    // Create new branch
    result = await runGit(["worktree", "add", worktreePath, "-b", branch], repoPath);
  }

  if (result.exitCode !== 0) {
    throw new Error(`git worktree add failed: ${result.stderr || result.stdout}`);
  }
}

/**
 * Remove a git worktree
 */
export async function removeWorktree(
  options: WorktreeRemoveOptions
): Promise<void> {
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

/**
 * Check if a branch exists in a repo
 */
export async function checkBranchExists(
  repoPath: string,
  branch: string
): Promise<boolean> {
  const result = await runGit(["rev-parse", "--verify", branch], repoPath);
  return result.exitCode === 0;
}

/**
 * Get list of worktrees for a repo
 */
export async function listWorktrees(
  repoPath: string
): Promise<{ path: string; branch: string }[]> {
  const result = await runGit(["worktree", "list", "--porcelain"], repoPath);

  if (result.exitCode !== 0) {
    return [];
  }

  const output = result.stdout;
  const worktrees: { path: string; branch: string }[] = [];
  let current: { path?: string; branch?: string } = {};

  for (const line of output.split("\n")) {
    if (line.startsWith("worktree ")) {
      if (current.path) {
        worktrees.push({
          path: current.path,
          branch: current.branch || "",
        });
      }
      current = { path: line.replace("worktree ", "") };
    } else if (line.startsWith("branch ")) {
      current.branch = line.replace("branch refs/heads/", "");
    }
  }

  if (current.path) {
    worktrees.push({
      path: current.path,
      branch: current.branch || "",
    });
  }

  return worktrees;
}
