import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const TOKEN_MAX_AGE_MS = 3 * 60 * 60 * 1000; // 3 hours
const DEMO_TOKEN_MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

// The demo admin has no row in the users collection: its identity lives only in
// the JWT, and `isDemo` is what blockDemo and the inquiries/chat controllers check.
const DEMO_USER = { name: "אדמין דמו", email: "demo@example.com" };

// Valid bcrypt hash with no corresponding real password — used to equalize
// login timing between "user not found" and "wrong password" so response
// time can't be used to enumerate registered emails.
const DUMMY_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8x/Ax9U8f7q0j2u1yQ0m8b6nB6bU1O";

const baseCookieOptions = {
  httpOnly: true,
  // Vercel sets VERCEL=1, so the cookie stays https-only there even if
  // NODE_ENV isn't set to production (same check as trust proxy in server.js).
  secure: process.env.NODE_ENV === "production" || !!process.env.VERCEL,
  sameSite: "lax",
};

const cookieOptions = {
  ...baseCookieOptions,
  maxAge: TOKEN_MAX_AGE_MS,
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { userId: user._id, name: user.name, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "3h", algorithm: "HS256" },
    );

    res.cookie("token", token, cookieOptions);
    res.status(200).json({ user: { name: user.name, email: user.email, isDemo: false } });
  } catch (error) {
    console.error("Error in login controller", error);
    res.status(500).json({ message: "Server error during login." });
  }
};

export const demoLogin = (req, res) => {
  // demoId identifies this one demo session, so the chat can allow it a single message.
  const token = jwt.sign(
    { userId: null, ...DEMO_USER, isDemo: true, demoId: crypto.randomUUID() },
    process.env.JWT_SECRET,
    { expiresIn: "1h", algorithm: "HS256" },
  );

  res.cookie("token", token, { ...baseCookieOptions, maxAge: DEMO_TOKEN_MAX_AGE_MS });
  res.status(200).json({ user: { ...DEMO_USER, isDemo: true } });
};

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters long." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: "An admin with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });

    res.status(201).json({ user: { name: admin.name, email: admin.email } });
  } catch (error) {
    console.error("Error in register controller", error);
    res.status(500).json({ message: "Server error while creating admin." });
  }
};

export const logout = (req, res) => {
  res.clearCookie("token", baseCookieOptions);
  res.status(200).json({ message: "Logged out." });
};

export const me = async (req, res) => {
  if (req.user.isDemo) {
    return res.status(200).json({ user: { ...DEMO_USER, isDemo: true } });
  }

  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(401).json({ message: "Account no longer exists." });
    }
    res.status(200).json({ user: { name: user.name, email: user.email, isDemo: false } });
  } catch (error) {
    console.error("Error in me controller", error);
    res.status(500).json({ message: "Server error while fetching session." });
  }
};
