import type { Response } from "express";
import type { ZodError } from "zod";

/**
 * One error shape for the whole API, so the storefront can always read
 * `error` and optionally `fieldErrors`.
 */
export function sendError(
  response: Response,
  status: number,
  message: string,
  extra?: Record<string, unknown>,
) {
  response.status(status).json({ error: message, ...extra });
}

export function sendValidationError(response: Response, error: ZodError) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  response.status(422).json({ error: "Some fields need attention.", fieldErrors });
}

/** Wraps an async handler so a rejected promise becomes a 500, not a hang. */
export function asyncRoute<T extends (...args: never[]) => Promise<unknown>>(handler: T) {
  return (...args: Parameters<T>) => {
    const result = handler(...args);
    const response = args[1] as Response;
    Promise.resolve(result).catch((error) => {
      console.error("Unhandled route error", error);
      if (!response.headersSent) {
        sendError(response, 500, "Something went wrong on our side.");
      }
    });
  };
}
