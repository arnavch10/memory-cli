// Header.tsx
// The top two lines:
//
//   NODENT MEMORY                                   memory-cli
//   ● Running  ◉ Claude Code  00:04:18  Events 12
//
// Before an agent connects, the second line shows the port instead.

import { useEffect, useState } from "react";
import { Box, Text } from "ink";
import type { UIState } from "../store";
import { formatElapsed } from "../helpers";

export function Header({ state }: { state: UIState }) {
    // Redraw once a second so the session clock keeps ticking.
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    return (
        <Box flexDirection="column" paddingX={1}>
            {/* line 1: product name on the left, project name on the right */}
            <Box justifyContent="space-between">
                <Text bold>NODENT MEMORY</Text>
                <Text>{state.project}</Text>
            </Box>

            {/* line 2: status */}
            <Box gap={3}>
                <Text>
                    <Text color="green">●</Text> Running
                </Text>

                {state.agent === null || state.connectedAt === null ? (
                    // nobody connected yet
                    <>
                        <Text>localhost:{state.proxyPort ?? "…"}</Text>
                        <Text>Agents 0</Text>
                    </>
                ) : (
                    // an agent is connected
                    <>
                        <Text>
                            <Text color="cyan">◉</Text> {state.agent}
                        </Text>
                        <Text>{formatElapsed(now - state.connectedAt)}</Text>
                    </>
                )}

                <Text>Events {state.eventCount}</Text>
            </Box>
        </Box>
    );
}
