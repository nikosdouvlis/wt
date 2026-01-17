import { Config } from "./config.ts";

export interface TemplateData {
  feature: string;
  branchPrefix: string;
  worktrees: string[];
  symlinks: string[];
  availableRepos: string[];
}

export function generateWorkspaceClaudeMd(data: TemplateData): string {
  const { feature, branchPrefix, worktrees, symlinks, availableRepos } = data;
  const branch = branchPrefix ? `${branchPrefix}${feature}` : `wt/${feature}`;

  let md = `# Feature: ${feature}\n\n`;

  if (worktrees.length > 0) {
    md += `## Editable repos (worktrees on branch \`${branch}\`):\n`;
    for (const wt of worktrees) {
      md += `- ${wt}\n`;
    }
    md += "\n";
  }

  if (symlinks.length > 0) {
    md += `## Context repos (symlinks - read-only):\n`;
    for (const sl of symlinks) {
      md += `- ${sl}\n`;
    }
    md += "\n";
  }

  if (availableRepos.length > 0) {
    md += `## Available repos (can be added):\n`;
    for (const repo of availableRepos) {
      md += `- ${repo}\n`;
    }
    md += "\n";
  }

  md += `## Commands\n`;
  md += `- \`wt add <repo>\` - add repo as worktree (editable, default)\n`;
  md += `- \`wt add --link <repo>\` - add repo as symlink (read-only context)\n`;
  md += `- \`wt set done\` - mark this feature as complete\n`;
  md += `- \`wt open\` - open new claude session here\n`;

  return md;
}
