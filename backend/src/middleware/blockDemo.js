import { HttpError } from "./errorHandler.js";

export const blockDemo = (req, res, next) => {
  if (req.user?.isDemo) {
    throw new HttpError(403, "Demo mode is read-only.", "DEMO_READ_ONLY");
  }
  next();
};
