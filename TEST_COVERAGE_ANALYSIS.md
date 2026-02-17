# Test Coverage Analysis

## Current State

**This project has zero automated tests.** There are no test files, no test runner, no coverage tools, and no test configuration. The `npm test` script in `package.json` simply runs `gulp build` — it verifies the build compiles, but does not exercise any application logic.

### What Exists Today

| Category | Status |
|---|---|
| Unit tests | None |
| Integration tests | None |
| End-to-end tests | None |
| Test runner | None installed |
| Coverage tooling | None installed |
| Linting | ESLint + Stylelint configured |

---

## Testable Code Inventory

### 1. `server.js` (Express server — 28 lines)

Contains two distinct behaviors:

- **Static file serving** — serves the `./dist` directory at `/`
- **Optional HTTP basic auth** — enabled only when both `USERNAME` and `PASSWORD` environment variables are set; validates credentials via `http-auth`

### 2. `gulpfile.js` (Build pipeline — 125 lines)

Contains one pure-logic function worth testing:

- **`getData(file)`** (lines 43–55) — resolves a JSON data file based on the HTML filename, merges it with shared data, and silently swallows errors for missing or malformed JSON files

The remaining gulp tasks (`assets`, `favicon`, `views`, `scripts`, `styles`, `clean`, `build`) are declarative pipeline definitions better validated by integration/build tests.

### 3. `src/scripts/app.js` (Client-side DOM logic — 88 lines)

Contains several small UI interaction functions:

- **`toggle(element)`** — toggles the `slds-is-open` class on an element
- **`toggleParent(element)`** — toggles `slds-is-open` on an element's parent
- **`tabs(variant)`** — queries tab elements by variant name
- **`tabActiveReset(tab)`** — removes `slds-active` from all sibling `<li>` elements
- **`tabActiveSet(tab)`** — adds `slds-active` to a tab's parent
- **`tabPanelsReset(tab)`** — hides all sibling tab panels
- **`tabPanelShow(tab)`** — shows the tab panel referenced by `aria-controls`
- **`assignTabEvents(event)`** — orchestrates a full tab switch

### 4. Template data files

- `src/views/data/shared.json` — shared template data
- `src/views/data/example.json` — page-specific data with 12 account records

These are consumed by the `getData()` function and the Nunjucks template pipeline.

---

## Proposed Test Plan

### Priority 1: Server tests (`server.js`)

**Why:** The server is the production entry point. Auth bypass bugs would be a security issue.

**Recommended tool:** [supertest](https://github.com/visionmedia/supertest) (HTTP assertions without starting a real server)

**Tests to write:**

| Test | What it validates |
|---|---|
| `GET /` returns 200 when no auth is configured | Static serving works when `USERNAME`/`PASSWORD` env vars are unset |
| `GET /` returns 401 when auth is configured but no credentials are sent | Auth middleware activates correctly |
| `GET /` returns 200 when correct credentials are provided | Valid credentials pass through |
| `GET /` returns 401 when wrong credentials are provided | Invalid credentials are rejected |
| Server listens on `process.env.PORT` when set | Port configuration works |
| Server defaults to port 3000 when `PORT` is unset | Default port fallback works |

**Refactoring needed:** `server.js` currently calls `app.listen()` at the top level, which makes it hard to import for testing. Extract the app configuration into a module export so supertest can use it without binding to a port.

### Priority 2: Build logic tests (`gulpfile.js — getData`)

**Why:** `getData()` silently swallows errors, making data issues invisible. Tests would document the expected behavior and catch regressions.

**Recommended tool:** Jest or Mocha (plain Node.js assertions)

**Tests to write:**

| Test | What it validates |
|---|---|
| Returns shared data merged with page-specific JSON when a matching `.json` file exists | Happy path — e.g., `example.html` loads `example.json` |
| Returns only shared data when no matching `.json` file exists | Graceful fallback for pages without data files |
| Returns only shared data when the `.json` file contains malformed JSON | Error swallowing works as intended |
| Shared data is always present under the `shared` key | Structural contract |

**Refactoring needed:** Extract `getData()` into its own module so it can be imported independently of the gulp task registration side effects.

### Priority 3: Client-side DOM logic tests (`src/scripts/app.js`)

**Why:** The toggle/tab functions contain real logic and DOM manipulation that could silently break.

**Recommended tool:** Jest with [jsdom](https://github.com/jsdom/jsdom) (simulates a browser DOM in Node.js)

**Tests to write:**

| Test | What it validates |
|---|---|
| `toggle()` adds `slds-is-open` to an element that doesn't have it | Toggle on |
| `toggle()` removes `slds-is-open` from an element that has it | Toggle off |
| `toggleParent()` toggles the class on the parent node | Parent delegation |
| `tabActiveReset()` removes `slds-active` from all sibling list items | Reset before tab switch |
| `tabActiveSet()` adds `slds-active` to the tab's parent `<li>` | Activate new tab |
| `tabPanelsReset()` sets all tab panels to `slds-hide` | Hide all panels |
| `tabPanelShow()` sets the target panel to `slds-show` | Show selected panel |
| Full tab switch via `assignTabEvents()` activates the correct tab and panel | End-to-end tab behavior |

**Refactoring needed:** The functions are currently defined as `const` in module scope and not exported. They would need to be exported (or the file restructured as a module) for unit testing. Alternatively, test them indirectly through DOM events using jsdom.

### Priority 4: Build integration test

**Why:** The existing `npm test` runs `gulp build` but doesn't verify the output. A simple smoke test would catch broken builds earlier with a clear error message.

**Tests to write:**

| Test | What it validates |
|---|---|
| `gulp build` exits with code 0 | Build succeeds |
| `dist/index.html` exists after build | HTML compilation works |
| `dist/styles/index.css` exists after build | Sass compilation works |
| `dist/scripts/app.js` exists after build | Script copying works |
| `dist/assets/` is non-empty after build | Asset copying works |
| HTML output contains expected shared data | Template data injection works |

### Priority 5: Template rendering tests

**Why:** Nunjucks templates consume JSON data. Verifying that rendered HTML contains the expected content catches data-binding issues.

**Tests to write:**

| Test | What it validates |
|---|---|
| `example.html` renders all 12 account records from `example.json` | Data iteration works |
| Pages without specific data files still render with shared data | Shared data fallback |
| Partial templates (`_page-header.html`) are included in output | Template inheritance works |

---

## Recommended Test Infrastructure

### Test runner and tooling

```
npm install --save-dev jest supertest
```

Jest is recommended because it bundles a test runner, assertion library, mocking utilities, coverage reporting, and jsdom support in a single package.

### Suggested directory structure

```
test/
  server.test.js          # Priority 1: server tests
  getData.test.js         # Priority 2: build logic tests
  app.test.js             # Priority 3: client-side DOM tests
  build.test.js           # Priority 4: build integration tests
  templates.test.js       # Priority 5: template rendering tests
```

### package.json changes

```json
{
  "scripts": {
    "test": "jest",
    "test:coverage": "jest --coverage",
    "build": "gulp build"
  }
}
```

### Coverage targets

As a starting point, aim for:

- **Statements:** 80%
- **Branches:** 80% (particularly important for the auth conditional in `server.js`)
- **Functions:** 90%
- **Lines:** 80%

---

## Summary

| Priority | Area | Risk if untested | Effort |
|---|---|---|---|
| 1 | Server auth & routing | Security (auth bypass), availability | Low |
| 2 | `getData()` build logic | Silent data loss in templates | Low |
| 3 | Client-side DOM functions | Broken UI interactions | Medium |
| 4 | Build output verification | Broken deployments | Low |
| 5 | Template rendering | Missing/incorrect content | Medium |

The highest-value starting point is **Priority 1 (server tests)** combined with **Priority 2 (getData tests)**, as these cover security-relevant code and error-swallowing logic with minimal effort and no DOM dependencies.
