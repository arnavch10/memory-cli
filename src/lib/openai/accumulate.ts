type OpenAITokenUsage = {
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    totalTokens: number;
};

// What one parsed response stream gives us: the usage numbers,
// plus whether this response ends the task (no pending tool calls).
type OpenAITurn = {
    usage: OpenAITokenUsage;
    isTaskEnd: boolean;
    outputItemTypes: string[]; // for verifying against real traffic
};

const totals: OpenAITokenUsage = {
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
};

const taskTotals: OpenAITokenUsage = {
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
};

export async function accumulateOpenAIStream(
    stream: ReadableStream<Uint8Array>
): Promise<void> {
    const reader = stream.getReader();
    const decoder = new TextDecoder();

    let raw = "";

    while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        raw += decoder.decode(value, { stream: true });
    }

    // Flush any bytes still held by TextDecoder.
    raw += decoder.decode();

    const turn = extractOpenAITurn(raw);
    const usage = turn.usage;

    totals.inputTokens += usage.inputTokens;
    totals.cachedInputTokens += usage.cachedInputTokens;
    totals.outputTokens += usage.outputTokens;
    totals.reasoningTokens += usage.reasoningTokens;
    totals.totalTokens += usage.totalTokens;

    taskTotals.inputTokens += usage.inputTokens;
    taskTotals.cachedInputTokens += usage.cachedInputTokens;
    taskTotals.outputTokens += usage.outputTokens;
    taskTotals.reasoningTokens += usage.reasoningTokens;
    taskTotals.totalTokens += usage.totalTokens;

    console.log("=== OPENAI TOKEN USAGE ===");
    console.log("This request input:", usage.inputTokens);
    console.log("This request cached input:", usage.cachedInputTokens);
    console.log("This request output:", usage.outputTokens);
    console.log("This request reasoning:", usage.reasoningTokens);
    console.log("This request total:", usage.totalTokens);
    console.log("output item types:", turn.outputItemTypes.join(", ") || "(none)");

    console.log("--- RUNNING TOTAL ---");
    console.log("Total input:", totals.inputTokens);
    console.log("Total cached input:", totals.cachedInputTokens);
    console.log("Total output:", totals.outputTokens);
    console.log("Total reasoning:", totals.reasoningTokens);
    console.log("Total tokens:", totals.totalTokens);

    // Task boundary: response finished with no pending tool calls,
    // so the agent has nothing left to do — OpenAI's "end_turn".
    // NOTE: print + reset must both happen here, and only here.
    if (turn.isTaskEnd) {
        console.log("=== OPENAI TASK TOTAL ===");
        console.log(
            "input:",
            taskTotals.inputTokens,
            "(cached:",
            taskTotals.cachedInputTokens + ")"
        );
        console.log("output:", taskTotals.outputTokens);
        console.log("reasoning:", taskTotals.reasoningTokens);
        console.log("total:", taskTotals.totalTokens);

        taskTotals.inputTokens = 0;
        taskTotals.cachedInputTokens = 0;
        taskTotals.outputTokens = 0;
        taskTotals.reasoningTokens = 0;
        taskTotals.totalTokens = 0;
    }
}

function extractOpenAITurn(raw: string): OpenAITurn {
    const emptyTurn: OpenAITurn = {
        usage: {
            inputTokens: 0,
            cachedInputTokens: 0,
            outputTokens: 0,
            reasoningTokens: 0,
            totalTokens: 0,
        },
        // Default true: if we can't find a completed event at all,
        // don't leave the task board accumulating forever.
        isTaskEnd: true,
        outputItemTypes: [],
    };

    const lines = raw.split("\n");

    for (const line of lines) {
        if (!line.startsWith("data:")) continue;

        const jsonString = line.slice(5).trim();

        if (!jsonString || jsonString === "[DONE]") continue;

        try {
            const event = JSON.parse(jsonString);

            if (event.type !== "response.completed") continue;

            // Standard Responses API event shape: event.response
            const usage = event.response?.usage;

            // The finished response's output items tell us whether the
            // agent loop continues: any "function_call" item means
            // opencode will run a tool and send a follow-up request.
            // No function_call items = nothing pending = task over.
            const output: any[] = Array.isArray(event.response?.output)
                ? event.response.output
                : [];
            const outputItemTypes = output.map((item) =>
                typeof item?.type === "string" ? item.type : "unknown"
            );
            const hasToolCalls = outputItemTypes.some(
                (t) => t === "function_call"
            );

            if (!usage) {
                console.log(
                    "response.completed contained no usage:",
                    JSON.stringify(event).slice(0, 1000)
                );

                return {
                    ...emptyTurn,
                    isTaskEnd: !hasToolCalls,
                    outputItemTypes,
                };
            }

            return {
                usage: {
                    inputTokens: usage.input_tokens ?? 0,

                    cachedInputTokens:
                        usage.input_tokens_details?.cached_tokens ?? 0,

                    outputTokens: usage.output_tokens ?? 0,

                    reasoningTokens:
                        usage.output_tokens_details?.reasoning_tokens ?? 0,

                    totalTokens:
                        usage.total_tokens ??
                        (usage.input_tokens ?? 0) +
                            (usage.output_tokens ?? 0),
                },
                isTaskEnd: !hasToolCalls,
                outputItemTypes,
            };
        } catch {
            // Ignore incomplete or non-JSON SSE lines.
        }
    }

    console.log("No OpenAI response.completed event found.");

    return emptyTurn;
}