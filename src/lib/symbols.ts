export interface Symbol {
    name: string;
    kind: string;
    scope?: string; // Parent - ex) class Calorie {} -> scope = Calorie
    scopeKind: string; // class, interface, function, etc. ex) Calorie = class
    depth: number; // leading whitespace
}


// create key for symbols
// class Calorie => #class:Calorie
// Calorie.add => Calorie#method:add
export const symbolKey = (s: Symbol) => `${s.scope ?? ""}#${s.kind}:${s.name}`;

// leading spaces before code starts
const LEADING_WS = /^\/\^(\s*)/;


export function parseCtagsJson(stdout: string): Symbol[] {
    const out: Symbol[] = [];
    for (const line of stdout.split("\n")) {
        if (!line.trim()) continue;
        let parsed: any;
        try { parsed = JSON.parse(line); } catch { continue; }
        if (parsed._type !== "tag" || !parsed.name) continue;
        out.push({
            name: parsed.name,
            kind: parsed.kind ?? "",
            scope: parsed.scope,
            scopeKind: parsed.scopeKind,
            // ctags gives NO scope for consts inside arrow callbacks (every symbol in
            // calorie-calculator.test.ts), so `scope` alone can't find module scope.
            // The `pattern` field is the raw source line; its indent can.
            depth: (LEADING_WS.exec(parsed.pattern ?? "")?.[1] ?? "").length,
        });
    }
    return out; 
}

const TOP_KINDS = new Set([
  "class", "interface", "enum", "struct", "function", "alias", "type",
  "namespace", "module",
]);
// Module-scope values: `export const ROUTES = ...`, `const male = ...`.
// Safe to keep because the depth===0 test already excluded locals.
const TOP_VALUE_KINDS = new Set(["constant", "variable"]);

const CONTAINER_KINDS = new Set(["class", "interface", "enum", "struct", "namespace", "module"]);
const MEMBER_KINDS = new Set(["method", "property", "field", "getter", "setter", "member", "enumerator"]);

export interface TopEntry {
  kind: string;
  name: string;
  members: string[];
  hiddenMembers: number;
}
export interface Skeleton {
  tops: TopEntry[];
  hiddenTops: number;
  flat: Symbol[];        // post-filter, pre-cap — this is what gets cached & diffed
}

export interface SkeletonOpts { fileCap: number; memberCap: number; }
export const DEFAULT_OPTS: SkeletonOpts = { fileCap: 30, memberCap: 12 };

export function buildSkeleton(syms: Symbol[], opts: SkeletonOpts = DEFAULT_OPTS): Skeleton {
  // 1. module-scope declarations
  const tops = syms.filter(s =>
    s.depth === 0 && !s.scope &&
    (TOP_KINDS.has(s.kind) || TOP_VALUE_KINDS.has(s.kind)));

  const topNames = new Set(tops.map(s => s.name));

  // 2. members declared directly inside one of those containers.
  //    Locals get a DOTTED scope ("CalorieCalculator.weeksToGoal") which is
  //    never in topNames — so this single test drops every local for free.
  const members = syms.filter(s =>
    s.scope !== undefined &&
    topNames.has(s.scope) &&
    CONTAINER_KINDS.has(s.scopeKind ?? "") &&
    MEMBER_KINDS.has(s.kind) &&
    s.name !== "constructor");           // ctors carry no recall value

  const flat = [...tops, ...members];

  // 3. group + cap for rendering
  const byParent = new Map<string, string[]>();
  for (const m of members) (byParent.get(m.scope!) ?? byParent.set(m.scope!, []).get(m.scope!)!).push(m.name);

  const shown = tops.slice(0, opts.fileCap);
  const entries: TopEntry[] = shown.map(t => {
    const all = byParent.get(t.name) ?? [];
    return {
      kind: t.kind,
      name: t.name,
      members: all.slice(0, opts.memberCap),
      hiddenMembers: Math.max(0, all.length - opts.memberCap),
    };
  });

  return { tops: entries, hiddenTops: Math.max(0, tops.length - shown.length), flat };
}

// ---------------------------------------------------------------- diffing

export interface SkeletonDiff { added: Symbol[]; removed: Symbol[]; }

// null => no baseline, caller renders the full skeleton instead
export function diffSyms(prev: Symbol[] | undefined, next: Symbol[]): SkeletonDiff | null {
  if (!prev) return null;
  const p = new Map(prev.map(s => [symbolKey(s), s]));
  const n = new Map(next.map(s => [symbolKey(s), s]));
  return {
    added:   [...n.values()].filter(s => !p.has(symbolKey(s))),
    removed: [...p.values()].filter(s => !n.has(symbolKey(s))),
  };
}

export const renderSym = (s: Symbol) =>
  s.scope ? `${s.kind} ${s.scope}.${s.name}` : `${s.kind} ${s.name}`;

// ---------------------------------------------------------------- cache

// Lives beside config.json / ledger.json. Never enters a prompt — only the
// diff it produces does, so size here is cheap.
const CACHE_PATH = ".memory/skeleton-cache.json";
type CacheEntry = { mtimeMs: number; syms: Symbol[] };
type Cache = Record<string, CacheEntry>;   // keyed by ABSOLUTE path

export async function loadCache(): Promise<Cache> {
  try {
    const f = Bun.file(CACHE_PATH);
    return await f.exists() ? await f.json() as Cache : {};
  } catch { return {}; }
}
export async function saveCache(c: Cache): Promise<void> {
  try { await Bun.write(CACHE_PATH, JSON.stringify(c)); }
  catch (e) { console.log("skeleton cache write failed", e); }
}