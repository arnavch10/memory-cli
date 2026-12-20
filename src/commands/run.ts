import { readFile } from "node:fs/promises";
import { accumulateStream } from "../lib/anthropic/accumulate";
import { accumulateOpenAIStream } from "../lib/openai/accumulate";
import { URL } from "node:url";
import path from "path";
import { isRealUserTurn, lastMessageHasToolResult } from "../lib/anthropic/turn";
import { extractUserPrompt, spliceContext, extractToolResult } from "../lib/anthropic/extract";
import { isRealUserTurnOpenAI } from "../lib/openai/userTurn";
import { extractUserPromptOpenAI, spliceContextOpenAI } from "../lib/openai/extract";
import { ToolBuffer } from "../lib/anthropic/buffer";
import { formatActions } from "../lib/anthropic/format";
import { join } from "path";
import { homedir } from "os";
// the ink UI for the run window lives in src/ui
import { startRunUI } from "../ui/index";
// initalize our buffer
const buffer = new ToolBuffer();

// global config type
export interface Configuration {
    proxy: {
        host: string;
        port: number;
    },
    memory: {
        host: string;
        port: number;
    },
    upstream: {
        anthropic: string;
        openai: string;
    }
}

interface Context {
    context: string;
}

export async function runCommand() {

    // draw the run UI. from here on console.log lines are shown inside it
    startRunUI();

    console.log("memory runtime started")

    // read config.json and print out the ports
    try {
        const configPath = path.join(process.cwd(), ".memory", "config.json");
        const configData = await readFile(configPath, "utf8");
        const config: Configuration = JSON.parse(configData);


        console.log("running on proxy port", config.proxy.port);


        console.log("running on memory port", config.memory.port);
        // start http server
        Bun.serve({
            hostname: config.proxy.host,
            port: config.proxy.port,
            fetch(req, server) {

                server.timeout(req, 0);
                return proxyFetch(req, config)
            },
        });

        // memory engine folder
        const engineDir = join(homedir(), "Documents/arnav-projects/simple-mcp")
        const activateVenv = join(engineDir, ".venv/bin/uvicorn")
        const dbPath = path.join(process.cwd(), ".memory", "memory.db")

        // activate the venv
        // Bun.spawn([activateVenv], {})
        // uvicorn service:app --host 127.0.0.1 --port 62954
        const memoryPortSpawn: string = String(config.memory.port);
        Bun.spawn(
            [activateVenv, "service:app", "--host", config.memory.host, "--port", memoryPortSpawn], {
            cwd: engineDir,
            env: { ...process.env, MEMORY_DB_PATH: dbPath }
            }
        )
    } catch (e) {
        console.log(e)
    }

}



export async function proxyFetch(req: Request, config: Configuration): Promise<Response> {
    const url = new URL(req.url);
    const raw = await req.text();

    let bodyToSend = raw;
    let parsed: any = null;
    try {
        parsed = JSON.parse(raw);
    } catch {
        parsed = null;
    }
    // const target: string = config.upstream.openai + url.pathname + url.search;
    // const target: string = "https://chatgpt.com/backend-api/codex/responses/v1/responses"
    
    // const target =
    // `https://chatgpt.com/backend-api${url.pathname}${url.search}`;

    // console.log("encoding:", req.headers.get("content-encoding"));
    
    // console.log("encoding:", req.headers.get("content-type"));
    let target: string;
    if (url.pathname.includes("/messages")) {
        target = config.upstream.anthropic + url.pathname + url.search;
    } else if (url.pathname.includes("/responses")) {
        target = config.upstream.openai + url.pathname + url.search;
    } else {
        target = config.upstream.anthropic + url.pathname + url.search;
    }

    console.log("forwarding to:", target);
    const isOpenAI = url.pathname.includes("/responses");
    
    
    console.log("request body:",raw.slice(0, 500));

    if(isOpenAI) {
       const realUserTurn = parsed !== null && isRealUserTurnOpenAI(parsed);
        let prompt = "";
        if (realUserTurn) {
            prompt = extractUserPromptOpenAI(parsed)
            let context = "";
            try {


                //context code
                if (!prompt) {
                    // don't do anything
                } else {
                    const res = await fetch(`http://${config.memory.host}:${config.memory.port}/context`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ input: prompt })
                    })

                    if (!res.ok) {
                    throw new Error(`Response Status: ${res.status}`);
                } 

                    const result = await res.json() as Context;
                    context = result.context; 
                    console.log(result);
                }
                


                

            } catch (e) {
                console.log(e)
            }
            if (context) {
                const modified = spliceContextOpenAI(parsed, context)
                bodyToSend = JSON.stringify(modified);
            } else {
                bodyToSend = raw;
            }

            //console.log("real turn ^")
        } 
    
    


        const headers = new Headers(req.headers);
        headers.delete("host");
        headers.delete("content-length");
        headers.delete("accept-encoding");

        console.log(`→ ${req.method} ${url.pathname}`);
        try {
            const upstream = await fetch(target, {
                method: req.method,
                headers,
                body: bodyToSend,
            } as RequestInit);

            const resHeaders = new Headers(upstream.headers);
            resHeaders.delete("content-encoding");
            resHeaders.delete("content-length");

            // realUserTurn
            if (upstream.body) {
                const [toClient, toAcculumator] = (upstream.body as ReadableStream<Uint8Array>).tee(); // value is not null
                
                accumulateOpenAIStream(toAcculumator).catch((e) => {
                    console.log("error: ", e);
                })

                console.log("status:", upstream.status);
                console.log("content-type:", upstream.headers.get("content-type"));


                return new Response(toClient, {
                status: upstream.status,
                statusText: upstream.statusText,
                headers: resHeaders,
                });
            } else {
                return new Response(upstream.body, {
                    status: upstream.status,
                    statusText: upstream.statusText,
                    headers:resHeaders
                });
            }
    } catch(e) { 
            console.log(e)

            return new Response("proxy error", { status: 502 });
        }
    }
    // anthropic
    else {
        const realUserTurn = parsed !== null && isRealUserTurn(parsed);

        const shouldCapture = realUserTurn || (parsed !== null && lastMessageHasToolResult(parsed));
        let prompt = "";

        if (parsed) {
            const toolResults = extractToolResult(parsed);
            buffer.completeResults(toolResults);
            for (const r of toolResults) {
                console.log("RESULT:", r.isError ? "❌" : "✓", r.toolUseId,
                    r.content.slice(0, 80));
            }

        }
        if (realUserTurn) {
            prompt = extractUserPrompt(parsed)
            buffer.setPrompt(prompt);
            let context = "";
            try {

                if (!prompt) {
                    // don't do anything
                } else {
                    const res = await fetch(`http://${config.memory.host}:${config.memory.port}/context`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ input: prompt })
                    })

                    if (!res.ok) {
                    throw new Error(`Response Status: ${res.status}`);
                } 

                    const result = await res.json() as Context;
                    context = result.context; 
                    console.log(result);
                }
                


                

            } catch (e) {
                console.log(e)
            }
            if (context) {
                const modified = spliceContext(parsed, context)
                bodyToSend = JSON.stringify(modified);
            } else {
                bodyToSend = raw;
            }

            console.log("real turn ^")
    }

    const headers = new Headers(req.headers);
        headers.delete("host");
        headers.delete("content-length");
        headers.delete("accept-encoding");

        console.log(`→ ${req.method} ${url.pathname}`);
        try {
            const upstream = await fetch(target, {
                method: req.method,
                headers,
                body: bodyToSend,
            } as RequestInit);

            const resHeaders = new Headers(upstream.headers);
            resHeaders.delete("content-encoding");
            resHeaders.delete("content-length");


            if (shouldCapture) {
                const [toClient, toAcculumator] = (upstream.body as ReadableStream<Uint8Array>).tee(); // value is not null
                
                accumulateStream(toAcculumator, config, buffer).catch((e) => {
                    console.log("error: ", e);
                    
                })

                return new Response(toClient, {
                status: upstream.status,
                statusText: upstream.statusText,
                headers: resHeaders,
                });
            } else {
                return new Response(upstream.body, {
                    status: upstream.status,
                    statusText: upstream.statusText,
                    headers:resHeaders
                });
            }
    } catch(e) { 
            console.log(e)

            return new Response("proxy error", { status: 502 });
        }
    }  
}