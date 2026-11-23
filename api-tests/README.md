# Real Estate API: Test Suite

[![API tests](https://github.com/omrialoni16-wq/AI-Driven-Real-Estate/actions/workflows/api-tests.yml/badge.svg?branch=main)](https://github.com/omrialoni16-wq/AI-Driven-Real-Estate/actions/workflows/api-tests.yml)

An automated test suite, in Python and pytest, for the backend of this repo's real estate app (a Node/Express/MongoDB API). It treats the app as a black box: it starts the server against separate test databases, sends real HTTP requests, and checks the responses.

It covers login and session handling, admin-only authorization, the read-only demo admin, guest inquiries, creating/editing/deleting listings, input validation, search, filtering and pagination, plus contract checks for the two endpoints that call outside services.

**A full run ends with `87 passed`** (`83 passed, 4 deselected` with `-m "not external"`).

Building the suite turned up 15 weaknesses in the API, documented with reproduction steps in [FINDINGS.md](FINDINGS.md). All 15 are now fixed. While a bug was open, its test asserted the *correct* behaviour and was marked `@known_bug("Fn", ...)`, a strict expected failure (`findings.py`): the run stayed green, the bug stayed visible, and the fix turned the test into a regular passing one. New findings follow the same path.

---

## Quick start

**You need:** Python 3.12+, Node.js 20+, and access to the two MongoDB clusters the app uses (the suite creates its own `_test` databases on them).

```bash
# 1. Backend dependencies (once)
cd backend && npm install && cd ..

# 2. Python environment (once)
cd api-tests
python3.12 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 3. Configuration (once)
cp .env.example .env                 # then fill in the values, see below
python config.py                     # prints "Config OK", or exactly what's wrong

# 4. The test admin account (once, see "Create the test admin")
python scripts/seed_test_admin.py

# 5. Every time: start the test server in one terminal...
python scripts/run_test_server.py

# ...and run the tests in another (after `source .venv/bin/activate`)
pytest
```

### Filling in `.env`

| Variable | What to put there |
|---|---|
| `API_BASE_URL` | `http://localhost:5001`. Must be localhost. |
| `TEST_MONGO_URI` | The properties cluster's connection string, with the database name ending in `_test` (e.g. `.../Properties_test`) |
| `TEST_AUTH_MONGO_URI` | The users cluster's connection string, database ending in `_test` (e.g. `.../RealEstateApp_test`) |
| `TEST_JWT_SECRET` | Any random string of 32+ characters: `python -c "import secrets; print(secrets.token_hex(32))"` |
| `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` | The account the tests log in as. It's created by the seed script, so choose any values. |
| `REQUEST_TIMEOUT_SECONDS` | Optional, default 10 |

`.env` is gitignored. Never commit it.

### Create the test admin

The tests log in as `TEST_ADMIN_EMAIL`, so that account must exist in the **test** auth database:

```bash
python scripts/seed_test_admin.py
```

Run it **once** after filling in `.env`, and **again** if you change the admin email or password or if the test auth database is wiped. It's safe to run any number of times: it creates the admin if missing and otherwise updates the password. If you forget it, the suite stops with a message telling you to run it.

---

## Running tests

| What | Command |
|---|---|
| Everything | `pytest` |
| Fast run, no third-party calls (Groq, Nominatim) | `pytest -m "not external"` |
| Only the third-party contract tests | `pytest -m external` |
| One file | `pytest tests/test_auth.py` |
| One test | `pytest "tests/test_auth.py::test_expired_token_is_rejected_with_401"` |
| Tests whose name matches | `pytest -k pagination` |
| Verbose, one line per test | `pytest -v` |
| Show the HTTP calls of passing tests too | `pytest -rA` |

### Reports

Every run writes two reports to `reports/` (gitignored, overwritten on each run, including by `--collect-only`):

- `reports/report.html`: open it in a browser. Per-test results, captured HTTP logs, durations, and the tested environment (URL and database names, never credentials).
- `reports/junit.xml`: for CI systems. JUnit has no "expected failure" status, so an open known bug appears there as *skipped*, with the finding as the reason.

### The suite at a glance: `pytest --collect-only`

`--collect-only` lists every test without running anything (no server needed). Trimmed output:

```
<Dir tests>
  <Module test_health.py>                   2  smoke: is the API up and answering?
  <Module test_auth.py>                    15  login, cookie, logout, token expiry, register (negative paths only)
    <Function test_login_with_bad_credentials_is_rejected_with_the_same_401[registered email, wrong password]>
    <Function test_login_with_bad_credentials_is_rejected_with_the_same_401[unregistered email]>
    ...
  <Module test_authorization.py>           10  every admin endpoint refuses guests; every kind of bad token is refused
    <Function test_protected_endpoint_answers_401_to_a_guest_but_not_to_an_admin[DELETE /api/properties/:id]>
    <Function test_session_cookie_with_an_invalid_token_is_rejected_with_401[unsigned, header says "alg": "none"]>
    ...
  <Module test_demo.py>                    12  the read-only demo admin: sees everything, changes nothing
  <Module test_inquiries.py>               15  guest inquiries: create, honeypot, admin list and status
  <Module test_properties_crud.py>          4  create, read back, update, delete
  <Module test_search_and_filtering.py>    11  filters, search, pagination, regex and number parsing
  <Module test_validation.py>              16  bad input gets a 4xx, not a 500 or a silent success
  <Module test_external_services.py>        2  AI chat and geocoding: contract only (marked external)
========================= 87 tests collected =========================
```

How to read it: each `<Function>` is one test case. A name in `[brackets]` is one case of a parametrized test: the same test function run with different inputs, shown with a readable id. The names are meant to read as sentences, so this list works as a specification of the API.

---

## Reading a failure

A failing test shows what was expected, what came back, and the HTTP calls that led there. For example, from when finding F2 was still open:

```
    def test_updating_a_property_with_an_invalid_value_is_rejected_with_400_and_not_saved(...):
>       assert_status(response, 400)
E       AssertionError: Expected 400 from PUT http://localhost:5001/api/properties/6ab6…, got 500.
E       Response body: {"message":"Error updating property","error":"Validation failed: rooms: ..."}

------------------------------ Captured log call -------------------------------
INFO     api:base_client.py:43 PUT http://localhost:5001/api/properties/6ab6… -> 500 (41 ms)
```

Read it top-down: the `>` line is where it failed, the `E` lines are the expected and actual values, and the captured log is the sequence of requests. Cookies, tokens and passwords never appear in logs or reports; they're redacted.

---

## When something's wrong

The suite checks its environment before running any test, and stops with **one** message instead of a wall of failures:

| Message | Meaning / fix |
|---|---|
| `Configuration error: ... must end with '_test'` | A database name in `.env` isn't a test database. This is the safety rail; see below. |
| `Configuration error: Missing required variables: ...` | Fill in `.env`. `python config.py` checks it on its own. |
| `API not reachable at http://localhost:5001` | Start the test server: `python scripts/run_test_server.py` |
| `The test admin ... could not log in` | Run `python scripts/seed_test_admin.py`. If you did, the server may have been started some other way; use the script. |
| `Test data leak check failed` | A test created or deleted properties without cleaning up. The message lists them; leaked ones are removed automatically. |
| An `XPASS(strict)` failure | A known bug has been fixed. Remove the `@known_bug` marker from that test and move its FINDINGS.md entry to the fixed ones. |

## Continuous integration

[`.github/workflows/api-tests.yml`](../.github/workflows/api-tests.yml) runs the suite on every push and pull request:

1. downloads MongoDB 8.0 from MongoDB's own server, checks its SHA-256, and runs it as a throwaway process (`Properties_test` and `RealEstateApp_test` inside it);
2. installs the backend (`npm ci`) and the test dependencies;
3. generates a JWT secret and an admin password for this run only, and masks both in the log;
4. starts the test server, waits until `/api/properties` answers (server and database both up), and seeds the admin;
5. runs `pytest -m "not external"` (no Groq, no Nominatim);
6. uploads `reports/` as the `api-test-reports` artifact, **whether the run passed or failed**, and prints the server log if it failed.

It needs **no repository secrets**: nothing in it touches the Atlas clusters, so it also works for pull requests from forks. To see a run's reports, open the run on the repo's Actions tab and download `api-test-reports` from the Artifacts section.

## Safety rails

The suite creates and deletes data, so it refuses to run unless:

- `API_BASE_URL` points at localhost, **and**
- both database names in `TEST_MONGO_URI` and `TEST_AUTH_MONGO_URI` end with `_test`.

The same check guards the seed script and the test-server launcher. Always start the server with `scripts/run_test_server.py`: it passes the checked test databases to the backend, overriding `backend/.env`. That's what guarantees the server the tests talk to is the one the check approved.

After every run, a leak check confirms the test database holds exactly the properties it held before.

---

## Layout

```
api-tests/
├── config.py               settings from .env, plus the safety guard
├── conftest.py             fixtures: environment checks, clients, test data with cleanup, leak check
├── assertions.py           assert_status(): readable status-code failures
├── findings.py             known_bug(): the strict-xfail marker, tied to FINDINGS.md
├── client/
│   ├── base_client.py      requests.Session wrapper: URLs, timeout, logging
│   ├── real_estate_api.py  one method per endpoint; the only file that knows the API's paths
│   └── redaction.py        keeps tokens, cookies and passwords out of logs and reports
├── data/
│   ├── factories.py        valid payloads with unique values, plus invalid variants
│   └── tokens.py           JWT builders: expired, tampered, wrong secret, alg:none
├── scripts/
│   ├── run_test_server.py  starts the backend against the test databases (port 5001)
│   └── seed_test_admin.py  creates or updates the test admin (idempotent)
├── tests/                  the tests (see --collect-only above)
└── FINDINGS.md             the bugs this suite found, with reproduction steps and fixes
```

## Further reading

- [FINDINGS.md](FINDINGS.md): the 15 weaknesses found, with reproduction steps and how each was fixed.
