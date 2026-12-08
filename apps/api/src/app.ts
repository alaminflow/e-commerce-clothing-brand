import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth";
import { loadUser } from "./auth/middleware";
import { catalogueRouter } from "./routes/catalogue";
import { checkoutRouter } from "./routes/checkout";
import { webhookRouter } from "./routes/webhook";
import { adminRouter } from "./routes/admin";
import { accountRouter } from "./routes/account";
import { publicExtrasRouter } from "./routes/public-extras";
import { jobsRouter } from "./routes/jobs";

/**
 * The Express app, kept separate from the listener so tests can import it
 * without opening a port, and so Vercel can run it as a function.
 */
export function createApp(): Express {
  const app = express();

  app.use(helmet());

  const allowed = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin and server-to-server requests send no Origin header.
        if (!origin || allowed.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed"));
      },
      credentials: true,
    }),
  );

  app.use(cookieParser());

  // Attach the signed-in user to every request. Mounted at app level so the
  // admin and account routers can rely on request.user being set.
  app.use(loadUser as never);

  // The Stripe webhook needs the raw body to verify its signature, so it is
  // mounted before the JSON body parser and reads its own buffer.
  app.use("/webhooks", webhookRouter);

  app.use(express.json({ limit: "64kb" }));

  app.get("/health", (_request, response) => {
    response.json({ ok: true, service: "rime-api" });
  });

  app.use("/auth", authRouter);
  app.use("/catalogue", catalogueRouter);
  app.use("/checkout", checkoutRouter);
  app.use("/account", accountRouter);
  app.use("/admin", adminRouter);
  app.use("/jobs", jobsRouter);
  app.use("/", publicExtrasRouter);

  app.use((_request, response) => {
    response.status(404).json({ error: "Not found." });
  });

  return app;
}
