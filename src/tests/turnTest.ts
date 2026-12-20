import { isRealUserTurn } from "../lib/anthropic/turn";

const probe = { model: "gpt-5.5", max_tokens: 1, messages: [{ role: "user", content: "quota" }] };

// the title generator from your logs
const titleGen = {
  model: "claude-opus-4-8",
  messages: [{ role: "user", content: [{ type: "text", text: "<session>can you explain fetch</session>" }] }],
  system: [{ type: "text", text: "Generate a concise, sentence-case title" }],
  max_tokens: 512,
};

// a real turn
const realTurn = {
  model: "claude-opus-4-8",
  max_tokens: 4096,
  system: [{ type: "text", text: "You are Claude Code, Anthropic's official CLI for Claude." }],
  messages: [{ role: "user", content: [{ type: "text", text: "can you explain fetch" }] }],
};

console.log("probe    →", isRealUserTurn(probe),    "(want false)");
console.log("titleGen →", isRealUserTurn(titleGen), "(want false)");
console.log("realTurn →", isRealUserTurn(realTurn), "(want true)");