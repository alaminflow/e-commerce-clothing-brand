import { createApp } from "./app";

/**
 * Local development entry point. Vercel uses index.ts instead, because a
 * serverless function must not open a listening socket.
 */
const port = Number(process.env.PORT ?? 4000);
const app = createApp();

app.listen(port, () => {
  console.log(`Rime API listening on http://localhost:${port}`);
});
