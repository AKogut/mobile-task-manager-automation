# Mobile Task Manager Automation

[![Node](https://img.shields.io/badge/node-26.14-339933?logo=node.js&logoColor=white)](./.nvmrc)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)](./app)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](./app/tsconfig.json)
[![Nightly E2E](https://github.com/AKogut/mobile-task-manager-automation/actions/workflows/nightly-e2e.yml/badge.svg)](https://github.com/AKogut/mobile-task-manager-automation/actions/workflows/nightly-e2e.yml)
[![CodeQL](https://github.com/AKogut/mobile-task-manager-automation/actions/workflows/codeql.yml/badge.svg)](https://github.com/AKogut/mobile-task-manager-automation/actions/workflows/codeql.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fakogut.github.io%2Fmobile-task-manager-automation%2Fcoverage%2Fbadge.json)](https://akogut.github.io/mobile-task-manager-automation/coverage/)
[![E2E report](https://img.shields.io/badge/E2E%20report-live-8A2BE2?logo=githubpages&logoColor=white)](https://akogut.github.io/mobile-task-manager-automation/)
[![Flakemetry](https://img.shields.io/endpoint?url=https%3A%2F%2Fakogut.github.io%2Fflakemetry%2Fdemo%2Fmobile%2Fhealth.json)](https://akogut.github.io/flakemetry/demo/mobile/flaky.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> A realistic **React Native** task manager for **iOS** and **Android**, built as a single subject to design, implement, and compare three mobile test-automation approaches — cross-platform and native — behind one **CI/CD** pipeline.

**The idea.** Most testing portfolios pair one framework with a throwaway app. This one inverts that: a genuine iOS + Android product — authentication, task CRUD, search, filtering, sorting, and local persistence — becomes the shared subject for three independent automation suites. The same user journeys are verified through **Appium/WebdriverIO** (cross-platform), **XCUITest** (native iOS), and **Espresso** (native Android), so the trade-offs between a WebDriver driver and each platform's own runtime are visible side by side rather than argued in the abstract. One nightly pipeline runs all of them and publishes a single combined report.

## Screenshots

|                  Login                  |                   Home                   |                   Add task                   |                  Task details                  |
| :-------------------------------------: | :--------------------------------------: | :------------------------------------------: | :--------------------------------------------: |
| ![Login screen](./docs/media/login.png) | ![Home dashboard](./docs/media/home.png) | ![Add task form](./docs/media/task-form.png) | ![Task details](./docs/media/task-details.png) |

<p align="center">
  <img src="./docs/media/demo.gif" alt="App walkthrough: open a task, complete it, filter by status, and start a new task" width="300" />
</p>

<sub>Captured on the iOS Simulator with a seeded UI-test state (`-uitest-authed` + `-uitest-tasks`).</sub>

## Highlights

- **70 cross-platform · 63 native iOS · 60 native Android** test cases, every one traced to a shared, versioned [test-case catalogue](./docs/test-cases/).
- **The same journeys, three runtimes.** A WebDriver driver (Appium) and each platform's own test runtime (XCUITest, Espresso) validate identical flows, making their trade-offs directly comparable.
- **One nightly pipeline** orchestrates all four drivers and publishes a single aggregated [live report](https://akogut.github.io/mobile-task-manager-automation/) to GitHub Pages.
- **Engineering depth, not just green checks.** Launch-argument state seeding cut the heaviest test setup by ~78%; CI failures were root-caused (ABI mismatches, emulator geometry, runner timeouts) rather than papered over.
- **Strict quality gates** — TypeScript strict mode, ESLint, Prettier, Jest unit tests with an enforced [coverage](https://akogut.github.io/mobile-task-manager-automation/coverage/) threshold, and CodeQL code scanning on every pull request.

## Tech stack

| Area                   | Stack                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------- |
| **App**                | React Native, TypeScript, React Navigation, Zustand, AsyncStorage, React Hook Form, Zod |
| **Cross-platform E2E** | TypeScript, Appium 3, WebdriverIO 10                                                    |
| **iOS automation**     | Swift, XCUITest                                                                         |
| **Android automation** | Kotlin, Espresso                                                                        |
| **CI/CD**              | GitHub Actions, Android Emulator, iOS Simulator                                         |

## Repository structure

```text
mobile-task-manager-automation/
├── app/                 # React Native application
├── appium-tests/        # Appium + WebdriverIO E2E suite
├── ios-tests/           # Swift + XCUITest
├── android-tests/       # Kotlin + Espresso
└── docs/                # Architecture and guides
```

See [docs/architecture.md](./docs/architecture.md) for diagrams and design decisions.
See [docs/build-and-run.md](./docs/build-and-run.md) for local build, simulator, and device commands.
See [docs/releases.md](./docs/releases.md) for the tagged GitHub Releases that publish the Android APK and the iOS Simulator app.

## Features

### Authentication

- Login and logout with validation
- Session persisted via AsyncStorage — app re-opens authenticated
- Demo credentials shown on login screen

### Tasks

- Create, edit, delete, mark completed
- Search by title
- Filter by status (All / Open / Done) and priority (All / Low / Medium / High)
- Sort by due date, priority, status, or created date
- Active filter count badge and one-tap clear filters
- Due date and created date displayed on task detail screen
- Tasks persisted locally via AsyncStorage

### Settings

- Account info (name, email)
- Logout

## Getting started

### Prerequisites

- **Node.js** 26.14+ ([nvm](https://github.com/nvm-sh/nvm): `nvm use` reads `.nvmrc`)
- **JDK** 17 for Android (`.java-version`)
- **Ruby** 3.2.2 for CocoaPods (`.ruby-version`)
- **Xcode** (iOS) with CocoaPods
- **Android Studio** with SDK and emulator
- **Watchman** (recommended on macOS)

### Install

```bash
npm run setup
```

This installs root tooling, React Native app dependencies, Ruby gems, and iOS CocoaPods.

### Run the app

From the repository root:

```bash
npm run app:start    # Metro bundler
npm run app:ios      # iOS Simulator
npm run app:android  # Android Emulator
```

One-shot setup and run commands:

```bash
npm run app:ios:setup
npm run app:android:setup
```

Or from `app/`:

```bash
npm run start
npm run ios
npm run android
```

## Development workflow

| Command                               | Description                                                   |
| ------------------------------------- | ------------------------------------------------------------- |
| `npm run lint`                        | ESLint for the React Native app                               |
| `npm run typecheck`                   | TypeScript strict check                                       |
| `npm run lint:appium`                 | ESLint for the Appium suite, as CI runs it (zero warnings)    |
| `npm run typecheck:appium`            | TypeScript check for the Appium suite                         |
| `npm run format`                      | Prettier write                                                |
| `npm run format:check`                | Prettier check (CI)                                           |
| `npm run app:test`                    | Jest unit tests                                               |
| `npm test --prefix app -- --coverage` | Jest with the coverage report (`app/coverage/`) and threshold |

**Git hooks** (Husky + lint-staged) run ESLint and Prettier on staged files before each commit; the pre-push hook runs lint, typecheck and the unit tests for the app, and `lint:appium` and `typecheck:appium` when `appium-tests/node_modules` exists. The two Appium scripts need `npm ci` in `appium-tests/` first; without it the hook skips them and says so.

## Test automation

History across runs is public on [Flakemetry](https://akogut.github.io/flakemetry/demo/), including [the same test cases compared across all four runners](https://akogut.github.io/flakemetry/demo/#one-app-four-runners) and the retries each suite would otherwise hide.

Three suites cover the same product behavior from complementary angles — one
cross-platform driver plus a native suite per platform — all traced back to the
shared [test cases](./docs/test-cases/):

| Suite          | Stack                     | Cases | Path             | Docs                                |
| -------------- | ------------------------- | ----- | ---------------- | ----------------------------------- |
| Cross-platform | Appium 3 + WebdriverIO 10 | 70    | `appium-tests/`  | [README](./appium-tests/README.md)  |
| iOS native     | Swift + XCUITest          | 63    | `ios-tests/`     | [README](./ios-tests/README.md)     |
| Android native | Kotlin + Espresso         | 60    | `android-tests/` | [README](./android-tests/README.md) |

The iOS XCUITest suite mirrors the Appium coverage case-for-case (auth, task
CRUD, complete/reopen, search, filters, sort, and navigation), so the same
behavior is validated through both a WebDriver driver and the native XCTest
runtime. The exception is TC-FILTER-008 to 014, which only Appium runs so far.

### Combined report

A single [**Nightly E2E**](https://github.com/AKogut/mobile-task-manager-automation/actions/workflows/nightly-e2e.yml)
workflow orchestrates every suite and publishes one combined
[**live report**](https://akogut.github.io/mobile-task-manager-automation/) to
GitHub Pages, with a card per driver:

- [All suites](https://akogut.github.io/mobile-task-manager-automation/flakemetry/) — Flakemetry
- [Appium iOS](https://akogut.github.io/mobile-task-manager-automation/ios/) — Allure
- [Appium Android](https://akogut.github.io/mobile-task-manager-automation/android/) — Allure
- [Native iOS](https://akogut.github.io/mobile-task-manager-automation/ios-native/) — XCUITest
- [Native Android](https://akogut.github.io/mobile-task-manager-automation/android-native/) — Espresso
- [Unit coverage](https://akogut.github.io/mobile-task-manager-automation/coverage/) — Jest

The suite workflows are reusable (`workflow_call`) and can also be dispatched
on demand; only the nightly orchestrator publishes Pages, so per-suite runs
never clobber the shared site. The report is published even when a suite
fails, so a red run still shows exactly what broke.

Beside the Allure results, the Appium jobs upload what
[`@flakemetry/wdio-reporter`](https://www.npmjs.com/package/@flakemetry/wdio-reporter)
writes: one batch per WebdriverIO worker, with every attempt of every test and
a trace of the commands it sent to the device, as `flakemetry-results-android`
and `flakemetry-results-ios`. The reporter needs no secret and only writes
files.

The Flakemetry report puts the four suites on one page with `flakemetry report`:
every try of a failed or flaky test with its own error, the Appium commands it
sent, and how the test did in the last 14 nightly runs. Only the Appium tests
have that history: the files of the native suites do not name the run they came
from. The page is also the artifact `flakemetry-report` of each run, and a
problem with it never turns the run red.

The nightly run also posts one message to Discord with `flakemetry discord`: a
line per suite, the failed tests grouped by error, the flaky ones, and links to
the run and the history. A suite that left no results counts as a failure. It
needs a webhook URL in the repository secret `FLAKEMETRY_DISCORD_WEBHOOK`;
without it nothing is posted and the run is unaffected. The unit tests are not
in the message, because their job keeps only coverage.

### Run locally

```bash
# Cross-platform (Appium)
cd appium-tests
npm ci
npm run test:ios        # or: npm run test:android
npm run report:ios      # or: npm run report:android
npm run report:open:ios # or: npm run report:open:android
```

```bash
# iOS native (XCUITest) — Metro must be running
npm run app:start
npm run ios:test         # build + run on the iOS Simulator
npm run ios:test:report  # HTML report → ios-tests/report.html
```

```bash
# Android native (Espresso) — emulator only, no Metro needed
emulator -avd Pixel_9_Pro_15 &
npm run android:test  # ./gradlew :app:connectedAndroidTest
```

See the [Appium README](./appium-tests/README.md),
[iOS README](./ios-tests/README.md), and
[Android README](./android-tests/README.md) for prerequisites, environment
variables, and report layout.

## Author

**Andrii Kohut** — [GitHub](https://github.com/AKogut) · a.kogut01@gmail.com

## License

Released under the [MIT License](./LICENSE). © 2026 Andrii Kohut.
