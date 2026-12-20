// App.tsx
// The whole run screen. It reads the store and stacks the sections:
//
//   ┌──────────────────────────┐
//   │ Header                   │
//   ├──────────────────────────┤
//   │ Waiting   (no agent yet) │   or   Context + Live Activity + Memory Changes
//   ├──────────────────────────┤
//   │ Footer                   │
//   └──────────────────────────┘

import { useSyncExternalStore } from "react";
import { Box, useWindowSize } from "ink";
import { getState, subscribe } from "./store";
import { Header } from "./components/Header";
import { Divider } from "./components/Divider";
import { Waiting } from "./components/Waiting";
import { ContextPanel } from "./components/ContextPanel";
import { LiveActivity } from "./components/LiveActivity";
import { MemoryChanges } from "./components/MemoryChanges";
import { Footer } from "./components/Footer";

// The box never gets wider than this, even in a very wide terminal.
const MAX_WIDTH = 100;

// Rows used by everything except the activity list (header, context,
// memory changes, footer, borders). Whatever is left goes to the list.
const ROWS_USED_BY_OTHER_SECTIONS = 24;
const MIN_ACTIVITY_ROWS = 4;

export function App() {
    // Re-render every time the store changes.
    const state = useSyncExternalStore(subscribe, getState);

    // Terminal size, so the UI fits the window.
    const { columns, rows } = useWindowSize();
    const width = Math.min(columns, MAX_WIDTH);
    const activityRows = Math.max(MIN_ACTIVITY_ROWS, rows - ROWS_USED_BY_OTHER_SECTIONS);

    const connected = state.agent !== null;

    return (
        <Box flexDirection="column" borderStyle="single" borderColor="gray" width={width}>
            <Header state={state} />
            <Divider />

            {connected ? (
                <>
                    <ContextPanel state={state} />
                    <Divider />
                    <LiveActivity events={state.events} rows={activityRows} />
                    <Divider />
                    <MemoryChanges changes={state.memoryChanges} />
                </>
            ) : (
                <Waiting />
            )}

            <Divider />
            <Footer />
        </Box>
    );
}
