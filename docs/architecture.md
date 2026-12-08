# Architecture

High-level view of the **Mobile Task Manager Automation** portfolio repository.

## Repository layout

```text
mobile-task-manager-automation/
├── app/                 # React Native application (TypeScript)
├── appium-tests/        # Cross-platform E2E (Appium + WebdriverIO)
├── ios-tests/           # Native iOS UI tests (Swift + XCUITest)
├── android-tests/       # Native Android UI tests (Kotlin + Espresso)
└── docs/                # Architecture and contributor guides
```

## System diagram

```mermaid
flowchart TB
  subgraph Client["Mobile clients"]
    iOS["iOS app"]
    Android["Android app"]
  end

  subgraph AppLayer["app/ — React Native"]
    UI["Screens & components"]
    Nav["React Navigation"]
    State["Zustand store"]
    Storage["AsyncStorage"]
    Forms["React Hook Form + Zod"]
  end

  subgraph Automation["Test automation"]
    Appium["appium-tests/<br/>Appium + WebdriverIO"]
    XCUITest["ios-tests/<br/>XCUITest"]
    Espresso["android-tests/<br/>Espresso"]
  end

  subgraph CI["GitHub Actions"]
    Lint["Lint & typecheck"]
    Unit["Jest unit tests + coverage"]
    Scan["CodeQL scanning"]
    E2E["E2E on emulators"]
    Native["Native UI test jobs"]
  end

  iOS --> AppLayer
  Android --> AppLayer
  UI --> Nav
  Nav --> State
  State --> Storage
  UI --> Forms

  Appium --> iOS
  Appium --> Android
  XCUITest --> iOS
  Espresso --> Android

  Lint --> AppLayer
  Lint --> Appium
  Unit --> AppLayer
  Scan --> AppLayer
  Scan --> Appium
  E2E --> Appium
  Native --> XCUITest
  Native --> Espresso
```

## Test pyramid

```mermaid
flowchart BT
  E2E["Cross-platform E2E<br/>(Appium)"]
  Native["Native UI<br/>(XCUITest / Espresso)"]
  Unit["Unit & component<br/>(Jest)"]

  Unit --> Native
  Native --> E2E
```

| Layer              | Location                       | Purpose                                      |
| ------------------ | ------------------------------ | -------------------------------------------- |
| Unit               | `app/src/**/__tests__`         | Business logic, hooks, utilities             |
| Native UI          | `ios-tests/`, `android-tests/` | Platform-specific flows, fast feedback on CI |
| Cross-platform E2E | `appium-tests/`                | Full user journeys on both platforms         |

## Selector strategy

Shared **accessibility identifiers** (`testID` in React Native) are the contract between:

1. Application UI
2. Appium page objects
3. XCUITest and Espresso queries

This keeps tests stable when visual styling changes.

`app/src/constants/testIds.ts` is the source, and a unit test in PR Checks (`app/src/testing/__tests__/selectorContract.test.ts`) holds the other three to it. It fails when:

- a value or a helper prefix is not kebab-case, or two of them are the same;
- `TestIds.swift` or `TestIds.kt` differs from `testIds.ts` in a constant or a helper;
- a page object or helper under `appium-tests/src` holds an ID string that `testIds.ts` does not have;
- the app no longer uses a constant or a helper.

Each failure names the file and the ID. After a change to `testIds.ts`, regenerate the native files with `npm run ios:test:testids` and `npm run android:test:testids`, and update the Appium page objects by hand. A new kebab-case string in a page object that is not an ID goes on the test's `NOT_TEST_IDS` list.

## Application modules

```mermaid
flowchart LR
  Auth["Authentication"]
  Tasks["Task management"]
  Settings["Settings"]

  Auth --> Tasks
  Tasks --> Settings
```

### Authentication

- Login / logout
- Form validation
- Remember session (AsyncStorage)

### Tasks

- CRUD, completion toggle
- Search, filter (status, priority), sort (due date, priority, status, created date)

### Settings

- Account info (name, email)
- Logout

## CI pipeline

```mermaid
flowchart LR
  subgraph PR["Every pull request"]
    Checks["Lint · typecheck<br/>Jest + coverage threshold"]
    Scan["CodeQL code scanning"]
  end

  subgraph Nightly["Nightly E2E · 03:00 UTC"]
    AppiumJobs["Appium iOS + Android"]
    XCUI["XCUITest"]
    Esp["Espresso"]
    Cov["Unit coverage"]
  end

  AppiumJobs --> Aggregate["Aggregate reports"]
  XCUI --> Aggregate
  Esp --> Aggregate
  Cov --> Aggregate
  Aggregate --> Pages["GitHub Pages<br/>combined report"]

  subgraph Release["Version tag v*"]
    Apk["Android debug APK"]
    SimApp["iOS Simulator app"]
  end

  Apk --> Publish["GitHub Release<br/>assets + SHA256SUMS"]
  SimApp --> Publish
```

Pull requests are gated on fast checks: lint, typecheck, the Jest suite with its coverage threshold, and CodeQL. The device suites run in the nightly orchestrator on GitHub-hosted macOS (iOS Simulator) and Linux (Android Emulator) runners, and each can also be dispatched on its own. The aggregate job publishes whatever results exist — a failing suite still lands in the report.

A version tag runs the release orchestrator: both builds run in parallel, and a single job publishes the GitHub Release only once both have succeeded, with checksums and notes generated from the merged pull requests. See [releases](./releases.md).

The CI environment is pinned for reproducibility: every action by commit SHA, Node by `.nvmrc`, the Appium drivers by version, and the iOS Simulator chosen from the destinations the active Xcode actually lists, once its runtimes have become visible on the runner. The emulator UI is settled before Android tests (crash and ANR dialogs hidden, focus confirmed on the launcher). Suite reruns are reserved for infrastructure signatures — an XCUITest runner that never initialised, an Espresso session where no window ever received focus — never for ordinary test failures; inside a run, the Appium and XCUITest suites retry a failed test, as their READMEs describe. See the [workflows](../.github/workflows/).
