// LiveActivity.tsx
// The LIVE ACTIVITY section: one compact row per thing that happened.
//
//   22:04:15  ⌕ GREP    "createSession"
//   22:04:31  ▶ BASH    bun test src/auth/session.test.ts

import { Box, Text } from "ink";
import type { ActivityEvent } from "../store";

interface Props {
    events: ActivityEvent[];
    rows: number; // how many rows we are allowed to use
}

export function LiveActivity({ events, rows }: Props) {
    // Only the newest events fit on screen.
    const visible = events.slice(-rows);

    return (
        <Box flexDirection="column" paddingX={1}>
            <Text bold>LIVE ACTIVITY</Text>
            <Text> </Text>

            {visible.map((event, index) => (
                // The red color is only set on failed rows.
                <Box key={index} gap={2}>
                    {/* the time never shrinks, even when the detail is very long */}
                    <Box flexShrink={0}>
                        <Text dimColor>{event.time}</Text>
                    </Box>

                    {/* fixed width so the details line up in a column */}
                    <Box width={11} flexShrink={0}>
                        <Text {...(event.failed ? { color: "red" } : {})}>
                            {event.icon} {event.label}
                        </Text>
                    </Box>

                    {/* takes the space that is left. long text is cut with "…" */}
                    <Box flexGrow={1} flexShrink={1}>
                        <Text wrap="truncate-end" {...(event.failed ? { color: "red" } : {})}>
                            {event.detail}
                        </Text>
                    </Box>
                </Box>
            ))}
        </Box>
    );
}
