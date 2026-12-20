// ConnectScreen.tsx
// The short confirmation shown by `memory connect <agent>` before the
// agent takes over the terminal:
//
//   NODENT MEMORY
//
//   ✓ Memory service found at localhost:63727
//   ✓ Project: memory-cli
//   ✓ Injection enabled
//
//   Launching Claude Code...

import { Box, Text } from "ink";

// One line of the checklist.
export interface Check {
    ok: boolean;   // true = green ✓, false = red ×
    text: string;
}

interface Props {
    checks: Check[];
    closing: string; // the last line, e.g. "Launching Claude Code..."
}

export function ConnectScreen({ checks, closing }: Props) {
    return (
        <Box flexDirection="column" paddingX={2} paddingY={1}>
            <Text bold>NODENT MEMORY</Text>
            <Text> </Text>

            {checks.map((check, index) => (
                <Text key={index}>
                    {check.ok ? <Text color="green">✓</Text> : <Text color="red">×</Text>} {check.text}
                </Text>
            ))}

            <Text> </Text>
            <Text>{closing}</Text>
        </Box>
    );
}
