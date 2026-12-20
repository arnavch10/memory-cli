import path from "path";
// the connect screen lives in src/ui
import { showConnectScreen } from "../ui/connect";
export async function connectCommand(agent: string) {
    // await Bun.write("config.json", JSON.stringify(config));

    // const file = Bun.file("config.json");

    // content
    // const result = await file.json();

    const configPath = path.join(process.cwd(), ".memory", "config.json");
    const result = await Bun.file(configPath).json();

    // getting host and port from proxy {}
    const host: string = result.proxy.host;
    const port: number = result.proxy.port;
   
    

    // create final address
    // ex) "http://127.0.0.1:63727" 
    const add: string = `http://${host}:${port}`
    
    // const agents = {
    //     claude: "claude",
    //     opencode: "opencode"
    // }

    // draw the connect screen. from here on the console.log lines below are hidden
    await showConnectScreen(agent, host, port);

    // console.log(result)
    console.log(host)
    console.log(port)
    console.log(add)

    if (agent === "claude") {
        console.log("Launching claude...")

        const proc = Bun.spawn({
            cmd: ["claude"],
            env: {
                ...process.env,
                ANTHROPIC_BASE_URL: add
            },
            stdin: "inherit",
            stdout: "inherit",
            stderr: "inherit",
        })
        console.log(proc.pid)
        return;
    }

    if (agent === "opencode") {
        console.log("Launching opencode...")
        const opencodeConfig = {
            provider: {
                openai: {
                    options: {
                        baseURL: `${add}`,
                    },
                },
                anthropic: {
                    options: {
                        baseURL: `${add}/v1`,
                    },
                },
            },
        }
        const proc = Bun.spawn({
            cmd: ["opencode"],
            env: {
                ...process.env,
                OPENCODE_CONFIG_CONTENT: JSON.stringify(opencodeConfig),
            },
            stdin: "inherit",
            stdout: "inherit",
            stderr: "inherit",
        })

        console.log(proc.pid)
        return;
    }
}
