import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import RevokedToken from "../models/RevokedToken.js";
import { HttpError } from "../middleware/errorHandler.js";

const SESSION_HOURS = 3;
const DEMO_SESSION_HOURS = 1;
const HOUR_MS = 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;

const DEMO_USER = { name: "אדמין דמו", email: "demo@example.com" };

// A valid bcrypt hash that matches no password. Login compares against it when
// the email is unknown, so the response time doesn't reveal which emails exist.
const DUMMY_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8x/Ax9U8f7q0j2u1yQ0m8b6nB6bU1O";

const cookieOptions = {
  httpOnly: true,
  // Vercel sets VERCEL=1, so the cookie is https-only there even without NODE_ENV.
  secure: process.env.NODE_ENV === "production" || !!process.env.VERCEL,
  sameSite: "lax",
};

const normalizeEmail = (email) => String(email).toLowerCase().trim();

// Every token gets a unique jti, so logout can revoke that one token.
const startSession = (res, claims, hours) => {
  const token = jwt.sign(claims, process.env.JWT_SECRET, {
    expiresIn: `${hours}h`,
    algorithm: "HS256",
    jwtid: crypto.randomUUID(),
  });
  res.cookie("token", token, { ...cookieOptions, maxAge: hours * HOUR_MS });
};

export const login = async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    throw new HttpError(400, "Email and password are required.");
  }

  const user = await User.findOne({ email: normalizeEmail(email) });
  const passwordMatches = await bcrypt.compare(String(password), user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw new HttpError(401, "Invalid email or password.");
  }

  startSession(res, { userId: user._id, name: user.name, email: user.email }, SESSION_HOURS);
  res.status(200).json({ user: { name: user.name, email: user.email, isDemo: false } });
};

// The demo admin has no row in the users collection: its identity lives only
// in the token, and isDemo is what blockDemo and the chat check.
export const demoLogin = (req, res) => {
  startSession(res, { userId: null, ...DEMO_USER, isDemo: true }, DEMO_SESSION_HOURS);
  res.status(200).json({ user: { ...DEMO_USER, isDemo: true } });
};

export const register = async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (!name?.trim() || !email?.trim() || !password) {
    throw new HttpError(400, "Name, email, and password are required.");
  }
  if (String(password).length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  const normalizedEmail = normalizeEmail(email);
  if (await User.exists({ email: normalizedEmail })) {
    throw new HttpError(409, "An admin with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const admin = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
  res.status(201).json({ user: { name: admin.name, email: admin.email } });
};

// Revokes the token itself, not just the cookie: a copy of it stops working too.
export const logout = async (req, res) => {
  const token = req.cookies?.token;
  if (token) {
    try {
      const { jti, exp } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
      if (jti) {
        await RevokedToken.updateOne(
          { _id: jti },
          { expiresAt: new Date(exp * 1000) },
          { upsert: true },
        );
      }
    } catch (error) {
      // An expired or invalid token has nothing left to revoke.
      if (!(error instanceof jwt.JsonWebTokenError)) throw error;
    }
  }

  res.clearCookie("token", cookieOptions);
  res.status(200).json({ message: "Logged out." });
};

export const me = async (req, res) => {
  if (req.user.isDemo) {
    return res.status(200).json({ user: { ...DEMO_USER, isDemo: true } });
  }

  const user = await User.findById(req.user.userId);
  if (!user) {
    throw new HttpError(401, "Account no longer exists.");
  }
  res.status(200).json({ user: { name: user.name, email: user.email, isDemo: false } });
};
