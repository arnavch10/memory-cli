export function isRealUserTurnOpenAI(body: any): boolean {
    // return false if the typeof is not object or if there is no body
    if (!body || typeof body !== "object") return false

    if (!body.input || !Array.isArray(body.input)) return false;

    const developer = body.input.find((message: any) => message.role === "developer")

    if (!developer) return false;
    const developerText = flattenInput(developer.content)

    if (developerText.includes("You are a title generator") || !developerText.includes("You are OpenCode")) return false;
    
    const lastElement = body.input[body.input.length - 1];

    if (lastElement.role !== "user") return false;


    console.log("✓ REAL TURN — last user msg:", JSON.stringify(body.input[body.input.length - 1]).slice(0, 150));
    return true;

}


export function flattenInput(content: any): string {
    if (typeof content === "string") return content;

    if (Array.isArray(content)) {
        const str: string = content.map(item => item.text).join("\n")
        return str;
    }
    return "";
}