// Waiting.tsx
// Shown under the header until the first agent connects.

import { Box, Text } from "ink";

export function Waiting() {
    return (
        <Box flexDirection="column" paddingX={2} paddingY={1}>
            <Text>Waiting for an agent...</Text>
            <Text> </Text>
            <Text>Run in another terminal:</Text>
            <Text> </Text>
            <Text color="cyan">  memory connect claude</Text>
            <Text color="cyan">  memory connect opencode</Text>
        </Box>
    );
}
