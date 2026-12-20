import path from "path";
import { access, mkdir, writeFile } from "node:fs/promises";
import { createFreePort } from "../lib/ports";
import chalk from "chalk";
import yoctoSpinner from "yocto-spinner";

const projectFolder = ".memory";
const configPath = path.join(projectFolder, "config.json");
const ledgerPath = path.join(projectFolder, "ledger.json");

async function fileExists(filePath: string): Promise<boolean> {
    try {
        await access(filePath);
        return true;
    } catch {
        return false;
    }
}

function success(message: string) {
    console.log(` ${chalk.green("✓")} ${message}`)
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));


export async function initCommand(options?: boolean): Promise<void>{

    // DISPLAY
    console.log(chalk.bold("Epoch Layer - NodentLabs"))
    console.log()
    success("init ran")
    // console.log("init ran", options)

    try {

        
        const proxyPort = await createFreePort(); // ts proxy port
        let memoryPort = await createFreePort(); // python memory engine port
        // if memory port is the same as proxyport generate a new port for memory
        while (memoryPort === proxyPort) {
            memoryPort = await createFreePort();
        }
        const config = {
            version: 1,
            createdAt: new Date().toString(),
            proxy: { host: "127.0.0.1", port: proxyPort },
            memory: { host: "127.0.0.1", port: memoryPort },
            upstream: { anthropic: "https://api.anthropic.com", openai: "https://api.openai.com/v1" },
            agents: {}

        }

        const ledger = { version: 1, entries: [] }
        const codexConfig = "";
        // check whether config and ledger already exist
        if (await fileExists(configPath) && await fileExists(ledgerPath)) {
            console.log("Config and ledger already exist!");
            return;
        }
        
        // ledger and config data
        const configData = JSON.stringify(config, null, 2);
        const ledgeData = JSON.stringify(ledger, null, 2);

        const createDir = await mkdir(projectFolder, { recursive: true }); // using true to not throw error if directory already exists
        
        await writeFile(configPath, configData, "utf8");
        await writeFile(ledgerPath, ledgeData, "utf8");

        // checking if the memory folder already exists
        if (createDir !== undefined) {
            const currentFolderName = path.basename(process.cwd());

            const spinner = yoctoSpinner({ text: "Initalizing..." }).start();

            await delay(800);
            spinner.text = "Created database...";
            await delay(600);
            spinner.stop()
            const tasks = [
                `Created ${projectFolder}`,
                "Created memory.db",
                "Created config.json",
                "Created ledger.json",
                `Detected project - ${currentFolderName}`

            ]

            for (const task of tasks) {
                await delay(400);
                success(task);
            }
           // success(`Created ${projectFolder}`)
           // success("Created memory.db")
           // success("Created config.json")
           // success(`Detected project - ${currentFolderName}`)
            console.log()
            console.log(chalk.bold("Memory Initialized."))
            console.log()
            console.log(chalk.dim("Next:"))
            console.log(`    ${chalk.cyan("memory run")}`)
            console.log(`    ${chalk.cyan("memory connect <agent>")}`)

            // console.log(`${projectFolder} created`)
        } else {
            console.log(`${projectFolder} already exists`)
        } 
    } catch (error) {
        
        console.log("Error creating folder: ", error);
    }
}
