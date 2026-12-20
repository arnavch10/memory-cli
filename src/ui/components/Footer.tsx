// Footer.tsx
// The bottom line. The design lists more keys ([c] Context, [t] Tools, ...).
// Those views are not built yet, so only the key that works is shown.

import { Box, Text } from "ink";

export function Footer() {
    return (
        <Box paddingX={1}>
            <Text dimColor>[Ctrl+C] Quit</Text>
        </Box>
    );
}
