import config from "../../.memory/config.json";
export async function connectCommand() {
    await Bun.write("config.json", JSON.stringify(config));
    const file = Bun.file("config.json");
    // need to get host and port from proxy {}
    // content
    const content = await file.json();
    const result = await JSON.parse(content);
    console.log(result);
}
