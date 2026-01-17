# wt

A CLI tool for managing git worktree-based workspaces. Create isolated feature workspaces that combine multiple repos, each with their own worktree branches.

## Installation

Requires [Bun](https://bun.sh).

```bash
# Clone and link locally
git clone https://github.com/nikosdouvlis/wt.git
cd wt
bun install
bun run link
```

This installs the `wt` command globally and sets up zsh completions.

### Building a standalone binary

```bash
bun run build
# Creates ./wt binary you can move anywhere in your PATH
```

## Quick Start

```bash
# Initialize a workspace (standard layout with repos in ./repos/)
wt init ~/Projects/my-mono

# Or use flat layout if repos are already at root level
wt init ~/Projects/existing-mono --flat

# Clone your repos into ./repos/ (standard layout)
cd ~/Projects/my-mono/repos
git clone git@github.com:org/api.git
git clone git@github.com:org/web.git

# Configure which repos to include by default in new workspaces
wt config set defaultWorktrees '["api", "web"]'

# Create a feature workspace
wt new my-feature -o

# This creates:
# - workspaces/my-feature/api/     (worktree on branch my-feature)
# - workspaces/my-feature/web/     (worktree on branch my-feature)
# - Opens your editor in the workspace
```

## Commands

| Command | Description |
|---------|-------------|
| `wt init [path] [--flat]` | Initialize a new wt workspace |
| `wt new <feature> [-o] [-e]` | Create a new feature workspace |
| `wt rm <feature> [-f]` | Remove a feature and its worktrees |
| `wt rm --all [-f]` | Remove done features (--force for all) |
| `wt ls` | List all features |
| `wt open [feature]` | Open editor in workspace |
| `wt add <repo> [-l]` | Add repo to current workspace |
| `wt set <wip\|done>` | Set feature status |
| `wt doctor` | Check workspace health |
| `wt config` | Show config with explanations |
| `wt config get [key]` | Show config value |
| `wt config set <key> <value>` | Update config value |

## Flags

- `-o, --open` - Open editor after creating workspace
- `-e, --copy-env` - Copy .env files from repos to worktrees
- `-l, --link` - Add repo as symlink instead of worktree
- `-f, --force` - Force remove dirty worktrees
- `-a, --all` - Target all done features (or all with --force)
- `--flat` - Init with repos at root level

## Configuration

Config is stored in `.wt/config.json`:

| Key | Description |
|-----|-------------|
| `repos` | Path to git repos (default: `./repos`) |
| `workspaces` | Path to workspaces (default: `./workspaces`) |
| `branchPrefix` | Prefix for worktree branches (default: none) |
| `openCommand` | Editor command for `wt open` |
| `defaultWorktrees` | Repos to include as worktrees by default |
| `defaultSymlinks` | Repos to include as symlinks (`"*"` for all others) |
| `copyToRoot` | Files to copy to workspace root |

## Workflow Example

```bash
# Start a new feature
wt new auth-refactor -o -e

# Work on your feature...
# The workspace has isolated worktrees so you won't affect main

# Add another repo to the workspace
wt add docs --link  # symlink for docs you won't modify

# Mark feature as done when PR is merged
wt set done

# Clean up done features
wt rm --all
```

## Layout Modes

**Standard layout** (default): Repos live in `./repos/`, worktrees in `./workspaces/`
```
my-mono/
├── .wt/
├── repos/
│   ├── api/
│   └── web/
└── workspaces/
    └── my-feature/
        ├── api/    (worktree)
        └── web/    (worktree)
```

**Flat layout** (`--flat`): Repos at root level, useful for existing monorepos
```
existing-mono/
├── .wt/
├── api/
├── web/
└── workspaces/
    └── my-feature/
```
