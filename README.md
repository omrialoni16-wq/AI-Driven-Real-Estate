# AI-Driven Real Estate

[![API tests](https://github.com/omrialoni16-wq/AI-Driven-Real-Estate/actions/workflows/api-tests.yml/badge.svg?branch=main)](https://github.com/omrialoni16-wq/AI-Driven-Real-Estate/actions/workflows/api-tests.yml)

A full-stack property listings app in Hebrew. Guests browse, filter and page through 10,000+ listings and can send an inquiry about any of them. Admins add, edit and delete listings, by hand or by talking to an AI assistant that collects the details conversationally, and manage the inquiries guests leave.

- **Frontend:** React 19 + Vite, Tailwind CSS + shadcn/ui, fully right-to-left, light and dark themes
- **Backend:** Node.js + Express 5 + MongoDB (Mongoose), layered as routes → controllers → services
- **AI assistant:** a Groq-hosted LLM with tool calling: add a property, market price statistics, search
- **Auth:** admin-only JWT in an httpOnly cookie, revoked on logout; bcrypt password hashes; admin accounts in a separate database
- **Tests:** a Python + pytest API test suite that runs on every push (the badge above)

## Try the admin side

The header's "כניסה כאדמין דמו" button logs a visitor in as a read-only demo admin. Every admin screen is visible, the server rejects every change, the inquiries panel shows made-up guests instead of real contact details, and the AI assistant answers one message.

## Repository layout

```
frontend/    React app (port 5173)
backend/     Express API (port 5000)
shared/      constants both of them import (property types, limits)
api/         Vercel entry point that runs backend/ as a serverless function
api-tests/   pytest API test suite: see api-tests/README.md
.github/     CI workflow that runs the API tests
```

## Running locally

You need Node.js 20+ and a MongoDB connection string. Copy `backend/.env.example` to `backend/.env` and fill it in, then run both servers:

```bash
# Terminal 1
cd backend && npm install && npm run dev

# Terminal 2
cd frontend && npm install && npm run dev
```

To create the first admin on an empty database, fill in the `ADMINS` list in `backend/scripts/seedAdmins.js` and run `node scripts/seedAdmins.js` from `backend/`. After that, admins can add more admins from the app.

## Security and abuse limits

The site is public, so everything a visitor can trigger is bounded:

- **Rate limits** on login, demo logins, guest inquiries, search, map lookups and the AI chat, counted in MongoDB so they hold across serverless instances.
- **AI usage caps:** one chat message per demo session, plus hourly and daily caps across all visitors, so the free-tier model quota can't be drained by rotating IPs.
- **Input handling:** user text is matched literally (never as a regex), numeric filters are validated, page sizes are capped, and request bodies are limited to 10kb.
- **Errors** share one JSON shape and never include internal details or stack traces.
- **Privacy:** closed inquiries, which hold guests' contact details, are deleted automatically after 180 days.

## Deployment

Everything runs as one Vercel project: `frontend/` is built into the static site, and `api/index.js` runs the Express app as a Vercel Function. `vercel.json` sends every `/api/*` request to that function, so the site and the API share one origin and the session cookie is first-party.

1. **MongoDB Atlas:** Vercel's outbound IPs aren't fixed, so the cluster's Network Access list must allow `0.0.0.0/0`.
2. **Import the repo in Vercel**, keeping the repository root as the Root Directory; `vercel.json` sets the install, build and output settings.
3. **Environment variables:** `MONGO_URI`, `AUTH_MONGO_URI`, `GROQ_API_KEY`, `JWT_SECRET` (random, 32+ characters) and `NODE_ENV=production`.
4. **Deploy.** Every push to `main` redeploys.

## Tests

The API test suite treats the backend as a black box over HTTP, against its own test databases. It covers authentication, admin-only authorization, the demo admin, guest inquiries, listing CRUD, validation, search and pagination. CI runs it on every push and pull request against a throwaway MongoDB, with no repository secrets.

- [api-tests/README.md](api-tests/README.md): how to run it
- [api-tests/FINDINGS.md](api-tests/FINDINGS.md): the 15 weaknesses the tests found in this API, with reproduction steps and how each was fixed
