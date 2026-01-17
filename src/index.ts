#!/usr/bin/env bun

import { init } from "./commands/init.ts";
import { newFeature } from "./commands/new.ts";
import { rm } from "./commands/rm.ts";
import { ls } from "./commands/ls.ts";
import { open } from "./commands/open.ts";
import { add } from "./commands/add.ts";
import { set } from "./commands/set.ts";
import { configShow, configGet, configSet } from "./commands/config.ts";
import { doctor } from "./commands/doctor.ts";

const HELP = `
wt - Worktree Workspace Manager

Usage:
  wt init [path] [--flat]     Initialize a new wt workspace
  wt new <feature> [-o] [-e]  Create a new feature workspace
  wt rm <feature> [-f]        Remove a feature and its worktrees
  wt rm --all [-f]            Remove done features (--force for all)
  wt ls                       List all features
  wt open [feature]           Open editor in workspace
  wt add <repo> [-l]          Add repo to current workspace
  wt set <wip|done>           Set feature status
  wt doctor                   Check workspace health
  wt config                   Show config with explanations
  wt config get [key]         Show config value (raw JSON)
  wt config set <key> <value> Update config value

Flags:
  -o, --open      Open editor after creating workspace
  -e, --copy-env  Copy .env files from repos to worktrees
  -l, --link      Add repo as symlink instead of worktree
  -f, --force   Force remove (dirty worktrees, or all features with --all)
  -a, --all     Remove all done features (or all with --force)
  --flat        Init with repos at root level (not in ./repos/)
  -h, --help    Show this help message

Examples:
  wt init ~/Projects/clerk-mono           # Standard: repos in ./repos/
  wt init ~/Projects/dp-mono --flat       # Flat: repos at root level
  wt new feature-auth -o
  wt add clerk_go
  wt add docs --link
  wt set done
  wt rm --all                             # Remove all done features
  wt rm --all --force                     # Remove ALL features
`;

function parseArgs(args: string[]): {
  command: string;
  positional: string[];
  flags: Record<string, boolean>;
} {
  const flags: Record<string, boolean> = {};
  const positional: string[] = [];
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
        await init(positional[0], {
          flat: flags.flat,
        });
        break;

      case "new":
        if (!positional[0]) {
          console.error("Error: Feature name required");
          console.error("Usage: wt new <feature-name> [-o] [-e]");
          process.exit(1);
        }
        await newFeature(positional[0], {
          open: flags.o || flags.open,
          copyEnv: flags.e || flags["copy-env"],
        });
        break;

      case "rm":
        await rm(positional[0], {
          force: flags.f || flags.force,
          all: flags.a || flags.all,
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
          link: flags.l || flags.link,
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

      case "doctor":
        await doctor();
        break;

      case "config":
        const subCommand = positional[0];
        if (!subCommand) {
          // Bare "wt config" - show config with explanations
          await configShow();
        } else if (subCommand === "get") {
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
          console.error(
            "Usage: wt config | wt config get [key] | wt config set <key> <value>"
          );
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
