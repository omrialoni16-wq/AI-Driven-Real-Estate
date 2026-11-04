export const blockDemo = (req, res, next) => {
  if (req.user?.isDemo) {
    return res
      .status(403)
      .json({ code: "DEMO_READ_ONLY", message: "Demo mode is read-only." });
  }
  next();
};
