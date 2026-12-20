// MemoryChanges.tsx
// The MEMORY CHANGES section: memories stored during this session.
//
//   MEMORY CHANGES
//   State      Memory                                  Source
//   + STORED   fix the session expiry bug              claude_code
//
// The design also has a Confidence column. The proxy does not know that
// value yet, so the column is left out for now.

import { Box, Text } from "ink";
import type { MemoryChange } from "../store";

// How many of the newest memories to show.
const VISIBLE_ROWS = 3;

// Column widths. The Memory column takes whatever space is left.
const STATE_WIDTH = 11;
const SOURCE_WIDTH = 12;

export function MemoryChanges({ changes }: { changes: MemoryChange[] }) {
    const visible = changes.slice(-VISIBLE_ROWS);

    return (
        <Box flexDirection="column" paddingX={1}>
            <Text bold>MEMORY CHANGES</Text>

            {visible.length === 0 ? (
                <Text dimColor>Nothing stored yet. A memory is saved when the agent finishes a task.</Text>
            ) : (
                <>
                    {/* column titles */}
                    <Box>
                        <Box width={STATE_WIDTH} flexShrink={0}>
                            <Text dimColor>State</Text>
                        </Box>
                        <Box flexGrow={1}>
                            <Text dimColor>Memory</Text>
                        </Box>
                        <Box width={SOURCE_WIDTH} flexShrink={0} justifyContent="flex-end">
                            <Text dimColor>Source</Text>
                        </Box>
                    </Box>

                    {/* one row per stored memory */}
                    {visible.map((change, index) => (
                        <Box key={index}>
                            <Box width={STATE_WIDTH} flexShrink={0}>
                                <Text color="green">+ {change.state}</Text>
                            </Box>
                            <Box flexGrow={1} flexShrink={1}>
                                <Text wrap="truncate-end">{change.memory}</Text>
                            </Box>
                            <Box width={SOURCE_WIDTH} flexShrink={0} justifyContent="flex-end">
                                <Text>{change.source}</Text>
                            </Box>
                        </Box>
                    ))}
                </>
            )}
        </Box>
    );
}
