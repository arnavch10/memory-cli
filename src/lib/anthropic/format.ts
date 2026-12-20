import * as path from "node:path";
import type { Action } from "./buffer";
import type { FileSkeleton } from "../skeleton";
import { renderSym } from "../symbols";

export const supportedTools = ["Bash", "Write", "Edit", "Update"];

const NARRATION_CAP = 800;    // final assistant message is unbounded and was the
                              // single largest field in the sample memory
const RESULT_CAP    = 200;
const CMD_CAP       = 100;

function describeInput(a: Action, root: string): string {
  const i = a.input ?? {};
  if (i.file_path) return path.relative(root, i.file_path) || i.file_path;
  if (i.command)   return "`" + String(i.command).slice(0, CMD_CAP) + "`";
  return JSON.stringify(i).slice(0, 120);
}

export function formatActions(
  prompt: string,
  narration: string,
  actions: Action[],
  files: FileSkeleton[],
  root: string = process.cwd(),
): string {
  const lines: string[] = [];
  lines.push(`User request: ${prompt}`);

  if (narration) {
    const n = narration.length > NARRATION_CAP
      ? narration.slice(0, NARRATION_CAP) + " […]"
      : narration;
    lines.push(`Agent narration: ${n}`);
  }

  // ---- timeline: ONE line per action, no symbols, no success boilerplate.
  // Today format.ts pushes two lines per Write/Edit, the first carrying
  // "success: File created successfully at: /Users/... (file state is current
  // in your context …)" — ~35 tokens of Claude Code boilerplate per action.
  // Success needs no explanation; only failure carries signal.
  const timeline: string[] = [];
  for (const a of actions) {
    if (!supportedTools.includes(a.tool)) continue;
    const what = describeInput(a, root);
    const line = a.isError
      ? `- ${a.tool} ${what} → FAILED: ${(a.result ?? "").slice(0, RESULT_CAP)}`
      : `- ${a.tool} ${what}`;
    // collapse consecutive repeats: "- Edit foo.ts ×3"
    const last = timeline[timeline.length - 1];
    if (last === line) timeline.push("dedup");        // marker, resolved below
    else timeline.push(line);
  }
  if (timeline.length) {
    lines.push("Actions:");
    let i = 0;
    while (i < timeline.length) {
      let n = 1;
      while (timeline[i + n] === "dedup") n++;
      lines.push(n > 1 ? `${timeline[i]} ×${n}` : timeline[i]!);
      i += n;
    }
  }

  // ---- one block per file. First sighting = skeleton; afterwards = diff.
  if (files.length) {
    lines.push("Files:");
    for (const f of files) {
      if (!f.diff) {
        lines.push(`${f.path}${f.created ? " [new]" : ""}`);
        for (const t of f.skeleton.tops) {
          lines.push(`  ${t.kind} ${t.name}` +
            (t.members.length ? ": " + t.members.join(", ") : "") +
            (t.hiddenMembers ? ` (+${t.hiddenMembers} more)` : ""));
        }
        if (f.skeleton.hiddenTops) lines.push(`  (+${f.skeleton.hiddenTops} more symbols)`);
      } else {
        lines.push(f.path);
        for (const s of f.diff.added)   lines.push(`  + ${renderSym(s)}`);
        for (const s of f.diff.removed) lines.push(`  - ${renderSym(s)}`);
      }
    }
  }

  const formatted = lines.join("\n");
  console.log("=== SENDING TO QWEN ===\n" + formatted + "\n=== END QWEN INPUT ===");
  return formatted;
}