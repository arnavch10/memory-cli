// index.tsx
// Entry point of the run UI. run.ts calls startRunUI() once, before it
// does anything else.

import path from "node:path";
import { render } from "ink";
import { App } from "./App";
import { startCapture } from "./capture";
import { update } from "./store";

export function startRunUI() {
    // Keep the old plain logs when:
    //   - MEMORY_PLAIN=1 is set (handy for debugging), or
    //   - the output is not a real terminal (piped into a file, CI, ...)
    if (process.env.MEMORY_PLAIN === "1" || !process.stdout.isTTY) return;

    // The memory engine (uvicorn) is started by run.ts and writes its own
    // log lines straight to this terminal, which would draw over the UI.
    // uvicorn reads this environment variable, so setting it here quiets
    // the engine without touching the code that starts it.
    process.env.UVICORN_LOG_LEVEL = "critical";

    // The project name shown in the top right corner.
    update({ project: path.basename(process.cwd()) });

    // From now on console.log feeds the store instead of the terminal.
    startCapture();

    // Draw the UI. patchConsole is off because capture.ts already handles
    // console.log itself.
    render(<App />, { patchConsole: false });
}
