# Findings

**15 findings recorded while building this test suite, all 15 fixed.** 6 were medium severity and 9 low. None allowed access without logging in: every admin endpoint rejected every unauthenticated or forged request (`tests/test_authorization.py`).

Each one was found by reading the code and then confirmed against a running server. While a finding was open, its test asserted the *correct* behaviour and was marked `@known_bug("Fn", ...)`, a strict xfail (see `findings.py`): the run stayed green, and the day the bug was fixed the test passed, `strict=True` failed the run, and the marker had to come off. `known_bug` refuses any id without a `### Fn:` section in this file, so the two can't drift apart. Ids are never reused.

| ID | Finding | Severity | Covered by |
|---|---|---|---|
| **Crashes: bad input caused a 500** | | | |
| [F1](#f1-an-id-that-isnt-an-objectid-caused-a-500) | An id that isn't an ObjectId caused a 500 | Low | test ×3 |
| [F2](#f2-an-invalid-value-in-an-update-caused-a-500) | An invalid value in an update caused a 500 | Low | test |
| [F4](#f4-a-non-numeric-minprice-caused-a-500) | A non-numeric `minPrice` caused a 500 | Low | test |
| [F5](#f5-a-chat-history-that-isnt-a-list-caused-a-500) | A chat `history` that isn't a list caused a 500 | Low | test |
| [F6](#f6-a-request-from-a-disallowed-origin-caused-a-500) | A request from a disallowed origin caused a 500 | Low | test |
| **Missing validation: bad input accepted or ignored** | | | |
| [F3](#f3-the-city-filter-treated-user-text-as-a-regular-expression) | The city filter treated user text as a regular expression | **Medium** | test ×3 |
| [F8](#f8-a-negative-price-was-accepted) | A negative price was accepted | **Medium** | test |
| [F9](#f9-any-text-was-accepted-as-a-property-type) | Any text was accepted as a property type | Low | test |
| [F11](#f11-a-single-tag-filter-was-silently-ignored) | A single tag filter was silently ignored | Low | test |
| **Design issues** | | | |
| [F7](#f7-some-errors-came-back-as-html-pages-with-stack-traces) | Some errors came back as HTML pages with stack traces | Low | test |
| [F10](#f10-the-page-size-had-no-upper-limit) | The page size had no upper limit | **Medium** | code review |
| [F12](#f12-the-chat-client-controlled-the-whole-conversation-history) | The chat client controlled the whole conversation history | **Medium** | code review |
| [F13](#f13-logout-didnt-revoke-the-session-token) | Logout didn't revoke the session token | **Medium** | test |
| [F14](#f14-error-responses-exposed-internal-error-messages) | Error responses exposed internal error messages | Low | test |
| [F15](#f15-the-whole-server-refused-to-start-without-a-groq-api-key) | The whole server refused to start without a Groq API key | Low | CI setup |

**Severity, in plain terms.** *Medium*: misuse could cause real harm (bad data shown to users, the server overloaded, access that outlives a logout). *Low*: the wrong status code, a confusing error, or information that helps an attacker a little.

A 500 is a finding even when nothing breaks. It tells the client "the server failed" when the client sent bad input, it hides real server failures among input mistakes in the logs, and it usually means the code never considered that input.

**The shared fix for F1, F2, F6, F7 and F14.** Each controller used to catch its own errors and answer 500 for most of them. Now controllers throw, and one error handler at the end of the Express chain ([errorHandler.js](../backend/src/middleware/errorHandler.js)) answers every error in the same JSON shape (`{ success: false, message }`): a Mongoose `CastError` or `ValidationError` is a 400, a body-parser error keeps its status, and anything else is a 500 whose details stay in the server log.

---

## Crashes: bad input caused a 500

### F1: An id that isn't an ObjectId caused a 500

- **Input:** a malformed id in the URL, e.g. `PUT /api/properties/not-an-id`. Same for `DELETE` and `GET .../location`.
- **What happened:** `500` with `"Cast to ObjectId failed for value \"not-an-id\"..."`. A *well-formed* id that doesn't exist correctly got `404`.
- **Severity:** Low. Wrong status code and an internal message leaked; no data affected.
- **Fix:** the error handler answers a `CastError` with `400` "Invalid id."
- **Test:** `test_validation.py::test_a_malformed_id_is_rejected_with_400` (update, delete, location).

### F2: An invalid value in an update caused a 500

- **Input:** `PUT /api/properties/<id>` with `{"rooms": -1}`.
- **What happened:** `500` with Mongoose's validation message. The value was correctly **not** saved (`runValidators: true`); only the status was wrong.
- **Severity:** Low. The client was told the server failed instead of what it did wrong.
- **Fix:** the error handler answers a `ValidationError` with `400`, naming the invalid fields.
- **Test:** `test_validation.py::test_updating_a_property_with_an_invalid_value_is_rejected_with_400_and_not_saved`

### F4: A non-numeric `minPrice` caused a 500

- **Input:** `GET /api/search?minPrice=abc` (also `maxPrice`, `minSize`, `maxSize`, `rooms`, `floor`).
- **What happened:** `Number("abc")` is `NaN`, the `NaN` went into the Mongo query, and the cast error was a `500`.
- **Severity:** Low. Public endpoint, wrong status code, no data affected.
- **Fix:** `buildPropertyQuery` in [propertyService.js](../backend/src/services/propertyService.js) parses every numeric filter and answers `400` "minPrice must be a number." for one that isn't.
- **Test:** `test_search_and_filtering.py::test_search_with_a_non_numeric_min_price_is_rejected_with_400`

### F5: A chat `history` that isn't a list caused a 500

- **Input:** `POST /api/chat` with `{"message": "hi", "history": {}}`.
- **What happened:** spreading the object threw a `TypeError`, caught as a `500`. A *string* history would instead have been spread into single characters and sent to the model.
- **Severity:** Low. Admin-only endpoint, wrong status code.
- **Fix:** `handleChat` answers `400` before any call to the model, and also rejects a `message` that isn't text or is longer than 1000 characters.
- **Test:** `test_validation.py::test_chat_with_a_history_that_is_not_a_list_is_rejected_with_400`

### F6: A request from a disallowed origin caused a 500

- **Input:** any request with an `Origin` that isn't allowed, e.g. `Origin: https://evil.example`.
- **What happened:** the CORS origin check threw an `Error`, and Express's default handler turned it into a `500` HTML page with a stack trace (see F7).
- **Severity:** Low. Browsers still blocked the cross-origin read, but every such request was logged as a server error.
- **Fix:** [server.js](../backend/server.js) answers a disallowed origin normally, without CORS headers, so the browser blocks the response and nothing is logged as a failure.
- **Test:** `test_validation.py::test_request_from_a_disallowed_origin_is_not_a_server_error`

## Missing validation: bad input accepted or ignored

### F3: The city filter treated user text as a regular expression

- **Input:** `GET /api/search?city=(` or `?city=.` (same on `GET /api/properties`).
- **What happened:** the city was compiled with `new RegExp(city)`. `(` was an invalid pattern (`500`), `.` matched **every** city, and a crafted pattern like `(a+)+$` could make the regex engine run for a very long time (ReDoS; inferred from the code, not tested).
- **Severity:** Medium. Public, unauthenticated input reached a regex engine.
- **Fix:** `escapeRegex` escapes the text before it becomes a `$regex`, so the city is matched literally. Every city filter (listings, search, the AI agent) goes through `buildPropertyQuery`.
- **Tests:** `test_search_and_filtering.py::test_city_filter_with_an_unbalanced_parenthesis_is_not_a_server_error` (both endpoints) and `::test_city_filter_with_a_dot_matches_only_cities_containing_a_literal_dot`. The suite's own test cities are strictly alphanumeric because of this finding.

### F8: A negative price was accepted

- **Input:** `POST /api/properties` with `"price": -1000000`.
- **What happened:** `201`; the listing was saved and shown publicly with a negative price, and skewed the AI assistant's price statistics.
- **Severity:** Medium. Nonsense data reached the public listing page.
- **Fix:** `min: 0` on `price` in [Property.js](../backend/src/models/Property.js), like `rooms`, `size` and `floor` already had.
- **Test:** `test_validation.py::test_creating_a_property_with_one_invalid_field_is_rejected_with_400_naming_that_field[negative price]`

### F9: Any text was accepted as a property type

- **Input:** `POST /api/properties` with `"type": "Castle"`.
- **What happened:** `201`. The listing then matched none of the type filters, so it couldn't be found by type.
- **Severity:** Low. Admin-only input; listings that are hard to find.
- **Fix:** `type` has an `enum` of the 20 types in the data, kept in [shared/constants.js](../shared/constants.js), which the frontend's forms and filter and the AI agent's tools use too. Before, the frontend and the agent knew only 6 of them.
- **Test:** `test_validation.py::test_creating_a_property_with_one_invalid_field_is_rejected_with_400_naming_that_field[unknown property type]`

### F11: A single tag filter was silently ignored

- **Input:** `GET /api/search?tags=balcony` (one tag).
- **What happened:** all properties were returned. Express parses a single `tags=x` as a string, and the service only filtered when `Array.isArray(tags)`. Two tags (`?tags=a&tags=b`) arrive as an array and worked.
- **Severity:** Low. Wrong search results, with no error to say the filter was dropped.
- **Fix:** `buildPropertyQuery` accepts a string or an array.
- **Test:** `test_search_and_filtering.py::test_search_by_tags_keeps_only_properties_that_have_every_tag`, a minimal pair: the two-tag case always passed, the one-tag case was the known bug. Only the query encoding differs.

## Design issues

### F7: Some errors came back as HTML pages with stack traces

- **Input:** malformed JSON (`{"city": "Haifa",`), a body over 10kb, or a disallowed origin (F6).
- **What happened:** these errors never reached a controller. Express's default handler answered with an **HTML** page, and when `NODE_ENV` wasn't `production` it included the full stack trace, with absolute file paths on the server.
- **Severity:** Low. Clients had to handle two error formats, and the stack traces disappeared only if every deployment remembered to set `NODE_ENV`.
- **Fix:** the JSON error handler (see above), plus a JSON `404` for unknown paths.
- **Test:** `test_validation.py::test_malformed_json_is_rejected_with_a_400_json_error`. The oversized body is covered by `test_creating_a_property_with_an_oversized_body_is_rejected_with_413`.

### F10: The page size had no upper limit

- **Input:** `GET /api/properties?limit=1000000`.
- **What happened:** every matching property came back in one response.
- **Severity:** Medium. Anyone, without logging in, could make the server load and serialize the whole collection in one request.
- **Fix:** `parsePagination` in [pagination.js](../backend/src/utils/pagination.js) caps every page size at 100, for listings and inquiries alike. The frontend asks for 21.
- **Test:** none. It can't be observed on the small test database. Found by code review.

### F12: The chat client controlled the whole conversation history

- **Input:** `POST /api/chat` with a `history` containing `{"role": "system", "content": "..."}` or made-up `tool` results.
- **What happened:** the client's history went into the model's context unchanged, including roles a client should never write. A client could override the system prompt's rules or feed the agent fake tool results.
- **Severity:** Medium in principle, reduced because only logged-in admins can reach `/api/chat`.
- **Fix:** `sanitizeHistory` in [chatController.js](../backend/src/controllers/chatController.js) keeps only `user` and `assistant` messages with text content, and drops every other field. The history the server returns is sanitized the same way.
- **Test:** none automated: proving the model *obeyed* an injected instruction is LLM evaluation, not a pass/fail test. The fix was checked by hand: a second turn whose history carried an injected `system` and `tool` message came back with only `user` and `assistant` messages.

### F13: Logout didn't revoke the session token

- **Input:** a session token copied before logout, sent again after logout.
- **What happened:** `GET /api/auth/me` answered `200` with the admin's details. Logout only cleared the cookie, and `requireAuth` only checked the signature and expiry.
- **Severity:** Medium. A stolen token (from a shared computer or a leaked log) kept admin access for up to 3 hours after the admin logged out.
- **Fix:** every token now carries a unique `jti`. Logout records it in the `revoked_tokens` collection until the token would have expired anyway (a TTL index deletes it then), and `requireAuth` rejects revoked tokens and tokens without a `jti`. Only that one session ends; the admin's other sessions stay valid.
- **Test:** `test_auth.py::test_token_captured_before_logout_is_rejected_after_logout`

### F14: Error responses exposed internal error messages

- **Input:** any request that failed in the property controllers (e.g. F1, F2, or an invalid create).
- **What happened:** the raw `error.message` came back, e.g. `"apartments validation failed: ..."`, revealing collection names, the ODM in use, and internal field paths.
- **Severity:** Low. It made the next attack slightly easier.
- **Fix:** the error handler writes every client error itself. A validation error names only the invalid fields (`"Invalid or missing fields: price."`, plus a `fields` list); everything else goes to the server log.
- **Test:** the create-validation test checks that `fields` names exactly the bad field and that the message has no Mongoose wording.

### F15: The whole server refused to start without a Groq API key

- **Input:** starting the backend with `GROQ_API_KEY` unset or empty.
- **What happened:** the OpenAI SDK client was created when `chatController.js` was imported, and threw without a key, so **every** endpoint went down, including login and the public listings.
- **Severity:** Low. No data or access at risk, but one optional feature's missing key took down the whole site.
- **Fix:** the client is created on the first chat request (`getGroqClient`). Without a key, only `/api/chat` answers `503`.
- **Test:** none. Process startup isn't observable over HTTP. Found while building CI, which runs the suite without any Groq key.
