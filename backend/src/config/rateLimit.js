// Reads a rate-limit maximum from the environment. Blank counts as unset:
// Number("") is 0, and a limit of 0 blocks every request.
export const limitFromEnv = (name, fallback) => {
  const raw = process.env[name]?.trim();
  const parsed = raw ? Number(raw) : NaN;
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};
