// buffer.ts holds the tool calls until their results show up, then stitches them into complete actions.

// response gives: toolCallId = "AAA"
// request gives: result.toolCallId = "AAA"

// so to complete the action, .get(id) is performed
// These are essentially actions for each connection

import type { ToolResult, ToolCall } from "../anthropic/extract";

export interface Action {
    tool: string; // Write, Bash, ...
    id: string; // toolu_...
    input: any; // file_path, command, ...
    result: string | null; // null = attempted, outcome not yet known
    isError: boolean; // set when result arrives
    narration: string; // agents textual response
    symbols?: any;
}

{/* 
    The buffer is made up of two collections:
        open -> actions that are still waiting for their result
        completed -> actions whose results have arrived but yet not flushed
    
*/}

export class ToolBuffer {
    private open = new Map<string, Action>;
    private completed: Action[] = [];
    private currentPrompt: string = "";
    
    public addToolCalls(toolCalls: { name: string, id: string, input: any }[], narration: string) {
        for (const tc of toolCalls) {
            this.open.set(tc.id, {
                tool: tc.name,
                id: tc.id,
                input: tc.input,
                result: null,
                isError: false,
                narration
            });
        }
    }

    public completeResults(results: ToolResult[]) {
        for (const r of results) {
            const action = this.open.get(r.toolUseId);
            if (!action) continue;

            action.result = r.content;
            action.isError = r.isError;

            this.open.delete(r.toolUseId);
            this.completed.push(action);
        }
    }

    public setPrompt(newPrompt: string) {
        this.currentPrompt = newPrompt;
    }

    public getPrompt(): string {
        return this.currentPrompt;
    } 

    public flush(): Action[] {
        const batch = this.completed;
        this.completed = [];
        return batch;
    }

    public debug() {
        console.log(`buffer: ${this.open.size} open, ${this.completed.length} completed`);
    }
}

