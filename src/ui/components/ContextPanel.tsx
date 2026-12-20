// ContextPanel.tsx
// The CONTEXT section: how much memory was injected and the token counters.
//
//   CONTEXT
//   Injected into 2 turns    Task 1,200 in (900 cached) · 80 out    Session 5,400 tokens
//   Last injection · 5 facts
//   ✓ VERIFIED   filepath: `password_validator.py`. Defines `validate_pas…   0.7
//   ? UNTESTED   filepath: `src/auth.ts`. Contains `authenticate(userna…     0.7
//   (+3 more facts)

import { Box, Text } from "ink";
import type { UIState } from "../store";
import { formatNumber, parseInjectedFacts } from "../helpers";

// How many of the injected facts to preview. Each fact is cut to one row.
const PREVIEW_FACTS = 3;

// Width of the "✓ VERIFIED" column, wide enough for "! FAILURE_CAUTION".
const KIND_WIDTH = 18;

// Icon and color for each kind of fact, taken from the design.
const KIND_STYLE: Record<string, { icon: string; color: string }> = {
    VERIFIED: { icon: "✓", color: "green" },
    UNTESTED: { icon: "?", color: "yellow" },
    FAILURE_CAUTION: { icon: "!", color: "red" },
};
const UNKNOWN_STYLE = { icon: "→", color: "gray" };

export function ContextPanel({ state }: { state: UIState }) {
    const { tokens } = state;
    const sessionTotal = tokens.totalInput + tokens.totalOutput;

    // Split the last injected memory into facts and keep only the first few.
    const facts = parseInjectedFacts(state.lastInjected);
    const preview = facts.slice(0, PREVIEW_FACTS);
    const hidden = facts.length - preview.length;

    return (
        <Box flexDirection="column" paddingX={1}>
            <Text bold>CONTEXT</Text>

            <Box gap={4}>
                <Text>Injected into {state.injectedCount} {state.injectedCount === 1 ? "turn" : "turns"}</Text>
                <Text>
                    Task {formatNumber(tokens.taskInput)} in ({formatNumber(tokens.taskCached)} cached)
                    {" · "}
                    {formatNumber(tokens.taskOutput)} out
                </Text>
                <Text>Session {formatNumber(sessionTotal)} tokens</Text>
            </Box>

            {facts.length > 0 && (
                <Text dimColor>
                    Last injection · {facts.length} {facts.length === 1 ? "fact" : "facts"}
                </Text>
            )}

            {/* one row per fact: kind on the left, text in the middle, confidence on the right */}
            {preview.map((fact, index) => {
                const style = KIND_STYLE[fact.kind] ?? UNKNOWN_STYLE;
                return (
                    <Box key={index} gap={1}>
                        {/* fixed width, never shrinks, so the texts line up */}
                        <Box width={KIND_WIDTH} flexShrink={0}>
                            <Text color={style.color}>
                                {style.icon} {fact.kind || "MEMORY"}
                            </Text>
                        </Box>

                        {/* takes the space that is left. long text is cut with "…" */}
                        <Box flexGrow={1} flexShrink={1}>
                            <Text wrap="truncate-end">{fact.text}</Text>
                        </Box>

                        <Box flexShrink={0}>
                            <Text dimColor>{fact.confidence}</Text>
                        </Box>
                    </Box>
                );
            })}

            {hidden > 0 && <Text dimColor>(+{hidden} more {hidden === 1 ? "fact" : "facts"})</Text>}
        </Box>
    );
}
