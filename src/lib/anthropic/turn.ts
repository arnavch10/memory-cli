

export function isRealUserTurn(body: any): boolean {

    if (!body || typeof body !== "object") return false;

    // return false if it's not a number, or if it's <= your floor (~16).
    const floor: number = 16;
    if (typeof body.max_tokens !== "number" || body.max_tokens <= floor) return false;
  

    // body.messages must be a non-empty array. get last element.
    if (!Array.isArray(body.messages) || body.messages.length === 0) return false;

    const lastElement = body.messages[body.messages.length - 1];
    if (lastElement.role !== "user") return false;

    const userText = flattenSystem(lastElement.content);
    if (userText.includes("<session>")) return false;
    if (userText.includes("Write the title")) return false;
    
    if (userText.includes("SUGGESTION MODE")) return false;
    // flatten array to string and check for system prompts
    const flat = flattenSystem(body.system)
    if(flat.includes("Generate a concise title")) return false;
    if (!hasRealText(lastElement.content)) return false;

    console.log("✓ REAL TURN — last user msg:", JSON.stringify(body.messages[body.messages.length - 1]).slice(0, 150));

    // all tests pass
    return true;
}

// given the system (array | string | undefined), return one plain string.
export function flattenSystem(system: any): string {
  if (typeof system === "string") return system;
  if (Array.isArray(system)) {

    const str: string = system.map(item => item.text).join("\n")
    return str;
  }
  return "";
}

function hasRealText(content: any): boolean {
  if(typeof content === "string") return content.trim().length > 0;
  if (Array.isArray(content)) {
    return content.some((block) => block?.type === "text" && block.text?.trim().length > 0);
  }

  return false;
}


export function lastMessageHasToolResult(body: any): boolean {
    if (!Array.isArray(body?.messages) || body.messages.length === 0) return false;
    const last = body.messages[body.messages.length - 1];
    if (last?.role !== "user" || !Array.isArray(last.content)) return false;
    return last.content.some((b: any) => b?.type === "tool_result");
}