import jwt from "jsonwebtoken";
import RevokedToken from "../models/RevokedToken.js";
import { HttpError } from "./errorHandler.js";

const invalidSession = () => new HttpError(401, "Invalid or expired session.");

export const requireAuth = async (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) {
    throw new HttpError(401, "Authentication required.");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw invalidSession();
  }

  // Every token the server issues has a jti, so logout can revoke it.
  if (!payload.jti || (await RevokedToken.exists({ _id: payload.jti }))) {
    throw invalidSession();
  }

  req.user = payload;
  next();
};
