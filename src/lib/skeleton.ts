import * as path from "node:path";
import { stat } from "node:fs/promises";
import { which } from "bun";
import type { Action } from "./anthropic/buffer";
import { supportedTools } from "./anthropic/format";
import {
  parseCtagsJson, buildSkeleton, diffSyms, loadCache, saveCache,
  type Skeleton, type SkeletonDiff,
} from "./symbols";

export interface FileSkeleton {
  path: string;                 // repo-relative — absolute paths cost ~25 tokens each
  created: boolean;             // a Write landed on a path with no cache baseline
  skeleton: Skeleton;
  diff: SkeletonDiff | null;    // null on first sighting -> render skeleton.tops
}

// hoisted: skeleton.ts:32 re-runs this per file today
let ctagsAvailable: boolean | null = null;
const hasCtags = () => (ctagsAvailable ??= which("ctags") !== null);

async function tagFile(abs: string) {
  // --fields deliberately left at default. `line` is NOT in the default output,
  // which is why `symbol.line` in format.ts:72/93 is permanently undefined.
  // Not adding it back: line numbers go stale the moment the file is edited
  // again, so they are noise in a durable memory. `--fields=+S` (signatures)
  // is the option worth revisiting if recall quality needs it.
  const proc = Bun.spawn(["ctags", "--output-format=json", "-f", "-", abs], {
    stdout: "pipe", stderr: "ignore",
  });
  const out = await new Response(proc.stdout).text();
  await proc.exited;
  return parseCtagsJson(out);           // no console.log(output) — that dumped every tag
}

export async function createFileSkeletons(
  actions: Action[],
  root: string = process.cwd(),
): Promise<FileSkeleton[]> {
  if (!actions.length || !hasCtags()) return [];

  // ---- 1. collapse actions -> unique paths (this is the 2x dedupe)
  const touched = new Map<string, { wrote: boolean }>();
  for (const a of actions) {
    if (a.isError) continue;
    if (!supportedTools.includes(a.tool)) continue;
    const fp = a.input?.file_path;
    if (!fp) continue;                                  // Bash etc. -> timeline only
    const cur = touched.get(fp) ?? { wrote: false };
    cur.wrote ||= a.tool === "Write";
    touched.set(fp, cur);
  }
  if (!touched.size) return [];

  const cache = await loadCache();
  const out: FileSkeleton[] = [];

  // ---- 2. one ctags run per path, concurrently
  const tagged = await Promise.all([...touched].map(async ([abs, meta]) => {
    try {
      const st = await stat(abs);                       // also our existence check
      return { abs, meta, syms: await tagFile(abs), mtimeMs: st.mtimeMs };
    } catch { return null; }                            // deleted / unreadable
  }));

  for (const t of tagged) {
    if (!t) continue;
    const skeleton = buildSkeleton(t.syms);

    // Files ctags can't parse, and files that are all locals (test files),
    // reduce to nothing. Emitting a header for them is pure cost.
    if (!skeleton.tops.length) { cache[t.abs] = { mtimeMs: t.mtimeMs, syms: skeleton.flat }; continue; }

    const prev = cache[t.abs];
    const diff = diffSyms(prev?.syms, skeleton.flat);

    // ---- 3. an unchanged API is worth zero tokens
    if (diff && !diff.added.length && !diff.removed.length) {
      cache[t.abs] = { mtimeMs: t.mtimeMs, syms: skeleton.flat };
      continue;
    }

    out.push({
      path: path.relative(root, t.abs) || t.abs,
      created: t.meta.wrote && !prev,
      skeleton,
      diff,
    });
    cache[t.abs] = { mtimeMs: t.mtimeMs, syms: skeleton.flat };
  }

  await saveCache(cache);
  return out;
}