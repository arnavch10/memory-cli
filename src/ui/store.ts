// store.ts
// ---------------------------------------------------------------------------
// One small object that holds everything the run screen shows.
//
// How it works:
//   1. capture.ts calls update(...) whenever something happens in the proxy.
//   2. update(...) builds a NEW state object and tells every listener.
//   3. App.tsx is a listener, so the screen redraws itself.
//
// There is no library here. It is a variable, a list of listeners, and
// three functions.
// ---------------------------------------------------------------------------

// One line in the LIVE ACTIVITY list.
export interface ActivityEvent {
    time: string;     // "22:04:12"
    icon: string;     // "▶"
    label: string;    // "BASH"
    detail: string;   // "bun test src/auth/session.test.ts"
    failed: boolean;  // true = draw the row in red
}

// One line in the MEMORY CHANGES table.
export interface MemoryChange {
    state: string;    // "STORED"
    memory: string;   // the user request this memory was filed under
    source: string;   // which agent it came from
}

// Token counters. These are the same numbers the proxy already prints.
export interface Tokens {
    taskInput: number;    // current task: input tokens
    taskCached: number;   // current task: how much of that input was cached
    taskOutput: number;   // current task: output tokens
    totalInput: number;   // whole session: input tokens
    totalOutput: number;  // whole session: output tokens
}

export interface UIState {
    project: string;              // folder name, e.g. "memory-cli"
    proxyPort: number | null;     // port the proxy listens on
    memoryPort: number | null;    // port the memory engine listens on
    agent: string | null;         // "Claude Code" / "OpenCode". null = nobody connected yet
    connectedAt: number | null;   // Date.now() of the first request (for the session clock)
    tokens: Tokens;
    injectedCount: number;        // how many turns got memory injected
    lastInjected: string;         // the memory text injected most recently
    events: ActivityEvent[];      // LIVE ACTIVITY rows, oldest first
    eventCount: number;           // total events seen (events[] is capped, this is not)
    memoryChanges: MemoryChange[];
}

// We only keep the most recent events in memory. The screen shows fewer anyway.
const MAX_EVENTS = 200;

let state: UIState = {
    project: "",
    proxyPort: null,
    memoryPort: null,
    agent: null,
    connectedAt: null,
    tokens: { taskInput: 0, taskCached: 0, taskOutput: 0, totalInput: 0, totalOutput: 0 },
    injectedCount: 0,
    lastInjected: "",
    events: [],
    eventCount: 0,
    memoryChanges: [],
};

const listeners = new Set<() => void>();

// Read the current state.
export function getState(): UIState {
    return state;
}

// Change some fields, then redraw. Example: update({ agent: "Claude Code" })
export function update(patch: Partial<UIState>) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
}

// Change some of the token counters, leaving the others alone.
export function updateTokens(patch: Partial<Tokens>) {
    update({ tokens: { ...state.tokens, ...patch } });
}

// Add one row to LIVE ACTIVITY. The time is filled in for you.
export function addEvent(icon: string, label: string, detail: string, failed = false) {
    const time = new Date().toLocaleTimeString("en-GB"); // en-GB gives 24h "22:04:12"
    const events = [...state.events, { time, icon, label, detail, failed }].slice(-MAX_EVENTS);
    update({ events, eventCount: state.eventCount + 1 });
}

// Add one row to MEMORY CHANGES.
export function addMemoryChange(change: MemoryChange) {
    update({ memoryChanges: [...state.memoryChanges, change] });
}

// React calls this to be told when the state changes.
// It returns a function that stops listening.
export function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
