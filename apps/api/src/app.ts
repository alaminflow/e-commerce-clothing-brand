import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";

/**
 * The Express app, kept separate from the listener so tests can import it
 * without opening a port, and so Vercel can run it as a function.
 */
export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: "64kb" }));

  const allowed = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin and server-to-server requests send no Origin header.
        if (!origin || allowed.includes(origin)) return callback(null, true);
        callback(new Error("Origin not allowed"));
      },
      credentials: true,
    }),
  );

  app.get("/health", (_request, response) => {
    response.json({ ok: true, service: "rime-api" });
  });

  return app;
}
