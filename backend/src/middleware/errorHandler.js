import mongoose from "mongoose";

// Thrown by controllers and services for a request the client got wrong.
// The message is written for the client and sent as is.
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const sendError = (res, status, message, extra = {}) =>
  res.status(status).json({ success: false, message, ...extra });

export const notFound = (req, res) => sendError(res, 404, "Not found.");

// The last middleware: every error ends here and gets the same JSON shape.
// Only client errors say what went wrong; internal details stay in the log.
// eslint-disable-next-line no-unused-vars -- Express recognizes an error handler by its four parameters
export const errorHandler = (error, req, res, next) => {
  if (error instanceof HttpError) {
    return sendError(res, error.status, error.message, error.code && { code: error.code });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const fields = Object.keys(error.errors);
    return sendError(res, 400, `Invalid or missing fields: ${fields.join(", ")}.`, { fields });
  }
  if (error instanceof mongoose.Error.CastError) {
    return sendError(res, 400, error.path === "_id" ? "Invalid id." : `Invalid ${error.path}.`);
  }
  if (error.type === "entity.parse.failed") {
    return sendError(res, 400, "Malformed JSON body.");
  }
  if (error.type === "entity.too.large") {
    return sendError(res, 413, "Request body is too large.");
  }
  if (error.expose && error.status >= 400 && error.status < 500) {
    return sendError(res, error.status, error.message);
  }

  console.error(`${req.method} ${req.originalUrl} failed:`, error);
  return sendError(res, 500, "Internal server error.");
};
