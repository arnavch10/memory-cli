// Divider.tsx
// A horizontal line between two sections.
// It is a box that only draws its top border.

import { Box } from "ink";

export function Divider() {
    return (
        <Box
            borderStyle="single"
            borderColor="gray"
            borderBottom={false}
            borderLeft={false}
            borderRight={false}
        />
    );
}
