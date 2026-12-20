// connect.tsx
// Entry point of the connect screen. connect.ts calls showConnectScreen()
// once, right before it launches the agent.
//
// Unlike the run UI this screen does not stay alive. It is drawn once as
// plain text, because the agent needs the whole terminal straight after.

import path from "node:path";
import { connect } from "node:net";
import { renderToString } from "ink";
import { ConnectScreen, type Check } from "./components/ConnectScreen";

// Display names for the agents `memory connect` knows about.
const AGENT_NAMES: Record<string, string> = {
    claude: "Claude Code",
    opencode: "OpenCode",
};

// Is something listening on host:port? This is how we know `memory run`
// is up. It only opens a connection and closes it, nothing is sent.
function isListening(host: string, port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const socket = connect({ host, port });
        socket.setTimeout(1000);
        socket.on("connect", () => { socket.destroy(); resolve(true); });
        socket.on("error", () => resolve(false));
        socket.on("timeout", () => { socket.destroy(); resolve(false); });
    });
}

export async function showConnectScreen(agent: string, host: string, port: number) {
    // Same switch as the run UI: MEMORY_PLAIN=1 keeps the old plain logs.
    if (process.env.MEMORY_PLAIN === "1" || !process.stdout.isTTY) return;

    const name = AGENT_NAMES[agent];
    const running = await isListening(host, port);

    // The checklist. Each line states something that is true right now.
    const checks: Check[] = [
        running
            ? { ok: true, text: `Memory service found at ${host}:${port}` }
            : { ok: false, text: `Memory service not found at ${host}:${port} (start it with: memory run)` },
        { ok: true, text: `Project: ${path.basename(process.cwd())}` },
        // Memory injection is only wired up for Claude Code so far.
        agent === "claude"
            ? { ok: true, text: "Injection enabled" }
            : { ok: false, text: "Injection not available for this agent yet" },
        { ok: true, text: "Token tracking enabled" },
        // Tool calls are only read from Claude Code traffic so far.
        agent === "claude"
            ? { ok: true, text: "Tool activity tracking enabled" }
            : { ok: false, text: "Tool activity tracking not available for this agent yet" },
    ];

    const closing = name ? `Launching ${name}...` : `Unknown agent "${agent}". Use: claude or opencode`;

    // Draw the screen once.
    const screen = renderToString(
        <ConnectScreen checks={name ? checks : checks.slice(0, 2)} closing={closing} />,
    );
    process.stdout.write(screen + "\n\n");

    // connect.ts prints a few debug values (host, port, pid) with
    // console.log. Hide them so they do not land under the screen.
    console.log = () => {};
}
