import { isRealUserTurnOpenAI } from "../../lib/openai/userTurn";

// malformed / irrelevant request
const probe = {
  model: "gpt-5.5",
  input: [],
};

// title generator request
const titleGen = {
  model: "gpt-5.4-nano",
  input: [
    {
      role: "developer",
      content:
        "You are a title generator. You output ONLY a thread title. Nothing else.",
    },
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: "Generate a title for this conversation:",
        },
      ],
    },
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: "can you explain fetch",
        },
      ],
    },
  ],
};

// real OpenCode turn
const realTurn = {
  model: "gpt-5.5",
  input: [
    {
      role: "developer",
      content:
        "You are OpenCode, You and the user share the same workspace and collaborate to achieve the user's goals.",
    },
    {
      role: "user",
      content: [
        {
          type: "input_text",
          text: "can you explain fetch",
        },
      ],
    },
  ],
};

console.log(
  "probe    →",
  isRealUserTurnOpenAI(probe),
  "(want false)",
);

console.log(
  "titleGen →",
  isRealUserTurnOpenAI(titleGen),
  "(want false)",
);

console.log(
  "realTurn →",
  isRealUserTurnOpenAI(realTurn),
  "(want true)",
);