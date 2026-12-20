// capture.ts
// ---------------------------------------------------------------------------
// The proxy code (run.ts, accumulate.ts, ...) reports everything with
// console.log. We do NOT change that code. Instead we replace console.log
// with our own function while the UI is on screen.
//
// Every console.log call now lands in handleLog(...) below. It looks at the
// first argument (the label, e.g. "TOOL:") and saves the useful part into
// the store. Lines we do not recognise are dropped, so they cannot draw
// over the UI.
//
// To add a new line to the UI later: add one more `if (label === ...)` here.
// To see the old raw logs again: run with MEMORY_PLAIN=1 (see index.tsx).
// ---------------------------------------------------------------------------

import path from "node:path";
import { getState, update, updateTokens, addEvent, addMemoryChange } from "./store";
import { truncate } from "./helpers";

// Icon for each tool name, taken from the design.
const TOOL_ICONS: Record<string, string> = {
    Grep: "⌕",
    Glob: "⌕",
    Read: "◉",
    Edit: "✎",
    Update: "✎",
    Write: "＋",
    Bash: "▶",
};

// Tool results are logged again on every request (the agent resends the
// whole conversation). We remember the ids we already handled so a failure
// is only shown once.
const seenResults = new Set<string>();

// The user request of the task that is about to be stored.
// Set by the "=== STORING ===" line, used by the "memory logged :)" line.
let pendingRequest = "";

// Which token block we are inside: the per-task one or the session one.
// Both blocks print a label called "output:" / "input:", so we need to know.
let inTaskBlock = false;

// Replace console.log / console.error with our handler.
export function startCapture() {
    console.log = (...args: unknown[]) => handleLog(args);
    console.error = (...args: unknown[]) => handleLog(args);
}

// Turn a logged value into a number. Handles 123 and also "123)".
function toNumber(value: unknown): number {
    return Number.parseInt(String(value), 10) || 0;
}

// Longest tool detail we keep. Anything longer is cut with "…".
const MAX_DETAIL = 70;

// Make a tool's file path or command short and readable:
//   "/Users/me/project/src/a.ts"                  -> "src/a.ts"
//   "cd /Users/me/project && python3 test.py"     -> "python3 test.py"
//   "ls -la /Users/me/project"                    -> "ls -la ."
function shorten(target: string): string {
    const root = process.cwd();

    // Agents often start a command with "cd <project> && ". We are already
    // in the project, so that part says nothing.
    const cdPrefix = `cd ${root} && `;
    if (target.startsWith(cdPrefix)) target = target.slice(cdPrefix.length);

    // Paths inside the project become relative, the project itself becomes ".".
    target = target.replaceAll(root + path.sep, "").replaceAll(root, ".");

    return truncate(target, MAX_DETAIL);
}

// First line only, so one event is always one row.
function firstLine(text: string): string {
    return text.split("\n")[0] ?? "";
}

function handleLog(args: unknown[]) {
    const label = typeof args[0] === "string" ? args[0] : "";

    // ---- errors -----------------------------------------------------------
    // Existing code does console.log(e) or console.log("store failed", e).
    const error = args.find((arg) => arg instanceof Error) as Error | undefined;
    if (error) {
        const what = label ? label.trim() + " " : "";
        addEvent("×", "ERROR", what + error.message, true);
        return;
    }

    // ---- injected memory --------------------------------------------------
    // run.ts does console.log(result) where result is { context: "..." }.
    const first = args[0] as { context?: unknown } | null;
    if (first && typeof first === "object" && typeof first.context === "string") {
        const context = first.context;
        if (context) {
            const agent = getState().agent ?? "agent";
            // ~4 characters per token is a rough estimate, hence the "~".
            const tokens = Math.ceil(context.length / 4);
            update({ injectedCount: getState().injectedCount + 1, lastInjected: context });
            addEvent("→", "INJECT", `Injected memory into ${agent} · ~${tokens} tokens`);
        } else {
            addEvent("◇", "RETRIEVE", "No relevant memory found");
        }
        return;
    }

    // ---- startup ----------------------------------------------------------
    if (label === "running on proxy port") {
        update({ proxyPort: toNumber(args[1]) });
        return;
    }
    if (label === "running on memory port") {
        update({ memoryPort: toNumber(args[1]) });
        return;
    }

    // ---- an agent sent a request -----------------------------------------
    // The first request means an agent is connected. We tell the two agents
    // apart by the API they call: /responses is OpenAI (OpenCode),
    // everything else is Anthropic (Claude Code).
    if (label === "forwarding to:") {
        const target = String(args[1]);
        const agent = target.includes("/responses") ? "OpenCode" : "Claude Code";
        if (getState().connectedAt === null) {
            update({ agent, connectedAt: Date.now() });
            addEvent("●", "CONNECT", `${agent} connected`);
        } else if (getState().agent !== agent) {
            update({ agent });
        }
        return;
    }

    // ---- a new user prompt ------------------------------------------------
    if (label.startsWith("✓ REAL TURN")) {
        addEvent("›", "PROMPT", "New user request");
        return;
    }

    // ---- tool calls -------------------------------------------------------
    // accumulate.ts does console.log("TOOL:", name, fileOrCommand)
    if (label === "TOOL:") {
        const name = String(args[1]);
        const target = shorten(firstLine(String(args[2] ?? "")));
        addEvent(TOOL_ICONS[name] ?? "•", name.toUpperCase(), target);
        return;
    }

    // ---- tool results -----------------------------------------------------
    // run.ts does console.log("RESULT:", "❌" or "✓", id, content)
    // Success needs no row. Only failures are worth showing.
    if (label === "RESULT:") {
        const id = String(args[2]);
        if (seenResults.has(id)) return;
        seenResults.add(id);
        if (args[1] === "❌") {
            addEvent("×", "FAILED", shorten(firstLine(String(args[3] ?? ""))), true);
        }
        return;
    }

    // ---- token usage ------------------------------------------------------
    // The session block comes first, then the task block.
    if (label === "=== CLAUDE TOKEN USAGE ===" || label === "=== OPENAI TOKEN USAGE ===") {
        inTaskBlock = false;
        return;
    }
    if (label === "=== TASK TOTAL ===" || label === "=== OPENAI TASK TOTAL ===") {
        inTaskBlock = true;
        return;
    }
    if (label === "Total input:") {
        updateTokens({ totalInput: toNumber(args[1]) });
        return;
    }
    if (label === "Total output:") {
        updateTokens({ totalOutput: toNumber(args[1]) });
        return;
    }
    // Task line looks like: console.log("input:", 1200, "(cached:", "900)")
    if (label === "input:" && inTaskBlock) {
        updateTokens({ taskInput: toNumber(args[1]), taskCached: toNumber(args[3]) });
        return;
    }
    if (label === "output:" && inTaskBlock) {
        updateTokens({ taskOutput: toNumber(args[1]) });
        return;
    }

    // ---- storing a memory -------------------------------------------------
    // accumulate.ts logs "=== STORING ===\nUser request: ..." before it
    // sends, and "memory logged :)" once the engine accepted it.
    if (label.startsWith("=== STORING ===")) {
        const requestLine = label.split("\n").find((line) => line.startsWith("User request: "));
        pendingRequest = requestLine ? requestLine.slice("User request: ".length) : "";
        return;
    }
    if (label === "memory logged :)") {
        addMemoryChange({ state: "STORED", memory: pendingRequest, source: "claude_code" });
        addEvent("+", "STORE", "Stored 1 new memory");
        pendingRequest = "";
        return;
    }

    // Anything else (request bodies, debug lines) is not shown.
}
