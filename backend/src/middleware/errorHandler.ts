import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { isDatabaseUnavailable, isInvalidValue } from "../lib/dbErrors.js";
import { HttpError } from "../lib/httpError.js";
import { logger } from "../lib/logger.js";

// express.json() rejects a malformed or oversized body before any route runs.
function bodyParserError(err: unknown): { status: number; message: string } | null {
  const type = (err as { type?: unknown } | null)?.type;
  if (type === "entity.parse.failed") return { status: 400, message: "Request body is not valid JSON." };
  if (type === "entity.too.large") return { status: 413, message: "Request body is too large." };
  return null;
}

// The one place an error becomes an HTTP response — every route's errors
// (thrown HttpErrors, Zod validation failures, or anything unexpected) funnel
// here via asyncHandler, so the shape of an error response never depends on
// which route handler happened to catch it.
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    const message = err.issues[0]?.message ?? "Invalid request.";
    res.status(400).json({ success: false, error: message });
    return;
  }

  if (err instanceof HttpError) {
    if (err.status >= 500) logger.error({ err, path: req.path }, err.message);
    res.status(err.status).json({ success: false, error: err.message });
    return;
  }

  const bodyError = bodyParserError(err);
  if (bodyError) {
    res.status(bodyError.status).json({ success: false, error: bodyError.message });
    return;
  }

  if (isInvalidValue(err)) {
    res.status(400).json({ success: false, error: "One of the values provided is invalid or out of range." });
    return;
  }

  if (isDatabaseUnavailable(err)) {
    logger.error({ err, path: req.path }, "Database unavailable");
    res.status(503).json({ success: false, error: "Service temporarily unavailable. Please try again shortly." });
    return;
  }

  logger.error({ err, path: req.path }, "Unhandled error");
  res.status(500).json({ success: false, error: "Internal server error" });
}
