# Appium E2E Tests

Cross-platform end-to-end automation for the Mobile Task Manager app, written
in TypeScript with **Appium 3**, **WebdriverIO 10**, and **Mocha**. The same
specs run unchanged on **iOS (XCUITest)** and **Android (UiAutomator2)**, and
each platform produces its own isolated Allure report and its own
[Flakemetry](https://github.com/AKogut/flakemetry) results.

## Coverage

| Suite             | Spec files                                       | Test cases        |
| ----------------- | ------------------------------------------------ | ----------------- |
| Authentication    | `auth.smoke`, `auth.negative`, `auth.regression` | TC-AUTH-001…012   |
| Task creation     | `task-creation.spec.ts`                          | TC-TASK-001…009   |
| Complete / reopen | `task-complete.spec.ts`                          | TC-TASK-013…016   |
| Delete            | `task-delete.spec.ts`                            | TC-TASK-017…019   |
| Edit              | `task-edit.spec.ts`                              | TC-TASK-020…025   |
| Search            | `task-search.spec.ts`                            | TC-SEARCH-001…006 |
| Filters           | `task-filter.spec.ts`                            | TC-FILTER-001…014 |
| Sort              | `task-sort.spec.ts`                              | TC-SORT-001…006   |
| Navigation        | `task-nav.spec.ts`                               | TC-NAV-001…010    |

Full, human-readable test-case definitions live in
[`docs/test-cases/`](../docs/test-cases/).

## Prerequisites

- Node.js 26.14+ (pinned in `.nvmrc`).
- Appium 3 server reachable on `http://localhost:4723`.
- **iOS** — Xcode with the configured simulator.
- **Android** — Android Studio, SDK, and the configured emulator.
- Built app binaries at the paths configured in `src/config/` (overridable via
  the environment variables below).

## Install

```sh
cd appium-tests
npm ci
```

## Running tests

```sh
npm run test:ios
npm run test:android
```

Both commands run the entire spec suite. The app is installed once per session
and its state is reset between tests by the suite itself (see
[Test data & cleanup](#test-data--cleanup)).

### Environment variables

Defaults target a local simulator/emulator; override any of these to point at
another device or a prebuilt binary.

| Variable                      | Platform | Default                                   |
| ----------------------------- | -------- | ----------------------------------------- |
| `APPIUM_IOS_DEVICE_NAME`      | iOS      | `iPhone 17 Pro Max`                       |
| `APPIUM_IOS_PLATFORM_VERSION` | iOS      | `26.5`                                    |
| `APPIUM_IOS_UDID`             | iOS      | _(unset — simulator by name)_             |
| `APPIUM_IOS_APP_PATH`         | iOS      | local `Debug-iphonesimulator` build       |
| `WDA_DERIVED_DATA`            | iOS      | _(unset — enables prebuilt WDA when set)_ |
| `APPIUM_ANDROID_DEVICE_NAME`  | Android  | `emulator-5554`                           |
| `APPIUM_ANDROID_APP_PATH`     | Android  | local `app-debug.apk`                     |

## Reports

Results and screenshots are written **per platform** so the two runs never mix:

```text
allure-results/ios       allure-results/android
allure-report/ios        allure-report/android
screenshots/ios          screenshots/android
```

Each results folder carries an `environment.properties` file (platform, device,
automation engine) that surfaces in the report's Environment widget.

Generate and open a report for the platform you just ran:

```sh
npm run report:ios          # generate allure-report/ios
npm run report:open:ios     # open it

npm run report:android      # generate allure-report/android
npm run report:open:android # open it
```

A screenshot is captured automatically on every test failure and stored under
`screenshots/<platform>/`.

### Flakemetry results

[`@flakemetry/wdio-reporter`](https://www.npmjs.com/package/@flakemetry/wdio-reporter)
runs beside the spec and Allure reporters. It records every attempt of every
test, so a test rescued by a retry reads as flaky rather than green, and turns
each WebdriverIO command into a span, so every test has a trace of what it did
on the device. It writes nothing unless told where:

| Variable                 | Effect                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `FLAKEMETRY_OUTPUT_FILE` | Each worker writes its batch beside this path, with its worker id in the name: `flakemetry-results-0-0.json` |
| `FLAKEMETRY_VARIANT`     | The runner, `appium-android` or `appium-ios`, so the two platforms keep separate histories of a test         |

CI sets both, and no endpoint or token, so the reporter only writes files and
never affects a test's outcome:

```text
flakemetry-results/ios/flakemetry-results-<worker>.json
flakemetry-results/android/flakemetry-results-<worker>.json
```

`rootDir` is this directory, so a spec is named `src/tests/...`, as Allure names
it, and a test keeps one identity whichever of the two Flakemetry reads.

### Continuous integration

The suite ships as a reusable workflow, [`appium-suite.yml`](../.github/workflows/appium-suite.yml)
(`workflow_call`), invoked two ways:

- **On demand** — [`appium-tests.yml`](../.github/workflows/appium-tests.yml)
  (`workflow_dispatch`, choosing iOS, Android, or both). This run uploads the
  Allure results and the Flakemetry results as artifacts
  (`allure-results-<platform>`, `flakemetry-results-<platform>`) but does
  **not** publish to Pages.
- **Nightly** — the repo-wide [`nightly-e2e.yml`](../.github/workflows/nightly-e2e.yml)
  orchestrator (03:00 UTC) runs every suite and publishes a **single combined**
  report to GitHub Pages, where the Appium runs appear under the shared iOS and
  Android cards:

```text
<pages-url>/         # combined landing page
<pages-url>/ios/     # Appium iOS (Allure)
<pages-url>/android/ # Appium Android (Allure)
```

Only the nightly orchestrator deploys Pages, so on-demand per-suite runs never
overwrite the shared site.

## Project structure

```text
src/
  config/
    wdio.shared.conf.ts    # createSharedConfig(platform) factory: reporters,
                           # timeouts, hooks, per-platform Allure output
    wdio.ios.conf.ts       # iOS capabilities (XCUITest)
    wdio.android.conf.ts   # Android capabilities (UiAutomator2)
  pages/                   # Page Objects (one screen each), re-exported via index.ts
    BasePage.ts            # shared element/scroll/typing primitives
    LoginPage.ts  HomePage.ts  SettingsPage.ts
    TaskFormPage.ts  TaskDetailsPage.ts
  helpers/
    AuthHelper.ts          # login/logout/restart orchestration
    TaskHelper.ts          # session start, task setup, home cleanup
  data/
    credentials.ts         # demo account
    taskFixtures.ts        # task + search/filter fixtures and queries
    taskSeed.ts            # fixture -> Task resolver and encoder for launch seeding
  utils/
    platform.ts            # isIos() / isAndroid()
    ScreenshotHelper.ts    # per-platform failure screenshots
  types/
    globals.d.ts           # browser / driver / $ ambient declarations
  tests/
    auth/                  # authentication suites
    tasks/                 # task CRUD, complete, search, filter, sort and navigation suites
```

## Architecture & patterns

**Page Object Model.** Every screen is a class extending `BasePage`. Pages expose
intent-revealing actions and queries (`login`, `getVisibleTaskTitles`,
`tapStatusFilter`); specs never touch selectors directly. Element identity is
always a `testID`, resolved per platform by `BasePage` (`resourceId` on Android,
accessibility id on iOS).

**Helpers orchestrate multi-screen flows.** `AuthHelper` and `TaskHelper`
compose page actions into reusable journeys (session start, app restart, create
N tasks, complete a task by title, return to a clean home) so specs stay
declarative.

**Centralized platform handling.** `utils/platform.ts` is the single source of
truth for `isIos()` / `isAndroid()`; `BasePage` re-exposes them as protected
helpers for pages.

**Cross-platform scrolling.** Lists are virtualized, so off-screen elements are
not always in the accessibility tree. `BasePage` reveals targets with the native
strategy per platform — `UiScrollable` on Android, coordinate swipes on iOS.

**Virtualization-safe list assertions.** Visible task count is read from the
always-rendered `task-list-title` label (`"N of M tasks"`) instead of counting
rendered rows. Identity checks read row titles by their per-index `testID`, with
iOS reading by existence so an open keyboard never hides results.

**Fixtures over literals.** Reusable task data, search queries, and filter sets
live in `data/`, keeping specs focused on behavior.

## Test data & cleanup

Tasks persist via the app's local storage, so the suite resets state itself:

- `TaskHelper.returnToCleanHome()` — return to Home and delete all tasks
  (used by single-dataset task suites).
- `TaskHelper.prepareCleanHome()` — additionally reset active filters first, so
  cleanup is never hidden behind an active filter.
- `TaskHelper.seedTasks()` — inject a fixture set without the UI, with one
  relaunch that carries the session and the task list (resolved by
  [`data/taskSeed.ts`](./src/data/taskSeed.ts)) and reaches a clean, seeded
  home. On iOS the app is relaunched with `-uitest-authed` +
  `-uitest-tasks <json>`. On Android `mobile: startActivity` restarts
  `MainActivity` with the `uitest`, `uitest-authed` and `uitest-tasks` Intent
  extras, and the list is percent-encoded, because it travels through the
  device shell. Used by the setup-heavy filter, search, sort and navigation
  suites; on iOS it cut their per-suite setup by ~78%. On Android the four
  suites took 6m 11s instead of 13m 13s, and all eleven spec files 15m 35s
  instead of 22m 49s (one CI run each on the API 35 emulator, so a rough
  figure, not a benchmark).

## Conventions

- **No inline code comments.** The code is self-documenting; rationale lives here
  and in `docs/`.
- Test titles are prefixed with their case id (`TC-AUTH-001 — …`) to map 1:1 to
  [`docs/test-cases/`](../docs/test-cases/).
- Selectors are `testID`s only — no XPath, no text matching for identity.

## Notable decisions

- **TC-AUTH-013 (loading indicator) is skipped.** The indicator shows for
  ~400 ms — shorter than the reliable element-polling round-trip on either
  XCUITest or UiAutomator2 — so it cannot be caught consistently at the E2E
  level. It is better covered by a component-level test.
- **Retries: test-level and deferred spec-file, but no connection retries.** A
  failed test is retried once in the same session (`mochaOpts.retries: 1`) to
  absorb in-session flakiness, and a failed spec file is retried once at the end
  of the run (`specFileRetries: 1`, `specFileRetriesDeferred: true`) to absorb
  intermittent iOS session-creation failures (`UND_ERR_HEADERS_TIMEOUT`,
  "unknown to FrontBoard"). The deferred retry runs after every other spec, so
  its fresh session and prebuilt WDA never compete with a live one. Connection
  retries stay disabled (`connectionRetryCount: 0`) because retrying session
  establishment spawns a second WDA `xcodebuild` that competes for port 8100;
  timeouts are kept generous instead (`connectionRetryTimeout` 5 min, Mocha
  hook/test timeout 5 min to cover multi-task setup).
- **Prebuilt WDA.** Setting `WDA_DERIVED_DATA` makes Appium reuse a prebuilt
  WebDriverAgent and skip the 3–10 min cold build on the first iOS session.

## Other commands

```sh
npm run typecheck
npm run lint
```

`npm run lint` hands over to `npm run lint:appium` in the repository root:
ESLint with the root flat config (`eslint.config.mjs`) and zero warnings
allowed, which is what CI runs. It needs the root install (`npm ci` in the
repository root) as well as this package's.
