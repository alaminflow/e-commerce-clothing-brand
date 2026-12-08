import { createApp } from "./app";

/**
 * Vercel detects this file and runs the exported app as a serverless function.
 * Locally, server.ts calls app.listen instead.
 */
const app = createApp();

export default app;
