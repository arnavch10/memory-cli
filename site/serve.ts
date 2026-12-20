// Static server for the memory.ai pitch deck / landing page.
// Run:  bun run site/serve.ts   →   http://localhost:5173
import index from "./index.html";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 5173),
  routes: {
    "/": index,
  },
  development: { hmr: true },
});

console.log(`memory.ai site running at ${server.url}`);
